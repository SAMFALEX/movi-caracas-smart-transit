package ve.movicaracas.unc.edge

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.view.MotionEvent
import android.view.View
import android.util.TypedValue
import kotlin.math.hypot

internal class OverlayCanvas(context: Context) : View(context) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val bounds = RectF()
    private var status = EdgeStatus()
    private var line = CountLine.DEFAULT
    private var draft = line
    private var handle = -1
    var calibrating = false
        set(value) {
            field = value
            handle = -1
            draft = line
            invalidate()
        }
    var onCommit: (CountLine) -> Unit = {}

    init {
        contentDescription = "Vista de la puerta y línea de conteo"
    }

    fun show(status: EdgeStatus, line: CountLine) {
        this.status = status
        this.line = line
        if (handle < 0) draft = line
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = minOf(width.toFloat(),height * FRAME_WIDTH.toFloat()/FRAME_HEIGHT)
        val h = w * FRAME_HEIGHT/FRAME_WIDTH
        val left = (width-w)/2
        val top = (height-h)/2
        bounds.set(left,top,left+w,top+h)
        canvas.drawColor(Color.rgb(32,30,32))
        status.frame?.let { canvas.drawBitmap(it,null,bounds,paint) }
        paint.color = Color.rgb(97,232,167)
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 2f * resources.displayMetrics.density
        for ((id,box) in status.people) {
            paint.style = Paint.Style.STROKE
            canvas.drawRect(x(box.left),y(box.top),x(box.right),y(box.bottom),paint)
            paint.style = Paint.Style.FILL
            paint.textAlign = Paint.Align.LEFT
            paint.textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP,13f,resources.displayMetrics)
            canvas.drawText("#" + id,x(box.left)+4f,y(box.top)+paint.textSize,paint)
        }
        paint.style = Paint.Style.FILL
        paint.strokeWidth = 3f * resources.displayMetrics.density
        paint.color = Color.rgb(255,213,120)
        val a = draft.first
        val b = draft.second
        val x1 = x(a.x); val x2 = x(b.x); val y1 = y(a.y); val y2 = y(b.y)
        canvas.drawLine(x1,y1,x2,y2,paint)
        val radius = resources.displayMetrics.density * if (calibrating) 10 else 5
        canvas.drawCircle(x1,y1,radius,paint)
        canvas.drawCircle(x2,y2,radius,paint)
        val length = hypot(x2-x1,y2-y1).coerceAtLeast(1f)
        val distance = 20f * resources.displayMetrics.density * if (draft.inverted) -1 else 1
        val nx = -(y2-y1)/length*distance
        val ny = (x2-x1)/length*distance
        val mx = (x1+x2)/2
        val my = (y1+y2)/2
        paint.textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP,15f,resources.displayMetrics)
        paint.textAlign = Paint.Align.CENTER
        canvas.drawText("IN",mx+nx,my+ny,paint)
        canvas.drawText("OUT",mx-nx,my-ny,paint)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (!calibrating || bounds.isEmpty) return super.onTouchEvent(event)
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                val d1 = hypot(event.x-x(draft.first.x),event.y-y(draft.first.y))
                val d2 = hypot(event.x-x(draft.second.x),event.y-y(draft.second.y))
                if (minOf(d1,d2) > 36 * resources.displayMetrics.density) return false
                handle = if (d1 <= d2) 0 else 1
                parent.requestDisallowInterceptTouchEvent(true)
            }
            MotionEvent.ACTION_MOVE, MotionEvent.ACTION_UP -> {
                if (handle < 0) return false
                val p = Point(((event.x-bounds.left)/bounds.width()).coerceIn(0f,1f),
                    ((event.y-bounds.top)/bounds.height()).coerceIn(0f,1f))
                runCatching { if (handle == 0) draft.copy(first=p) else draft.copy(second=p) }
                    .onSuccess { draft = it }
                if (event.actionMasked == MotionEvent.ACTION_UP) {
                    handle = -1
                    onCommit(draft)
                    parent.requestDisallowInterceptTouchEvent(false)
                    performClick()
                }
            }
            MotionEvent.ACTION_CANCEL -> {
                handle = -1
                draft = line
                parent.requestDisallowInterceptTouchEvent(false)
            }
            else -> return true
        }
        invalidate()
        return true
    }

    override fun performClick(): Boolean = super.performClick()

    private fun x(normalized: Float) = bounds.left + normalized*bounds.width()
    private fun y(normalized: Float) = bounds.top + normalized*bounds.height()

    override fun onMeasure(widthMeasureSpec: Int,heightMeasureSpec: Int) {
        val w = MeasureSpec.getSize(widthMeasureSpec)
        setMeasuredDimension(w,resolveSize((w.toLong()*FRAME_HEIGHT/FRAME_WIDTH).toInt(),heightMeasureSpec))
    }
}
