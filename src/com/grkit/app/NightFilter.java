package com.grkit.app;

import android.accessibilityservice.AccessibilityService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.ZonedDateTime;

/** Colored layer over the whole screen. Touches pass through it. Lives inside the accessibility service. */
class NightFilter {
    private static final long CHECK_MS = 20000;
    private static NightFilter live;
    private static boolean preview;

    private final AccessibilityService service;
    private final WindowManager windows;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private View layer;
    private int shown;
    private NightPlan plan;
    private final Runnable check = this::apply;
    private final BroadcastReceiver clock = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            apply();
        }
    };

    NightFilter(AccessibilityService service) {
        this.service = service;
        windows = (WindowManager) service.getSystemService(Context.WINDOW_SERVICE);
        plan = read(service);
        IntentFilter moments = new IntentFilter(Intent.ACTION_SCREEN_ON);
        moments.addAction(Intent.ACTION_TIME_CHANGED);
        moments.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        service.registerReceiver(clock, moments);
        live = this;
        apply();
    }

    void close() {
        handler.removeCallbacks(check);
        service.unregisterReceiver(clock);
        paint(0);
        live = null;
    }

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences("night", Context.MODE_PRIVATE);
    }

    private static NightPlan read(Context context) {
        NightPlan plan = new NightPlan();
        SharedPreferences saved = store(context);
        plan.enabled = saved.getBoolean("enabled", false);
        try {
            JSONObject source = new JSONObject(saved.getString("plan", "{}"));
            plan.mode = source.optString("mode", plan.mode);
            plan.tone = source.optDouble("tone", plan.tone);
            plan.intensity = source.optDouble("intensity", plan.intensity);
            plan.dim = source.optDouble("dim", plan.dim);
            plan.start = source.optInt("start", plan.start);
            plan.end = source.optInt("end", plan.end);
            plan.fadeMinutes = source.optInt("fade", plan.fadeMinutes);
            plan.latitude = source.optDouble("latitude", Double.NaN);
            plan.longitude = source.optDouble("longitude", Double.NaN);
        } catch (JSONException e) {
            android.util.Log.w("GRKit", "night plan unreadable", e);
        }

        return plan;
    }

    static boolean isEnabled(Context context) {
        return store(context).getBoolean("enabled", false);
    }

    static void setEnabled(Context context, boolean enabled) {
        store(context).edit().putBoolean("enabled", enabled).apply();
        reload(context);
        ToggleTile.refresh(context);
        ToggleWidget.refresh(context);
    }

    static void configure(Context context, String json) {
        store(context).edit().putString("plan", json).apply();
        reload(context);
    }

    /** While the settings page is open and the filter is on, it shows at full strength even outside the schedule. */
    static void setPreview(boolean active) {
        preview = active;
        if (live != null) {
            live.apply();
        }
    }

    private static void reload(Context context) {
        if (live != null) {
            live.plan = read(context);
            live.apply();
        }
    }

    static String state(Context context) {
        NightPlan plan = live != null ? live.plan : read(context);
        double strength = plan.strength(ZonedDateTime.now());

        return "{\"allowed\":" + (live != null) + ",\"enabled\":" + plan.enabled + ",\"strength\":" + strength + ",\"blueCut\":" + NightPlan.blueCut(plan.color(1)) + "}";
    }

    private void apply() {
        handler.removeCallbacks(check);
        double strength = preview && plan.enabled ? 1 : plan.strength(ZonedDateTime.now());
        paint(plan.color(strength));
        // The handler sleeps with the phone, and the screen-on broadcast catches up.
        if (plan.enabled && !NightPlan.MANUAL.equals(plan.mode)) {
            handler.postDelayed(check, CHECK_MS);
        }
    }

    private void paint(int color) {
        if (color == 0) {
            if (layer != null) {
                windows.removeView(layer);
                layer = null;
                shown = 0;
            }
            return;
        }
        if (layer == null) {
            layer = new View(service);
            Point size = new Point();
            windows.getDefaultDisplay().getRealSize(size);
            // A centered square covers the screen in both orientations, bars and cutout included.
            int side = Math.max(size.x, size.y) + 200;
            WindowManager.LayoutParams at = new WindowManager.LayoutParams(side, side, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
                    | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
            at.gravity = Gravity.CENTER;
            if (Build.VERSION.SDK_INT >= 30) {
                at.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
                at.setFitInsetsTypes(0);
            }
            layer.setBackgroundColor(color);
            windows.addView(layer, at);
        } else if (color != shown) {
            layer.setBackgroundColor(color);
        }
        shown = color;
    }
}
