package com.grkit.phone

import android.content.Context
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.BufferedWriter
import java.io.File
import java.io.FileWriter
import java.io.IOException
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.ceil

/** One CSV of points plus one JSON summary per trip, named by the start time in milliseconds. */
class TripStore(context: Context) {
  private val folder = File(context.filesDir, "trips").apply { mkdirs() }
  private var writer: BufferedWriter? = null
  private var pendingPoints = 0

  @Synchronized
  fun open(id: String) {
    writer = try {
      BufferedWriter(FileWriter(points(id), true))
    } catch (_: IOException) {
      null
    }
  }

  @Synchronized
  fun append(timeMs: Long, fix: TripFix, bearing: Float) {
    val open = writer ?: return
    try {
      val speed = if (fix.speed.isNaN()) 0.0 else fix.speed
      open.write(
        String.format(
          Locale.US,
          "%d,%.7f,%.7f,%.1f,%.2f,%.1f,%.1f\n",
          timeMs, fix.latitude, fix.longitude, fix.altitude, speed, bearing, fix.accuracy,
        ),
      )
      pendingPoints += 1
      if (pendingPoints >= FLUSH_EVERY_POINTS) {
        open.flush()
        pendingPoints = 0
      }
    } catch (_: IOException) {
      writer = null
    }
  }

  @Synchronized
  fun close() {
    try {
      writer?.close()
    } catch (_: IOException) {
      // The points flushed so far stay readable.
    }
    writer = null
  }

  @Synchronized
  fun saveSummary(id: String, summary: JSONObject) {
    try {
      summaryOf(id).writeText(summary.toString())
    } catch (_: IOException) {
      // The next periodic save tries again.
    }
  }

  /** Newest first. A summary cut short by a crash is skipped instead of hiding the others. */
  @Synchronized
  fun list(): String {
    val files = folder.listFiles { file -> file.extension == "json" }.orEmpty().sortedByDescending { it.name }
    val trips = files.mapNotNull {
      try {
        JSONObject(it.readText())
      } catch (_: IOException) {
        null
      } catch (_: JSONException) {
        null
      }
    }

    return JSONArray(trips).toString()
  }

  private fun lines(id: String): List<String> = try {
    points(id).readLines().filter { it.split(",").size == FIELDS }
  } catch (_: IOException) {
    emptyList()
  }

  @Synchronized
  fun points(id: String, maximum: Int): String {
    val lines = lines(id)
    val step = maxOf(1, ceil(lines.size / maxOf(1, maximum).toDouble()).toInt())

    return lines.filterIndexed { index, _ -> index % step == 0 }.joinToString("\n")
  }

  @Synchronized
  fun delete(id: String) {
    points(id).delete()
    summaryOf(id).delete()
  }

  @Synchronized
  fun csv(id: String): String =
    (listOf("time_ms,latitude,longitude,altitude_m,speed_ms,bearing_deg,accuracy_m") + lines(id)).joinToString("\n", postfix = "\n")

  @Synchronized
  fun gpx(id: String): String {
    val track = lines(id).joinToString("\n") { line ->
      val (time, latitude, longitude, altitude) = line.split(",")
      val height = if (altitude == "NaN") "" else "<ele>$altitude</ele>"
      "<trkpt lat=\"$latitude\" lon=\"$longitude\">$height<time>${iso(time)}</time></trkpt>"
    }

    return """
      |<?xml version="1.0" encoding="UTF-8"?>
      |<gpx version="1.1" creator="GRKit" xmlns="http://www.topografix.com/GPX/1/1">
      |<trk><name>GRKit ${iso(id)}</name><trkseg>
      |$track
      |</trkseg></trk>
      |</gpx>
      |
    """.trimMargin()
  }

  private fun points(id: String) = File(folder, "$id.csv")

  private fun summaryOf(id: String) = File(folder, "$id.json")

  companion object {
    private const val FLUSH_EVERY_POINTS = 10
    private const val FIELDS = 7
    private val ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).withZone(ZoneOffset.UTC)

    private fun iso(milliseconds: String): String = ISO.format(Instant.ofEpochMilli(milliseconds.toLong()))

    /** The id becomes a file name, so nothing but digits is accepted. */
    fun isValidId(id: String): Boolean = id.matches(Regex("\\d{10,16}"))
  }
}
