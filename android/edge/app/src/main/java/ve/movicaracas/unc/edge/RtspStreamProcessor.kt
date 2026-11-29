package ve.movicaracas.unc.edge

import android.content.Context
import android.graphics.Bitmap
import android.graphics.SurfaceTexture
import android.net.Uri
import android.opengl.EGL14
import android.opengl.GLES11Ext
import android.opengl.GLES20 as GL
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.view.Surface
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.rtsp.RtspMediaSource
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.android.asCoroutineDispatcher
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext

internal const val FRAME_WIDTH = 640
internal const val FRAME_HEIGHT = 360
internal const val CAMERA_TIMEOUT = 4_000L

internal val EZVIZ_PATHS = listOf("/ch1/sub", "/h264", "/ch1/main")

@OptIn(UnstableApi::class)
internal class RtspStreamProcessor(private val context: Context) {
    private val discovery = CameraDiscoveryManager(context)

    suspend fun test(endpoint: CameraEndpoint, code: String): String? {
        val frames = Channel<Bitmap>(1, onBufferOverflow = kotlinx.coroutines.channels.BufferOverflow.DROP_OLDEST,
            onUndeliveredElement = Bitmap::recycle)
        return try {
            EZVIZ_PATHS.firstOrNull { path ->
                withSink(frames) { sink -> play(endpoint,path,code,sink,true) {} >= 0L }
            }
        } finally { frames.cancel() }
    }

    suspend fun capture(
        binding: CameraBinding,
        frames: Channel<Bitmap>,
        onStatus: (String) -> Unit,
        onConnected: suspend (CameraBinding) -> Unit,
        onReconnect: () -> Unit
    ) = withSink(frames) { sink ->
        var remembered = binding
        var endpoint: CameraEndpoint? = null
        var failures = 0
        while (currentCoroutineContext().isActive) {
            val rescan = failures >= EZVIZ_PATHS.size && failures % EZVIZ_PATHS.size == 0
            onStatus(if (endpoint == null || rescan) "Buscando cámara en la LAN" else "RTSP reconectando")
            if (rescan) {
                endpoint = discovery.reconnect(remembered) ?: discovery.resolve(remembered.address)
            } else if (endpoint == null) {
                endpoint = discovery.resolve(remembered.address)
            }
            val camera = endpoint?.takeUnless { it.mac != null && remembered.mac != null && it.mac != remembered.mac }
            if (camera == null) {
                onStatus("Cámara sin enlace LAN. Revisa el hotspot.")
            } else {
                val paths = (listOf(remembered.path) + EZVIZ_PATHS).distinct()
                val path = paths[failures % paths.size]
                val duration = play(camera,path,binding.verificationCode,sink,false) {
                    val current = remembered.copy(address = camera.address, path = path,
                        mac = camera.mac ?: remembered.mac, vendor = camera.vendor || remembered.vendor)
                    if (current != remembered) {
                        remembered = current
                        onConnected(current)
                    }
                    onStatus("RTSP conectada")
                }
                onReconnect()
                if (duration >= 2_000) failures = 0
            }
            delay((500L shl failures.coerceAtMost(2)).coerceAtMost(1_500L))
            failures = (failures + 1).coerceAtMost(999)
        }
    }

    private suspend fun <T> withSink(frames: Channel<Bitmap>, work: suspend (RtspFrameSurface) -> T): T =
        withContext(Dispatchers.Main.immediate) {
            val thread = HandlerThread("UNC-RTSP-frames").apply { start() }
            val handler = Handler(thread.looper)
            val dispatcher = handler.asCoroutineDispatcher()
            var output: RtspFrameSurface? = null
            try {
                val sink = withContext(dispatcher) { RtspFrameSurface(handler,frames).also { output = it } }
                work(sink)
            } finally {
                try {
                    withContext(NonCancellable + dispatcher) { output?.close() }
                } finally {
                    thread.quitSafely()
                }
            }
        }

    private suspend fun play(
        endpoint: CameraEndpoint,
        path: String,
        verificationCode: String,
        sink: RtspFrameSurface,
        testOnly: Boolean,
        onFirstFrame: suspend () -> Unit
    ): Long {
        val authority = "admin:" + Uri.encode(verificationCode) + "@" + endpoint.address + ":554"
        val uri = Uri.Builder().scheme("rtsp").encodedAuthority(authority).path(path).build()
        val player = ExoPlayer.Builder(context).setLoadControl(
            DefaultLoadControl.Builder().setBufferDurationsMs(180, 650, 100, 160).build()
        ).build()
        var stopped = false
        val listener = object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) { stopped = true }
            override fun onPlaybackStateChanged(state: Int) {
                if (state == Player.STATE_ENDED) stopped = true
            }
        }
        val started = SystemClock.elapsedRealtime()
        var firstFrame = 0L
        var lastFrame = started
        try {
            player.addListener(listener)
            player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
                .setTrackTypeDisabled(C.TRACK_TYPE_AUDIO, true).build()
            player.setVideoSurface(sink.surface)
            val factory = RtspMediaSource.Factory().setForceUseRtpTcp(true)
                .setSocketFactory(endpoint.socketFactory()).setTimeoutMs(CAMERA_TIMEOUT)
            player.setMediaSource(factory.createMediaSource(MediaItem.fromUri(uri)))
            player.prepare()
            player.play()
            while (!stopped) {
                val now = SystemClock.elapsedRealtime()
                val newFrame = sink.latestFrame
                if (newFrame > lastFrame) {
                    lastFrame = newFrame
                    if (firstFrame == 0L) {
                        firstFrame = newFrame
                        if (testOnly) break
                        onFirstFrame()
                    }
                }
                val timeout = if (firstFrame == 0L) CAMERA_TIMEOUT + 2_000 else CAMERA_TIMEOUT
                if (now - lastFrame >= timeout) break
                delay(200)
            }
        } finally {
            player.clearVideoSurface()
            player.release()
        }
        return if (firstFrame == 0L) -1L else lastFrame - firstFrame
    }
}

private class RtspFrameSurface(
    handler: Handler,
    private val frames: Channel<Bitmap>
) : AutoCloseable {
    private val display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
    private val context: android.opengl.EGLContext
    private val pbuffer: android.opengl.EGLSurface
    private val texture: SurfaceTexture
    private val program: Int
    private val textureId: Int
    private val matrix = FloatArray(16)
    private val rgba = ByteBuffer.allocateDirect(FRAME_WIDTH * FRAME_HEIGHT * 4).order(ByteOrder.nativeOrder())
    private val geometry = ByteBuffer.allocateDirect(16 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply {
        put(floatArrayOf(-1f,-1f,0f,1f, 1f,-1f,1f,1f, -1f,1f,0f,0f, 1f,1f,1f,0f))
        rewind()
    }
    val surface: Surface
    @Volatile var latestFrame: Long = 0
        private set

    init {
        check(EGL14.eglInitialize(display, IntArray(2), 0, IntArray(2), 0))
        val attributes = intArrayOf(
            EGL14.EGL_RED_SIZE,8, EGL14.EGL_GREEN_SIZE,8, EGL14.EGL_BLUE_SIZE,8,
            EGL14.EGL_SURFACE_TYPE,EGL14.EGL_PBUFFER_BIT, EGL14.EGL_RENDERABLE_TYPE,EGL14.EGL_OPENGL_ES2_BIT,
            EGL14.EGL_NONE
        )
        val configs = arrayOfNulls<android.opengl.EGLConfig>(1)
        val found = IntArray(1)
        check(EGL14.eglChooseConfig(display, attributes, 0, configs, 0, 1, found, 0) && found[0] > 0)
        context = EGL14.eglCreateContext(display, configs[0], EGL14.EGL_NO_CONTEXT,
            intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0)
        pbuffer = EGL14.eglCreatePbufferSurface(display, configs[0],
            intArrayOf(EGL14.EGL_WIDTH,FRAME_WIDTH,EGL14.EGL_HEIGHT,FRAME_HEIGHT,EGL14.EGL_NONE), 0)
        check(EGL14.eglMakeCurrent(display,pbuffer,pbuffer,context))
        val ids = IntArray(1)
        GL.glGenTextures(1, ids, 0)
        textureId = ids[0]
        GL.glActiveTexture(GL.GL_TEXTURE0)
        GL.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId)
        GL.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GL.GL_TEXTURE_MIN_FILTER,GL.GL_LINEAR)
        GL.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GL.GL_TEXTURE_MAG_FILTER,GL.GL_LINEAR)
        GL.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GL.GL_TEXTURE_WRAP_S,GL.GL_CLAMP_TO_EDGE)
        GL.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES,GL.GL_TEXTURE_WRAP_T,GL.GL_CLAMP_TO_EDGE)
        program = createProgram()
        texture = SurfaceTexture(textureId)
        surface = Surface(texture)
        texture.setOnFrameAvailableListener({ renderFrame() }, handler)
    }

    private fun renderFrame() {
        // Consuma también frames descartados para mantener al decodificador al día.
        if (runCatching { texture.updateTexImage() }.isFailure) return
        val now = SystemClock.elapsedRealtime()
        if (now - latestFrame < 83L) return
        texture.getTransformMatrix(matrix)
        GL.glViewport(0,0,FRAME_WIDTH,FRAME_HEIGHT)
        GL.glUseProgram(program)
        val pos = GL.glGetAttribLocation(program,"pos")
        val uv = GL.glGetAttribLocation(program,"uv")
        geometry.position(0)
        GL.glVertexAttribPointer(pos,2,GL.GL_FLOAT,false,16,geometry)
        geometry.position(2)
        GL.glVertexAttribPointer(uv,2,GL.GL_FLOAT,false,16,geometry)
        GL.glEnableVertexAttribArray(pos)
        GL.glEnableVertexAttribArray(uv)
        GL.glUniformMatrix4fv(GL.glGetUniformLocation(program,"transform"),1,false,matrix,0)
        GL.glUniform1i(GL.glGetUniformLocation(program,"image"),0)
        GL.glDrawArrays(GL.GL_TRIANGLE_STRIP,0,4)
        rgba.rewind()
        GL.glReadPixels(0,0,FRAME_WIDTH,FRAME_HEIGHT,GL.GL_RGBA,GL.GL_UNSIGNED_BYTE,rgba)
        if (GL.glGetError() != GL.GL_NO_ERROR) return
        rgba.rewind()
        val bitmap = Bitmap.createBitmap(FRAME_WIDTH,FRAME_HEIGHT,Bitmap.Config.ARGB_8888)
        bitmap.copyPixelsFromBuffer(rgba)
        latestFrame = now
        if (frames.trySend(bitmap).isFailure) bitmap.recycle()
    }

    private fun createProgram(): Int {
        fun shader(type: Int, source: String): Int = GL.glCreateShader(type).also { id ->
            GL.glShaderSource(id,source)
            GL.glCompileShader(id)
            val result = IntArray(1)
            GL.glGetShaderiv(id,GL.GL_COMPILE_STATUS,result,0)
            check(result[0] == GL.GL_TRUE) { "No se pudo compilar el shader de RTSP" }
        }
        val vs = shader(GL.GL_VERTEX_SHADER,
            "attribute vec2 pos; attribute vec2 uv; uniform mat4 transform; varying vec2 coord;" +
                "void main(){gl_Position=vec4(pos,0.,1.);coord=(transform*vec4(uv,0.,1.)).xy;}")
        val fs = shader(GL.GL_FRAGMENT_SHADER,
            "#extension GL_OES_EGL_image_external : require\nprecision mediump float;" +
                "uniform samplerExternalOES image;varying vec2 coord;void main(){gl_FragColor=texture2D(image,coord);}")
        val programId = GL.glCreateProgram()
        GL.glAttachShader(programId,vs)
        GL.glAttachShader(programId,fs)
        GL.glLinkProgram(programId)
        val result = IntArray(1)
        GL.glGetProgramiv(programId,GL.GL_LINK_STATUS,result,0)
        GL.glDeleteShader(vs)
        GL.glDeleteShader(fs)
        check(result[0] == GL.GL_TRUE) { "No se pudo enlazar el shader de RTSP" }
        return programId
    }

    override fun close() {
        texture.setOnFrameAvailableListener(null)
        surface.release()
        texture.release()
        GL.glDeleteProgram(program)
        GL.glDeleteTextures(1,intArrayOf(textureId),0)
        EGL14.eglMakeCurrent(display,EGL14.EGL_NO_SURFACE,EGL14.EGL_NO_SURFACE,EGL14.EGL_NO_CONTEXT)
        EGL14.eglDestroySurface(display,pbuffer)
        EGL14.eglDestroyContext(display,context)
        EGL14.eglTerminate(display)
        EGL14.eglReleaseThread()
    }
}
