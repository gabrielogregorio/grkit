package com.grkit.phone

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.PixelFormat
import android.graphics.Point
import android.os.Build
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.view.WindowManager.LayoutParams
import kotlin.math.hypot
import kotlin.math.roundToInt

fun Context.dp(value: Int): Int = (value * resources.displayMetrics.density).roundToInt()

/** Windows of the accessibility service, over any app. */
class FloatingWindows(private val context: Context) {
  private val manager = context.getSystemService(WindowManager::class.java)

  @Suppress("DEPRECATION") // The replacement needs Android 11.
  val screen: Point
    get() = Point().also(manager.defaultDisplay::getRealSize)

  fun params(width: Int, height: Int, extraFlags: Int = LayoutParams.FLAG_NOT_TOUCH_MODAL): LayoutParams {
    val params = LayoutParams(
      width,
      height,
      LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      LayoutParams.FLAG_NOT_FOCUSABLE or LayoutParams.FLAG_LAYOUT_IN_SCREEN or LayoutParams.FLAG_LAYOUT_NO_LIMITS or extraFlags,
      PixelFormat.TRANSLUCENT,
    )
    params.gravity = Gravity.TOP or Gravity.LEFT
    if (Build.VERSION.SDK_INT >= 30) {
      params.layoutInDisplayCutoutMode = LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
    }

    return params
  }

  fun add(view: View, params: LayoutParams) = manager.addView(view, params)

  fun remove(view: View) = manager.removeView(view)

  fun update(view: View, params: LayoutParams) = manager.updateViewLayout(view, params)

  fun keepInside(view: View, params: LayoutParams) {
    val size = screen
    params.x = params.x.coerceIn(0, maxOf(0, size.x - view.width))
    params.y = params.y.coerceIn(0, maxOf(0, size.y - view.height))
    if (view.isAttachedToWindow) {
      update(view, params)
    }
  }

  /** Dragging [grip] moves the window of [view]. */
  @SuppressLint("ClickableViewAccessibility") // A grip only drags; it has no click to announce.
  fun makeMovable(grip: View, view: View, params: LayoutParams, onMoved: () -> Unit) {
    val slop = ViewConfiguration.get(context).scaledTouchSlop / 2f
    var from = Pair(0f, 0f)
    var start = Point()
    var dragging = false
    grip.setOnTouchListener { _, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          from = Pair(event.rawX, event.rawY)
          start = Point(params.x, params.y)
          dragging = false
        }
        MotionEvent.ACTION_MOVE -> {
          val across = event.rawX - from.first
          val down = event.rawY - from.second
          dragging = dragging || hypot(across, down) > slop
          if (dragging) {
            params.x = start.x + across.roundToInt()
            params.y = start.y + down.roundToInt()
            keepInside(view, params)
          }
        }
        MotionEvent.ACTION_UP -> onMoved()
      }
      true
    }
  }
}
