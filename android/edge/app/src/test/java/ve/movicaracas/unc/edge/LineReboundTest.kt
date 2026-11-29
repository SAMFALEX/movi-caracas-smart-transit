package ve.movicaracas.unc.edge

import org.junit.Assert.assertEquals
import org.junit.Test

class LineReboundTest {
    @Test fun countsBothDirectionsButIgnoresReboundInsideDoorway() {
        val tracker = LineTracker()
        val centers = listOf(.36f,.40f,.45f,.50f,.55f,.59f,.60f,
            .55f,.52f,.51f,.55f,.59f,.60f,
            .64f,.69f,.71f,.68f,.63f,.58f,.54f,.50f,.47f,.42f)
        val actual = centers.flatMapIndexed { frame,center ->
            val person = PersonBox(.43f,center-.13f,.57f,center+.13f,.85f)
            tracker.update(listOf(person),CountLine.DEFAULT,.5f,frame*83L)
        }
        assertEquals(listOf(Direction.IN,Direction.OUT),actual)
    }
}

