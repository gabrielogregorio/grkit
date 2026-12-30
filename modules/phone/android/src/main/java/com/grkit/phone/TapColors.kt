package com.grkit.phone

import android.content.Context
import android.graphics.drawable.GradientDrawable

object TapColors {
  const val ORANGE = 0xFFFF7440.toInt()
  const val INK = 0xFFECEDEA.toInt()
  const val MUTE = 0xFFA9AFB2.toInt()
  const val KEY = 0xFF34393C.toInt()
  const val LINE = 0xFF575D61.toInt()
  const val BAR = 0xF01F2224.toInt()
  const val PANEL = 0xF61F2224.toInt()
}

fun Context.roundBox(color: Int, radius: Int, outline: Int? = null): GradientDrawable = GradientDrawable().also {
  it.setColor(color)
  it.cornerRadius = dp(radius).toFloat()
  if (outline != null) {
    it.setStroke(dp(1), outline)
  }
}
