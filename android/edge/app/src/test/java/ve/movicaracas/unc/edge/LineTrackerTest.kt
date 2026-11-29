package ve.movicaracas.unc.edge

import org.junit.Assert.assertEquals
import org.junit.Test

class LineTrackerTest {
    private fun person(x: Float, y: Float, score: Float = .85f) =
        PersonBox(x-.05f,y-.12f,x+.05f,y+.12f,score)

    @Test fun countsOneCrossingDespitePauseAndWeakObservations() {
        val tracker = LineTracker()
        val positions = listOf(.37f,.42f,.48f,.53f,.54f,.56f,.55f,.59f,.62f,.64f,.62f)
        val result = positions.flatMapIndexed { i,y ->
            tracker.update(listOf(person(.50f,y,if (i in 3..5) .3f else .85f)),CountLine.DEFAULT,.5f,i*95L)
        }
        assertEquals(listOf(Direction.IN),result)
    }

    @Test fun supportsReverseAndIgnoresCrossingOutsideSegment() {
        val tracker = LineTracker()
        val reversed = CountLine(Point(.25f,.55f),Point(.75f,.55f),true)
        val result = listOf(.39f,.44f,.49f,.54f,.58f,.62f,.66f).flatMapIndexed { i,y ->
            tracker.update(listOf(person(.49f,y),person(.11f,y)),reversed,.5f,i*95L)
        }
        assertEquals(listOf(Direction.OUT),result)
    }

    @Test fun doesNotConnectTracksAfterLossOrCalibrationChange() {
        val tracker = LineTracker()
        val line = CountLine.DEFAULT
        tracker.update(listOf(person(.50f,.40f)),line,.5f,0)
        tracker.update(listOf(person(.50f,.43f)),line,.5f,100)
        assertEquals(emptyList<Direction>(),tracker.update(listOf(person(.50f,.62f)),line,.5f,1_100))
        assertEquals(emptyList<Direction>(),tracker.update(listOf(person(.50f,.65f)),line.copy(inverted=true),.5f,1_200))
    }
}
