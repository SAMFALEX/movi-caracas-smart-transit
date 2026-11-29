package ve.movicaracas.unc.edge

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.objectdetector.ObjectDetector
import kotlin.math.max
import kotlin.math.min

internal data class Analysis(
    val people: List<TrackedPerson>,
    val crossings: List<Direction>,
    val infrared: Boolean
)

internal class PassengerCounterAnalyzer(context: Context) : AutoCloseable {
    private val tracker = LineTracker()
    private val appContext = context.applicationContext
    private var useGpu = true
    private var detector = runCatching { detector(appContext,Delegate.GPU) }.getOrElse {
        useGpu = false
        detector(appContext,Delegate.CPU)
    }
    private val pixels = IntArray(FRAME_WIDTH * FRAME_HEIGHT)
    private val enhanced = Bitmap.createBitmap(FRAME_WIDTH,FRAME_HEIGHT,Bitmap.Config.ARGB_8888)
    private val histogram = IntArray(256)
    private var infraredEvidence = 0
    private var infrared = false

    fun resetTracks() { tracker.reset() }

    fun analyze(frame: Bitmap, line: CountLine, nightThreshold: Float, now: Long): Analysis {
        val input = adaptExposure(frame)
        val image = BitmapImageBuilder(input).build()
        val boxes = try {
            val detections = try {
                detector.detect(image)
            } catch (failure: RuntimeException) {
                if (!useGpu) throw failure
                useGpu = false
                detector.close()
                detector = detector(appContext,Delegate.CPU)
                detector.detect(image)
            }
            detections.detections().mapNotNull { detection ->
                val score = detection.categories().firstOrNull { it.categoryName() == "person" }?.score()
                    ?: return@mapNotNull null
                val rect = detection.boundingBox()
                PersonBox(
                    (rect.left / FRAME_WIDTH).coerceIn(0f,1f), (rect.top / FRAME_HEIGHT).coerceIn(0f,1f),
                    (rect.right / FRAME_WIDTH).coerceIn(0f,1f), (rect.bottom / FRAME_HEIGHT).coerceIn(0f,1f), score
                ).takeIf { it.right > it.left && it.bottom > it.top }
            }
        } finally {
            image.close()
        }
        val crossings = tracker.update(boxes,line,if (infrared) nightThreshold else .50f,now)
        return Analysis(tracker.visiblePeople(now),crossings,infrared)
    }

    private fun adaptExposure(frame: Bitmap): Bitmap {
        frame.getPixels(pixels,0,FRAME_WIDTH,0,0,FRAME_WIDTH,FRAME_HEIGHT)
        histogram.fill(0)
        var samples = 0
        var monochrome = 0
        var luminance = 0
        for (i in pixels.indices step 11) {
            val c = pixels[i]
            val r = Color.red(c); val g = Color.green(c); val b = Color.blue(c)
            val y = (r*54 + g*183 + b*19) shr 8
            histogram[y]++
            samples++
            luminance += y
            if (max(r,max(g,b)) - min(r,min(g,b)) < 9) monochrome++
        }
        val likelyIr = monochrome * 100 >= samples * 87 && luminance / samples <= 140
        infraredEvidence = (infraredEvidence + if (likelyIr) 1 else -1).coerceIn(0,5)
        if (infraredEvidence >= 4) infrared = true
        if (infraredEvidence <= 1) infrared = false
        if (!infrared) return frame
        val low = percentile(samples * 5 / 100)
        val high = percentile(samples * 95 / 100)
        val gain = (200f / (high-low).coerceAtLeast(30)).coerceIn(1f,1.6f)
        val offset = max(0,(125 - luminance/samples) / 4)
        for (i in pixels.indices) {
            val c = pixels[i]
            val y = (Color.red(c)*54 + Color.green(c)*183 + Color.blue(c)*19) shr 8
            val adjusted = ((y-low)*gain+low+offset).toInt().coerceIn(0,255)
            pixels[i] = Color.rgb(adjusted,adjusted,adjusted)
        }
        enhanced.setPixels(pixels,0,FRAME_WIDTH,0,0,FRAME_WIDTH,FRAME_HEIGHT)
        return enhanced
    }

    private fun percentile(rank: Int): Int {
        var seen = 0
        return histogram.indexOfFirst { seen += it; seen > rank }.coerceAtLeast(0)
    }

    override fun close() {
        detector.close()
        enhanced.recycle()
    }

    private fun detector(context: Context, delegate: Delegate): ObjectDetector {
        val base = BaseOptions.builder().setModelAssetPath("efficientdet_lite0.tflite").setDelegate(delegate).build()
        val options = ObjectDetector.ObjectDetectorOptions.builder()
            .setBaseOptions(base).setCategoryAllowlist(listOf("person"))
            .setScoreThreshold(.20f).setMaxResults(24).build()
        return ObjectDetector.createFromOptions(context,options)
    }
}
