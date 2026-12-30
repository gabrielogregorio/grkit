package com.grkit.phone

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.hardware.TriggerEvent
import android.hardware.TriggerEventListener
import org.json.JSONArray
import org.json.JSONObject

/** Buffers raw events and lets the page drain them once per frame, because one call per sample would be up to 400 per second. */
class SensorHub(private val context: Context) {
  private var manager = managerOf(context)
  private var sensors = manager.getSensorList(Sensor.TYPE_ALL)
  private val wanted = mutableMapOf<Int, Int>()
  private val listeners = mutableMapOf<Int, SensorEventListener>()
  private val triggers = mutableMapOf<Int, TriggerEventListener>()
  private val buffer = StringBuilder()
  private var active = true

  /**
   * The system hides permission-protected sensors, and a SensorManager caches its list for life.
   * A new configuration context brings a new manager, with the list as it is after a grant.
   */
  @Synchronized
  fun reload() {
    stopAll()
    manager = managerOf(context.createConfigurationContext(context.resources.configuration))
    sensors = manager.getSensorList(Sensor.TYPE_ALL)
  }

  @Synchronized
  fun describe(): String = JSONArray(
    sensors.mapIndexed { index, sensor ->
      JSONObject()
        .put("index", index)
        .put("type", sensor.type)
        .put("name", sensor.name)
        .put("vendor", sensor.vendor)
        .put("stringType", sensor.stringType)
        .put("range", finite(sensor.maximumRange))
        .put("resolution", finite(sensor.resolution))
        .put("power", finite(sensor.power))
        .put("minDelay", sensor.minDelay)
        .put("mode", sensor.reportingMode)
        .put("wakeUp", sensor.isWakeUpSensor)
        .put("preferred", sensor == manager.getDefaultSensor(sensor.type))
    },
  ).toString()

  @Synchronized
  fun start(index: Int, periodMicros: Int): Boolean {
    if (index !in sensors.indices) {
      return false
    }
    stop(index)
    wanted[index] = periodMicros

    return !active || register(index, periodMicros)
  }

  private fun register(index: Int, periodMicros: Int): Boolean {
    val sensor = sensors[index]

    return try {
      if (sensor.reportingMode == Sensor.REPORTING_MODE_ONE_SHOT) {
        val trigger = object : TriggerEventListener() {
          override fun onTrigger(event: TriggerEvent) =
            push(index, SensorManager.SENSOR_STATUS_ACCURACY_HIGH, event.timestamp, event.values)
        }
        triggers[index] = trigger
        manager.requestTriggerSensor(trigger, sensor)
      } else {
        val listener = object : SensorEventListener {
          override fun onSensorChanged(event: SensorEvent) = push(index, event.accuracy, event.timestamp, event.values)

          override fun onAccuracyChanged(changed: Sensor, accuracy: Int) = Unit
        }
        listeners[index] = listener
        manager.registerListener(listener, sensor, periodMicros)
      }
    } catch (_: SecurityException) {
      false
    }
  }

  private fun push(index: Int, accuracy: Int, timestamp: Long, values: FloatArray) = synchronized(buffer) {
    if (buffer.length > MAX_BUFFERED_CHARS) {
      buffer.setLength(0)
    }
    buffer.append(index).append(',').append(accuracy).append(',').append(timestamp / 1000)
    values.forEach { buffer.append(',').append(it) }
    buffer.append('|')
    Unit
  }

  /** Events as `index,accuracy,microseconds,values...`, each ended by `|`. */
  fun drain(): String = synchronized(buffer) {
    val events = buffer.toString()
    buffer.setLength(0)
    events
  }

  private fun unregister(index: Int) {
    listeners.remove(index)?.let(manager::unregisterListener)
    triggers.remove(index)?.let { manager.cancelTriggerSensor(it, sensors[index]) }
  }

  @Synchronized
  fun stop(index: Int) {
    wanted.remove(index)
    unregister(index)
  }

  @Synchronized
  fun stopAll() = wanted.keys.toList().forEach(::stop)

  /** Sensors rest while the app is in the background and come back with it. */
  @Synchronized
  fun setActive(nowActive: Boolean) {
    if (active == nowActive) {
      return
    }
    active = nowActive
    wanted.forEach { (index, period) ->
      if (active) {
        register(index, period)
      } else {
        unregister(index)
      }
    }
  }

  private companion object {
    const val MAX_BUFFERED_CHARS = 200_000

    fun managerOf(context: Context): SensorManager = context.getSystemService(SensorManager::class.java)
  }
}
