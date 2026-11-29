package ve.movicaracas.unc.edge

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.os.Build
import android.util.Base64
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.ValueCallback
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.conflate
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

internal sealed interface PilotCommand {
    data class Cabin(val unit: String, val active: Boolean, val showPreview: Boolean) : PilotCommand
    data class OpenCamera(val unit: String, val link: Boolean) : PilotCommand
    data object LeaveCabin : PilotCommand

    companion object {
        fun parse(raw: String?): PilotCommand? {
            if (raw.isNullOrEmpty() || raw.length > 512) return null
            val json = runCatching { JSONObject(raw) }.getOrNull() ?: return null
            val action = json.optString("action")
            if (action == "leaveCabin") return LeaveCabin
            val unit = json.optString("unit")
            if (!UNIT_ID_PATTERN.matches(unit)) return null
            return when (action) {
                "cabin" -> Cabin(unit,json.optBoolean("active"),json.optBoolean("preview"))
                "camera" -> OpenCamera(unit,json.optBoolean("link"))
                else -> null
            }
        }
    }
}

class PilotActivity : Activity() {
    private lateinit var web: WebView
    private val scope = MainScope()
    private var cameraFeed: Job? = null
    private var cabin: PilotCommand.Cabin? = null
    private var reply: JavaScriptReplyProxy? = null
    private var resumed = false
    private var viewerOpening = false
    private var locationPermission: Pair<String,GeolocationPermissions.Callback>? = null
    private var cameraPermission: PermissionRequest? = null
    private var filePicker: ValueCallback<Array<Uri>>? = null
    private var backCallback: OnBackInvokedCallback? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window,false)
        val assets = WebViewAssetLoader.Builder()
            .addPathHandler(PILOT_PATH) { path ->
                WebViewAssetLoader.AssetsPathHandler(this).handle("pilot/" + path)
            }.build()
        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.setGeolocationEnabled(true)
            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                    val url = request.url
                    if (!isAssetOrigin(url)) return null
                    val asset = if (url.path.orEmpty().startsWith(PILOT_PATH)) assets.shouldInterceptRequest(url) else null
                    if (asset == null) return WebResourceResponse("text/plain","utf-8",404,"Not Found",
                        emptyMap(),ByteArrayInputStream(ByteArray(0)))
                    if (request.isForMainFrame) asset.responseHeaders =
                        asset.responseHeaders.orEmpty() + ("Content-Security-Policy" to CSP)
                    return asset
                }

                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val url = request.url
                    if (isAssetOrigin(url) && url.path == PILOT_PATH + "index.html" && request.isForMainFrame) return false
                    if (request.isForMainFrame && request.hasGesture() && url.scheme == "https" && !isAssetOrigin(url)) {
                        try { startActivity(Intent(Intent.ACTION_VIEW,url)) } catch (_: ActivityNotFoundException) {}
                    }
                    return true
                }

                override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
                    clearCabin()
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    if (!isAssetOrigin(request.origin) || PermissionRequest.RESOURCE_VIDEO_CAPTURE !in request.resources) {
                        request.deny()
                        return
                    }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                    } else if (cameraPermission == null) {
                        cameraPermission = request
                        requestPermissions(arrayOf(Manifest.permission.CAMERA),CAMERA_REQUEST)
                    } else {
                        request.deny()
                    }
                }

                override fun onPermissionRequestCanceled(request: PermissionRequest) {
                    if (cameraPermission === request) cameraPermission = null
                }

                override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                    if (!isAssetOrigin(Uri.parse(origin))) {
                        callback.invoke(origin,false,false)
                    } else if (hasLocation()) {
                        callback.invoke(origin,true,false)
                    } else {
                        locationPermission?.let { (old, pending) -> pending.invoke(old,false,false) }
                        locationPermission = origin to callback
                        requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION,
                            Manifest.permission.ACCESS_COARSE_LOCATION),LOCATION_REQUEST)
                    }
                }

                override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                    filePicker?.onReceiveValue(null)
                    filePicker = callback
                    return try {
                        startActivityForResult(params.createIntent(),FILE_REQUEST)
                        true
                    } catch (_: ActivityNotFoundException) {
                        filePicker = null
                        false
                    }
                }
            }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web,"MoviCamera",setOf(ORIGIN)) { _,message,origin,mainFrame,response ->
                if (mainFrame && isAssetOrigin(origin)) receive(PilotCommand.parse(message.data),response)
            }
        }
        ViewCompat.setOnApplyWindowInsetsListener(web) { view,insets ->
            val edges = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(edges.left,edges.top,edges.right,edges.bottom)
            insets
        }
        setContentView(web)
        if (Build.VERSION.SDK_INT >= 33) {
            val callback = OnBackInvokedCallback(::navigateBack)
            backCallback = callback
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT,callback)
        }
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(ORIGIN + PILOT_PATH + "index.html")
    }

    private fun receive(command: PilotCommand?, response: JavaScriptReplyProxy) {
        when (command) {
            is PilotCommand.Cabin -> {
                if (cabin != command || reply != response) {
                    cabin = command
                    reply = response
                    refreshCameraFeed()
                }
                if (requestedOrientation != ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE)
                    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                if (command.active) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
            PilotCommand.LeaveCabin -> clearCabin()
            is PilotCommand.OpenCamera -> {
                if (!resumed || viewerOpening || cabin?.unit != command.unit) return
                viewerOpening = true
                startActivity(Intent(this,EdgeActivity::class.java)
                    .putExtra(EdgeActivity.UNIT_EXTRA,command.unit).putExtra(EdgeActivity.LINK_EXTRA,command.link))
            }
            null -> Unit
        }
    }

    private fun refreshCameraFeed() {
        cameraFeed?.cancel()
        val current = cabin ?: return
        val target = reply ?: return
        if (!resumed) return
        cameraFeed = scope.launch {
            val linked = CameraBindingStore(this@PilotActivity,current.unit).observe().map { it != null }
                .catch { error -> if (error is CancellationException) throw error; emit(false) }.distinctUntilChanged()
            linked.combine(PassengerTrackingService.status) { paired,state -> paired to state }
                .conflate().collect { (paired,state) ->
                    val own = state.takeIf { it.busId == current.unit }
                    val picture = if (current.showPreview) own?.frame?.let { bitmap ->
                        withContext(Dispatchers.Default) { thumbnail(bitmap) }
                    } else null
                    if (cabin == current && resumed && reply == target) {
                        target.postMessage(JSONObject().put("unit",current.unit).put("linked",paired)
                            .put("busy",state.running && own == null).put("running",own?.running == true)
                            .put("stream", own?.stream ?: "").put("occupants", own?.occupants ?: JSONObject.NULL)
                            .put("up",own?.boardings ?: JSONObject.NULL).put("down",own?.alightings ?: JSONObject.NULL)
                            .put("ir",own?.infrared == true).put("frame",picture ?: JSONObject.NULL).toString())
                    }
                    delay(500)
                }
        }
    }

    private fun thumbnail(source: Bitmap): String {
        val small = Bitmap.createScaledBitmap(source,320,180,true)
        return try {
            val buffer = ByteArrayOutputStream()
            small.compress(Bitmap.CompressFormat.JPEG,65,buffer)
            Base64.encodeToString(buffer.toByteArray(),Base64.NO_WRAP)
        } finally {
            if (small !== source) small.recycle()
        }
    }

    private fun clearCabin() {
        cameraFeed?.cancel()
        cabin = null
        reply = null
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        if (requestedOrientation == ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE)
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }

    private fun hasLocation() = ContextCompat.checkSelfPermission(this,Manifest.permission.ACCESS_COARSE_LOCATION) ==
        PackageManager.PERMISSION_GRANTED

    @Deprecated("Flujo de permisos de Activity")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode,permissions,grantResults)
        if (requestCode == CAMERA_REQUEST) {
            cameraPermission?.let { request ->
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED)
                    request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
                else request.deny()
            }
            cameraPermission = null
        }
        if (requestCode == LOCATION_REQUEST) {
            locationPermission?.let { (origin, callback) -> callback.invoke(origin,hasLocation(),false) }
            locationPermission = null
        }
    }

    @Deprecated("Flujo de selección de archivos de Activity")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode,resultCode,data)
        if (requestCode == FILE_REQUEST) {
            filePicker?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode,data))
            filePicker = null
        }
    }

    override fun onResume() {
        super.onResume()
        resumed = true
        viewerOpening = false
        refreshCameraFeed()
    }

    override fun onPause() {
        resumed = false
        cameraFeed?.cancel()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    @Deprecated("Navegación para Android 9 a 12")
    override fun onBackPressed() = navigateBack()

    private fun navigateBack() {
        web.evaluateJavascript(
            """(() => {
              const close = document.querySelector('.modal button[aria-label="Cerrar"]');
              if (close) { close.click(); return true; }
              if (location.hash) { history.replaceState(null,'',location.pathname);
                window.dispatchEvent(new Event('hashchange')); return true; }
              return false;
            })()"""
        ) { handled ->
            if (handled != "true") {
                if (web.canGoBack()) web.goBack() else finish()
            }
        }
    }

    override fun onDestroy() {
        if (Build.VERSION.SDK_INT >= 33) {
            backCallback?.let(onBackInvokedDispatcher::unregisterOnBackInvokedCallback)
        }
        scope.cancel()
        filePicker?.onReceiveValue(null)
        locationPermission?.let { (origin,callback) -> callback.invoke(origin,false,false) }
        cameraPermission?.deny()
        cameraPermission = null
        web.destroy()
        super.onDestroy()
    }

    companion object {
        private const val ORIGIN = "https://appassets.androidplatform.net"
        private const val PILOT_PATH = "/app/"
        private const val FILE_REQUEST = 1
        private const val CAMERA_REQUEST = 3
        private const val LOCATION_REQUEST = 2
        private const val CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
            "media-src 'self' blob:; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https:; frame-src 'none'; " +
            "object-src 'none'; base-uri 'none'; form-action 'none'"

        private fun isAssetOrigin(url: Uri) = url.scheme == "https" && url.host == "appassets.androidplatform.net" &&
            url.port in listOf(-1,443) && url.userInfo == null
    }
}
