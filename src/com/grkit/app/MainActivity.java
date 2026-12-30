package com.grkit.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private static final int LIGHT_BARS = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;

    private static final int PICK_IMAGE = 9001;

    volatile boolean captureKeys;
    volatile boolean gpsWanted;
    volatile int insetTop;
    volatile int insetBottom;
    private final List<String> askedPermissions = new ArrayList<>();
    private WebView web;
    private SensorHub sensors;
    private AudioLab audio;
    private Bridge bridge;
    private PermissionRequest cameraRequest;
    private ValueCallback<Uri[]> pickedFile;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.body));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        setContentView(web);
        drawBehindBars();
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setTextZoom(100);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        sensors = new SensorHub(this);
        audio = new AudioLab(this);
        bridge = new Bridge(this, sensors, audio);
        web.addJavascriptInterface(bridge, "GRNative");
        web.setWebViewClient(new AssetServer(this));
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                boolean ownPage = AssetServer.HOST.equals(request.getOrigin().getHost());
                if (!ownPage) {
                    request.deny();
                } else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                } else {
                    cameraRequest = request;
                    askPermission("CAMERA");
                }
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams parameters) {
                if (pickedFile != null) {
                    pickedFile.onReceiveValue(null);
                }
                pickedFile = callback;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), PICK_IMAGE);
                } catch (ActivityNotFoundException e) {
                    pickedFile = null;

                    return false;
                }

                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        String tool = requestedTool(getIntent());
        web.loadUrl("https://" + AssetServer.HOST + "/index.html" + (tool == null ? "" : "#" + tool));
    }

    /** The bar, tiles and widgets open the page of their tool directly. */
    private static String requestedTool(Intent intent) {
        String tool = intent.getStringExtra("tool");

        return ScreenTool.isPage(tool) ? tool : null;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String tool = requestedTool(intent);
        if (tool != null) {
            web.evaluateJavascript("window.__open && window.__open('" + tool + "')", null);
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PICK_IMAGE && pickedFile != null) {
            pickedFile.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[] {data.getData()} : null);
            pickedFile = null;
        }
    }

    @SuppressWarnings("deprecation")
    private void drawBehindBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
        } else {
            web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            float density = getResources().getDisplayMetrics().density;
            int top;
            int bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = bars.top;
                bottom = bars.bottom;
            } else {
                top = insets.getSystemWindowInsetTop();
                bottom = insets.getSystemWindowInsetBottom();
            }
            insetTop = Math.round(top / density);
            insetBottom = Math.round(bottom / density);
            emit("insets", insetTop + "," + insetBottom);

            return insets;
        });
    }

    void emit(String name, String payload) {
        runOnUiThread(() -> web.evaluateJavascript("window.__event && window.__event(" + JSONObject.quote(name) + "," + JSONObject.quote(payload) + ")", null));
    }

    private void goBack() {
        web.evaluateJavascript("window.__back ? window.__back() : false", handled -> {
            if (!"true".equals(handled)) {
                moveTaskToBack(true);
            }
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        goBack();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        boolean isVolume = code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_DOWN;
        if (captureKeys && isVolume) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                emit("key", code == KeyEvent.KEYCODE_VOLUME_UP ? "up" : "down");
            }

            return true;
        }

        return super.dispatchKeyEvent(event);
    }

    @SuppressWarnings("deprecation")
    void applyWindow(String orientation, boolean immersive, boolean keepOn, boolean dark) {
        if ("landscape".equals(orientation)) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        } else if ("landscape-locked".equals(orientation)) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
        } else if ("any".equals(orientation)) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_USER);
        } else {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
        if (keepOn) {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        } else {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
        if (Build.VERSION.SDK_INT < 30) {
            return;
        }
        WindowInsetsController controller = getWindow().getInsetsController();
        if (controller == null) {
            return;
        }
        controller.setSystemBarsAppearance(dark ? 0 : LIGHT_BARS, LIGHT_BARS);
        controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if (immersive) {
            controller.hide(WindowInsets.Type.systemBars());
        } else {
            controller.show(WindowInsets.Type.systemBars());
        }
    }

    /** Affects this window only; the system brightness setting is never written. */
    void applyBrightness(float level) {
        WindowManager.LayoutParams attributes = getWindow().getAttributes();
        attributes.screenBrightness = level < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.min(1, level);
        getWindow().setAttributes(attributes);
    }

    void askPermission(String name) {
        askedPermissions.add(name);
        List<String> request = new ArrayList<>();
        request.add("android.permission." + name);
        if ("ACCESS_FINE_LOCATION".equals(name)) {
            request.add(Manifest.permission.ACCESS_COARSE_LOCATION);
        }
        requestPermissions(request.toArray(new String[0]), askedPermissions.size());
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        if (code < 1 || code > askedPermissions.size()) {
            return;
        }
        String name = askedPermissions.get(code - 1);
        boolean granted = checkSelfPermission("android.permission." + name) == PackageManager.PERMISSION_GRANTED;
        if ("CAMERA".equals(name) && cameraRequest != null) {
            if (granted) {
                cameraRequest.grant(new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            } else {
                cameraRequest.deny();
            }
            cameraRequest = null;
        }
        if ("ACCESS_FINE_LOCATION".equals(name)) {
            GpsEngine.get(this).setWantedByScreen(gpsWanted);
        }
        emit("permission", name + "," + granted);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        sensors.setActive(true);
        GpsEngine.get(this).setWantedByScreen(gpsWanted);
        emit("resume", "");
    }

    @Override
    protected void onPause() {
        emit("pause", "");
        sensors.setActive(false);
        GpsEngine.get(this).setWantedByScreen(false);
        audio.stopMicrophone();
        audio.stopTone();
        bridge.torch(false);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        sensors.stopAll();
        web.destroy();
        super.onDestroy();
    }
}
