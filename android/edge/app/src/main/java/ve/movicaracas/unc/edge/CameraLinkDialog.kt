package ve.movicaracas.unc.edge

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.text.method.PasswordTransformationMethod
import android.view.inputmethod.InputMethodManager
import android.widget.Toast
import android.text.InputType
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.Locale
import androidx.core.widget.doAfterTextChanged
import kotlinx.coroutines.Job
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

internal class CameraLinkDialog(
    private val activity: Activity,
    private val unitId: String,
    private val current: CameraBinding?,
    private val onLinked: (CameraBinding) -> Unit
) {
    fun show(): AlertDialog {
        val discovery = CameraDiscoveryManager(activity.applicationContext)
        val store = CameraBindingStore(activity.applicationContext,unitId)
        val scope = MainScope()
        var selected: CameraEndpoint? = null
        var initialSearch: Job? = null
        val rows = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            val pad = (resources.displayMetrics.density * 16).toInt()
            setPadding(pad,pad,pad,pad)
        }
        val scroll = ScrollView(activity).apply { addView(rows) }
        val guide = TextView(activity).apply {
            text = "Conecta la EZVIZ al hotspot de la tablet y habilita RTSP local."
        }
        val results = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        val address = EditText(activity).apply {
            hint = "IP privada de la cámara"
            isSingleLine = true
            inputType = InputType.TYPE_CLASS_PHONE
            visibility = View.GONE
            setText(current?.address.orEmpty())
        }
        val code = EditText(activity).apply {
            hint = if (current == null) "Código EZVIZ de seis letras" else "Código EZVIZ (vacío para conservarlo)"
            isSingleLine = true
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            transformationMethod = PasswordTransformationMethod.getInstance()
            isSaveEnabled = false
            importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO
        }
        val message = TextView(activity).apply {
            val pad = rows.paddingLeft
            setPadding(pad,pad,pad,0)
            text = "Escribe el código de la cámara para abrir el video local."
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        val manual = Button(activity).apply {
            text = "Introducir IP manualmente"
            setOnClickListener {
                initialSearch?.cancel()
                val enabled = address.visibility != View.VISIBLE
                address.visibility = if (enabled) View.VISIBLE else View.GONE
                text = if (enabled) "Usar búsqueda automática" else "Introducir IP manualmente"
                selected = null
                results.removeAllViews()
                message.text = if (enabled) "Escribe la IP asignada a la cámara y su código."
                    else "Escribe el código de la cámara para abrir el video local."
            }
        }
        for (view in listOf(guide,code,results,manual,address)) rows.addView(view)
        val content = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            addView(message)
            addView(scroll, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
            ))
        }
        val dialog = AlertDialog.Builder(activity).setTitle("Conectar cámara · " + unitId).setView(content)
            .setNegativeButton("Cerrar",null).setPositiveButton("Conectar y ver",null).create()
        dialog.setOnDismissListener { code.text.clear(); scope.cancel() }
        dialog.show()
        val connect = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
        fun hideKeyboard() {
            val input = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            input.hideSoftInputFromWindow(content.windowToken,0)
        }
        fun working(active: Boolean) {
            manual.isEnabled = !active
            connect.isEnabled = !active
            address.isEnabled = !active
            code.isEnabled = !active
            for (i in 0 until results.childCount) results.getChildAt(i).isEnabled = !active
        }
        fun showCandidates(candidates: List<CameraEndpoint>) {
            results.removeAllViews()
            for (camera in candidates) results.addView(Button(activity).apply {
                text = (if (camera.vendor) "EZVIZ/Hikvision · " else "RTSP · ") + camera.address
                setOnClickListener {
                    selected = camera
                    results.removeAllViews()
                    message.text = "Cámara seleccionada. Escribe el código para conectar."
                    if (code.text.toString().trim().matches(Regex("[a-zA-Z]{6}"))) connect.performClick()
                }
            })
        }

        suspend fun findEndpoint(host: String?): CameraEndpoint? {
            if (host != null) {
                message.text = "Comprobando la IP de la cámara…"
                return discovery.resolve(host).also {
                    if (it == null) message.text = "Esa IP no pertenece a la red local de la tablet."
                }
            }
            selected?.let { return it }
            message.text = "Buscando la cámara en el hotspot…"
            val candidates = discovery.scan()
            val camera = candidates.singleOrNull()
            if (camera != null && (camera.vendor || (camera.mac != null && camera.mac == current?.mac))) {
                return camera
            }
            showCandidates(candidates)
            message.text = when {
                candidates.isEmpty() -> "No se encontró una cámara con RTSP activo. Revisa el hotspot y RTSP local o usa la IP manual."
                camera != null -> "Confirma que el equipo encontrado es tu cámara."
                else -> "Se encontraron varias cámaras. Selecciona la de esta unidad."
            }
            return null
        }

        connect.setOnClickListener {
            initialSearch?.cancel()
            hideKeyboard()
            scope.launch {
                val host = address.text.toString().trim().takeIf { address.visibility == View.VISIBLE }
                val enteredCode = code.text.toString().trim().uppercase(Locale.ROOT)
                if (!enteredCode.matches(Regex("[A-Z]{6}")) && !(enteredCode.isEmpty() && current != null)) {
                    message.text = "Escribe las seis letras del código impreso en la cámara."
                    return@launch
                }
                working(true)
                try {
                    val endpoint = findEndpoint(host) ?: return@launch
                    val saved = current?.takeIf {
                        if (it.mac != null) it.mac == endpoint.mac else it.address == endpoint.address
                    }
                    val secret = enteredCode.ifEmpty { saved?.verificationCode.orEmpty() }
                    if (secret.isEmpty()) {
                        message.text = "Escribe el código EZVIZ de la cámara seleccionada."
                        return@launch
                    }
                    message.text = "Comprobando el puerto RTSP 554…"
                    if (!discovery.canReachRtsp(endpoint)) {
                        message.text = "La cámara no responde en el puerto 554. Verifica su IP, su conexión al hotspot y que RTSP esté habilitado."
                        return@launch
                    }
                    message.text = "Esperando video RTSP… Esto puede tardar hasta 25 segundos."
                    val path = withTimeoutOrNull(25_000L) {
                        RtspStreamProcessor(activity.applicationContext).test(endpoint,secret)
                    }
                    if (path == null) {
                        message.text = "El puerto RTSP responde, pero no llegó video. Revisa el código de la cámara y el perfil H.264."
                        return@launch
                    }
                    message.text = "Video recibido. Guardando la cámara…"
                    val observedMac = discovery.resolve(endpoint.address)?.mac
                    val binding = CameraBinding(endpoint.address,secret,path,observedMac ?: endpoint.mac ?: saved?.mac,
                        endpoint.vendor || saved?.vendor == true)
                    store.save(binding)
                    onLinked(binding)
                    Toast.makeText(activity,"Cámara conectada y guardada",Toast.LENGTH_SHORT).show()
                    dialog.dismiss()
                } catch (e: CancellationException) {
                    throw e
                } catch (_: Exception) {
                    message.text = "No se pudo probar o guardar la cámara."
                } finally { working(false) }
            }
        }
        fun connectWhenReady() {
            if (dialog.isShowing && selected != null && connect.isEnabled && address.visibility != View.VISIBLE &&
                code.text.toString().trim().matches(Regex("[a-zA-Z]{6}"))) connect.performClick()
        }
        code.doAfterTextChanged { connectWhenReady() }
        initialSearch = scope.launch {
            try {
                val discovered = findEndpoint(null) ?: return@launch
                selected = discovered
                message.text = "Cámara encontrada. Escribe las seis letras para ver el video."
                connectWhenReady()
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                message.text = "La búsqueda no pudo completarse. Puedes reintentar con Conectar y ver."
            }
        }
        return dialog
    }
}
