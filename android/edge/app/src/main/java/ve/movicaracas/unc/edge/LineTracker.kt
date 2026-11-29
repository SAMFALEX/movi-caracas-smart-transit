package ve.movicaracas.unc.edge

import kotlin.math.abs
import kotlin.math.hypot

internal data class Point(val x: Float, val y: Float)
internal data class CountLine(val first: Point, val second: Point, val inverted: Boolean = false) {
    private val dx = second.x - first.x
    private val dy = second.y - first.y
    private val length = hypot(dx, dy)
    init {
        require(listOf(first.x, first.y, second.x, second.y).all { it in 0f..1f } && length >= .05f)
    }
    fun distance(p: Point): Float = (dx * (p.y - first.y) - dy * (p.x - first.x)) / length
    fun inside(p: Point): Boolean {
        val projection = (dx * (p.x - first.x) + dy * (p.y - first.y)) / (length * length)
        return projection in 0f..1f
    }

    companion object {
        val DEFAULT = CountLine(Point(.15f,.55f), Point(.85f,.55f))
    }
}

internal enum class Direction { IN, OUT }
internal data class PersonBox(val left: Float, val top: Float, val right: Float, val bottom: Float, val score: Float) {
    val center = Point((left + right) / 2, (top + bottom) / 2)
    val area = (right - left) * (bottom - top)
}

internal data class TrackedPerson(val id: Int, val box: PersonBox)

internal class LineTracker {
    private class Track(val id: Int, var box: PersonBox, var time: Long) {
        val filter = KalmanBox(box)
        var hits = 1
        var lost = false
        var predictedAt = time
        var lastSide = 0
        var lastStablePoint = box.center
        var pendingSide = 0
        var pendingHits = 0
        var clearingDoor = false
    }
    private val tracks = mutableListOf<Track>()
    private var previousLine: CountLine? = null

    private var nextId = 1

    fun reset() { tracks.clear() }

    fun visiblePeople(now: Long): List<TrackedPerson> = tracks.filter { it.time == now }
        .map { TrackedPerson(it.id,it.box) }

    fun update(boxes: List<PersonBox>, line: CountLine, highThreshold: Float, now: Long): List<Direction> {
        if (previousLine != line) reset()
        previousLine = line
        tracks.removeAll { now - it.time > 850 }
        val matched = mutableSetOf<Track>()
        val directions = mutableListOf<Direction>()
        val (high,low) = boxes.partition { it.score >= highThreshold }
        for (track in tracks) {
            track.filter.predict((now-track.predictedAt)/1000f)
            track.predictedAt = now
        }

        fun associate(candidates: List<Track>, detections: List<PersonBox>, gate: Double): List<PersonBox> {
            val matches = ByteTrackAssociation.match(candidates.map { it.filter.box() },detections,gate)
            val used = mutableSetOf<Int>()
            for ((trackIndex,boxIndex) in matches) {
                val track = candidates[trackIndex]
                track.box = detections[boxIndex]
                track.filter.update(track.box)
                track.hits++
                track.lost = false
                track.time = now
                matched += track
                used += boxIndex
                crossing(track,line)?.let(directions::add)
            }
            return detections.filterIndexed { index,_ -> index !in used }
        }

        val confirmed = tracks.filter { it.hits >= 2 }
        val remainingHigh = associate(confirmed,high,.84)
        associate(confirmed.filter { !it.lost && it !in matched },low,.65)
        val newDetections = associate(tracks.filter { it.hits == 1 },remainingHigh,.78)
        tracks.removeAll { it.hits == 1 && it !in matched }
        for (track in tracks) if (track !in matched) track.lost = true
        for (box in newDetections) tracks += Track(nextId++,box,now).also { crossing(it,line) }
        return directions
    }

    private fun crossing(track: Track, line: CountLine): Direction? {
        val p = track.box.center
        val distance = line.distance(p)
        if (track.clearingDoor) {
            // Rearma el cruce al alejarse de la puerta por el lado recién alcanzado.
            if (distance * track.lastSide >= .075f) {
                track.clearingDoor = false
                track.lastStablePoint = p
            }
            return null
        }
        val side = when {
            distance < -.025f -> -1
            distance > .025f -> 1
            else -> 0
        }
        if (side == 0 || side == track.lastSide) {
            track.pendingHits = 0
            if (side != 0) track.lastStablePoint = p
            return null
        }
        track.pendingHits = if (side == track.pendingSide) track.pendingHits + 1 else 1
        track.pendingSide = side
        if (track.pendingHits < 2) return null
        val oldSide = track.lastSide
        val prev = track.lastStablePoint
        track.lastSide = side
        track.lastStablePoint = p
        track.pendingHits = 0
        if (oldSide == 0) return null
        val lastDistance = line.distance(prev)
        val t = abs(lastDistance) / (abs(lastDistance) + abs(distance))
        val intersection = Point(prev.x + (p.x-prev.x)*t, prev.y + (p.y-prev.y)*t)
        if (!line.inside(intersection)) return null
        track.clearingDoor = abs(distance) < .075f
        return if ((side == 1) != line.inverted) Direction.IN else Direction.OUT
    }

}
