package com.grkit.phone

import android.content.Context
import android.graphics.Point
import org.json.JSONException
import org.json.JSONObject

/** What the auto clicker keeps between uses. */
class TapStore(context: Context) {
  private val store = context.getSharedPreferences("taps", Context.MODE_PRIVATE)

  /** The plan as saved, or `{}` before the first one. */
  val planText: String
    get() = store.getString("plan", null) ?: "{}"

  var points: List<Point>
    get() = store.getString("points", null).orEmpty().split(";").mapNotNull { pair ->
      val (x, y) = pair.split(",").map(String::toIntOrNull).takeIf { it.size == 2 } ?: return@mapNotNull null
      if (x == null || y == null) null else Point(x, y)
    }
    set(value) = store.edit().putString("points", value.joinToString(";") { "${it.x},${it.y}" }).apply()

  fun barPlace(usual: Point) = Point(store.getInt("barX", usual.x), store.getInt("barY", usual.y))

  fun saveBarPlace(x: Int, y: Int) = store.edit().putInt("barX", x).putInt("barY", y).apply()

  /** Each mode remembers its own press time. */
  fun pressOf(mode: String): Long = store.getLong("press-$mode", TapPlan.usualPress(mode))

  fun save(plan: TapPlan) = savePlan(
    JSONObject()
      .put("mode", plan.mode)
      .put("delay", plan.delay)
      .put("interval", plan.interval)
      .put("jitter", plan.jitter)
      .put("press", plan.press)
      .put("cyclePause", plan.cyclePause)
      .put("maxCycles", plan.maxCycles)
      .put("maxMillis", plan.maxMillis)
      .toString(),
    plan,
  )

  /** Saves what the page sent. `{}` goes back to the usual plan and forgets the press times. */
  fun save(json: String): TapPlan {
    val plan = read(json)
    if (JSONObject(json).has("mode")) {
      savePlan(json, plan)
    } else {
      val editor = store.edit().putString("plan", json)
      TapPlan.MODES.forEach { editor.remove("press-$it") }
      editor.apply()
    }

    return plan
  }

  private fun savePlan(json: String, plan: TapPlan) =
    store.edit().putString("plan", json).putLong("press-${plan.mode}", plan.press).apply()

  fun plan(): TapPlan = read(planText)

  private fun read(json: String): TapPlan {
    val usual = TapPlan()

    return try {
      val source = JSONObject(json)
      TapPlan(
        mode = source.optString("mode", usual.mode).takeIf(TapPlan.MODES::contains) ?: usual.mode,
        delay = maxOf(0, source.optLong("delay", usual.delay)),
        interval = maxOf(TapPlan.SHORTEST_INTERVAL, source.optLong("interval", usual.interval)),
        jitter = maxOf(0, source.optLong("jitter", usual.jitter)),
        press = maxOf(1, source.optLong("press", usual.press)),
        cyclePause = maxOf(0, source.optLong("cyclePause", usual.cyclePause)),
        maxCycles = maxOf(0, source.optLong("maxCycles", 0)),
        maxMillis = maxOf(0, source.optLong("maxMillis", 0)),
      )
    } catch (_: JSONException) {
      usual
    }
  }
}
