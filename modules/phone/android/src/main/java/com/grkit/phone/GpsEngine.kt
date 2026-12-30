package com.grkit.phone

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.GnssStatus
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.location.OnNmeaMessageListener
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject

/** Android 10 calls every method and has no defaults for them. */
private class FixListener(private val onFix: (Location) -> Unit) : LocationListener {
  override fun onLocationChanged(location: Location) = onFix(location)

  override fun onProviderEnabled(provider: String) = Unit

  override fun onProviderDisabled(provider: String) = Unit

  @Deprecated("Android 10 still calls it")
  override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit
}

/** Process-wide GPS owner: the screen and the recording service share one stream of fixes. */
class GpsEngine private constructor(private val context: Context) {
  private val manager = context.getSystemService(LocationManager::class.java)
  private val main = Handler(Looper.getMainLooper())
  val store = TripStore(context)

  private var wantedByScreen = false
  private var listening = false
  private var listeningRough = false

  @Volatile private var last: Location? = null
  @Volatile private var rough: Location? = null
  @Volatile private var satellites: GnssStatus? = null
  @Volatile private var seaLevelAltitude = Double.NaN
  @Volatile private var limitSpeed = 0.0
  @Volatile private var trip: TripRecorder? = null
  @Volatile private var tripId: String? = null
  private var lastAlertMs = 0L
  private var lastSummaryMs = 0L
  private var tone: ToneGenerator? = null
  private val sprint60 = SprintTimer(60 / 3.6)
  private val sprint100 = SprintTimer(100 / 3.6)

  private val satelliteCallback = object : GnssStatus.Callback() {
    override fun onSatelliteStatusChanged(status: GnssStatus) {
      satellites = status
    }
  }
  private val fixListener: LocationListener = FixListener(::onFix)
  private val roughListener: LocationListener = FixListener { rough = it }
  private val nmeaListener = OnNmeaMessageListener { message, _ -> readSeaLevelAltitude(message) }

  val isTripActive: Boolean
    get() = trip != null

  val lastSpeed: Double
    get() = last?.takeIf { it.hasSpeed() }?.speed?.toDouble() ?: 0.0

  val tripDistance: Double
    get() = trip?.distanceMeters ?: 0.0

  private fun hasPermission(): Boolean =
    context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED

  fun setWantedByScreen(wanted: Boolean) {
    main.post {
      wantedByScreen = wanted
      refresh()
    }
  }

  fun setLimit(metersPerSecond: Double) {
    limitSpeed = metersPerSecond
  }

  /** Wi-Fi and cell position: arrives in seconds, even indoors. Only for places, never for speed or trips. */
  @SuppressLint("MissingPermission")
  private fun refreshRough() {
    val needed = wantedByScreen && hasPermission()
    if (needed && !listeningRough && LocationManager.NETWORK_PROVIDER in manager.allProviders) {
      rough = (manager.allProviders.mapNotNull(manager::getLastKnownLocation) + listOfNotNull(rough))
        .maxByOrNull { it.elapsedRealtimeNanos }
      manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, ROUGH_PERIOD_MS, 0f, roughListener, Looper.getMainLooper())
      listeningRough = true
    } else if (!needed && listeningRough) {
      manager.removeUpdates(roughListener)
      listeningRough = false
    }
  }

  @SuppressLint("MissingPermission")
  private fun refresh() {
    refreshRough()
    val needed = (wantedByScreen || trip != null) && hasPermission()
    if (needed && !listening && LocationManager.GPS_PROVIDER in manager.allProviders) {
      manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0, 0f, fixListener, Looper.getMainLooper())
      manager.registerGnssStatusCallback(satelliteCallback, main)
      manager.addNmeaListener(nmeaListener, main)
      listening = true
    } else if (!needed && listening) {
      manager.removeUpdates(fixListener)
      manager.unregisterGnssStatusCallback(satelliteCallback)
      manager.removeNmeaListener(nmeaListener)
      listening = false
      satellites = null
    }
  }

  /** Location.getAltitude() is above the ellipsoid; the GGA sentence carries height above sea level. */
  private fun readSeaLevelAltitude(message: String) {
    if (!message.startsWith("GGA", 3)) {
      return
    }
    message.split(",").getOrNull(GGA_ALTITUDE)?.toDoubleOrNull()?.let { seaLevelAltitude = it }
  }

  private fun onFix(location: Location) {
    last = location
    val now = location.elapsedRealtimeNanos / 1_000_000
    val speed = if (location.hasSpeed()) location.speed.toDouble() else Double.NaN
    sprint60.add(now, speed)
    sprint100.add(now, speed)
    alertIfOverLimit(speed)
    val current = trip ?: return
    val accuracy = if (location.hasAccuracy()) location.accuracy.toDouble() else 0.0
    val fix = TripFix(now, location.latitude, location.longitude, altitudeOf(location), speed, accuracy)
    if (current.add(fix)) {
      store.append(location.time, fix, location.bearing)
    }
    if (SystemClock.elapsedRealtime() - lastSummaryMs > SUMMARY_PERIOD_MS) {
      saveSummary()
    }
  }

  private fun altitudeOf(location: Location): Double = when {
    !seaLevelAltitude.isNaN() -> seaLevelAltitude
    location.hasAltitude() -> location.altitude
    else -> Double.NaN
  }

  private fun alertIfOverLimit(speed: Double) {
    val now = SystemClock.elapsedRealtime()
    if (limitSpeed <= 0 || speed.isNaN() || speed <= limitSpeed || now - lastAlertMs < ALERT_PERIOD_MS) {
      return
    }
    lastAlertMs = now
    try {
      val generator = tone ?: ToneGenerator(AudioManager.STREAM_MUSIC, ALERT_VOLUME).also { tone = it }
      generator.startTone(ToneGenerator.TONE_PROP_BEEP2, ALERT_TONE_MS)
    } catch (_: RuntimeException) {
      // The constructor throws when the phone has no free audio track.
      tone = null
    }
  }

  fun startTrip(): Boolean {
    if (!hasPermission() || trip != null) {
      return false
    }
    val id = System.currentTimeMillis().toString()
    store.open(id)
    tripId = id
    trip = TripRecorder().apply { resume(SystemClock.elapsedRealtime()) }
    context.startForegroundService(Intent(context, TripService::class.java))
    main.post(::refresh)

    return true
  }

  fun pauseTrip(paused: Boolean) {
    val current = trip ?: return
    if (paused) {
      current.pause(SystemClock.elapsedRealtime())
    } else {
      current.resume(SystemClock.elapsedRealtime())
    }
    saveSummary()
  }

  /** The id of the finished trip, or empty when there was none. */
  fun stopTrip(): String {
    val current = trip ?: return ""
    current.pause(SystemClock.elapsedRealtime())
    saveSummary()
    store.close()
    val finished = tripId.orEmpty()
    trip = null
    tripId = null
    context.stopService(Intent(context, TripService::class.java))
    main.post(::refresh)

    return finished
  }

  fun isActiveTrip(id: String): Boolean = id == tripId

  private fun saveSummary() {
    lastSummaryMs = SystemClock.elapsedRealtime()
    val id = tripId ?: return
    tripJson()?.let { store.saveSummary(id, it) }
  }

  private fun tripJson(): JSONObject? = trip?.let {
    JSONObject()
      .put("id", tripId)
      .put("running", it.isRunning)
      .put("distance", it.distanceMeters)
      .put("elapsedMs", it.elapsedMs(SystemClock.elapsedRealtime()))
      .put("movingMs", it.movingMs)
      .put("maxSpeed", it.maxSpeed)
      .put("averageSpeed", it.movingAverage())
      .put("ascent", it.ascentMeters)
      .put("descent", it.descentMeters)
  }

  private fun fixJson(location: Location): JSONObject = JSONObject()
    .put("latitude", location.latitude)
    .put("longitude", location.longitude)
    .put("altitude", finite(altitudeOf(location)))
    .put("speed", if (location.hasSpeed()) finite(location.speed) else JSONObject.NULL)
    .put("bearing", if (location.hasBearing()) finite(location.bearing) else JSONObject.NULL)
    .put("accuracy", if (location.hasAccuracy()) finite(location.accuracy) else JSONObject.NULL)
    .put("time", location.time)
    .put("ageMs", SystemClock.elapsedRealtime() - location.elapsedRealtimeNanos / 1_000_000)

  private fun satelliteJson(status: GnssStatus, index: Int): JSONArray = JSONArray()
    .put(status.getSvid(index))
    .put(status.getConstellationType(index))
    .put(finite(status.getCn0DbHz(index)))
    .put(finite(status.getElevationDegrees(index)))
    .put(finite(status.getAzimuthDegrees(index)))
    .put(if (status.usedInFix(index)) 1 else 0)

  fun state(withSatellites: Boolean): String {
    val state = JSONObject()
      .put("permission", hasPermission())
      .put("enabled", manager.isProviderEnabled(LocationManager.GPS_PROVIDER))
      .put("fix", last?.let(::fixJson))
      .put("trip", tripJson())
      .put(
        "sprint",
        JSONObject()
          .put("last60", finite(sprint60.lastSeconds)).put("best60", finite(sprint60.bestSeconds))
          .put("last100", finite(sprint100.lastSeconds)).put("best100", finite(sprint100.bestSeconds)),
      )
    rough?.let {
      state.put(
        "rough",
        JSONObject().put("latitude", it.latitude).put("longitude", it.longitude)
          .put("accuracy", if (it.hasAccuracy()) finite(it.accuracy) else JSONObject.NULL),
      )
    }
    satellites?.let { status ->
      val all = 0 until status.satelliteCount
      state.put("satellitesVisible", status.satelliteCount)
        .put("satellitesUsed", all.count(status::usedInFix))
        .put("satellitesStrong", all.count { status.getCn0DbHz(it) >= STRONG_DB_HZ })
        .put("satellites", JSONArray(if (withSatellites) all.map { satelliteJson(status, it) } else emptyList<JSONArray>()))
    }

    return state.toString()
  }

  companion object {
    private const val SUMMARY_PERIOD_MS = 15_000L
    private const val ALERT_PERIOD_MS = 3000L
    private const val ALERT_TONE_MS = 350
    private const val ALERT_VOLUME = 90
    private const val ROUGH_PERIOD_MS = 3000L
    private const val GGA_ALTITUDE = 9

    /** Below this a satellite is heard but rarely useful for a position. */
    private const val STRONG_DB_HZ = 22

    @SuppressLint("StaticFieldLeak") // Holds the application context, which lives as long as the process.
    private var instance: GpsEngine? = null

    @Synchronized
    fun get(context: Context): GpsEngine = instance ?: GpsEngine(context.applicationContext).also { instance = it }
  }
}
