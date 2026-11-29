package ve.movicaracas.unc.edge

import android.app.Activity
import android.app.AlertDialog
import android.app.Application
import android.os.Looper
import android.view.View
import android.widget.ScrollView
import android.widget.TextView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, manifest = Config.NONE, qualifiers = "land")
class CameraLinkDialogTest {
    @Test fun ipFieldStartsHiddenAndCanBeEnabledManually() {
        val activity = Robolectric.buildActivity(Activity::class.java).setup().get()
        val dialog = CameraLinkDialog(activity,"UNC-01",null) { error("Unexpected camera binding") }.show()
        try {
            val root = dialog.window!!.decorView
            fun visibleFields(view: View): Int = when {
                view.visibility != View.VISIBLE -> 0
                view is android.widget.EditText -> 1
                view is android.view.ViewGroup -> (0 until view.childCount).sumOf { visibleFields(view.getChildAt(it)) }
                else -> 0
            }
            assertEquals("Conectar y ver",dialog.getButton(AlertDialog.BUTTON_POSITIVE).text.toString())
            assertEquals(1,visibleFields(root))
            val matches = ArrayList<View>()
            root.findViewsWithText(matches,"Introducir IP manualmente",View.FIND_VIEWS_WITH_TEXT)
            assertTrue(matches.single().performClick())
            assertEquals(2,visibleFields(root))
        } finally {
            dialog.dismiss()
            shadowOf(Looper.getMainLooper()).idle()
        }
    }

    @Test fun saveTapShowsValidationOutsideTheScrollableForm() {
        val activity = Robolectric.buildActivity(Activity::class.java).setup().get()
        val dialog = CameraLinkDialog(activity,"UNC-01",null) { error("Unexpected camera binding") }.show()
        try {
            assertTrue(dialog.getButton(AlertDialog.BUTTON_POSITIVE).performClick())
            shadowOf(Looper.getMainLooper()).idle()
            val matches = ArrayList<View>()
            dialog.window!!.decorView.findViewsWithText(matches,"seis letras",View.FIND_VIEWS_WITH_TEXT)
            val status = matches.filterIsInstance<TextView>().single()
            assertEquals("Escribe las seis letras del código impreso en la cámara.",status.text.toString())
            assertTrue(generateSequence(status.parent) { it.parent }.none { it is ScrollView })
            assertTrue(dialog.isShowing)
        } finally {
            dialog.dismiss()
            shadowOf(Looper.getMainLooper()).idle()
        }
    }
}
