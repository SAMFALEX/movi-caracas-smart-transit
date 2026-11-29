package ve.movicaracas.unc.edge

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

internal data class EdgeStatus(
    val busId: String? = null,
    val running: Boolean = false,
    val stream: String = "En espera",
    val occupants: Int = 0,
    val infrared: Boolean = false,
    val frame: Bitmap? = null,
    val people: List<TrackedPerson> = emptyList(),
    val fps: Float = 0f,
    val boardings: Int = 0,
    val alightings: Int = 0
)

class PassengerTrackingService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var captureJob: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var locationManager: LocationManager? = null
    @Volatile private var position: Location? = null
    private val gpsListener = LocationListener { newPosition ->
        val previous = position
        if (previous == null || newPosition.elapsedRealtimeNanos >= previous.elapsedRealtimeNanos) position = newPosition
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (captureJob?.isActive == true) return START_NOT_STICKY
        val busId = intent?.getStringExtra(BUS).orEmpty()
        if (!UNIT_ID_PATTERN.matches(busId)) {
            stopSelf()
            return START_NOT_STICKY
        }
        val nightThreshold = (intent?.getFloatExtra(NIGHT,.38f) ?: .38f).coerceIn(.25f,.55f)
        val gpsAllowed = allowLocation()
        val type = ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE or if (gpsAllowed)
            ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0
        line.value = UnitCalibration(this,busId).read()
        status.value = EdgeStatus(busId = busId, running = true, stream = "Preparando conteo local")
        try {
            notificationManager().createNotificationChannel(
                NotificationChannel(CHANNEL,"Conteo UNC",NotificationManager.IMPORTANCE_LOW)
            )
            ServiceCompat.startForeground(this,NOTIFICATION,notification(),type)
        } catch (_: SecurityException) {
            status.update { it.copy(stream = "Permisos del servicio no disponibles") }
            stopSelf()
            return START_NOT_STICKY
        }
        val manager = getSystemService(PowerManager::class.java)
        wakeLock = manager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"MoviUNC:EdgeTracking").apply {
            setReferenceCounted(false)
            acquire(12 * 60 * 60 * 1000L)
        }
        if (gpsAllowed) startGps()
        CellularSyncWorker.schedule(this)
        captureJob = scope.launch {
            try {
                val store = CameraBindingStore(applicationContext,busId)
                val binding = store.load()
                if (binding == null) {
                    status.update { it.copy(stream = "No se pudo iniciar: conecta una cámara primero") }
                    stopSelf()
                } else {
                    runTracking(busId, binding, store, nightThreshold)
                }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                status.update { it.copy(stream = "No se pudo iniciar o mantener el conteo local") }
                stopSelf()
            }
        }
        return START_NOT_STICKY
    }

    private suspend fun runTracking(
        busId: String, binding: CameraBinding, store: CameraBindingStore, nightThreshold: Float
    ) {
        val dao = EdgeStore.get(applicationContext).events()
        val aboard = dao.lastOccupancy(busId) ?: 0
        status.update { it.copy(occupants = aboard) }
        notificationManager().notify(NOTIFICATION,notification())
        val generation = AtomicInteger()
        val frames = Channel<Bitmap>(1,BufferOverflow.DROP_OLDEST) { bitmap -> bitmap.recycle() }
        val aiThread = Executors.newSingleThreadExecutor { work -> Thread(work,"UNC-Edge-AI") }.asCoroutineDispatcher()
        try {
            coroutineScope {
                launch(aiThread) {
                    PassengerCounterAnalyzer(applicationContext).use { analyzer ->
                        var lastGeneration = generation.get()
                        val inferenceTimes = ArrayDeque<Long>()
                        for (frame in frames) {
                            var displayed = false
                            try {
                                val epoch = generation.get()
                                if (epoch != lastGeneration) {
                                    analyzer.resetTracks()
                                    inferenceTimes.clear()
                                    lastGeneration = epoch
                                }
                                val now = SystemClock.elapsedRealtime()
                                val selectedLine = line.value
                                val result = analyzer.analyze(frame,selectedLine,nightThreshold,now)
                                ensureActive()
                                if (generation.get() != epoch || line.value != selectedLine) continue
                                for (direction in result.crossings) {
                                    val current = dao.record(busId,direction,freshPosition())
                                    status.update {
                                        it.copy(occupants = current,
                                            boardings = it.boardings + if (direction == Direction.IN) 1 else 0,
                                            alightings = it.alightings + if (direction == Direction.OUT) 1 else 0)
                                    }
                                }
                                if (result.crossings.isNotEmpty()) {
                                    CellularSyncWorker.schedule(this@PassengerTrackingService)
                                    withContext(Dispatchers.Main.immediate) {
                                        notificationManager().notify(NOTIFICATION,notification())
                                    }
                                }
                                val done = SystemClock.elapsedRealtime()
                                inferenceTimes.addLast(done)
                                while (done - inferenceTimes.first() > 1_000L) inferenceTimes.removeFirst()
                                val elapsed = done - inferenceTimes.first()
                                val fps = if (elapsed > 0) (inferenceTimes.size - 1) * 1_000f / elapsed else 0f
                                if (generation.get() == epoch) {
                                    status.update { it.copy(frame = frame, people = result.people,
                                        infrared = result.infrared, fps = fps) }
                                    displayed = true
                                }
                            } finally { if (!displayed) frame.recycle() }
                        }
                    }
                }
                RtspStreamProcessor(applicationContext).capture(binding,frames,{ value ->
                    status.update { it.copy(stream = value) }
                }, store::save, {
                    generation.incrementAndGet()
                    while (true) (frames.tryReceive().getOrNull() ?: break).recycle()
                    status.update { it.copy(frame = null, people = emptyList(), infrared = false, fps = 0f) }
                })
            }
        } finally {
            // La cancelación de la corrutina propietaria espera la salida del analizador.
            frames.cancel()
            aiThread.close()
        }
    }

    private fun allowLocation(): Boolean = getSystemService(LocationManager::class.java).isLocationEnabled &&
        listOf(Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION)
            .any { ContextCompat.checkSelfPermission(this,it) == PackageManager.PERMISSION_GRANTED }

    private fun startGps() {
        val manager = getSystemService(LocationManager::class.java)
        locationManager = manager
        runCatching { manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,2_000,0f,gpsListener,Looper.getMainLooper()) }
    }

    private fun freshPosition(): Location? = position?.takeIf {
        SystemClock.elapsedRealtimeNanos() - it.elapsedRealtimeNanos in 0..60_000_000_000L
    }

    private fun notificationManager() = getSystemService(NotificationManager::class.java)

    private fun notification(): Notification = Notification.Builder(this,CHANNEL)
        .setSmallIcon(android.R.drawable.ic_menu_compass)
        .setContentTitle("Movi UNC · Conteo en servicio")
        .setContentText("A bordo: " + status.value.occupants)
        .setOnlyAlertOnce(true).setOngoing(true)
        .setContentIntent(PendingIntent.getActivity(this,0,Intent(this,PilotActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
        .addAction(Notification.Action.Builder(null,"Finalizar conteo",
            PendingIntent.getService(this,1,Intent(this,PassengerTrackingService::class.java).setAction(STOP),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)).build())
        .build()

    override fun onDestroy() {
        scope.cancel()
        runCatching { locationManager?.removeUpdates(gpsListener) }
        wakeLock?.let { if (it.isHeld) it.release() }
        status.update {
            it.copy(running = false, frame = null, people = emptyList(), infrared = false, fps = 0f,
                stream = if (it.stream.startsWith("No se pudo") || it.stream.startsWith("Permisos"))
                    it.stream else "Conteo finalizado")
        }
        super.onDestroy()
    }

    companion object {
        private const val CHANNEL = "unc-edge-tracking"
        private const val NOTIFICATION = 510
        private const val STOP = "ve.movicaracas.unc.edge.STOP"
        private const val BUS = "bus"
        private const val NIGHT = "night"
        internal val status = MutableStateFlow(EdgeStatus())
        internal val line = MutableStateFlow(CountLine.DEFAULT)

        internal fun start(context: Context, busId: String, night: Float) {
            ContextCompat.startForegroundService(context,Intent(context,PassengerTrackingService::class.java)
                .putExtra(BUS,busId).putExtra(NIGHT,night))
        }
    }
}
