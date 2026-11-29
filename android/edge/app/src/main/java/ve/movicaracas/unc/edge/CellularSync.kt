package ve.movicaracas.unc.edge

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.io.IOException
import java.net.URL
import java.security.KeyStore
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.json.JSONArray
import org.json.JSONObject

internal data class SyncTarget(val url: URL, val token: String)

internal class SyncSettings(context: Context) {
    private val prefs = context.getSharedPreferences("unc-edge-sync", Context.MODE_PRIVATE)

    fun urlText(): String = prefs.getString("url", "").orEmpty()

    fun save(endpoint: String, token: String) {
        if (endpoint.isEmpty()) {
            check(prefs.edit().clear().commit())
            return
        }
        val url = parse(endpoint)
        require(token.none { it.isISOControl() })
        val sameTarget = url.toExternalForm() == urlText()
        val storedToken = if (token.isEmpty() && sameTarget) prefs.getString("token", "").orEmpty() else protect(token)
        check(prefs.edit().putString("url",url.toExternalForm()).putString("token",storedToken).commit())
    }

    fun load(): SyncTarget? {
        val text = urlText()
        if (text.isEmpty()) return null
        val stored = prefs.getString("token","").orEmpty()
        return SyncTarget(parse(text), if (stored.isEmpty()) "" else unprotect(stored))
    }

    private fun parse(value: String) = URL(value).also {
        require(it.protocol == "https" && it.host.isNotEmpty() && it.userInfo == null && it.ref == null)
    }

    private fun protect(text: String): String {
        if (text.isEmpty()) return ""
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE,key())
        return Base64.encodeToString(cipher.iv + cipher.doFinal(text.toByteArray()),Base64.NO_WRAP)
    }

    private fun unprotect(text: String): String {
        val bytes = Base64.decode(text,Base64.NO_WRAP)
        require(bytes.size > 12)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE,key(),GCMParameterSpec(128,bytes.copyOfRange(0,12)))
        return cipher.doFinal(bytes.copyOfRange(12,bytes.size)).toString(Charsets.UTF_8)
    }

    @Synchronized
    private fun key(): SecretKey {
        val alias = "movicaracas-edge-sync-v1"
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias,null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }
}

class CellularSyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result = syncLock.withLock { upload() }

    private suspend fun upload(): Result = withContext(Dispatchers.IO) {
        val target = runCatching { SyncSettings(applicationContext).load() }.getOrElse { return@withContext Result.failure() }
            ?: return@withContext Result.success()
        val cellular = network ?: return@withContext Result.retry()
        val manager = applicationContext.getSystemService(ConnectivityManager::class.java)
        val caps = manager.getNetworkCapabilities(cellular)
        if (caps?.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) != true ||
            !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)) return@withContext Result.retry()

        val dao = EdgeStore.get(applicationContext).events()
        when (drainPassengerQueue(dao) { body ->
            val connection = cellular.openConnection(target.url) as HttpsURLConnection
            try {
                connection.instanceFollowRedirects = false
                connection.connectTimeout = 8_000
                connection.readTimeout = 8_000
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type","application/json")
                if (target.token.isNotEmpty()) connection.setRequestProperty("Authorization","Bearer " + target.token)
                connection.setFixedLengthStreamingMode(body.size)
                connection.outputStream.use { it.write(body) }
                connection.responseCode
            } finally { connection.disconnect() }
        }) {
            QueueDelivery.SENT -> Result.success()
            QueueDelivery.RETRY -> Result.retry()
            QueueDelivery.REJECTED -> Result.failure()
        }
    }

    companion object {
        private val syncLock = Mutex()
        private val constraints = Constraints.Builder().setRequiredNetworkRequest(
            NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_CELLULAR)
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(),
            androidx.work.NetworkType.CONNECTED
        ).build()

        fun schedule(context: Context) {
            val manager = WorkManager.getInstance(context)
            manager.enqueueUniqueWork("unc-cellular-now",ExistingWorkPolicy.KEEP,
                OneTimeWorkRequestBuilder<CellularSyncWorker>().setConstraints(constraints)
                    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL,10,TimeUnit.SECONDS).build())
            manager.enqueueUniquePeriodicWork("unc-cellular-recovery",ExistingPeriodicWorkPolicy.KEEP,
                PeriodicWorkRequestBuilder<CellularSyncWorker>(15,TimeUnit.MINUTES).setConstraints(constraints)
                    .setBackoffCriteria(BackoffPolicy.EXPONENTIAL,10,TimeUnit.SECONDS).build())
        }
    }
}


internal enum class QueueDelivery { SENT, RETRY, REJECTED }

internal suspend fun drainPassengerQueue(
    dao: PassengerEventDao, post: suspend (ByteArray) -> Int
): QueueDelivery {
    repeat(8) {
        val events = dao.unconfirmed(50)
        if (events.isEmpty()) return QueueDelivery.SENT
        val body = JSONObject().put("events", JSONArray().apply {
            for (event in events) put(JSONObject()
                .put("id",event.id).put("busId",event.busId).put("direction",event.direction)
                .put("currentOccupancy",event.currentOccupancy).put("timestamp",event.timestamp)
                .put("latitude",event.latitude ?: JSONObject.NULL).put("longitude",event.longitude ?: JSONObject.NULL)
                .put("synced",event.synced))
        }).toString().toByteArray(Charsets.UTF_8)
        val response = try {
            post(body)
        } catch (_: IOException) {
            return QueueDelivery.RETRY
        }
        when {
            response in 200..299 -> dao.confirm(events.map { it.id })
            response == 408 || response == 429 || response >= 500 -> return QueueDelivery.RETRY
            else -> return QueueDelivery.REJECTED
        }
    }
    return if (dao.unconfirmed(1).isEmpty()) QueueDelivery.SENT else QueueDelivery.RETRY
}
