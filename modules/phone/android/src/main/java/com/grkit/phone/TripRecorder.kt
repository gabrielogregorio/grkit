package com.grkit.phone

import kotlin.math.abs
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/** One GPS fix. Unknown values are NaN. */
data class TripFix(
  val ms: Long,
  val latitude: Double,
  val longitude: Double,
  val altitude: Double,
  val speed: Double,
  val accuracy: Double,
)

/**
 * Trip arithmetic with no Android dependency, so it can be tested on a plain JVM.
 * Distance integrates the Doppler speed while fixes are continuous, because summing
 * position-to-position hops counts GPS jitter as travel when the phone is parked.
 */
class TripRecorder {
  var distanceMeters = 0.0
    private set
  var maxSpeed = 0.0
    private set
  var ascentMeters = 0.0
    private set
  var descentMeters = 0.0
    private set
  var movingMs = 0L
    private set
  var acceptedFixes = 0
    private set
  var rejectedFixes = 0
    private set

  private var activeMs = 0L
  private var resumedAtMs: Long? = null
  private var previous: TripFix? = null
  private var consecutiveRejections = 0
  private var smoothedAltitude = Double.NaN
  private var referenceAltitude = Double.NaN

  @get:Synchronized
  val isRunning: Boolean
    get() = resumedAtMs != null

  @Synchronized
  fun resume(nowMs: Long) {
    if (resumedAtMs == null) {
      resumedAtMs = nowMs
      previous = null
    }
  }

  @Synchronized
  fun pause(nowMs: Long) {
    resumedAtMs?.let {
      activeMs += nowMs - it
      resumedAtMs = null
      previous = null
    }
  }

  @Synchronized
  fun elapsedMs(nowMs: Long): Long = activeMs + (resumedAtMs?.let { nowMs - it } ?: 0)

  @Synchronized
  fun movingAverage(): Double = if (movingMs == 0L) 0.0 else distanceMeters / (movingMs / 1000.0)

  /** Returns true when the fix was good enough to count. */
  @Synchronized
  fun add(fix: TripFix): Boolean {
    if (resumedAtMs == null) {
      return false
    }
    if (fix.accuracy > MAX_ACCURACY_M) {
      rejectedFixes += 1

      return false
    }
    val before = previous
    val gapMs = if (before == null) 0 else fix.ms - before.ms
    if (before != null && gapMs <= 0) {
      return false
    }
    val seconds = gapMs / 1000.0
    val hop = before?.let { haversine(it.latitude, it.longitude, fix.latitude, fix.longitude) } ?: 0.0
    val measured = when {
      !fix.speed.isNaN() -> fix.speed
      before != null -> hop / seconds
      else -> 0.0
    }
    if (before != null && abs(measured - before.speed) / seconds > MAX_ACCELERATION_MS2 && consecutiveRejections < MAX_CONSECUTIVE_REJECTIONS) {
      consecutiveRejections += 1
      rejectedFixes += 1

      return false
    }
    consecutiveRejections = 0
    val speed = if (measured < STILL_SPEED_MS) 0.0 else measured
    if (before != null) {
      travel(before, fix.copy(speed = speed), hop, gapMs)
    }
    maxSpeed = maxOf(maxSpeed, speed)
    addAltitude(fix.altitude)
    previous = fix.copy(speed = speed)
    acceptedFixes += 1

    return true
  }

  private fun travel(before: TripFix, now: TripFix, hop: Double, gapMs: Long) {
    if (gapMs <= MAX_CONTINUOUS_GAP_MS) {
      distanceMeters += (before.speed + now.speed) / 2 * (gapMs / 1000.0)
      if (before.speed > 0 || now.speed > 0) {
        movingMs += gapMs
      }
    } else if (hop > now.accuracy + before.accuracy) {
      distanceMeters += hop
      movingMs += gapMs
    }
  }

  private fun addAltitude(altitude: Double) {
    if (altitude.isNaN()) {
      return
    }
    if (smoothedAltitude.isNaN()) {
      smoothedAltitude = altitude
      referenceAltitude = altitude

      return
    }
    smoothedAltitude += (altitude - smoothedAltitude) * ALTITUDE_SMOOTHING
    val change = smoothedAltitude - referenceAltitude
    if (change >= ALTITUDE_HYSTERESIS_M) {
      ascentMeters += change
      referenceAltitude = smoothedAltitude
    } else if (change <= -ALTITUDE_HYSTERESIS_M) {
      descentMeters -= change
      referenceAltitude = smoothedAltitude
    }
  }

  private companion object {
    const val MAX_ACCURACY_M = 50.0
    const val STILL_SPEED_MS = 0.6
    const val MAX_ACCELERATION_MS2 = 15.0
    const val MAX_CONSECUTIVE_REJECTIONS = 3
    const val MAX_CONTINUOUS_GAP_MS = 4000L
    const val ALTITUDE_HYSTERESIS_M = 6.0
    const val ALTITUDE_SMOOTHING = 0.2
    const val EARTH_RADIUS_M = 6371008.8

    fun haversine(latitude1: Double, longitude1: Double, latitude2: Double, longitude2: Double): Double {
      val halfLatitude = Math.toRadians(latitude2 - latitude1) / 2
      val halfLongitude = Math.toRadians(longitude2 - longitude1) / 2
      val chord = sin(halfLatitude).pow(2) +
        cos(Math.toRadians(latitude1)) * cos(Math.toRadians(latitude2)) * sin(halfLongitude).pow(2)

      return 2 * EARTH_RADIUS_M * asin(minOf(1.0, sqrt(chord)))
    }
  }
}
