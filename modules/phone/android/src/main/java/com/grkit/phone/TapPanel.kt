package com.grkit.phone

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/** The auto clicker settings as a floating panel over any app. The service owns the window, this is only its content. */
@SuppressLint("ViewConstructor")
class TapPanel(context: Context, private val host: Host, maximumHeight: Int) : LinearLayout(context) {
  interface Host {
    val plan: TapPlan

    fun switchMode(mode: String)

    /** The plan was edited in place. */
    fun planChanged()

    fun closePanel()
  }

  private val repeater = Handler(Looper.getMainLooper())
  private val content = LinearLayout(context).apply { orientation = VERTICAL }
  val grip: View = row()

  init {
    orientation = VERTICAL
    setPadding(context.dp(12), context.dp(4), context.dp(12), context.dp(12))
    background = context.roundBox(TapColors.PANEL, 16, TapColors.LINE)
    addView(header())
    val scroll = object : ScrollView(context) {
      override fun onMeasure(width: Int, height: Int) =
        super.onMeasure(width, MeasureSpec.makeMeasureSpec(maximumHeight - context.dp(68), MeasureSpec.AT_MOST))
    }
    scroll.addView(content)
    addView(scroll)
    fill()
  }

  private fun header(): View {
    val arrows = ImageView(context)
    arrows.setImageResource(R.drawable.ic_move)
    arrows.setColorFilter(TapColors.MUTE)
    val title = text("Ajustes do autoclicker", 16, TapColors.INK)
    title.setPadding(context.dp(8), 0, 0, 0)
    (grip as LinearLayout).run {
      addView(arrows, LayoutParams(context.dp(20), context.dp(20)))
      addView(title)
      contentDescription = "Arraste para mover os ajustes"
    }
    val close = ImageView(context)
    close.setImageResource(R.drawable.ic_close)
    close.setColorFilter(TapColors.INK)
    close.setPadding(context.dp(12), context.dp(12), context.dp(12), context.dp(12))
    close.contentDescription = "Fechar ajustes"
    close.setOnClickListener { host.closePanel() }

    return row().apply {
      addView(grip, LayoutParams(0, context.dp(48), 1f))
      addView(close, LayoutParams(context.dp(48), context.dp(48)))
    }
  }

  /** Rebuilds the rows, because each mode has its own. */
  fun fill() {
    content.removeAllViews()
    val plan = host.plan
    MODES.chunked(3).forEach { line ->
      content.addView(choices(line.map { (mode, label) -> Choice(label, mode == plan.mode) { host.switchMode(mode) } }))
    }
    times("Intervalo", TapPlan.SHORTEST_INTERVAL, 10, plan::interval::get, plan::interval::set)
    times("Espera pra começar", 0, 500, plan::delay::get, plan::delay::set)
    times(pressLabel(plan.mode), 10, 10, plan::press::get) { plan.press = minOf(TapPlan.LONGEST_GESTURE, it) }
    times("Variação (±)", 0, 10, plan::jitter::get, plan::jitter::set)
    if (plan.mode == TapPlan.SEQUENCE) {
      times("Pausa entre voltas", 0, 500, plan::cyclePause::get, plan::cyclePause::set)
    }
    fillLimit(plan)
  }

  private fun fillLimit(plan: TapPlan) {
    val byCount = plan.maxCycles > 0
    val byTime = !byCount && plan.maxMillis > 0
    val label = text("Parar", 14, TapColors.MUTE)
    label.setPadding(0, context.dp(10), 0, 0)
    content.addView(label)
    content.addView(
      choices(
        listOf(
          Choice("Pra sempre", !byCount && !byTime) { limit(0, 0) },
          Choice("Por vezes", byCount) { limit(TapPlan.USUAL_CYCLES, 0) },
          Choice("Por tempo", byTime) { limit(0, TapPlan.USUAL_MILLIS) },
        ),
      ),
    )
    if (byCount) {
      stepper(if (plan.mode == TapPlan.SEQUENCE) "Voltas" else "Vezes", { plan.maxCycles.toString() }) {
        plan.maxCycles = TapPlan.nextCount(plan.maxCycles, it)
      }
    } else if (byTime) {
      times("Tempo total", 1000, 1000, plan::maxMillis::get, plan::maxMillis::set)
    }
  }

  private fun limit(cycles: Long, millis: Long) {
    host.plan.maxCycles = cycles
    host.plan.maxMillis = millis
    host.planChanged()
    fill()
  }

  private fun times(label: String, minimum: Long, finest: Long, read: () -> Long, write: (Long) -> Unit) =
    stepper(label, { TapPlan.describe(read()) }) { up -> write(TapPlan.nextMillis(read(), up, minimum, finest)) }

  private fun stepper(label: String, value: () -> String, move: (up: Boolean) -> Unit) {
    val shown = text(value(), 15, TapColors.INK)
    shown.gravity = Gravity.CENTER
    shown.typeface = Typeface.DEFAULT_BOLD
    val step = { up: Boolean ->
      move(up)
      shown.text = value()
    }
    val line = row()
    line.setPadding(0, context.dp(6), 0, 0)
    line.addView(text(label, 14, TapColors.MUTE), LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f))
    line.addView(key("−", "Diminuir $label") { step(false) }, LayoutParams(context.dp(46), context.dp(44)))
    line.addView(shown, LayoutParams(context.dp(76), LayoutParams.WRAP_CONTENT))
    line.addView(key("+", "Aumentar $label") { step(true) }, LayoutParams(context.dp(46), context.dp(44)))
    content.addView(line)
  }

  /** One step per tap, many while held. The change is stored when the finger leaves. */
  @SuppressLint("ClickableViewAccessibility") // The touch listener calls performClick for a tap.
  private fun key(sign: String, description: String, step: () -> Unit): View {
    val key = text(sign, 22, TapColors.INK)
    key.gravity = Gravity.CENTER
    key.background = context.roundBox(TapColors.KEY, 10)
    key.contentDescription = description
    val holdAfter = ViewConfiguration.getLongPressTimeout().toLong()
    val repeat = object : Runnable {
      override fun run() {
        step()
        repeater.postDelayed(this, REPEAT_MS)
      }
    }
    key.setOnClickListener {
      step()
      host.planChanged()
    }
    key.setOnTouchListener { view, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          view.alpha = 0.6f
          repeater.postDelayed(repeat, holdAfter)
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          view.alpha = 1f
          repeater.removeCallbacks(repeat)
          if (event.actionMasked == MotionEvent.ACTION_UP && event.eventTime - event.downTime < holdAfter) {
            view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
            view.performClick()
          } else {
            host.planChanged()
          }
        }
      }
      true
    }

    return key
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    repeater.removeCallbacksAndMessages(null)
  }

  private class Choice(val label: String, val selected: Boolean, val action: () -> Unit)

  private fun choices(options: List<Choice>): View {
    val line = row()
    options.forEach { option ->
      val view = text(option.label, 14, if (option.selected) Color.BLACK else TapColors.INK)
      view.gravity = Gravity.CENTER
      view.background = context.roundBox(if (option.selected) TapColors.ORANGE else TapColors.KEY, 10)
      view.isSelected = option.selected
      view.setOnClickListener { option.action() }
      val cell = LayoutParams(0, context.dp(44), 1f)
      cell.setMargins(context.dp(2), context.dp(4), context.dp(2), 0)
      line.addView(view, cell)
    }

    return line
  }

  private fun row() = LinearLayout(context).apply { gravity = Gravity.CENTER_VERTICAL }

  private fun text(value: String, size: Int, color: Int) = TextView(context).apply {
    text = value
    textSize = size.toFloat()
    setTextColor(color)
  }

  companion object {
    const val WIDTH_DP = 278
    private const val REPEAT_MS = 90L
    private val MODES = listOf(
      TapPlan.SINGLE to "Um ponto",
      TapPlan.SEQUENCE to "Sequência",
      TapPlan.TOGETHER to "Juntos",
      TapPlan.SWIPE to "Deslizar",
      TapPlan.HOLD to "Segurar",
    )

    private fun pressLabel(mode: String): String = when (mode) {
      TapPlan.SWIPE -> "Duração do deslize"
      TapPlan.HOLD -> "Tempo segurando"
      else -> "Duração do toque"
    }
  }
}
