package ve.movicaracas.unc.edge

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.util.Locale
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class EdgeActivity : Activity() {
    private val config by lazy { getSharedPreferences("unc-edge-config", MODE_PRIVATE) }
    private val assignedUnit by lazy {
        requireNotNull(intent.getStringExtra(UNIT_EXTRA)?.takeIf(UNIT_ID_PATTERN::matches))
    }
    private val bindings by lazy { CameraBindingStore(this,assignedUnit) }
    private val calibration by lazy { UnitCalibration(this,assignedUnit) }
    private val sync by lazy { SyncSettings(this) }
    private var ui: CoroutineScope? = null
    private var dialog: AlertDialog? = null
    private var bound: CameraBinding? = null
    private var fullscreen = false
    private var openLinkOnStart = false
    private lateinit var calibrate: Button
    private lateinit var invert: Button
    private lateinit var warning: TextView
    private lateinit var preview: OverlayCanvas
    private lateinit var statusLabel: TextView
    private lateinit var occupancy: TextView
    private lateinit var viewCamera: Button
    private lateinit var cameraLabel: TextView
    private lateinit var unitLabel: TextView
    private lateinit var sidePanel: ScrollView
    private lateinit var expand: Button
    private lateinit var connect: Button
    private lateinit var admin: Button
    private lateinit var start: Button
    private lateinit var stop: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (intent.getStringExtra(UNIT_EXTRA)?.let(UNIT_ID_PATTERN::matches) != true) {
            finish()
            return
        }
        openLinkOnStart = savedInstanceState == null && intent.getBooleanExtra(LINK_EXTRA,false)
        WindowCompat.setDecorFitsSystemWindows(window,false)
        val outer = column()
        ViewCompat.setOnApplyWindowInsetsListener(outer) { view, insets ->
            val edges = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            view.setPadding(edges.left+dp(12),edges.top+dp(8),edges.right+dp(12),edges.bottom+dp(8))
            insets
        }
        setContentView(outer)
        val header = LinearLayout(this)
        unitLabel = TextView(this).apply { textSize = 22f; text = "Cámara de " + assignedUnit }
        header.addView(unitLabel,LinearLayout.LayoutParams(0,-2,1f))
        expand = button("Pantalla completa") { fullScreen(!fullscreen) }
        header.addView(expand)
        header.addView(button("Volver a cabina") { finish() })
        outer.addView(header)
        val panels = LinearLayout(this)
        outer.addView(panels,LinearLayout.LayoutParams(-1,0,1f))
        val feed = column()
        panels.addView(feed,LinearLayout.LayoutParams(0,-1,7f))
        statusLabel = TextView(this).apply { textSize = 16f }
        feed.addView(statusLabel)
        preview = OverlayCanvas(this).apply { onCommit = ::saveLine }
        feed.addView(preview,LinearLayout.LayoutParams(-1,0,1f))
        val buttons = LinearLayout(this)
        warning = TextView(this).apply {
            text = "Desactiva el seguimiento automático y la patrulla PTZ antes de calibrar."
            visibility = View.GONE
        }
        invert = button("Invertir IN/OUT") {
            val line = calibration.read()
            saveLine(line.copy(inverted = !line.inverted))
        }.apply { visibility = View.GONE }
        calibrate = Button(this).apply {
            text = "Calibrar línea"
            setOnClickListener {
                preview.calibrating = !preview.calibrating
                text = if (preview.calibrating) "Terminar calibración" else "Calibrar línea"
                invert.visibility = if (preview.calibrating) View.VISIBLE else View.GONE
                warning.visibility = invert.visibility
            }
        }
        buttons.addView(calibrate)
        buttons.addView(invert)
        feed.addView(buttons)
        feed.addView(warning)
        sidePanel = ScrollView(this).apply { setPadding(dp(12),0,0,0) }
        panels.addView(sidePanel,LinearLayout.LayoutParams(0,-1,3f))
        val side = column()
        sidePanel.addView(side)
        occupancy = TextView(this).apply { textSize = 22f }
        cameraLabel = TextView(this)
        viewCamera = button("Ver cámara local") {
            val camera = bound
            if (camera == null) openCamera() else openViewer(camera)
        }
        connect = button("Cambiar cámara",::openCamera)
        start = button("Iniciar conteo",::requestStart)
        stop = button("Finalizar conteo") {
            if (PassengerTrackingService.status.value.busId == assignedUnit) {
                stopService(Intent(this,PassengerTrackingService::class.java))
            }
        }
        admin = button("Acceso interno",::unlockAdmin)
        for (view in listOf(viewCamera,occupancy,cameraLabel,connect,start,stop,admin)) side.addView(view)
        render(PassengerTrackingService.status.value)
    }

    override fun onStart() {
        super.onStart()
        if (isFinishing) return
        ui = MainScope().apply {
            launch {
                try {
                    bindings.observe().collect { linked ->
                        bound = linked
                        render(PassengerTrackingService.status.value)
                        if (openLinkOnStart) {
                            openLinkOnStart = false
                            if (linked == null) openCamera() else if (!PassengerTrackingService.status.value.running) openViewer(linked)
                        }
                    }
                } catch (e: CancellationException) {
                    throw e
                } catch (_: Exception) {
                    bound = null
                    notice("Vuelve a vincular la cámara para guardar un nuevo código.")
                    render(PassengerTrackingService.status.value)
                }
            }
            launch {
                PassengerTrackingService.status.combine(PassengerTrackingService.line) { state,_ -> state }
                    .collect(::render)
            }
        }
    }

    override fun onStop() {
        dialog?.dismiss()
        ui?.cancel()
        ui = null
        super.onStop()
    }

    private fun render(state: EdgeStatus) {
        val busy = state.running && state.busId != assignedUnit
        val ownState = state.takeIf { it.busId == assignedUnit } ?: EdgeStatus()
        val fps = String.format(Locale("es","VE"),"%.1f",ownState.fps)
        statusLabel.text = if (busy) "Otra unidad tiene el conteo activo" else ownState.stream + "  ·  " + fps + " FPS" +
            if (ownState.infrared && ownState.frame != null) "  ·  IR nocturno estimado" else ""
        occupancy.text = "Aforo: " + ownState.occupants + "\nSubidas: " + ownState.boardings + "\nBajadas: " + ownState.alightings
        preview.show(ownState,calibration.read())
        val camera = bound
        cameraLabel.text = if (camera == null) "Sin cámara vinculada" else "LAN · " + camera.address + camera.path
        viewCamera.isEnabled = !state.running
        connect.visibility = if (camera == null) View.GONE else View.VISIBLE
        connect.isEnabled = !state.running
        start.isEnabled = !state.running && camera != null
        stop.isEnabled = ownState.running
        calibrate.isEnabled = !busy
        invert.isEnabled = !busy
        if (busy && preview.calibrating) {
            preview.calibrating = false
            calibrate.text = "Calibrar línea"
            invert.visibility = View.GONE
            warning.visibility = View.GONE
        }
        if (ownState.running) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun fullScreen(enabled: Boolean) {
        fullscreen = enabled
        sidePanel.visibility = if (enabled) View.GONE else View.VISIBLE
        expand.text = if (enabled) "Salir de pantalla completa" else "Pantalla completa"
        WindowCompat.getInsetsController(window,window.decorView).apply {
            if (enabled) hide(WindowInsetsCompat.Type.systemBars())
            else show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun openViewer(camera: CameraBinding) {
        val scope = ui ?: return
        val panel = paddedColumn()
        val status = TextView(this).apply { text = "Conectando por hotspot…" }
        val video = android.widget.ImageView(this).apply {
            scaleType = android.widget.ImageView.ScaleType.FIT_CENTER
            setBackgroundColor(android.graphics.Color.BLACK)
        }
        panel.addView(status)
        panel.addView(video,LinearLayout.LayoutParams(-1,dp(240)))
        val viewer = AlertDialog.Builder(this).setTitle("Video local · " + assignedUnit)
            .setView(panel).setNegativeButton("Cerrar",null).create()
        dialog = viewer
        viewer.show()
        val job = scope.launch {
            val frames = kotlinx.coroutines.channels.Channel<android.graphics.Bitmap>(1,
                kotlinx.coroutines.channels.BufferOverflow.DROP_OLDEST) { it.recycle() }
            val display = launch {
                for (frame in frames) video.setImageBitmap(frame)
            }
            try {
                RtspStreamProcessor(applicationContext).capture(camera,frames,
                    { status.text = it }, { linked -> bindings.save(linked) },
                    { video.setImageDrawable(null); status.text = "Reconectando al video local…" })
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                status.text = "No se pudo abrir el video local. Comprueba el hotspot y RTSP."
            } finally {
                display.cancel()
                frames.cancel()
                video.setImageDrawable(null)
            }
        }
        viewer.setOnDismissListener { job.cancel() }
    }

    private fun openCamera() {
        if (PassengerTrackingService.status.value.running) return
        dialog?.dismiss()
        dialog = CameraLinkDialog(this,assignedUnit,bound) { binding ->
            bound = binding
            render(PassengerTrackingService.status.value)
            openViewer(binding)
        }.show()
    }

    private fun unlockAdmin() {
        val form = paddedColumn()
        val code = input(form,"Código interno",inputType = InputType.TYPE_CLASS_NUMBER)
        val password = input(form,"Contraseña de administración",secret = true)
        val access = AlertDialog.Builder(this).setTitle("Acceso interno").setView(form)
            .setNegativeButton("Cerrar",null).setPositiveButton("Entrar",null).create()
        dialog = access
        access.show()
        val enter = access.getButton(AlertDialog.BUTTON_POSITIVE)
        enter.setOnClickListener {
            val identity = code.text.toString().trim()
            val secret = password.text.toString()
            enter.isEnabled = false
            ui?.launch {
                val valid = withContext(Dispatchers.Default) { EdgeInternalAccess.verify(identity,secret) }
                if (!access.isShowing) return@launch
                enter.isEnabled = true
                password.text.clear()
                if (!valid) {
                    password.error = "Código o contraseña incorrectos"
                    return@launch
                }
                access.dismiss()
                showAdmin()
            }
        }
    }

    private fun showAdmin() {
        val form = paddedColumn()
        form.addView(button("Conectar cámara",::openCamera).apply {
            isEnabled = !PassengerTrackingService.status.value.running
        })
        val threshold = input(form,"Umbral IR (0,25 a 0,55)",night().toString())
        val endpoint = input(form,"Endpoint HTTPS de telemetría",sync.urlText())
        val token = input(form,"Token HTTPS",secret = true)
        val scroll = ScrollView(this).apply { addView(form) }
        val settings = AlertDialog.Builder(this).setTitle("Administración interna").setView(scroll)
            .setNegativeButton("Cerrar",null).setPositiveButton("Guardar",null).create()
        dialog = settings
        settings.show()
        settings.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
            val ir = threshold.text.toString().replace(',','.').toFloatOrNull()
            if (ir == null || ir !in 0.25f..0.55f) {
                notice("Revisa el umbral IR.")
                return@setOnClickListener
            }
            try {
                sync.save(endpoint.text.toString().trim(),token.text.toString())
            } catch (_: Exception) {
                notice("Revisa la URL HTTPS y el token.")
                return@setOnClickListener
            }
            config.edit().putFloat("night",ir).apply()
            if (PassengerTrackingService.status.value.running) notice("El umbral se aplicará al iniciar el siguiente turno.")
            CellularSyncWorker.schedule(this)
            settings.dismiss()
        }
    }

    private fun input(
        parent: LinearLayout, label: String, value: String = "", secret: Boolean = false,
        inputType: Int = InputType.TYPE_CLASS_TEXT
    ): EditText {
        val field = EditText(this).apply {
            this.inputType = inputType or if (secret) InputType.TYPE_TEXT_VARIATION_PASSWORD else 0
            isSingleLine = true
            isSaveEnabled = !secret
            if (secret) importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO
            hint = label
            setText(value)
            id = View.generateViewId()
        }
        parent.addView(TextView(this).apply { text = label; labelFor = field.id })
        parent.addView(field)
        return field
    }

    private fun requestStart() {
        if (bound == null) return
        val permissions = mutableListOf<String>()
        if (ContextCompat.checkSelfPermission(this,Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            permissions += Manifest.permission.ACCESS_COARSE_LOCATION
            permissions += Manifest.permission.ACCESS_FINE_LOCATION
        }
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this,Manifest.permission.POST_NOTIFICATIONS)
            != PackageManager.PERMISSION_GRANTED) permissions += Manifest.permission.POST_NOTIFICATIONS
        if (permissions.isEmpty()) startNow() else requestPermissions(permissions.toTypedArray(),51)
    }

    @Deprecated("Flujo de permisos de Activity")
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode,permissions,grantResults)
        if (requestCode == 51 && !isFinishing) startNow()
    }

    private fun startNow() {
        if (bound == null) return
        try {
            PassengerTrackingService.start(this,assignedUnit,night())
        } catch (_: Exception) {
            notice("Comprueba los permisos del servicio de conteo.")
        }
    }

    private fun saveLine(line: CountLine) {
        calibration.save(line)
        val current = PassengerTrackingService.status.value
        if (current.busId == assignedUnit) PassengerTrackingService.line.value = line
        preview.show(current.takeIf { it.busId == assignedUnit } ?: EdgeStatus(),line)
    }

    companion object {
        internal const val UNIT_EXTRA = "movicaracas.camera.unit"
        internal const val LINK_EXTRA = "movicaracas.camera.link"
    }

    private fun night() = config.getFloat("night",.38f)
    private fun button(label: String, action: () -> Unit) = Button(this).apply {
        text = label
        setOnClickListener { action() }
    }
    private fun column() = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    private fun paddedColumn() = column().apply { setPadding(dp(20),0,dp(20),dp(8)) }
    private fun notice(text: String) = Toast.makeText(this,text,Toast.LENGTH_LONG).show()
    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
}
