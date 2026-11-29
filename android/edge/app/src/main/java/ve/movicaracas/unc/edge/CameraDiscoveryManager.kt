package ve.movicaracas.unc.edge

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.SystemClock
import java.io.File
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.Socket
import java.net.SocketAddress
import java.net.SocketTimeoutException
import java.util.Collections
import javax.net.SocketFactory
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.withContext

private const val RTSP_PORT = 554
private const val PROBE_TIMEOUT = 250

internal data class CameraEndpoint(
    val ip: Inet4Address, val source: Inet4Address, val mac: String? = null, val vendor: Boolean = false
) {
    val address: String get() = requireNotNull(ip.hostAddress)

    fun socketFactory(): SocketFactory = object : SocketFactory() {
        override fun createSocket(): Socket = boundSocket()
        override fun createSocket(host: String, port: Int): Socket = connect(host,port,0)
        override fun createSocket(host: InetAddress, port: Int): Socket = connect(host.hostAddress,port,0)
        override fun createSocket(host: String, port: Int, local: InetAddress?, localPort: Int): Socket =
            connect(host,port,localPort)
        override fun createSocket(host: InetAddress, port: Int, local: InetAddress?, localPort: Int): Socket =
            connect(host.hostAddress,port,localPort)

        private fun boundSocket(localPort: Int = 0): Socket = object : Socket() {
            override fun connect(endpoint: SocketAddress?, timeout: Int) {
                require(endpoint is InetSocketAddress && endpoint.address == ip && endpoint.port == RTSP_PORT)
                super.connect(endpoint,timeout)
            }
        }.apply { bind(InetSocketAddress(source,localPort)) }

        private fun connect(host: String?, port: Int, localPort: Int): Socket {
            require(host == address && port == RTSP_PORT)
            return boundSocket(localPort).also { socket ->
                try { socket.connect(InetSocketAddress(ip,RTSP_PORT),3000) }
                catch (e: Exception) { socket.close(); throw e }
            }
        }
    }
}

internal class CameraDiscoveryManager(context: Context) {
    private val connectivity = context.getSystemService(ConnectivityManager::class.java)
    private val probeDispatcher = Dispatchers.IO.limitedParallelism(24)

    suspend fun resolve(value: String): CameraEndpoint? = withContext(Dispatchers.IO) {
        val ip = parseLocalIp(value) ?: return@withContext null
        val link = localLinks().firstOrNull { it.contains(ip) && it.source != ip } ?: return@withContext null
        CameraEndpoint(ip,link.source,arpEntries()[link.name to ip])
    }

    suspend fun canReachRtsp(endpoint: CameraEndpoint): Boolean = withContext(Dispatchers.IO) {
        try {
            endpoint.socketFactory().createSocket().use { socket ->
                socket.connect(InetSocketAddress(endpoint.ip,RTSP_PORT),2_000)
            }
            true
        } catch (_: java.io.IOException) {
            false
        }
    }

    suspend fun scan(): List<CameraEndpoint> = withContext(Dispatchers.IO) {
        val hotspot = localLinks().filter(Link::hotspot)
        val arp = arpEntries()
        val cameras = mutableListOf<CameraEndpoint>()
        for (link in hotspot) {
            val neighbors = arp.keys.filter { it.first == link.name && link.contains(it.second) }.map { it.second }
            val candidates = (neighbors + link.boundedHosts()).distinct().filter { it != link.source }
            for (chunk in candidates.chunked(24)) {
                cameras += chunk.map { ip -> async(probeDispatcher) {
                    probe(CameraEndpoint(ip,link.source,arp[link.name to ip]))
                } }.awaitAll().filterNotNull()
            }
        }
        val refreshed = arpEntries().entries.associate { it.key.second to it.value }
        cameras.distinctBy { it.address }.map { it.copy(mac = it.mac ?: refreshed[it.ip]) }
            .sortedWith(compareByDescending<CameraEndpoint> { it.vendor }.thenBy { it.address })
    }

    suspend fun reconnect(binding: CameraBinding): CameraEndpoint? = matchingEndpoint(binding,scan())

    // Sonda RTSP sin autenticación. El código se usa solo al probar un candidato elegido.
    private fun probe(endpoint: CameraEndpoint): CameraEndpoint? = runCatching {
        endpoint.socketFactory().createSocket().use { socket ->
            socket.connect(InetSocketAddress(endpoint.ip,RTSP_PORT),PROBE_TIMEOUT)
            val deadline = SystemClock.elapsedRealtime() + PROBE_TIMEOUT
            socket.soTimeout = PROBE_TIMEOUT
            val request = "DESCRIBE rtsp://" + endpoint.address + ":554/h264 RTSP/1.0\r\n" +
                "CSeq: 1\r\nAccept: application/sdp\r\n\r\n"
            socket.getOutputStream().write(request.toByteArray(Charsets.US_ASCII))
            val reply = socket.getInputStream().bufferedReader(Charsets.US_ASCII)
            fun nextLine() = readShortLine(reply) {
                val remaining = deadline - SystemClock.elapsedRealtime()
                if (remaining <= 0L) throw SocketTimeoutException()
                socket.soTimeout = remaining.toInt()
            }
            if (!nextLine().startsWith("RTSP/1.0 ")) return@use null
            var vendor = false
            repeat(24) {
                val line = nextLine()
                if (line.isEmpty()) return@use endpoint.copy(vendor = vendor)
                if (line.startsWith("Server:",true) || line.startsWith("WWW-Authenticate:",true)) {
                    vendor = vendor || line.contains("ezviz",true) || line.contains("hikvision",true)
                }
            }
            null
        }
    }.getOrNull()

    private fun readShortLine(input: java.io.Reader, checkDeadline: () -> Unit): String = buildString {
        repeat(512) {
            checkDeadline()
            val c = input.read()
            if (c < 0 || c == 10) return@buildString
            if (c != 13) append(c.toChar())
        }
    }

    private fun arpEntries(): Map<Pair<String,Inet4Address>,String> =
        runCatching { File("/proc/net/arp").readLines().drop(1) }.getOrDefault(emptyList())
            .mapNotNull { entry ->
                val cols = entry.trim().split(Regex("\\s+"))
                if (cols.size < 6 || cols[2] != "0x2" || cols[3] == "00:00:00:00:00:00") null
                else parseLocalIp(cols[0])?.let { (cols[5] to it) to cols[3].lowercase() }
            }.toMap()

    private data class Link(val name: String, val source: Inet4Address, val prefix: Int, val hotspot: Boolean) {
        fun contains(ip: Inet4Address) = (raw(ip) and mask(prefix)) == (raw(source) and mask(prefix))
        fun boundedHosts(): List<Inet4Address> {
            val bounds = maxOf(prefix,24)
            val base = raw(source) and mask(bounds)
            return (1 until (1 shl (32-bounds))-1).map {
                val value = base + it
                InetAddress.getByAddress(ByteArray(4) { i -> (value shr (24-i*8)).toByte() }) as Inet4Address
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun localLinks(): List<Link> = runCatching {
        val wifiClients = connectivity.allNetworks.mapNotNull { network ->
            if (connectivity.getNetworkCapabilities(network)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true)
                connectivity.getLinkProperties(network)?.interfaceName else null
        }.toSet()
        Collections.list(NetworkInterface.getNetworkInterfaces())
            .flatMap { iface ->
                val name = iface.name
                val accessPoint = name.startsWith("ap") || name.startsWith("swlan") ||
                    name.startsWith("softap") || name.startsWith("br") || name.startsWith("wlan") && name !in wifiClients
                val local = accessPoint || name.startsWith("wlan") || name.startsWith("eth")
                if (!local) emptyList() else runCatching { iface.interfaceAddresses }.getOrDefault(emptyList()).mapNotNull { assigned ->
                    val ip = assigned.address as? Inet4Address ?: return@mapNotNull null
                    val prefix = assigned.networkPrefixLength.toInt()
                    if (ip.isSiteLocalAddress && prefix in 8..30) Link(name,ip,prefix,accessPoint) else null
                }
            }
    }.getOrDefault(emptyList())

    companion object {
        fun matchingEndpoint(binding: CameraBinding, cameras: List<CameraEndpoint>): CameraEndpoint? {
            if (binding.mac != null) return cameras.singleOrNull { it.mac == binding.mac }
            return if (binding.vendor) cameras.singleOrNull { it.vendor } else null
        }

        fun parseLocalIp(value: String?): Inet4Address? {
            val parts = value?.trim()?.split('.') ?: return null
            if (parts.size != 4 || parts.any { it.length !in 1..3 || it.any { c -> c !in '0'..'9' } }) return null
            val bytes = parts.map { it.toInt() }
            if (bytes.any { it !in 0..255 } || bytes.last() in listOf(0,255)) return null
            return (InetAddress.getByAddress(bytes.map(Int::toByte).toByteArray()) as Inet4Address)
                .takeIf(Inet4Address::isSiteLocalAddress)
        }

        private fun raw(ip: Inet4Address) = ip.address.fold(0) { n,b -> (n shl 8) or (b.toInt() and 255) }
        private fun mask(prefix: Int) = -1 shl (32-prefix)
    }
}
