package com.grkit.app;

import android.app.ActivityManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.hardware.GeomagneticField;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.location.Address;
import android.location.Geocoder;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.Environment;
import android.os.StatFs;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.util.Log;
import android.view.Display;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Everything the page can ask from the device. Methods run on the WebView's bridge thread. */
class Bridge {
    private static final List<String> LINK_SCHEMES = List.of("http", "https", "tel", "mailto", "sms", "smsto", "geo");

    private final MainActivity activity;
    private final SensorHub sensors;
    private final GpsEngine gps;
    private final AudioLab audio;
    private final CodeFinder codeFinder = new CodeFinder();
    private final ExecutorService codeThread = Executors.newSingleThreadExecutor();
    private final ExecutorService placeThread = Executors.newSingleThreadExecutor();

    Bridge(MainActivity activity, SensorHub sensors, AudioLab audio) {
        this.activity = activity;
        this.sensors = sensors;
        this.audio = audio;
        gps = GpsEngine.get(activity);
    }

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public String info() {
        try {
            DisplayMetrics metrics = new DisplayMetrics();
            Display display = activity.getWindowManager().getDefaultDisplay();
            display.getRealMetrics(metrics);
            JSONArray modes = new JSONArray();
            for (Display.Mode mode : display.getSupportedModes()) {
                modes.put(mode.getPhysicalWidth() + "x" + mode.getPhysicalHeight() + " @ " + Math.round(mode.getRefreshRate()) + " Hz");
            }
            ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
            ((ActivityManager) activity.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(memory);
            StatFs storage = new StatFs(Environment.getDataDirectory().getPath());
            PackageManager packages = activity.getPackageManager();
            JSONObject features = new JSONObject();
            String[] names = {PackageManager.FEATURE_NFC, PackageManager.FEATURE_BLUETOOTH_LE, PackageManager.FEATURE_WIFI, PackageManager.FEATURE_FINGERPRINT,
                PackageManager.FEATURE_CAMERA_FLASH, PackageManager.FEATURE_LOCATION_GPS, PackageManager.FEATURE_TELEPHONY, PackageManager.FEATURE_CONSUMER_IR};
            for (String name : names) {
                features.put(name, packages.hasSystemFeature(name));
            }

            return new JSONObject()
                .put("manufacturer", Build.MANUFACTURER).put("model", Build.MODEL).put("hardware", Build.HARDWARE)
                .put("board", Build.BOARD).put("android", Build.VERSION.RELEASE).put("sdk", Build.VERSION.SDK_INT)
                .put("patch", Build.VERSION.SECURITY_PATCH).put("build", Build.DISPLAY).put("abi", Build.SUPPORTED_ABIS[0])
                .put("cores", Runtime.getRuntime().availableProcessors())
                .put("memoryTotal", memory.totalMem).put("memoryFree", memory.availMem)
                .put("storageTotal", storage.getTotalBytes()).put("storageFree", storage.getAvailableBytes())
                .put("widthPixels", metrics.widthPixels).put("heightPixels", metrics.heightPixels)
                .put("density", activity.getResources().getDisplayMetrics().density)
                .put("xdpi", metrics.xdpi).put("ydpi", metrics.ydpi)
                .put("refreshRate", display.getRefreshRate()).put("modes", modes)
                .put("hdr", display.isHdr()).put("wideColor", display.isWideColorGamut())
                .put("features", features)
                .put("vibrationAmplitude", vibrator().hasAmplitudeControl())
                .put("insetTop", activity.insetTop).put("insetBottom", activity.insetBottom)
                .put("sensors", sensors.describe())
                .toString();
        } catch (JSONException e) {
            return "{\"sensors\":[]}";
        }
    }

    // Sensors

    @JavascriptInterface
    public boolean sensorStart(int index, int periodMicros) {
        return sensors.start(index, periodMicros);
    }

    @JavascriptInterface
    public void sensorStop(int index) {
        sensors.stop(index);
    }

    @JavascriptInterface
    public String sensorDrain() {
        return sensors.drain();
    }

    /** The system hides permission-protected sensors, so the list is read again after a grant. */
    @JavascriptInterface
    public void sensorReload() {
        sensors.reload();
    }

    /** Declination, inclination in degrees and total field in microtesla, from the World Magnetic Model. */
    @JavascriptInterface
    public String magneticModel(double latitude, double longitude, double altitude) {
        GeomagneticField field = new GeomagneticField((float) latitude, (float) longitude, (float) altitude, System.currentTimeMillis());

        return "[" + field.getDeclination() + "," + field.getInclination() + "," + field.getFieldStrength() / 1000 + "]";
    }

    // Location and trips

    @JavascriptInterface
    public void gpsWanted(boolean wanted) {
        activity.gpsWanted = wanted;
        gps.setWantedByScreen(wanted);
    }

    @JavascriptInterface
    public String gpsState(boolean withSatellites) {
        return gps.state(withSatellites);
    }

    @JavascriptInterface
    public void gpsLimit(double metersPerSecond) {
        gps.setLimit(metersPerSecond);
    }

    @JavascriptInterface
    public boolean tripStart() {
        return gps.startTrip();
    }

    @JavascriptInterface
    public void tripPause(boolean paused) {
        gps.pauseTrip(paused);
    }

    @JavascriptInterface
    public String tripStop() {
        return gps.stopTrip();
    }

    @JavascriptInterface
    public String tripList() {
        return gps.store.list();
    }

    @JavascriptInterface
    public String tripPoints(String id, int maximum) {
        return TripStore.isValidId(id) ? gps.store.points(id, Math.max(1, maximum)) : "";
    }

    @JavascriptInterface
    public boolean tripDelete(String id) {
        if (!TripStore.isValidId(id) || gps.isActiveTrip(id)) {
            return false;
        }
        gps.store.delete(id);

        return true;
    }

    @JavascriptInterface
    public boolean tripExport(String id, String format) {
        if (!TripStore.isValidId(id)) {
            return false;
        }
        if ("gpx".equals(format)) {
            return export("grkit-viagem-" + id + ".gpx", "application/gpx+xml", gps.store.gpx(id));
        }

        return export("grkit-viagem-" + id + ".csv", "text/csv", gps.store.csv(id));
    }

    @JavascriptInterface
    public void openLocationSettings() {
        activity.runOnUiThread(() -> activity.startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)));
    }

    /** Opens this app's page in the system settings, for a permission that was refused for good. */
    @JavascriptInterface
    public void openAppSettings() {
        launch(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", activity.getPackageName(), null)));
    }

    /** Looks a place up with the geocoder of the phone, which needs no key. The answer comes as a "places" event. */
    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public void findPlaces(String query) {
        placeThread.execute(() -> {
            JSONArray places = new JSONArray();
            try {
                List<Address> found = Geocoder.isPresent() ? new Geocoder(activity, new Locale("pt", "BR")).getFromLocationName(query, 6) : null;
                for (Address address : found == null ? List.<Address>of() : found) {
                    String name = address.getMaxAddressLineIndex() >= 0 ? address.getAddressLine(0) : address.getFeatureName();
                    places.put(new JSONObject().put("name", name).put("latitude", address.getLatitude()).put("longitude", address.getLongitude()));
                }
            } catch (IOException | JSONException | IllegalArgumentException e) {
                Log.w("GRKit", "place search failed", e);
            }
            activity.emit("places", places.toString());
        });
    }

    // Permissions

    @JavascriptInterface
    public boolean hasPermission(String name) {
        return activity.checkSelfPermission("android.permission." + name) == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestPermission(String name) {
        activity.runOnUiThread(() -> activity.askPermission(name));
    }

    // Hardware

    private Vibrator vibrator() {
        return (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
    }

    @JavascriptInterface
    public void vibrate(int milliseconds, int amplitude) {
        if (milliseconds > 0) {
            int safeAmplitude = vibrator().hasAmplitudeControl() ? Math.max(1, Math.min(255, amplitude)) : VibrationEffect.DEFAULT_AMPLITUDE;
            vibrator().vibrate(VibrationEffect.createOneShot(milliseconds, safeAmplitude));
        } else {
            vibrator().cancel();
        }
    }

    @JavascriptInterface
    public boolean torch(boolean on) {
        CameraManager cameras = (CameraManager) activity.getSystemService(Context.CAMERA_SERVICE);
        try {
            for (String id : cameras.getCameraIdList()) {
                CameraCharacteristics traits = cameras.getCameraCharacteristics(id);
                if (Boolean.TRUE.equals(traits.get(CameraCharacteristics.FLASH_INFO_AVAILABLE))) {
                    cameras.setTorchMode(id, on);

                    return true;
                }
            }
        } catch (CameraAccessException | IllegalArgumentException e) {
            return false;
        }

        return false;
    }

    @JavascriptInterface
    public void playTone(double startHz, double endHz, int milliseconds, String channel, boolean earpiece) {
        audio.playTone(startHz, endHz, Math.min(milliseconds, 15000), channel, earpiece);
    }

    @JavascriptInterface
    public void stopTone() {
        audio.stopTone();
    }

    @JavascriptInterface
    public String micStart() {
        return hasPermission("RECORD_AUDIO") ? audio.startMicrophone() : "";
    }

    @JavascriptInterface
    public String micRead() {
        return audio.readMicrophone();
    }

    @JavascriptInterface
    public void micStop() {
        audio.stopMicrophone();
    }

    @JavascriptInterface
    public String battery() {
        Intent status = activity.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        BatteryManager manager = (BatteryManager) activity.getSystemService(Context.BATTERY_SERVICE);
        try {
            JSONObject battery = new JSONObject();
            if (status != null) {
                battery.put("level", 100.0 * status.getIntExtra(BatteryManager.EXTRA_LEVEL, 0) / Math.max(1, status.getIntExtra(BatteryManager.EXTRA_SCALE, 100)))
                    .put("temperature", status.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0)
                    .put("voltage", status.getIntExtra(BatteryManager.EXTRA_VOLTAGE, 0) / 1000.0)
                    .put("plugged", status.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0))
                    .put("status", status.getIntExtra(BatteryManager.EXTRA_STATUS, 0))
                    .put("health", status.getIntExtra(BatteryManager.EXTRA_HEALTH, 0))
                    .put("technology", String.valueOf(status.getStringExtra(BatteryManager.EXTRA_TECHNOLOGY)));
            }

            return battery.put("current", manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CURRENT_NOW))
                .put("charge", manager.getIntProperty(BatteryManager.BATTERY_PROPERTY_CHARGE_COUNTER)).toString();
        } catch (JSONException e) {
            return "{}";
        }
    }

    @JavascriptInterface
    public void biometric() {
        activity.runOnUiThread(() -> new BiometricPrompt.Builder(activity)
            .setTitle("Teste de biometria")
            .setDescription("O GRKit só recebe o resultado, nunca a digital.")
            .setNegativeButton("Cancelar", activity.getMainExecutor(), (dialog, which) -> activity.emit("biometric", "cancel"))
            .build()
            .authenticate(new CancellationSignal(), activity.getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    activity.emit("biometric", "ok");
                }

                @Override
                public void onAuthenticationError(int code, CharSequence message) {
                    activity.emit("biometric", String.valueOf(message));
                }
            }));
    }

    @JavascriptInterface
    public boolean timerSet(int id, double atMs, String label) {
        return TimerReceiver.schedule(activity, id, (long) atMs, label);
    }

    @JavascriptInterface
    public void timerCancel(int id) {
        TimerReceiver.cancel(activity, id);
    }

    // Codes

    /** Decodes a data URL picture away from the page's thread; the answer comes as a "codes" event. */
    @JavascriptInterface
    public void scan(String picture, boolean several) {
        codeThread.execute(() -> {
            JSONArray codes = new JSONArray();
            try {
                byte[] bytes = Base64.decode(picture.substring(picture.indexOf(',') + 1), Base64.DEFAULT);
                Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bitmap != null) {
                    int width = bitmap.getWidth();
                    int height = bitmap.getHeight();
                    int[] pixels = new int[width * height];
                    bitmap.getPixels(pixels, 0, width, 0, 0, width, height);
                    bitmap.recycle();
                    for (Map.Entry<String, String> code : codeFinder.find(pixels, width, height, several).entrySet()) {
                        codes.put(new JSONObject().put("text", code.getKey()).put("format", code.getValue()));
                    }
                }
            } catch (JSONException | IllegalArgumentException e) {
                Log.w("GRKit", "scan failed", e);
            }
            activity.emit("codes", codes.toString());
        });
    }

    @JavascriptInterface
    public void copy(String text) {
        activity.runOnUiThread(() -> ((ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("GRKit", text)));
    }

    @JavascriptInterface
    public void shareText(String text) {
        launch(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null));
    }

    /** A scanned code is untrusted text, so only plain link schemes are handed to other apps. */
    @JavascriptInterface
    public boolean openLink(String link) {
        Uri uri = Uri.parse(link);
        String scheme = uri.getScheme();
        if (scheme == null || !LINK_SCHEMES.contains(scheme.toLowerCase(Locale.ROOT))) {
            return false;
        }
        launch(new Intent(Intent.ACTION_VIEW, uri));

        return true;
    }

    @JavascriptInterface
    public void openWifiSettings() {
        launch(new Intent(Settings.ACTION_WIFI_SETTINGS));
    }

    private void launch(Intent intent) {
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(intent);
            } catch (ActivityNotFoundException e) {
                activity.emit("launch-failed", "");
            }
        });
    }

    // Auto clicker

    @JavascriptInterface
    public String tapState() {
        return TapService.state();
    }

    @JavascriptInterface
    public String tapPlan() {
        return TapService.storedPlan(activity);
    }

    @JavascriptInterface
    public void tapConfigure(String plan) {
        activity.runOnUiThread(() -> TapService.configure(activity, plan));
    }

    @JavascriptInterface
    public void tapShow(boolean visible) {
        activity.runOnUiThread(() -> TapService.show(activity, visible));
    }

    @JavascriptInterface
    public void openAccessibilitySettings() {
        activity.runOnUiThread(() -> TapService.openSettings(activity));
    }

    // Night filter

    @JavascriptInterface
    public String nightState() {
        return NightFilter.state(activity);
    }

    @JavascriptInterface
    public void nightConfigure(String plan) {
        activity.runOnUiThread(() -> NightFilter.configure(activity, plan));
    }

    @JavascriptInterface
    public void nightEnable(boolean enabled) {
        activity.runOnUiThread(() -> NightFilter.setEnabled(activity, enabled));
    }

    @JavascriptInterface
    public void nightPreview(boolean active) {
        activity.runOnUiThread(() -> NightFilter.setPreview(active));
    }

    // Window

    @JavascriptInterface
    public void window(String orientation, boolean immersive, boolean keepOn, boolean dark) {
        activity.runOnUiThread(() -> activity.applyWindow(orientation, immersive, keepOn, dark));
    }

    @JavascriptInterface
    public void brightness(double level) {
        activity.runOnUiThread(() -> activity.applyBrightness((float) level));
    }

    @JavascriptInterface
    public void captureKeys(boolean capture) {
        activity.captureKeys = capture;
    }

    // Files

    @JavascriptInterface
    public boolean export(String name, String mimeType, String text) {
        return save(name, mimeType, text.getBytes(StandardCharsets.UTF_8));
    }

    /** Saves a PNG given as a data URL. */
    @JavascriptInterface
    public boolean exportImage(String name, String picture) {
        try {
            return save(name, "image/png", Base64.decode(picture.substring(picture.indexOf(',') + 1), Base64.DEFAULT));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private boolean save(String name, String mimeType, byte[] content) {
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/GRKit");
        Uri uri = activity.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) {
            return false;
        }
        try (OutputStream output = activity.getContentResolver().openOutputStream(uri)) {
            output.write(content);
        } catch (IOException e) {
            return false;
        }
        Intent share = new Intent(Intent.ACTION_SEND).setType(mimeType).putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        activity.runOnUiThread(() -> activity.startActivity(Intent.createChooser(share, "Salvo em Downloads/GRKit")));

        return true;
    }
}
