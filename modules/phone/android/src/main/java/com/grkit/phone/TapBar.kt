package com.grkit.phone

import android.annotation.SuppressLint
import android.content.Context
import android.view.Gravity
import android.view.View
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.annotation.DrawableRes

/** The floating column of buttons of the auto clicker. */
@SuppressLint("ViewConstructor", "SetTextI18n") // Built only here, and the app speaks one language.
class TapBar(context: Context, private val actions: Actions) : LinearLayout(context) {
  interface Actions {
    fun toggleRun()

    fun addPoint()

    fun removePoint()

    fun togglePanel()

    fun closeBar()
  }

  private class Key(val box: LinearLayout, val icon: ImageView, val label: TextView)

  private val move = key(R.drawable.ic_move, "Mover")
  private val play = key(R.drawable.ic_play, "Começar", actions::toggleRun)
  private val counter = TextView(context)
  private val add = key(R.drawable.ic_add, "Ponto", actions::addPoint)
  private val remove = key(R.drawable.ic_remove, "Tirar", actions::removePoint)
  private val settings = key(R.drawable.ic_tune, "Ajustes", actions::togglePanel)
  private val close = key(R.drawable.ic_close, "Fechar", actions::closeBar)

  val grip: View = move.box

  init {
    orientation = VERTICAL
    setPadding(context.dp(4), context.dp(4), context.dp(4), context.dp(4))
    background = context.roundBox(TapColors.BAR, 16, TapColors.LINE)
    play.icon.setColorFilter(TapColors.ORANGE)
    counter.setTextColor(TapColors.INK)
    counter.textSize = 12f
    counter.gravity = Gravity.CENTER
    listOf(move.box, play.box, counter, add.box, remove.box, settings.box, close.box).forEach {
      addView(it, LayoutParams(context.dp(62), LayoutParams.WRAP_CONTENT))
    }
  }

  fun show(running: Boolean, plan: TapPlan, points: Int) {
    play.icon.setImageResource(if (running) R.drawable.ic_stop else R.drawable.ic_play)
    play.label.text = if (running) "Parar" else "Começar"
    play.box.contentDescription = play.label.text
    counter.visibility = visibleIf(running)
    settings.box.visibility = visibleIf(!running)
    close.box.visibility = visibleIf(!running)
    add.box.visibility = visibleIf(!running && plan.maximumPoints > 1)
    remove.box.visibility = visibleIf(!running && plan.maximumPoints > 1)
    add.box.alpha = if (points < plan.maximumPoints) 1f else 0.35f
    remove.box.alpha = if (points > plan.minimumPoints) 1f else 0.35f
  }

  fun count(text: String) {
    counter.text = text
  }

  private fun visibleIf(visible: Boolean): Int = if (visible) VISIBLE else GONE

  private fun key(@DrawableRes icon: Int, label: String, action: (() -> Unit)? = null): Key {
    val image = ImageView(context)
    image.setImageResource(icon)
    image.setColorFilter(TapColors.INK)
    val text = TextView(context)
    text.text = label
    text.setTextColor(TapColors.INK)
    text.textSize = 11f
    text.gravity = Gravity.CENTER
    val box = LinearLayout(context)
    box.orientation = VERTICAL
    box.gravity = Gravity.CENTER
    box.minimumHeight = context.dp(50)
    box.contentDescription = label
    box.addView(image, LayoutParams(context.dp(24), context.dp(24)))
    box.addView(text)
    if (action != null) {
      box.setOnClickListener { action() }
    }

    return Key(box, image, text)
  }
}
