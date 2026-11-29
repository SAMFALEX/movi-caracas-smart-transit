package ve.movicaracas.unc.edge

import kotlin.math.max
import kotlin.math.min

// BYTE association, adapted to normalized video coordinates and time deltas.
internal object ByteTrackAssociation {
    private const val BLOCKED = 10.0

    fun match(tracks: List<PersonBox>, detections: List<PersonBox>, maxCost: Double): List<Pair<Int,Int>> {
        if (tracks.isEmpty() || detections.isEmpty()) return emptyList()
        val count = detections.size
        val costs = Array(tracks.size) { i -> DoubleArray(count + tracks.size) { j ->
            if (j >= count) maxCost else {
                val cost = 1.0 - overlap(tracks[i],detections[j])
                if (cost < maxCost) cost else BLOCKED
            }
        } }
        val assignment = minimumAssignment(costs)
        return assignment.indices.mapNotNull { i ->
            val j = assignment[i]
            if (j in 0 until count && costs[i][j] < maxCost) i to j else null
        }
    }

    private fun overlap(a: PersonBox, b: PersonBox): Double {
        val area = max(0f,min(a.right,b.right)-max(a.left,b.left)) *
            max(0f,min(a.bottom,b.bottom)-max(a.top,b.top))
        return (area / (a.area + b.area - area).coerceAtLeast(.00001f)).toDouble()
    }

    // Rectangular Hungarian assignment. Dummy columns leave a track unmatched.
    private fun minimumAssignment(cost: Array<DoubleArray>): IntArray {
        val rows = cost.size
        val columns = cost[0].size
        val u = DoubleArray(rows+1)
        val v = DoubleArray(columns+1)
        val owner = IntArray(columns+1)
        val predecessor = IntArray(columns+1)
        for (i in 1..rows) {
            owner[0] = i
            val used = BooleanArray(columns+1)
            val slack = DoubleArray(columns+1) { Double.POSITIVE_INFINITY }
            var j = 0
            do {
                used[j] = true
                val row = owner[j]
                var delta = Double.POSITIVE_INFINITY
                var next = 0
                for (candidate in 1..columns) {
                    if (used[candidate]) continue
                    val reduced = cost[row-1][candidate-1]-u[row]-v[candidate]
                    if (reduced < slack[candidate]) {
                        slack[candidate] = reduced
                        predecessor[candidate] = j
                    }
                    if (slack[candidate] < delta) {
                        delta = slack[candidate]
                        next = candidate
                    }
                }
                for (column in 0..columns) {
                    if (used[column]) {
                        u[owner[column]] += delta
                        v[column] -= delta
                    } else slack[column] -= delta
                }
                j = next
            } while (owner[j] != 0)
            do {
                val prev = predecessor[j]
                owner[j] = owner[prev]
                j = prev
            } while (j != 0)
        }
        return IntArray(rows) { -1 }.also { result ->
            for (j in 1..columns) if (owner[j] != 0) result[owner[j]-1] = j-1
        }
    }
}

internal class KalmanBox(box: PersonBox) {
    private val axes = measures(box).map(::MotionAxis)
    private var lastScore = box.score

    fun predict(seconds: Float) {
        val dt = seconds.toDouble().coerceIn(0.0,1.0)
        for (i in axes.indices) axes[i].predict(dt,noise(i))
    }

    fun update(box: PersonBox) {
        val measured = measures(box)
        for (i in axes.indices) axes[i].update(measured[i],noise(i))
        lastScore = box.score
    }

    fun box(): PersonBox {
        val x = axes[0].value.toFloat()
        val y = axes[1].value.toFloat()
        val halfHeight = axes[3].value.toFloat().coerceAtLeast(.005f)/2
        val halfWidth = halfHeight * axes[2].value.toFloat().coerceIn(.05f,6f)
        return PersonBox(x-halfWidth,y-halfHeight,x+halfWidth,y+halfHeight,lastScore)
    }

    private fun noise(index: Int) =
        if (index == 2) .10 else axes[3].value.coerceAtLeast(.05)*.07

    private fun measures(box: PersonBox): List<Double> {
        val height = (box.bottom-box.top).coerceAtLeast(.005f)
        return listOf(box.center.x,box.center.y,(box.right-box.left)/height,height).map(Float::toDouble)
    }

    private class MotionAxis(start: Double) {
        var value = start
            private set
        private var velocity = 0.0
        private var posVar = .018
        private var covariance = 0.0
        private var velVar = .12

        fun predict(dt: Double, noise: Double) {
            value += velocity*dt
            posVar += (2*covariance+velVar*dt)*dt+noise*noise
            covariance += velVar*dt
            velVar += noise*noise*9
        }

        fun update(measure: Double, noise: Double) {
            val residual = measure-value
            val variance = posVar+noise*noise
            val kPosition = posVar/variance
            val kVelocity = covariance/variance
            value += kPosition*residual
            velocity += kVelocity*residual
            velVar = (velVar-kVelocity*covariance).coerceAtLeast(.00001)
            covariance *= 1-kPosition
            posVar *= 1-kPosition
        }
    }
}

