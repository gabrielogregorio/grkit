package com.grkit.phone

import android.app.Activity
import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.util.DisplayMetrics
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.roundToInt

private val FEATURES = listOf(
  PackageManager.FEATURE_NFC,
  PackageManager.FEATURE_BLUETOOTH_LE,
  PackageManager.FEATURE_WIFI,
  PackageManager.FEATURE_FINGERPRINT,
  PackageManager.FEATURE_CAMERA_FLASH,
  PackageManager.FEATURE_LOCATION_GPS,
  PackageManager.FEATURE_TELEPHONY,
  PackageManager.FEATURE_CONSUMER_IR,
)

@Suppress("DEPRECATION") // The replacements need Android 11.
fun describeDevice(activity: Activity): String {
  val display = activity.windowManager.defaultDisplay
  val metrics = DisplayMetrics().also(display::getRealMetrics)
  val memory = ActivityManager.MemoryInfo().also(activity.getSystemService(ActivityManager::class.java)::getMemoryInfo)
  val storage = StatFs(Environment.getDataDirectory().path)
  val modes = display.supportedModes.map { "${it.physicalWidth}x${it.physicalHeight} @ ${it.refreshRate.roundToInt()} Hz" }
  val features = JSONObject()
  FEATURES.forEach { features.put(it, activity.packageManager.hasSystemFeature(it)) }

  return JSONObject()
    .put("manufacturer", Build.MANUFACTURER)
    .put("model", Build.MODEL)
    .put("board", Build.BOARD)
    .put("android", Build.VERSION.RELEASE)
    .put("sdk", Build.VERSION.SDK_INT)
    .put("patch", Build.VERSION.SECURITY_PATCH)
    .put("build", Build.DISPLAY)
    .put("abi", Build.SUPPORTED_ABIS[0])
    .put("cores", Runtime.getRuntime().availableProcessors())
    .put("memoryTotal", memory.totalMem)
    .put("memoryFree", memory.availMem)
    .put("storageTotal", storage.totalBytes)
    .put("storageFree", storage.availableBytes)
    .put("widthPixels", metrics.widthPixels)
    .put("heightPixels", metrics.heightPixels)
    .put("density", finite(activity.resources.displayMetrics.density))
    .put("xdpi", finite(metrics.xdpi))
    .put("ydpi", finite(metrics.ydpi))
    .put("refreshRate", finite(display.refreshRate))
    .put("modes", JSONArray(modes))
    .put("hdr", display.isHdr)
    .put("features", features)
    .toString()
}

fun describeBattery(context: Context): String {
  val battery = JSONObject()
  context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))?.let { status ->
    val scale = maxOf(1, status.getIntExtra(BatteryManager.EXTRA_SCALE, 100))
    battery.put("level", 100.0 * status.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) / scale)
      .put("temperature", status.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0)
      .put("voltage", status.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) / 1000.0)
      .put("plugged", status.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0))
      .put("status", status.getIntExtra(BatteryManager.EXTRA_STATUS, 0))
      .put("health", status.getIntExtra(BatteryManager.EXTRA_HEALTH, 0))
  }
  val manager = context.getSystemService(BatteryManager::class.java)

  return battery.put("current", manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW))
    .put("charge", manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER))
    .toString()
}
