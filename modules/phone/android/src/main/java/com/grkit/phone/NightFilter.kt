package com.grkit.phone

import android.accessibilityservice.AccessibilityService
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.SharedPreferences
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager.LayoutParams
import org.json.JSONException
import org.json.JSONObject
import java.time.ZonedDateTime

/** Colored layer over the whole screen. Touches pass through it. Lives inside the accessibility service. */
class NightFilter(private val service: AccessibilityService) {
  private val windows = FloatingWindows(service)
  private val handler = Handler(Looper.getMainLooper())
  private var layer: View? = null
  private var plan = read(service)
  private val check = Runnable(::apply)
  private val clock = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = apply()
  }

  init {
    val moments = IntentFilter(Intent.ACTION_SCREEN_ON)
    moments.addAction(Intent.ACTION_TIME_CHANGED)
    moments.addAction(Intent.ACTION_TIMEZONE_CHANGED)
    service.registerReceiver(clock, moments)
    live = this
    apply()
  }

  fun close() {
    handler.removeCallbacks(check)
    service.unregisterReceiver(clock)
    paint(0)
    live = null
  }

  private fun apply() {
    handler.removeCallbacks(check)
    val strength = if (preview && plan.enabled) 1.0 else plan.strength(ZonedDateTime.now())
    paint(plan.color(strength))
    // The handler sleeps with the phone, and the screen-on broadcast catches up.
    if (plan.enabled && plan.mode != NightPlan.MANUAL) {
      handler.postDelayed(check, CHECK_MS)
    }
  }

  private fun paint(color: Int) {
    val current = layer
    if (color == 0) {
      current?.let(windows::remove)
      layer = null
    } else if (current == null) {
      layer = View(service).also {
        it.setBackgroundColor(color)
        windows.add(it, coverAll())
      }
    } else {
      current.setBackgroundColor(color)
    }
  }

  /** A centered square covers the screen in both orientations, bars and cutout included. */
  private fun coverAll(): LayoutParams {
    val size = windows.screen
    val side = maxOf(size.x, size.y) + 200
    val params = windows.params(side, side, LayoutParams.FLAG_NOT_TOUCHABLE)
    params.gravity = Gravity.CENTER
    if (Build.VERSION.SDK_INT >= 30) {
      params.fitInsetsTypes = 0
    }

    return params
  }

  companion object {
    private const val CHECK_MS = 20_000L
    private var live: NightFilter? = null
    private var preview = false

    private fun store(context: Context): SharedPreferences = context.getSharedPreferences("night", Context.MODE_PRIVATE)

    private fun read(context: Context): NightPlan {
      val saved = store(context)
      val usual = NightPlan(enabled = saved.getBoolean("enabled", false))

      return try {
        val source = JSONObject(saved.getString("plan", null) ?: "{}")
        usual.copy(
          mode = source.optString("mode", usual.mode),
          tone = source.optDouble("tone", usual.tone),
          intensity = source.optDouble("intensity", usual.intensity),
          dim = source.optDouble("dim", usual.dim),
          start = source.optInt("start", usual.start),
          end = source.optInt("end", usual.end),
          fadeMinutes = source.optInt("fade", usual.fadeMinutes),
          latitude = source.optDouble("latitude", Double.NaN),
          longitude = source.optDouble("longitude", Double.NaN),
        )
      } catch (error: JSONException) {
        Log.w("GRKit", "night plan unreadable", error)
        usual
      }
    }

    fun isEnabled(context: Context): Boolean = store(context).getBoolean("enabled", false)

    fun setEnabled(context: Context, enabled: Boolean) {
      store(context).edit().putBoolean("enabled", enabled).apply()
      reload(context)
      ScreenTool.refreshAll(context)
    }

    fun configure(context: Context, json: String) {
      store(context).edit().putString("plan", json).apply()
      reload(context)
    }

    /** While the settings page is open and the filter is on, it shows at full strength even outside the schedule. */
    fun setPreview(active: Boolean) {
      preview = active
      live?.apply()
    }

    private fun reload(context: Context) {
      live?.let {
        it.plan = read(context)
        it.apply()
      }
    }

    fun state(context: Context): String {
      val plan = live?.plan ?: read(context)

      return JSONObject()
        .put("allowed", live != null)
        .put("enabled", plan.enabled)
        .put("strength", plan.strength(ZonedDateTime.now()))
        .put("blueCut", NightPlan.blueCut(plan.color(1.0)))
        .toString()
    }
  }
}
