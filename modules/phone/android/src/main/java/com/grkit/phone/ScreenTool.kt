package com.grkit.phone

import android.content.Context
import androidx.annotation.DrawableRes
import androidx.annotation.StringRes

/** The two tools that work over other apps, as the tiles and widgets see them. */
enum class ScreenTool(val page: String, @param:StringRes val label: Int, @param:DrawableRes val icon: Int) {
  TAPS("taps", R.string.tap_label, R.drawable.ic_tap) {
    override fun isOn(context: Context): Boolean = TapService.isShown

    override fun toggle(context: Context) = TapService.show(context, !TapService.isShown)
  },
  NIGHT("night", R.string.night_label, R.drawable.ic_moon) {
    override fun isOn(context: Context): Boolean = TapService.isEnabled && NightFilter.isEnabled(context)

    override fun toggle(context: Context) = NightFilter.setEnabled(context, !NightFilter.isEnabled(context))
  }, ;

  abstract fun isOn(context: Context): Boolean

  abstract fun toggle(context: Context)

  companion object {
    fun refreshAll(context: Context) {
      ToggleTile.refresh(context)
      ToggleWidget.refresh(context)
    }
  }
}
