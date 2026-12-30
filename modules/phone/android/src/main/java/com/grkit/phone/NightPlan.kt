package com.grkit.phone

import java.time.ZonedDateTime
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.ln
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

/** Color, strength and schedule of the night filter. No Android classes, so it is tested on the JVM. */
data class NightPlan(
  val enabled: Boolean = false,
  val mode: String = MANUAL,
  /** Tone, intensity and dim go from 0 to 1. Tone goes from light amber to pure red. */
  val tone: Double = 0.4,
  val intensity: Double = 0.7,
  val dim: Double = 0.1,
  /** Minutes of the day. */
  val start: Int = 20 * 60,
  val end: Int = 6 * 60,
  val fadeMinutes: Int = 30,
  val latitude: Double = Double.NaN,
  val longitude: Double = Double.NaN,
) {
  /** How much of the filter applies at this moment, from 0 to 1. */
  fun strength(now: ZonedDateTime): Double = when {
    !enabled -> 0.0
    mode == HOURS -> strengthByHours(now)
    mode == SUN -> strengthBySun(now)
    else -> 1.0
  }

  private fun strengthByHours(now: ZonedDateTime): Double {
    val length = Math.floorMod(end - start, DAY)
    if (length == 0) {
      return 1.0
    }
    val since = Math.floorMod(now.hour * 60 + now.minute - start, DAY) + now.second / 60.0
    if (since >= length) {
      return 0.0
    }

    return if (fadeMinutes <= 0) 1.0 else unit(minOf(since, length - since) / minOf(fadeMinutes.toDouble(), length / 2.0))
  }

  private fun strengthBySun(now: ZonedDateTime): Double {
    if (latitude.isNaN() || longitude.isNaN()) {
      return 0.0
    }
    val altitude = sunAltitude(now.toEpochSecond(), latitude, longitude)
    if (fadeMinutes <= 0) {
      return if (altitude < SUNSET_DEGREES) 1.0 else 0.0
    }

    return unit((TWILIGHT_DEGREES - altitude) / (2 * TWILIGHT_DEGREES))
  }

  /** The layer color as ARGB for a strength from 0 to 1. Zero means no layer. */
  fun color(strength: Double): Int {
    val warm = unit(intensity) * unit(strength)
    val darkness = unit(dim) * unit(strength)
    val (tintGreen, tintBlue) = tint()
    val greenGain = 1 - warm * (1 - tintGreen)
    val blueGain = 1 - warm * (1 - tintBlue)
    val cover = 1 - blueGain
    val green = if (cover > 0) (greenGain - blueGain) / cover else 0.0
    val total = minOf(MOST_COVER, 1 - (1 - darkness) * (1 - cover))
    if (total < LEAST_COVER) {
      return 0
    }
    val light = (1 - darkness) * cover * TINT_LIGHT / total

    return (channel(total) shl 24) or (channel(light) shl 16) or (channel(light * green) shl 8)
  }

  /** Green and blue of a black body from 3400 K down to 1000 K; then green fades out until only red is left. */
  private fun tint(): Pair<Double, Double> {
    val blackBody = minOf(1.0, unit(tone) / 0.8)
    val hundreds = 34 - 24 * blackBody
    val green = unit((99.4708025861 * ln(hundreds) - 161.1195681661) / 255)
    val blue = if (hundreds <= 19) 0.0 else unit((138.5177312231 * ln(hundreds - 10) - 305.0447927307) / 255)

    return Pair(if (tone > 0.8) green * unit((1 - tone) / 0.2) else green, blue)
  }

  companion object {
    const val MANUAL = "manual"
    const val HOURS = "hours"
    const val SUN = "sun"

    /** The screen always stays readable, whatever the sliders say. */
    private const val MOST_COVER = 0.92
    private const val LEAST_COVER = 0.004

    /**
     * A layer can only blend, not multiply, so a bright tint would turn black into glowing orange.
     * A darker tint keeps black dark and takes a little of the white instead.
     */
    private const val TINT_LIGHT = 0.35
    private const val DAY = 24 * 60
    private const val SUNSET_DEGREES = -0.833
    private const val TWILIGHT_DEGREES = 6.0
    private const val SCREEN_GAMMA = 2.2

    private fun unit(value: Double): Double = value.coerceIn(0.0, 1.0)

    private fun channel(value: Double): Int = (unit(value) * 255).roundToInt()

    /** Share of the blue light of a white screen that the layer removes. */
    fun blueCut(color: Int): Double = 1 - (1 - (color ushr 24) / 255.0).pow(SCREEN_GAMMA)

    fun sunAltitude(epochSeconds: Long, latitude: Double, longitude: Double): Double {
      val days = epochSeconds / 86400.0 - 10957.5
      val anomaly = Math.toRadians(357.529 + 0.98560028 * days)
      val ecliptic = Math.toRadians(280.459 + 0.98564736 * days + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly))
      val tilt = Math.toRadians(23.439 - 0.00000036 * days)
      val ascension = atan2(cos(tilt) * sin(ecliptic), cos(ecliptic))
      val declination = asin(sin(tilt) * sin(ecliptic))
      val sidereal = Math.toRadians((18.697374558 + 24.06570982441908 * days) * 15 + longitude)
      val place = Math.toRadians(latitude)

      return Math.toDegrees(asin(sin(place) * sin(declination) + cos(place) * cos(declination) * cos(sidereal - ascension)))
    }
  }
}
