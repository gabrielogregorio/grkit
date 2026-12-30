package com.grkit.phone

import android.accessibilityservice.AccessibilityService
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.res.Configuration
import android.provider.Settings
import android.view.KeyEvent
import android.view.accessibility.AccessibilityEvent
import android.widget.Toast
import org.json.JSONObject

/** The accessibility service: hosts the night filter and the auto clicker. It never reads the screen. */
class TapService : AccessibilityService() {
  private var clicker: TapClicker? = null
  private var night: NightFilter? = null
  private var swallowsVolume = false
  private val screenOff = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      clicker?.stop()
    }
  }

  override fun onServiceConnected() {
    live = this
    clicker = TapClicker(this) { ScreenTool.refreshAll(this) }
    night = NightFilter(this)
    registerReceiver(screenOff, IntentFilter(Intent.ACTION_SCREEN_OFF))
    ScreenTool.refreshAll(this)
  }

  override fun onUnbind(intent: Intent?): Boolean {
    if (live === this) {
      clicker?.closeBar()
      night?.close()
      unregisterReceiver(screenOff)
      live = null
      ScreenTool.refreshAll(this)
    }

    return super.onUnbind(intent)
  }

  /** Nothing is read from other apps. */
  override fun onAccessibilityEvent(event: AccessibilityEvent) = Unit

  override fun onInterrupt() {
    clicker?.stop()
  }

  /** Volume down always stops, even when the taps are too fast to reach the button. */
  override fun onKeyEvent(event: KeyEvent): Boolean {
    val current = clicker
    if (event.keyCode != KeyEvent.KEYCODE_VOLUME_DOWN || current == null) {
      return false
    }
    if (event.action == KeyEvent.ACTION_DOWN && current.running) {
      current.stop()
      swallowsVolume = true

      return true
    }
    val swallowed = swallowsVolume
    if (event.action == KeyEvent.ACTION_UP) {
      swallowsVolume = false
    }

    return swallowed
  }

  override fun onConfigurationChanged(configuration: Configuration) {
    super.onConfigurationChanged(configuration)
    clicker?.takeIf(TapClicker::isShown)?.screenChanged()
  }

  /** Called by the page, the tile and the widget, always on the main thread. */
  companion object {
    private var live: TapService? = null

    val isEnabled: Boolean
      get() = live != null

    val isShown: Boolean
      get() = live?.clicker?.isShown == true

    fun show(context: Context, visible: Boolean) {
      val clicker = live?.clicker
      when {
        clicker == null -> if (visible) openSettings(context)
        visible -> clicker.open()
        else -> clicker.closeBar()
      }
    }

    fun openSettings(context: Context) {
      Toast.makeText(context, "Ligue o GRKit em Apps instalados", Toast.LENGTH_LONG).show()
      context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    fun configure(context: Context, json: String) {
      val plan = TapStore(context).save(json)
      live?.clicker?.configure(plan)
    }

    fun state(): String {
      val clicker = live?.clicker

      return JSONObject()
        .put("enabled", clicker != null)
        .put("shown", clicker?.isShown == true)
        .put("running", clicker?.running == true)
        .put("steps", clicker?.steps ?: 0)
        .put("edits", clicker?.edits ?: 0)
        .toString()
    }
  }
}
