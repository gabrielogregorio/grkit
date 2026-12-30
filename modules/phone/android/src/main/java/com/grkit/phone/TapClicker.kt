package com.grkit.phone

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityService.GestureResultCallback
import android.accessibilityservice.GestureDescription
import android.graphics.Path
import android.graphics.Point
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.WindowManager.LayoutParams
import android.widget.Toast
import java.util.Random

/** The auto clicker on the screen: bar, targets, settings panel and the taps themselves. */
class TapClicker(private val service: AccessibilityService, private val onShown: () -> Unit) : TapBar.Actions, TapPanel.Host {
  private val store = TapStore(service)
  private val windows = FloatingWindows(service)
  private val handler = Handler(Looper.getMainLooper())
  private val random = Random()
  private val targets = TapTargets(service, windows, store)
  private val barParams = windows.params(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT)
  private var bar: TapBar? = null
  private var panel: TapPanel? = null
  private var panelParams = windows.params(0, LayoutParams.WRAP_CONTENT)
  private var session = 0
  private var startedAt = 0L

  override var plan = store.plan()
    private set
  var running = false
    private set
  var steps = 0L
    private set

  /** Grows when the floating panel changes the plan, so an open page knows it must read it again. */
  var edits = 0
    private set

  val isShown: Boolean
    get() = bar != null

  fun configure(newPlan: TapPlan) {
    stop()
    plan = newPlan
    panel?.fill()
    if (isShown) {
      targets.fit(plan)
      paint()
    }
  }

  fun open() {
    if (isShown) {
      return
    }
    val opened = TapBar(service, this)
    bar = opened
    val place = store.barPlace(Point(service.dp(8), service.dp(140)))
    barParams.x = place.x
    barParams.y = place.y
    windows.makeMovable(opened.grip, opened, barParams) { store.saveBarPlace(barParams.x, barParams.y) }
    targets.open()
    targets.fit(plan)
    windows.add(opened, barParams)
    opened.post { windows.keepInside(opened, barParams) }
    paint()
    onShown()
  }

  override fun closeBar() {
    stop()
    val current = bar ?: return
    closePanel()
    targets.close()
    windows.remove(current)
    bar = null
    onShown()
  }

  /** The screen turned: everything goes back inside it. */
  fun screenChanged() {
    stop()
    closePanel()
    handler.post {
      bar?.let {
        windows.keepInside(it, barParams)
        targets.keepInside()
      }
    }
  }

  override fun togglePanel() {
    if (panel != null) {
      closePanel()

      return
    }
    val barWidth = bar?.width ?: return
    val screen = windows.screen
    val width = minOf(service.dp(TapPanel.WIDTH_DP), screen.x - service.dp(16))
    val opened = TapPanel(service, this, screen.y * 4 / 5)
    panel = opened
    panelParams = windows.params(width, LayoutParams.WRAP_CONTENT)
    val right = barParams.x + barWidth + service.dp(6)
    val left = barParams.x - width - service.dp(6)
    // Beside the bar when it fits, otherwise against the far edge.
    panelParams.x = when {
      right + width <= screen.x -> right
      left >= 0 -> left
      barParams.x > screen.x / 2 -> 0
      else -> screen.x - width
    }
    panelParams.y = barParams.y
    windows.makeMovable(opened.grip, opened, panelParams) {}
    windows.add(opened, panelParams)
    settlePanel()
  }

  /** The height depends on the mode, so the panel can only be placed after the layout. */
  private fun settlePanel() {
    panel?.let { it.post { windows.keepInside(it, panelParams) } }
  }

  override fun closePanel() {
    panel?.let(windows::remove)
    panel = null
  }

  override fun switchMode(mode: String) {
    plan.mode = mode
    plan.press = store.pressOf(mode)
    planChanged()
    val before = targets.size
    targets.fit(plan)
    paint()
    panel?.let {
      it.fill()
      if (targets.size > before) {
        // New targets open above the panel: put it back on top.
        windows.remove(it)
        windows.add(it, panelParams)
      }
    }
    settlePanel()
  }

  override fun planChanged() {
    edits += 1
    store.save(plan)
  }

  override fun addPoint() {
    if (targets.size < plan.maximumPoints) {
      targets.add()
      paint()
    }
  }

  override fun removePoint() {
    if (targets.size > plan.minimumPoints) {
      targets.remove()
      paint()
    }
  }

  private fun paint() {
    bar?.show(running, plan, targets.size)
  }

  override fun toggleRun() = if (running) stop() else start()

  private fun start() {
    val current = bar ?: return
    closePanel()
    running = true
    session += 1
    steps = 0
    targets.setPassThrough(true)
    barParams.flags = barParams.flags or LayoutParams.FLAG_KEEP_SCREEN_ON
    windows.update(current, barParams)
    val wait = maxOf(PASS_THROUGH_MS, plan.delay)
    startedAt = SystemClock.uptimeMillis() + wait
    paint()
    val run = session
    handler.postDelayed({ step(run) }, wait)
    tick(run)
  }

  fun stop() {
    if (!running) {
      return
    }
    running = false
    session += 1
    targets.setPassThrough(false)
    barParams.flags = barParams.flags and LayoutParams.FLAG_KEEP_SCREEN_ON.inv()
    bar?.let { windows.update(it, barParams) }
    paint()
  }

  private fun tick(run: Int) {
    if (run != session) {
      return
    }
    val elapsed = SystemClock.uptimeMillis() - startedAt
    bar?.count(if (elapsed < 0) "em ${(999 - elapsed) / 1000} s" else "${steps}x")
    handler.postDelayed({ tick(run) }, COUNTER_MS)
  }

  private fun step(run: Int) {
    if (run != session) {
      return
    }
    val began = SystemClock.uptimeMillis()
    if (plan.finished(steps, targets.size, began - startedAt)) {
      stop()

      return
    }
    val result = object : GestureResultCallback() {
      override fun onCompleted(description: GestureDescription) {
        if (run == session) {
          steps += 1
          val wait = plan.waitAfter(steps, targets.size, SystemClock.uptimeMillis() - began, random)
          handler.postDelayed({ step(run) }, wait)
        }
      }

      override fun onCancelled(description: GestureDescription) {
        handler.postDelayed({ step(run) }, AFTER_TOUCH_MS)
      }
    }
    if (!service.dispatchGesture(gesture(), result, handler)) {
      stop()
      Toast.makeText(service, "O Android recusou o toque automático.", Toast.LENGTH_LONG).show()
    }
  }

  private fun gesture(): GestureDescription {
    val points = targets.centers
    val paths = when (plan.mode) {
      TapPlan.SWIPE -> listOf(pathThrough(points))
      TapPlan.TOGETHER -> points.map { pathThrough(listOf(it)) }
      else -> listOf(pathThrough(listOf(points[(steps % points.size).toInt()])))
    }
    val builder = GestureDescription.Builder()
    paths.forEach { builder.addStroke(GestureDescription.StrokeDescription(it, 0, plan.gestureMillis)) }

    return builder.build()
  }

  private fun pathThrough(points: List<Point>): Path {
    val path = Path()
    points.forEachIndexed { index, point ->
      if (index == 0) {
        path.moveTo(point.x.toFloat(), point.y.toFloat())
      } else {
        path.lineTo(point.x.toFloat(), point.y.toFloat())
      }
    }

    return path
  }

  private companion object {
    /** After a real finger interrupts a gesture, wait this long so the person can reach the stop button. */
    const val AFTER_TOUCH_MS = 600L

    /** The window manager needs a moment to let touches through the targets. */
    const val PASS_THROUGH_MS = 250L
    const val COUNTER_MS = 200L
  }
}
