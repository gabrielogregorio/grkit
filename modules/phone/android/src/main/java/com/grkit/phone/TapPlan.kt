package com.grkit.phone

import java.util.Locale
import java.util.Random

/** When and where the auto clicker taps. No Android classes, so it is tested on the JVM. */
class TapPlan(
  var mode: String = SINGLE,
  var delay: Long = 3000,
  var interval: Long = 1000,
  var jitter: Long = 0,
  var press: Long = 40,
  var cyclePause: Long = 0,
  /** Zero means no limit. */
  var maxCycles: Long = 0,
  var maxMillis: Long = 0,
) {
  private val hasOnePoint: Boolean
    get() = mode == SINGLE || mode == HOLD

  val minimumPoints: Int
    get() = if (hasOnePoint) 1 else 2

  val maximumPoints: Int
    get() = when {
      hasOnePoint -> 1
      mode == TOGETHER -> MAX_FINGERS
      else -> MAX_POINTS
    }

  val gestureMillis: Long
    get() = press.coerceIn(1, LONGEST_GESTURE)

  /** Gestures in one cycle: a sequence spends one per point, the other modes do everything at once. */
  private fun stepsPerCycle(points: Int): Int = if (mode == SEQUENCE) maxOf(1, points) else 1

  /** The interval counts from the start of one gesture to the start of the next, never overlapping them. */
  fun waitAfter(doneSteps: Long, points: Int, sinceGestureStart: Long, random: Random): Long {
    val cycleEnded = doneSteps % stepsPerCycle(points) == 0L
    val variation = if (jitter > 0) ((random.nextDouble() * 2 - 1) * jitter).toLong() else 0
    val target = interval + variation + if (cycleEnded && mode == SEQUENCE) cyclePause else 0

    return maxOf(1, target - sinceGestureStart)
  }

  fun finished(doneSteps: Long, points: Int, elapsed: Long): Boolean =
    (maxCycles > 0 && doneSteps / stepsPerCycle(points) >= maxCycles) || (maxMillis > 0 && elapsed >= maxMillis)

  companion object {
    const val SINGLE = "single"
    const val SEQUENCE = "sequence"
    const val TOGETHER = "together"
    const val SWIPE = "swipe"
    const val HOLD = "hold"
    val MODES = listOf(SINGLE, SEQUENCE, TOGETHER, SWIPE, HOLD)
    const val SHORTEST_INTERVAL = 20L
    const val USUAL_CYCLES = 100L
    const val USUAL_MILLIS = 300_000L
    const val LONGEST_GESTURE = 59_000L
    private const val MAX_FINGERS = 10
    private const val MAX_POINTS = 20

    fun usualPress(mode: String): Long = when (mode) {
      SWIPE -> 400
      HOLD -> 2000
      else -> 40
    }

    /** Next round value of a − or + button: small steps for short times, larger ones for long times, never under [finest]. */
    fun nextMillis(value: Long, up: Boolean, minimum: Long, finest: Long): Long {
      val step = when (if (up) value else value - 1) {
        in Long.MIN_VALUE..<100 -> 10L
        in 100..<1000 -> 50L
        in 1000..<10_000 -> 500L
        in 10_000..<60_000 -> 5000L
        else -> 60_000L
      }

      return maxOf(minimum, next(value, maxOf(finest, step), up))
    }

    fun nextCount(value: Long, up: Boolean): Long {
      val step = when (if (up) value else value - 1) {
        in Long.MIN_VALUE..<10 -> 1L
        in 10..<100 -> 10L
        in 100..<1000 -> 50L
        else -> 500L
      }

      return maxOf(1, next(value, step, up))
    }

    private fun next(value: Long, step: Long, up: Boolean): Long =
      if (up) (value / step + 1) * step else (value - 1) / step * step

    fun describe(millis: Long): String = when {
      millis == 0L -> "0"
      millis < 1000 -> "$millis ms"
      millis < 60_000 && millis % 1000 == 0L -> "${millis / 1000} s"
      millis < 60_000 -> "${String.format(Locale.ROOT, "%.1f", millis / 1000.0).replace('.', ',')} s"
      else -> {
        val seconds = millis % 60_000 / 1000
        "${millis / 60_000} min${if (seconds > 0) " $seconds s" else ""}"
      }
    }
  }
}
