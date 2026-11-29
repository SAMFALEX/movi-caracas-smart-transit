package ve.movicaracas.unc.edge

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import org.json.JSONObject

internal data class CameraBinding(
    val address: String,
    val verificationCode: String,
    val path: String,
    val mac: String? = null,
    val vendor: Boolean = false
) {
    override fun toString() = "CameraBinding(address=$address, path=$path)"
}

// La configuración completa está cifrada, incluida la credencial RTSP.
private val Context.cameraStore by preferencesDataStore("unc_linked_camera")

internal val UNIT_ID_PATTERN = Regex("[A-Za-z0-9_-]{1,40}")

internal class CameraBindingStore(context: Context, unitId: String) {
    private val store = context.applicationContext.cameraStore
    private val bindingKey = cameraBindingKey(unitId)
    private val legacyOwner = context.getSharedPreferences("unc-edge-config",Context.MODE_PRIVATE)
        .getString("bus","UNC-01")
    private val useLegacy = unitId == legacyOwner

    fun observe() = store.data.map { values ->
        (values[bindingKey] ?: values[LEGACY_BINDING]?.takeIf { useLegacy })?.let(::decode)
    }

    suspend fun load() = observe().first()

    suspend fun save(binding: CameraBinding) {
        val text = JSONObject().put("ip",binding.address).put("code",binding.verificationCode)
            .put("path",binding.path).put("mac",binding.mac ?: "").put("vendor",binding.vendor).toString()
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        val value = Base64.encodeToString(cipher.iv + cipher.doFinal(text.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
        store.edit {
            it[bindingKey] = value
            if (useLegacy) it.remove(LEGACY_BINDING)
        }
    }

    suspend fun clear() {
        store.edit {
            it.remove(bindingKey)
            if (useLegacy) it.remove(LEGACY_BINDING)
        }
    }

    private fun decode(encoded: String): CameraBinding {
        val bytes = Base64.decode(encoded, Base64.NO_WRAP)
        require(bytes.size > 28)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE,key(),GCMParameterSpec(128,bytes.copyOfRange(0,12)))
        val json = JSONObject(cipher.doFinal(bytes.copyOfRange(12,bytes.size)).toString(Charsets.UTF_8))
        return CameraBinding(json.getString("ip"),json.getString("code"),json.getString("path"),
            json.optString("mac").ifBlank { null },json.optBoolean("vendor"))
    }

    companion object {
        private val LEGACY_BINDING = stringPreferencesKey("encrypted")
        internal fun cameraBindingKey(unitId: String) = stringPreferencesKey("encrypted_" + unitId.also {
            require(UNIT_ID_PATTERN.matches(it))
        })
        @Synchronized private fun key(): SecretKey {
            val alias = "movicaracas-ezviz-v1"
            val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
            (keyStore.getKey(alias,null) as? SecretKey)?.let { return it }
            return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply {
                init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
            }.generateKey()
        }
    }
}
