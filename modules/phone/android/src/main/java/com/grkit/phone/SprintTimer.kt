package com.grkit.phone

/** Standing-start timer (0 to target). Crossing instants are interpolated between fixes. */
class SprintTimer(private val targetSpeed: Double) {
  var lastSeconds = Double.NaN
    private set
  var bestSeconds = Double.NaN
    private set

  private var armed = false
  private var running = false
  private var startedAtMs = 0.0
  private var previousMs = 0L
  private var previousSpeed = Double.NaN

  @Synchronized
  fun add(nowMs: Long, speed: Double) {
    if (speed.isNaN()) {
      return
    }
    if (!previousSpeed.isNaN() && nowMs - previousMs > MAX_GAP_MS) {
      armed = false
      running = false
    }
    if (speed < STANDSTILL_MS) {
      armed = true
      running = false
    } else {
      if (armed && !running) {
        running = true
        armed = false
        startedAtMs = crossing(nowMs, speed, STANDSTILL_MS)
      }
      if (running && speed >= targetSpeed) {
        lastSeconds = (crossing(nowMs, speed, targetSpeed) - startedAtMs) / 1000.0
        bestSeconds = if (bestSeconds.isNaN()) lastSeconds else minOf(bestSeconds, lastSeconds)
        running = false
      }
    }
    previousMs = nowMs
    previousSpeed = speed
  }

  private fun crossing(nowMs: Long, speed: Double, threshold: Double): Double {
    val fraction = (threshold - previousSpeed) / (speed - previousSpeed)

    return previousMs + fraction.coerceIn(0.0, 1.0) * (nowMs - previousMs)
  }

  private companion object {
    const val STANDSTILL_MS = 0.5
    const val MAX_GAP_MS = 2500L
  }
}
