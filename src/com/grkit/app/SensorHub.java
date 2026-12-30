package com.grkit.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.hardware.TriggerEvent;
import android.hardware.TriggerEventListener;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Buffers raw events and lets the page drain them once per frame. Pushing each event into the
 * WebView would cost one script evaluation per sample, up to 400 per second.
 */
class SensorHub {
    private static final int MAX_BUFFERED_CHARS = 200000;
    private final Context context;
    private SensorManager manager;
    private List<Sensor> sensors;
    private final Map<Integer, Integer> wanted = new HashMap<>();
    private final Map<Integer, SensorEventListener> listeners = new HashMap<>();
    private final Map<Integer, TriggerEventListener> triggers = new HashMap<>();
    private final StringBuilder buffer = new StringBuilder();
    private boolean active = true;

    SensorHub(Context context) {
        this.context = context;
        manager = (SensorManager) context.getSystemService(Context.SENSOR_SERVICE);
        sensors = manager.getSensorList(Sensor.TYPE_ALL);
    }

    /** A SensorManager caches its list for life; a new configuration context brings a new manager. */
    synchronized void reload() {
        stopAll();
        Context fresh = context.createConfigurationContext(context.getResources().getConfiguration());
        manager = (SensorManager) fresh.getSystemService(Context.SENSOR_SERVICE);
        sensors = manager.getSensorList(Sensor.TYPE_ALL);
    }

    synchronized JSONArray describe() throws JSONException {
        JSONArray list = new JSONArray();
        for (int i = 0; i < sensors.size(); i++) {
            Sensor sensor = sensors.get(i);
            Sensor preferred = manager.getDefaultSensor(sensor.getType());
            list.put(new JSONObject()
                .put("index", i)
                .put("type", sensor.getType())
                .put("name", sensor.getName())
                .put("vendor", sensor.getVendor())
                .put("version", sensor.getVersion())
                .put("stringType", sensor.getStringType())
                .put("range", finite(sensor.getMaximumRange()))
                .put("resolution", finite(sensor.getResolution()))
                .put("power", finite(sensor.getPower()))
                .put("minDelay", sensor.getMinDelay())
                .put("mode", sensor.getReportingMode())
                .put("wakeUp", sensor.isWakeUpSensor())
                .put("preferred", sensor.equals(preferred)));
        }

        return list;
    }

    private static Object finite(float value) {
        return Float.isNaN(value) || Float.isInfinite(value) ? JSONObject.NULL : (Object) (double) value;
    }

    synchronized boolean start(int index, int periodMicros) {
        if (index < 0 || index >= sensors.size()) {
            return false;
        }
        stop(index);
        wanted.put(index, periodMicros);

        return !active || register(index, periodMicros);
    }

    private boolean register(int index, int periodMicros) {
        Sensor sensor = sensors.get(index);
        try {
            if (sensor.getReportingMode() == Sensor.REPORTING_MODE_ONE_SHOT) {
                TriggerEventListener trigger = new TriggerEventListener() {
                    @Override
                    public void onTrigger(TriggerEvent event) {
                        push(index, SensorManager.SENSOR_STATUS_ACCURACY_HIGH, event.timestamp, event.values);
                    }
                };
                triggers.put(index, trigger);

                return manager.requestTriggerSensor(trigger, sensor);
            }
            SensorEventListener listener = new SensorEventListener() {
                @Override
                public void onSensorChanged(SensorEvent event) {
                    push(index, event.accuracy, event.timestamp, event.values);
                }

                @Override
                public void onAccuracyChanged(Sensor changed, int accuracy) {
                }
            };
            listeners.put(index, listener);

            return manager.registerListener(listener, sensor, periodMicros);
        } catch (SecurityException e) {
            return false;
        }
    }

    private void push(int index, int accuracy, long timestamp, float[] values) {
        synchronized (buffer) {
            if (buffer.length() > MAX_BUFFERED_CHARS) {
                buffer.setLength(0);
            }
            buffer.append(index).append(',').append(accuracy).append(',').append(timestamp / 1000L);
            for (float value : values) {
                buffer.append(',').append(value);
            }
            buffer.append('|');
        }
    }

    String drain() {
        synchronized (buffer) {
            String events = buffer.toString();
            buffer.setLength(0);

            return events;
        }
    }

    private void unregister(int index) {
        SensorEventListener listener = listeners.remove(index);
        if (listener != null) {
            manager.unregisterListener(listener);
        }
        TriggerEventListener trigger = triggers.remove(index);
        if (trigger != null) {
            manager.cancelTriggerSensor(trigger, sensors.get(index));
        }
    }

    synchronized void stop(int index) {
        wanted.remove(index);
        unregister(index);
    }

    synchronized void stopAll() {
        for (Integer index : wanted.keySet().toArray(new Integer[0])) {
            stop(index);
        }
    }

    synchronized void setActive(boolean nowActive) {
        if (active == nowActive) {
            return;
        }
        active = nowActive;
        for (Map.Entry<Integer, Integer> entry : wanted.entrySet()) {
            if (active) {
                register(entry.getKey(), entry.getValue());
            } else {
                unregister(entry.getKey());
            }
        }
    }
}
