package com.grkit.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.GnssStatus;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.location.OnNmeaMessageListener;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Process-wide GPS owner: the screen and the recording service share one stream of fixes. */
class GpsEngine implements LocationListener {
    private static final long SUMMARY_PERIOD_MS = 15000;
    private static final long ALERT_PERIOD_MS = 3000;
    private static final int ALERT_TONE_MS = 350;
    private static final int ALERT_VOLUME = 90;
    private static final double KMH_60 = 60 / 3.6;
    private static final double KMH_100 = 100 / 3.6;
    private static final long ROUGH_PERIOD_MS = 3000;
    /** Below this a satellite is heard but rarely useful for a position. */
    private static final float STRONG_DB_HZ = 22;
    private static GpsEngine instance;

    private final Context context;
    private final LocationManager manager;
    private final Handler main = new Handler(Looper.getMainLooper());
    final TripStore store;

    private boolean wantedByScreen;
    private boolean listening;
    private boolean listeningRough;
    private volatile Location last;
    private volatile Location rough;
    private volatile GnssStatus satellites;
    private volatile double seaLevelAltitude = Double.NaN;
    private volatile double limitSpeed;
    private long lastAlertMs;
    private ToneGenerator tone;

    private final SprintTimer sprint60 = new SprintTimer(KMH_60);
    private final SprintTimer sprint100 = new SprintTimer(KMH_100);
    private volatile TripRecorder trip;
    private volatile String tripId;
    private long lastSummaryMs;

    private final GnssStatus.Callback satelliteCallback = new GnssStatus.Callback() {
        @Override
        public void onSatelliteStatusChanged(GnssStatus status) {
            satellites = status;
        }
    };
    /** All methods are written out because Android 10 calls them and has no defaults. */
    private final LocationListener roughListener = new LocationListener() {
        @Override
        public void onLocationChanged(Location location) {
            rough = location;
        }

        @Override
        public void onProviderEnabled(String provider) {
        }

        @Override
        public void onProviderDisabled(String provider) {
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onStatusChanged(String provider, int status, Bundle extras) {
        }
    };
    private final OnNmeaMessageListener nmeaListener = (message, timestamp) -> readSeaLevelAltitude(message);

    private GpsEngine(Context context) {
        this.context = context.getApplicationContext();
        manager = (LocationManager) context.getSystemService(Context.LOCATION_SERVICE);
        store = new TripStore(this.context);
    }

    static synchronized GpsEngine get(Context context) {
        if (instance == null) {
            instance = new GpsEngine(context);
        }

        return instance;
    }

    boolean hasPermission() {
        return context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    void setWantedByScreen(boolean wanted) {
        main.post(() -> {
            wantedByScreen = wanted;
            refresh();
        });
    }

    /** Wi-Fi and cell position: arrives in seconds, even indoors. Only for places, never for speed or trips. */
    @SuppressLint("MissingPermission")
    private void refreshRough() {
        boolean needed = wantedByScreen && hasPermission();
        if (needed && !listeningRough && manager.getAllProviders().contains(LocationManager.NETWORK_PROVIDER)) {
            for (String provider : manager.getAllProviders()) {
                Location known = manager.getLastKnownLocation(provider);
                if (known != null && (rough == null || known.getElapsedRealtimeNanos() > rough.getElapsedRealtimeNanos())) {
                    rough = known;
                }
            }
            manager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, ROUGH_PERIOD_MS, 0, roughListener, Looper.getMainLooper());
            listeningRough = true;
        } else if (!needed && listeningRough) {
            manager.removeUpdates(roughListener);
            listeningRough = false;
        }
    }

    @SuppressLint("MissingPermission")
    private void refresh() {
        refreshRough();
        boolean needed = (wantedByScreen || trip != null) && hasPermission();
        if (needed && !listening && manager.getAllProviders().contains(LocationManager.GPS_PROVIDER)) {
            manager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0, 0, this, Looper.getMainLooper());
            manager.registerGnssStatusCallback(satelliteCallback, main);
            manager.addNmeaListener(nmeaListener, main);
            listening = true;
        } else if (!needed && listening) {
            manager.removeUpdates(this);
            manager.unregisterGnssStatusCallback(satelliteCallback);
            manager.removeNmeaListener(nmeaListener);
            listening = false;
            satellites = null;
        }
    }

    /** Location.getAltitude() is above the ellipsoid; the GGA sentence carries height above sea level. */
    private void readSeaLevelAltitude(String message) {
        if (message == null || message.length() < 6 || !message.startsWith("GGA", 3)) {
            return;
        }
        String[] field = message.split(",");
        if (field.length > 9 && !field[9].isEmpty()) {
            try {
                seaLevelAltitude = Double.parseDouble(field[9]);
            } catch (NumberFormatException ignored) {
                // A corrupted sentence is replaced by the next one a second later.
            }
        }
    }

    @Override
    public void onLocationChanged(Location location) {
        last = location;
        long now = location.getElapsedRealtimeNanos() / 1000000L;
        double speed = location.hasSpeed() ? location.getSpeed() : Double.NaN;
        double altitude = altitude(location);
        sprint60.add(now, speed);
        sprint100.add(now, speed);
        alertIfOverLimit(speed);
        TripRecorder current = trip;
        if (current == null) {
            return;
        }
        double accuracy = location.hasAccuracy() ? location.getAccuracy() : 0;
        if (current.add(now, location.getLatitude(), location.getLongitude(), altitude, speed, accuracy)) {
            store.append(location.getTime(), location.getLatitude(), location.getLongitude(), altitude, Double.isNaN(speed) ? 0 : speed, location.getBearing(), accuracy);
        }
        if (SystemClock.elapsedRealtime() - lastSummaryMs > SUMMARY_PERIOD_MS) {
            saveSummary();
        }
    }

    private double altitude(Location location) {
        if (!Double.isNaN(seaLevelAltitude)) {
            return seaLevelAltitude;
        }

        return location.hasAltitude() ? location.getAltitude() : Double.NaN;
    }

    private void alertIfOverLimit(double speed) {
        long now = SystemClock.elapsedRealtime();
        if (limitSpeed <= 0 || !(speed > limitSpeed) || now - lastAlertMs < ALERT_PERIOD_MS) {
            return;
        }
        lastAlertMs = now;
        try {
            if (tone == null) {
                tone = new ToneGenerator(AudioManager.STREAM_MUSIC, ALERT_VOLUME);
            }
            tone.startTone(ToneGenerator.TONE_PROP_BEEP2, ALERT_TONE_MS);
        } catch (RuntimeException e) {
            tone = null;
        }
    }

    void setLimit(double metersPerSecond) {
        limitSpeed = metersPerSecond;
    }

    boolean startTrip() {
        if (!hasPermission() || trip != null) {
            return false;
        }
        tripId = String.valueOf(System.currentTimeMillis());
        store.open(tripId);
        TripRecorder recorder = new TripRecorder();
        recorder.resume(SystemClock.elapsedRealtime());
        trip = recorder;
        context.startForegroundService(new Intent(context, TripService.class));
        main.post(this::refresh);

        return true;
    }

    void pauseTrip(boolean paused) {
        TripRecorder current = trip;
        if (current == null) {
            return;
        }
        if (paused) {
            current.pause(SystemClock.elapsedRealtime());
        } else {
            current.resume(SystemClock.elapsedRealtime());
        }
        saveSummary();
    }

    String stopTrip() {
        TripRecorder current = trip;
        if (current == null) {
            return "";
        }
        current.pause(SystemClock.elapsedRealtime());
        saveSummary();
        store.close();
        String finishedId = tripId;
        trip = null;
        tripId = null;
        context.stopService(new Intent(context, TripService.class));
        main.post(this::refresh);

        return finishedId;
    }

    boolean isTripActive() {
        return trip != null;
    }

    boolean isActiveTrip(String id) {
        return id.equals(tripId);
    }

    private void saveSummary() {
        lastSummaryMs = SystemClock.elapsedRealtime();
        JSONObject summary = tripJson();
        if (summary != null) {
            store.saveSummary(tripId, summary);
        }
    }

    private JSONObject tripJson() {
        TripRecorder current = trip;
        if (current == null) {
            return null;
        }
        try {
            return new JSONObject()
                .put("id", tripId)
                .put("running", current.isRunning())
                .put("distance", current.distanceMeters)
                .put("elapsedMs", current.elapsedMs(SystemClock.elapsedRealtime()))
                .put("movingMs", current.movingMs)
                .put("maxSpeed", current.maxSpeed)
                .put("averageSpeed", current.movingAverage())
                .put("ascent", current.ascentMeters)
                .put("descent", current.descentMeters)
                .put("fixes", current.acceptedFixes)
                .put("rejected", current.rejectedFixes);
        } catch (JSONException e) {
            return null;
        }
    }

    double lastSpeed() {
        Location location = last;

        return location != null && location.hasSpeed() ? location.getSpeed() : 0;
    }

    double tripDistance() {
        TripRecorder current = trip;

        return current == null ? 0 : current.distanceMeters;
    }

    private static Object finite(double value) {
        return Double.isNaN(value) || Double.isInfinite(value) ? JSONObject.NULL : value;
    }

    String state(boolean withSatellites) {
        try {
            JSONObject state = new JSONObject()
                .put("permission", hasPermission())
                .put("enabled", manager.isProviderEnabled(LocationManager.GPS_PROVIDER))
                .put("listening", listening);
            Location location = last;
            if (location != null) {
                state.put("fix", new JSONObject()
                    .put("latitude", location.getLatitude())
                    .put("longitude", location.getLongitude())
                    .put("altitude", finite(altitude(location)))
                    .put("seaLevel", !Double.isNaN(seaLevelAltitude))
                    .put("speed", location.hasSpeed() ? finite(location.getSpeed()) : JSONObject.NULL)
                    .put("speedAccuracy", location.hasSpeedAccuracy() ? finite(location.getSpeedAccuracyMetersPerSecond()) : JSONObject.NULL)
                    .put("bearing", location.hasBearing() ? finite(location.getBearing()) : JSONObject.NULL)
                    .put("accuracy", location.hasAccuracy() ? finite(location.getAccuracy()) : JSONObject.NULL)
                    .put("time", location.getTime())
                    .put("ageMs", SystemClock.elapsedRealtime() - location.getElapsedRealtimeNanos() / 1000000L));
            }
            Location near = rough;
            if (near != null) {
                state.put("rough", new JSONObject().put("latitude", near.getLatitude()).put("longitude", near.getLongitude())
                    .put("accuracy", near.hasAccuracy() ? finite(near.getAccuracy()) : JSONObject.NULL)
                    .put("ageMs", SystemClock.elapsedRealtime() - near.getElapsedRealtimeNanos() / 1000000L));
            }
            GnssStatus status = satellites;
            if (status != null) {
                int used = 0;
                int strong = 0;
                JSONArray list = new JSONArray();
                for (int i = 0; i < status.getSatelliteCount(); i++) {
                    if (status.usedInFix(i)) {
                        used += 1;
                    }
                    if (status.getCn0DbHz(i) >= STRONG_DB_HZ) {
                        strong += 1;
                    }
                    if (withSatellites) {
                        list.put(new JSONArray().put(status.getSvid(i)).put(status.getConstellationType(i)).put(finite(status.getCn0DbHz(i)))
                            .put(finite(status.getElevationDegrees(i))).put(finite(status.getAzimuthDegrees(i))).put(status.usedInFix(i) ? 1 : 0));
                    }
                }
                state.put("satellitesVisible", status.getSatelliteCount()).put("satellitesUsed", used).put("satellitesStrong", strong).put("satellites", list);
            }
            JSONObject tripState = tripJson();
            if (tripState != null) {
                state.put("trip", tripState);
            }
            state.put("sprint", new JSONObject()
                .put("last60", finite(sprint60.lastSeconds)).put("best60", finite(sprint60.bestSeconds))
                .put("last100", finite(sprint100.lastSeconds)).put("best100", finite(sprint100.bestSeconds)));

            return state.toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    @Override
    public void onProviderEnabled(String provider) {
    }

    @Override
    public void onProviderDisabled(String provider) {
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onStatusChanged(String provider, int status, Bundle extras) {
    }
}
