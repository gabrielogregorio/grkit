package com.grkit.phone

import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/** Quick settings button that turns one of the accessibility tools on and off. */
abstract class ToggleTile(private val tool: ScreenTool) : TileService() {
  override fun onStartListening() = paint()

  override fun onClick() {
    if (TapService.isEnabled) {
      tool.toggle(this)
      paint()
    } else {
      openPage()
    }
  }

  @Suppress("DEPRECATION")
  private fun openPage() {
    // From Android 14 on, the Intent form throws.
    if (Build.VERSION.SDK_INT >= 34) {
      startActivityAndCollapse(openAppPending(this, tool.ordinal + 1, tool.page))
    } else {
      startActivityAndCollapse(openAppIntent(this, tool.page))
    }
  }

  private fun paint() {
    qsTile?.let {
      it.state = if (tool.isOn(this)) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
      it.updateTile()
    }
  }

  companion object {
    fun refresh(context: Context) = listOf(TapTile::class.java, NightTile::class.java).forEach {
      requestListeningState(context, ComponentName(context, it))
    }
  }
}

class TapTile : ToggleTile(ScreenTool.TAPS)

class NightTile : ToggleTile(ScreenTool.NIGHT)
