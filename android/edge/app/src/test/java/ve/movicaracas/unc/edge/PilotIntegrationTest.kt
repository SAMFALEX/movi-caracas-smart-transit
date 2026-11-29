package ve.movicaracas.unc.edge

import android.app.Application
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, manifest = Config.NONE)
class PilotIntegrationTest {
    @Test fun cameraBridgeCarriesTheAssignedUnitAndRejectsInvalidCommands() {
        assertEquals(PilotCommand.Cabin("UNC-01",true,true),
            PilotCommand.parse("""{"action":"cabin","unit":"UNC-01","active":true,"preview":true}"""))
        assertEquals(PilotCommand.OpenCamera("UNC-02",true),
            PilotCommand.parse("""{"action":"camera","unit":"UNC-02","link":true}"""))
        assertEquals(PilotCommand.LeaveCabin,PilotCommand.parse("""{"action":"leaveCabin"}"""))
        assertNull(PilotCommand.parse("""{"action":"camera","unit":"../UNC-01","link":true}"""))
        assertNull(PilotCommand.parse("""{"action":"connectRtsp","unit":"UNC-01","ip":"192.168.43.27"}"""))
    }

    @Test fun camerasAndSavedCalibrationUseDifferentKeysForEachUnit() {
        val context = RuntimeEnvironment.getApplication()
        val first = UnitCalibration(context,"BUS-01")
        val second = UnitCalibration(context,"BUS-02")
        val line = CountLine(Point(.1f,.4f),Point(.9f,.4f),true)
        first.save(line)
        assertEquals(line,UnitCalibration(context,"BUS-01").read())
        assertEquals(CountLine.DEFAULT,second.read())
        assertNotEquals(CameraBindingStore.cameraBindingKey("BUS-01"),CameraBindingStore.cameraBindingKey("BUS-02"))
    }
}
