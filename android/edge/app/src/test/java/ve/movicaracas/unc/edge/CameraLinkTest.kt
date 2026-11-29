package ve.movicaracas.unc.edge

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class CameraLinkTest {
    private fun camera(address: String, mac: String? = null, vendor: Boolean = false) =
        CameraEndpoint(requireNotNull(CameraDiscoveryManager.parseLocalIp(address)),
            requireNotNull(CameraDiscoveryManager.parseLocalIp("192.168.43.1")), mac, vendor)

    @Test fun reidentifiesTheLinkedCameraAfterDhcpChanges() {
        val binding = CameraBinding("192.168.43.2","ABCDEF","/h264","02:00:00:00:00:01",true)
        val previousIp = camera(binding.address,"02:00:00:00:00:02",true)
        val newIp = camera("192.168.43.14",binding.mac,true)
        assertEquals(newIp,CameraDiscoveryManager.matchingEndpoint(binding,listOf(previousIp,newIp)))
        assertNull(CameraDiscoveryManager.matchingEndpoint(binding,listOf(previousIp)))
        assertFalse(binding.toString().contains(binding.verificationCode))
    }

    @Test fun avoidsSendingTheCodeToAnAmbiguousCamera() {
        val binding = CameraBinding("192.168.43.2","ABCDEF","/h264",vendor = true)
        val first = camera("192.168.43.14",vendor = true)
        val second = camera("192.168.43.15",vendor = true)
        assertNull(CameraDiscoveryManager.matchingEndpoint(binding,listOf(first,second)))
        assertEquals(first,CameraDiscoveryManager.matchingEndpoint(binding,listOf(first)))
        assertNull(CameraDiscoveryManager.matchingEndpoint(binding.copy(vendor = false),listOf(first)))
    }

    @Test fun acceptsPrivateIpv4ButRejectsAddressesOutsideLanInputFormat() {
        assertEquals("192.168.43.27",CameraDiscoveryManager.parseLocalIp("192.168.43.27")?.hostAddress)
        for (address in listOf("8.8.8.8","camera.local","rtsp://192.168.43.27","127.0.0.1","192.168.43.999")) {
            assertNull(CameraDiscoveryManager.parseLocalIp(address))
        }
    }

    @Test fun keepsAnAnonymousTrackIdWhileRecognizingTheSamePerson() {
        val line = CountLine.DEFAULT
        val tracker = LineTracker()
        val p = PersonBox(.45f,.29f,.55f,.48f,.88f)
        tracker.update(listOf(p),line,.5f,0)
        val id = tracker.visiblePeople(0).single().id
        tracker.update(listOf(p.copy(top = .31f,bottom = .50f)),line,.5f,83)
        assertEquals(id,tracker.visiblePeople(83).single().id)
    }
}
