package com.grkit.phone

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.hardware.GeomagneticField
import android.hardware.biometrics.BiometricPrompt
import android.location.Geocoder
import android.net.Uri
import android.os.Build
import android.os.CancellationSignal
import android.os.VibrationEffect
import android.os.Vibrator
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.Locale
import kotlin.concurrent.thread

/** Everything the page can ask from the device. Structured answers go as JSON and the page checks them. */
class PhoneModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val activity: Activity
    get() = appContext.throwingActivity
  private val vibrator: Vibrator
    get() = context.getSystemService(Vibrator::class.java)
  private val gps: GpsEngine
    get() = GpsEngine.get(context)
  private val sensors by lazy { SensorHub(context) }
  private val audio by lazy { AudioLab(context) }
  private var gpsWanted = false
  private var pictureAsked: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("Phone")
    Events("volumeKey")

    OnActivityEntersForeground {
      sensors.setActive(true)
      gps.setWantedByScreen(gpsWanted)
    }
    OnActivityEntersBackground {
      sensors.setActive(false)
      gps.setWantedByScreen(false)
      audio.stopMicrophone()
      audio.stopTone()
      Torch.set(context, false)
    }
    OnDestroy {
      sensors.stopAll()
      VolumeKeys.onPress = null
    }

    Function("device") { describeDevice(activity) }
    Function("battery") { describeBattery(context) }

    // Sensors

    Function("sensorList") { sensors.describe() }
    Function("sensorReload") { sensors.reload() }
    Function("sensorStart") { index: Int, periodMicros: Int -> sensors.start(index, periodMicros) }
    Function("sensorStop") { index: Int -> sensors.stop(index) }
    Function("sensorDrain") { sensors.drain() }
    Function("magneticModel") { latitude: Double, longitude: Double, altitude: Double ->
      val field = GeomagneticField(latitude.toFloat(), longitude.toFloat(), altitude.toFloat(), System.currentTimeMillis())
      JSONArray(listOf(finite(field.declination), finite(field.inclination), finite(field.fieldStrength / 1000))).toString()
    }

    // Location and trips

    Function("gpsWanted") { wanted: Boolean ->
      gpsWanted = wanted
      gps.setWantedByScreen(wanted)
    }
    Function("gpsState") { withSatellites: Boolean -> gps.state(withSatellites) }
    Function("gpsLimit") { metersPerSecond: Double -> gps.setLimit(metersPerSecond) }
    Function("tripStart") { gps.startTrip() }
    Function("tripPause") { paused: Boolean -> gps.pauseTrip(paused) }
    Function("tripStop") { gps.stopTrip() }
    Function("tripList") { gps.store.list() }
    Function("tripPoints") { id: String, maximum: Int ->
      if (TripStore.isValidId(id)) gps.store.points(id, maximum) else ""
    }
    Function("tripDelete") { id: String ->
      val allowed = TripStore.isValidId(id) && !gps.isActiveTrip(id)
      if (allowed) {
        gps.store.delete(id)
      }
      allowed
    }
    AsyncFunction("tripExport") { id: String, format: String ->
      when {
        !TripStore.isValidId(id) -> false
        format == "gpx" -> save("grkit-viagem-$id.gpx", "application/gpx+xml", gps.store.gpx(id))
        else -> save("grkit-viagem-$id.csv", "text/csv", gps.store.csv(id))
      }
    }
    AsyncFunction("findPlaces") { query: String, promise: Promise ->
      thread(name = "places") { promise.resolve(findPlaces(query)) }
    }

    // Hardware

    Function("vibrate") { milliseconds: Int, amplitude: Int -> vibrate(milliseconds, amplitude) }
    Function("torch") { on: Boolean -> Torch.set(context, on) }
    Function("playTone") { startHz: Double, endHz: Double, milliseconds: Int, channel: String, earpiece: Boolean ->
      audio.playTone(startHz, endHz, milliseconds, channel, earpiece)
    }
    Function("stopTone") { audio.stopTone() }
    Function("micStart") { audio.startMicrophone() }
    Function("micRead") { audio.readMicrophone() }
    Function("micStop") { audio.stopMicrophone() }
    AsyncFunction("biometric") { promise: Promise -> askBiometric(promise) }.runOnQueue(Queues.MAIN)
    Function("volumeKeys") { wanted: Boolean ->
      VolumeKeys.onPress = if (wanted) { up -> sendEvent("volumeKey", mapOf("up" to up)) } else null
    }

    // Timers

    Function("timerSet") { id: Int, atMs: Double, label: String -> TimerReceiver.schedule(context, id, atMs.toLong(), label) }
    Function("timerCancel") { id: Int -> TimerReceiver.cancel(context, id) }

    // Auto clicker and night filter

    Function("tapState") { TapService.state() }
    Function("tapPlan") { TapStore(context).planText }
    AsyncFunction("tapConfigure") { plan: String -> TapService.configure(context, plan) }.runOnQueue(Queues.MAIN)
    AsyncFunction("tapShow") { visible: Boolean -> TapService.show(context, visible) }.runOnQueue(Queues.MAIN)
    Function("nightState") { NightFilter.state(context) }
    AsyncFunction("nightConfigure") { plan: String -> NightFilter.configure(context, plan) }.runOnQueue(Queues.MAIN)
    AsyncFunction("nightEnable") { enabled: Boolean -> NightFilter.setEnabled(context, enabled) }.runOnQueue(Queues.MAIN)
    AsyncFunction("nightPreview") { active: Boolean -> NightFilter.setPreview(active) }.runOnQueue(Queues.MAIN)

    // Window

    AsyncFunction("window") { orientation: String, immersive: Boolean -> applyWindow(orientation, immersive) }
      .runOnQueue(Queues.MAIN)
    AsyncFunction("brightness") { level: Double -> applyBrightness(level.toFloat()) }.runOnQueue(Queues.MAIN)

    // Text, files and system pages

    AsyncFunction("copy") { text: String ->
      context.getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("GRKit", text))
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("saveText") { name: String, mimeType: String, text: String -> save(name, mimeType, text) }
    AsyncFunction("savePicture") { name: String, base64: String ->
      saveToDownloads(context, name, "image/png", Base64.decode(base64, Base64.DEFAULT))
    }
    AsyncFunction("codesFromPicture") { promise: Promise -> askPicture(promise) }.runOnQueue(Queues.MAIN)
    OnActivityResult { _, result ->
      if (result.requestCode == PICK_PICTURE) {
        readPicked(result.data?.data.takeIf { result.resultCode == Activity.RESULT_OK })
      }
    }
    Function("openSettings") { page: String -> openSettings(page) }

    View(CameraView::class) {
      Events("onReady", "onFailed", "onCode", "onLight")
      Prop("cameraId") { view: CameraView, id: String -> view.cameraId = id }
      Prop("reads") { view: CameraView, reads: String -> view.reads = reads }
      Prop("zoom") { view: CameraView, ratio: Float -> view.setZoom(ratio) }
      OnViewDidUpdateProps { view: CameraView -> view.open() }
      OnViewDestroys { view: CameraView -> view.close() }
    }
  }

  private fun save(name: String, mimeType: String, text: String): Boolean =
    saveToDownloads(context, name, mimeType, text.toByteArray())

  private fun vibrate(milliseconds: Int, amplitude: Int) {
    if (milliseconds <= 0) {
      vibrator.cancel()

      return
    }
    val strength = if (vibrator.hasAmplitudeControl()) amplitude.coerceIn(1, 255) else VibrationEffect.DEFAULT_AMPLITUDE
    vibrator.vibrate(VibrationEffect.createOneShot(milliseconds.toLong(), strength))
  }

  /** Looks a place up with the geocoder of the phone, which needs no key. */
  @Suppress("DEPRECATION") // The replacement needs Android 13.
  private fun findPlaces(query: String): String {
    val found = try {
      Geocoder(context, Locale.forLanguageTag("pt-BR")).getFromLocationName(query, MOST_PLACES).orEmpty()
    } catch (error: IOException) {
      Log.w("GRKit", "place search failed", error)
      emptyList()
    }
    val places = found.map {
      JSONObject()
        .put("name", if (it.maxAddressLineIndex >= 0) it.getAddressLine(0) else it.featureName.orEmpty())
        .put("latitude", it.latitude)
        .put("longitude", it.longitude)
    }

    return JSONArray(places).toString()
  }

  /** Answers `ok`, `cancel` or the message of the system. */
  private fun askBiometric(promise: Promise) {
    val answers = object : BiometricPrompt.AuthenticationCallback() {
      override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = promise.resolve("ok")

      override fun onAuthenticationError(code: Int, message: CharSequence) = promise.resolve(message.toString())
    }
    BiometricPrompt.Builder(activity)
      .setTitle("Teste de biometria")
      .setDescription("O GRKit só recebe o resultado, nunca a digital.")
      .setNegativeButton("Cancelar", activity.mainExecutor) { _, _ -> promise.resolve("cancel") }
      .build()
      .authenticate(CancellationSignal(), activity.mainExecutor, answers)
  }

  private fun applyWindow(orientation: String, immersive: Boolean) {
    activity.requestedOrientation = when (orientation) {
      "landscape-locked" -> ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
      "any" -> ActivityInfo.SCREEN_ORIENTATION_FULL_USER
      else -> ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
    }
    if (Build.VERSION.SDK_INT < 30) {
      return
    }
    activity.window.insetsController?.let {
      it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      if (immersive) {
        it.hide(WindowInsets.Type.systemBars())
      } else {
        it.show(WindowInsets.Type.systemBars())
      }
    }
  }

  /** Affects this window only; the system brightness setting is never written. */
  private fun applyBrightness(level: Float) {
    val attributes = activity.window.attributes
    attributes.screenBrightness = if (level < 0) WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE else minOf(1f, level)
    activity.window.attributes = attributes
  }

  private fun askPicture(promise: Promise) {
    pictureAsked?.resolve(null)
    pictureAsked = promise
    try {
      val pick = Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE)
      activity.startActivityForResult(pick, PICK_PICTURE)
    } catch (_: ActivityNotFoundException) {
      readPicked(null)
    }
  }

  /** Null when the person gave up; empty text when the picture does not open. */
  private fun readPicked(uri: Uri?) {
    val promise = pictureAsked ?: return
    pictureAsked = null
    if (uri == null) {
      promise.resolve(null)

      return
    }
    thread(name = "picture") {
      promise.resolve(
        try {
          codesInPicture(context, uri).orEmpty()
        } catch (error: IOException) {
          Log.w("GRKit", "picture not read", error)
          ""
        },
      )
    }
  }

  private fun openSettings(page: String) {
    if (page == "accessibility") {
      TapService.openSettings(context)

      return
    }
    val intent = when (page) {
      "location" -> Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)
      "wifi" -> Intent(Settings.ACTION_WIFI_SETTINGS)
      else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null))
    }
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  }

  private companion object {
    const val PICK_PICTURE = 9001
    const val MOST_PLACES = 6
  }
}
