package com.grkit.phone

import android.content.Context
import android.graphics.Color
import android.graphics.Point
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.WindowManager.LayoutParams
import android.widget.TextView

/** The numbered rings that mark where the auto clicker taps. */
class TapTargets(private val context: Context, private val windows: FloatingWindows, private val store: TapStore) {
  private class Target(val view: TextView, val params: LayoutParams)

  private val targets = mutableListOf<Target>()

  val size: Int
    get() = targets.size

  val centers: List<Point>
    get() = targets.map { target ->
      val corner = IntArray(2)
      target.view.getLocationOnScreen(corner)
      Point(maxOf(0, corner[0] + target.view.width / 2), maxOf(0, corner[1] + target.view.height / 2))
    }

  fun open() = store.points.forEach(::place)

  fun close() {
    save()
    targets.forEach { windows.remove(it.view) }
    targets.clear()
  }

  /** Each mode has its own number of points: fills what is missing and drops what is left over. */
  fun fit(plan: TapPlan) {
    while (size < plan.minimumPoints) {
      placeNext()
    }
    while (size > plan.maximumPoints) {
      dropLast()
    }
    save()
  }

  fun add() {
    placeNext()
    save()
  }

  fun remove() {
    dropLast()
    save()
  }

  /** The targets must let touches through while it runs, otherwise the taps would land on them. */
  fun setPassThrough(passes: Boolean) = targets.forEach {
    it.params.flags = if (passes) {
      it.params.flags or LayoutParams.FLAG_NOT_TOUCHABLE
    } else {
      it.params.flags and LayoutParams.FLAG_NOT_TOUCHABLE.inv()
    }
    it.view.alpha = if (passes) 0.35f else 1f
    windows.update(it.view, it.params)
  }

  fun keepInside() = targets.forEach { windows.keepInside(it.view, it.params) }

  private fun save() {
    store.points = targets.map { Point(it.params.x, it.params.y) }
  }

  private fun dropLast() = windows.remove(targets.removeAt(targets.lastIndex).view)

  private fun placeNext() {
    val screen = windows.screen
    val step = context.dp(68)
    val half = context.dp(SIDE / 2)
    place(Point(screen.x / 2 - half + (size % 3 - 1) * step, screen.y / 2 - half + size / 3 * step))
  }

  private fun place(at: Point) {
    val ring = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(0x66FF7440)
      setStroke(context.dp(3), TapColors.ORANGE)
    }
    val view = TextView(context).apply {
      gravity = Gravity.CENTER
      textSize = 18f
      setTextColor(Color.WHITE)
      setShadowLayer(context.dp(2).toFloat(), 0f, 0f, Color.BLACK)
      contentDescription = "Ponto de toque, arraste para posicionar"
      background = ring
      text = (targets.size + 1).toString()
    }
    val side = context.dp(SIDE)
    val screen = windows.screen
    val params = windows.params(side, side)
    params.x = at.x.coerceIn(0, maxOf(0, screen.x - side))
    params.y = at.y.coerceIn(0, maxOf(0, screen.y - side))
    targets += Target(view, params)
    windows.makeMovable(view, view, params, ::save)
    windows.add(view, params)
  }

  private companion object {
    const val SIDE = 56
  }
}
