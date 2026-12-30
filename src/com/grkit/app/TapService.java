package com.grkit.app;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * The accessibility service: hosts the night filter and is the auto clicker, a floating bar and draggable targets
 * over any app. It never reads the screen.
 */
public class TapService extends AccessibilityService implements TapPanel.Host {
    private static final String STORE = "taps";
    private static final int ORANGE = 0xFFFF7440;
    private static final int BODY = 0xF01F2224;
    private static final int INK = 0xFFECEDEA;
    /** After a real finger interrupts a gesture, wait this long so the person can reach the stop button. */
    private static final long AFTER_TOUCH = 600;
    private static TapService live;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Random random = new Random();
    private final List<Target> targets = new ArrayList<>();
    private WindowManager windows;
    private TapPlan plan = new TapPlan();
    private NightFilter night;
    private LinearLayout bar;
    private WindowManager.LayoutParams barAt;
    private final List<View> idleButtons = new ArrayList<>();
    private View addButton;
    private View removeButton;
    private ImageView playIcon;
    private TextView playLabel;
    private TextView counter;
    private TapPanel panel;
    private WindowManager.LayoutParams panelAt;
    /** Grows when the floating panel changes the plan, so an open page knows it must read it again. */
    private int edits;
    private boolean running;
    private boolean swallowVolume;
    private int session;
    private long steps;
    private long startedAt;
    private final BroadcastReceiver screenOff = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            stop();
        }
    };

    private static final class Target {
        TextView view;
        WindowManager.LayoutParams at;
    }

    // Called by the page, the quick settings tile and the home widget (all on the main thread)

    static boolean isEnabled() {
        return live != null;
    }

    static boolean isShown() {
        return live != null && live.bar != null;
    }

    static void show(Context context, boolean visible) {
        if (live == null) {
            if (visible) {
                openSettings(context);
            }
        } else if (visible) {
            live.open();
        } else {
            live.close();
        }
    }

    static void openSettings(Context context) {
        Toast.makeText(context, "Ligue o GRKit em Apps instalados", Toast.LENGTH_LONG).show();
        context.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    static void configure(Context context, String json) {
        TapPlan plan = readPlan(json);
        SharedPreferences.Editor editor = store(context).edit().putString("plan", json);
        if (json.contains("\"mode\"")) {
            editor.putLong("press-" + plan.mode, plan.press);
        } else {
            for (String mode : new String[] {TapPlan.SINGLE, TapPlan.SEQUENCE, TapPlan.TOGETHER, TapPlan.SWIPE, TapPlan.HOLD}) {
                editor.remove("press-" + mode);
            }
        }
        editor.apply();
        if (live != null) {
            live.stop();
            live.plan = plan;
            if (live.panel != null) {
                live.panel.fill();
            }
            if (live.bar != null) {
                live.fitTargets();
            }
        }
    }

    static String state() {
        TapService service = live;
        if (service == null) {
            return "{\"enabled\":false,\"shown\":false,\"running\":false,\"steps\":0,\"edits\":0}";
        }

        return "{\"enabled\":true,\"shown\":" + (service.bar != null) + ",\"running\":" + service.running + ",\"steps\":" + service.steps + ",\"edits\":" + service.edits + "}";
    }

    static String storedPlan(Context context) {
        return store(context).getString("plan", "{}");
    }

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences(STORE, MODE_PRIVATE);
    }

    private static TapPlan readPlan(String json) {
        TapPlan plan = new TapPlan();
        try {
            JSONObject source = new JSONObject(json);
            plan.mode = source.optString("mode", plan.mode);
            plan.delay = Math.max(0, source.optLong("delay", plan.delay));
            plan.interval = Math.max(TapPlan.SHORTEST_INTERVAL, source.optLong("interval", plan.interval));
            plan.jitter = Math.max(0, source.optLong("jitter", plan.jitter));
            plan.press = Math.max(1, source.optLong("press", plan.press));
            plan.cyclePause = Math.max(0, source.optLong("cyclePause", plan.cyclePause));
            plan.maxCycles = Math.max(0, source.optLong("maxCycles", 0));
            plan.maxMillis = Math.max(0, source.optLong("maxMillis", 0));
        } catch (JSONException e) {
            return new TapPlan();
        }

        return plan;
    }

    // Service life

    @Override
    protected void onServiceConnected() {
        live = this;
        windows = (WindowManager) getSystemService(WINDOW_SERVICE);
        plan = readPlan(storedPlan(this));
        registerReceiver(screenOff, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        night = new NightFilter(this);
        announce();
    }

    @Override
    public boolean onUnbind(Intent intent) {
        close();
        if (night != null) {
            night.close();
            night = null;
        }
        live = null;
        unregisterReceiver(screenOff);
        announce();

        return super.onUnbind(intent);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Nothing is read from other apps.
    }

    @Override
    public void onInterrupt() {
        stop();
    }

    /** Volume down always stops, even when the taps are too fast to reach the button. */
    @Override
    protected boolean onKeyEvent(KeyEvent event) {
        if (event.getKeyCode() != KeyEvent.KEYCODE_VOLUME_DOWN) {
            return false;
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN && running) {
            stop();
            swallowVolume = true;

            return true;
        }
        if (event.getAction() == KeyEvent.ACTION_UP && swallowVolume) {
            swallowVolume = false;

            return true;
        }

        return swallowVolume;
    }

    @Override
    public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        if (bar == null) {
            return;
        }
        stop();
        closePanel();
        handler.post(() -> {
            if (bar != null) {
                keepInside(bar, barAt);
                for (Target target : targets) {
                    keepInside(target.view, target.at);
                }
            }
        });
    }

    private void announce() {
        ToggleTile.refresh(this);
        ToggleWidget.refresh(this);
    }

    // Floating bar and targets

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private Point screen() {
        Point size = new Point();
        windows.getDefaultDisplay().getRealSize(size);

        return size;
    }

    private WindowManager.LayoutParams floating(int width, int height) {
        WindowManager.LayoutParams at = new WindowManager.LayoutParams(width, height, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT);
        at.gravity = Gravity.TOP | Gravity.LEFT;
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            at.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        }

        return at;
    }

    private void open() {
        if (bar != null) {
            return;
        }
        bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setPadding(dp(4), dp(4), dp(4), dp(4));
        GradientDrawable body = new GradientDrawable();
        body.setColor(BODY);
        body.setCornerRadius(dp(16));
        body.setStroke(dp(1), 0xFF575D61);
        bar.setBackground(body);
        barAt = floating(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT);
        SharedPreferences saved = store(this);
        barAt.x = saved.getInt("barX", dp(8));
        barAt.y = saved.getInt("barY", dp(140));

        View grip = barButton(R.drawable.ic_move, "Mover", null);
        movable(grip, () -> bar, () -> barAt, () -> store(this).edit().putInt("barX", barAt.x).putInt("barY", barAt.y).apply());
        LinearLayout play = barButton(R.drawable.ic_play, "Começar", this::toggleRun);
        playIcon = (ImageView) play.getChildAt(0);
        playLabel = (TextView) play.getChildAt(1);
        playIcon.setColorFilter(ORANGE);
        counter = new TextView(this);
        counter.setTextColor(INK);
        counter.setTextSize(12);
        counter.setGravity(Gravity.CENTER);
        counter.setVisibility(View.GONE);
        addButton = barButton(R.drawable.ic_add, "Ponto", this::addTarget);
        removeButton = barButton(R.drawable.ic_remove, "Tirar", this::removeTarget);
        View settings = barButton(R.drawable.ic_tune, "Ajustes", this::togglePanel);
        View close = barButton(R.drawable.ic_close, "Fechar", this::close);
        idleButtons.clear();
        idleButtons.addAll(List.of(settings, close));
        for (View view : new View[] {grip, play, counter, addButton, removeButton, settings, close}) {
            bar.addView(view, new LinearLayout.LayoutParams(dp(62), LinearLayout.LayoutParams.WRAP_CONTENT));
        }
        loadTargets();
        windows.addView(bar, barAt);
        bar.post(() -> {
            if (bar != null) {
                keepInside(bar, barAt);
            }
        });
        paint();
        announce();
    }

    private void close() {
        stop();
        if (bar == null) {
            return;
        }
        closePanel();
        saveTargets();
        for (Target target : targets) {
            windows.removeView(target.view);
        }
        targets.clear();
        windows.removeView(bar);
        bar = null;
        announce();
    }

    // Floating settings

    private void togglePanel() {
        if (panel != null) {
            closePanel();
            return;
        }
        Point size = screen();
        int width = Math.min(dp(TapPanel.WIDTH_DP), size.x - dp(16));
        panel = new TapPanel(this, this, Math.round(size.y * 0.8f));
        panelAt = floating(width, WindowManager.LayoutParams.WRAP_CONTENT);
        // Beside the bar when it fits, otherwise against the far edge.
        int right = barAt.x + bar.getWidth() + dp(6);
        int left = barAt.x - width - dp(6);
        panelAt.x = right + width <= size.x ? right : left >= 0 ? left : barAt.x > size.x / 2 ? 0 : size.x - width;
        panelAt.y = barAt.y;
        movable(panel.grip, () -> panel, () -> panelAt, () -> { });
        windows.addView(panel, panelAt);
        settlePanel();
    }

    /** The height depends on the mode, so the panel can only be placed after the layout. */
    private void settlePanel() {
        panel.post(() -> {
            if (panel != null) {
                keepInside(panel, panelAt);
            }
        });
    }

    @Override
    public void closePanel() {
        if (panel != null) {
            windows.removeView(panel);
            panel = null;
        }
    }

    @Override
    public TapPlan plan() {
        return plan;
    }

    @Override
    public void switchMode(String mode) {
        plan.mode = mode;
        plan.press = store(this).getLong("press-" + mode, TapPlan.usualPress(mode));
        changed();
        int before = targets.size();
        fitTargets();
        panel.fill();
        if (targets.size() > before) {
            // New targets open above the panel: put it back on top.
            windows.removeView(panel);
            windows.addView(panel, panelAt);
        }
        settlePanel();
    }

    @Override
    public void changed() {
        edits++;
        try {
            JSONObject json = new JSONObject().put("mode", plan.mode).put("delay", plan.delay).put("interval", plan.interval).put("jitter", plan.jitter)
                .put("press", plan.press).put("cyclePause", plan.cyclePause).put("maxCycles", plan.maxCycles).put("maxMillis", plan.maxMillis);
            store(this).edit().putString("plan", json.toString()).putLong("press-" + plan.mode, plan.press).apply();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private LinearLayout barButton(int icon, String label, Runnable action) {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setMinimumHeight(dp(50));
        box.setContentDescription(label);
        ImageView image = new ImageView(this);
        image.setImageResource(icon);
        image.setColorFilter(INK);
        box.addView(image, new LinearLayout.LayoutParams(dp(24), dp(24)));
        TextView text = new TextView(this);
        text.setText(label);
        text.setTextColor(INK);
        text.setTextSize(11);
        text.setGravity(Gravity.CENTER);
        box.addView(text);
        if (action != null) {
            box.setOnClickListener(view -> action.run());
        }

        return box;
    }

    private interface Source<T> {
        T get();
    }

    private void movable(View grip, Source<View> window, Source<WindowManager.LayoutParams> position, Runnable moved) {
        grip.setOnTouchListener(new View.OnTouchListener() {
            private float fromX;
            private float fromY;
            private int startX;
            private int startY;
            private boolean dragging;

            @Override
            public boolean onTouch(View view, MotionEvent event) {
                WindowManager.LayoutParams at = position.get();
                if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                    fromX = event.getRawX();
                    fromY = event.getRawY();
                    startX = at.x;
                    startY = at.y;
                    dragging = false;
                } else if (event.getActionMasked() == MotionEvent.ACTION_MOVE) {
                    float dx = event.getRawX() - fromX;
                    float dy = event.getRawY() - fromY;
                    dragging = dragging || Math.hypot(dx, dy) > ViewConfiguration.get(TapService.this).getScaledTouchSlop() / 2f;
                    if (dragging) {
                        at.x = startX + Math.round(dx);
                        at.y = startY + Math.round(dy);
                        keepInside(window.get(), at);
                    }
                } else if (event.getActionMasked() == MotionEvent.ACTION_UP) {
                    moved.run();
                }

                return true;
            }
        });
    }

    private void keepInside(View view, WindowManager.LayoutParams at) {
        Point size = screen();
        at.x = Math.max(0, Math.min(at.x, Math.max(0, size.x - view.getWidth())));
        at.y = Math.max(0, Math.min(at.y, Math.max(0, size.y - view.getHeight())));
        if (view.isAttachedToWindow()) {
            windows.updateViewLayout(view, at);
        }
    }

    private void loadTargets() {
        for (String pair : store(this).getString("points", "").split(";")) {
            String[] parts = pair.split(",");
            if (parts.length == 2) {
                placeTarget(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]));
            }
        }
        fitTargets();
    }

    private void saveTargets() {
        StringBuilder text = new StringBuilder();
        for (Target target : targets) {
            text.append(target.at.x).append(',').append(target.at.y).append(';');
        }
        store(this).edit().putString("points", text.toString()).apply();
    }

    /** Each mode has its own number of points: fills what is missing and drops what is left over. */
    private void fitTargets() {
        while (targets.size() < plan.minimumPoints()) {
            placeNext();
        }
        while (targets.size() > plan.maximumPoints()) {
            windows.removeView(targets.remove(targets.size() - 1).view);
        }
        saveTargets();
        paint();
    }

    private void placeNext() {
        Point size = screen();
        int step = dp(68);
        int index = targets.size();
        placeTarget(size.x / 2 - dp(28) + (index % 3 - 1) * step, size.y / 2 - dp(28) + (index / 3) * step);
    }

    private void placeTarget(int x, int y) {
        Target target = new Target();
        target.view = new TextView(this);
        target.view.setGravity(Gravity.CENTER);
        target.view.setTextSize(18);
        target.view.setTextColor(Color.WHITE);
        target.view.setShadowLayer(dp(2), 0, 0, Color.BLACK);
        target.view.setContentDescription("Ponto de toque, arraste para posicionar");
        GradientDrawable ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setColor(0x66FF7440);
        ring.setStroke(dp(3), ORANGE);
        target.view.setBackground(ring);
        target.at = floating(dp(56), dp(56));
        Point size = screen();
        target.at.x = Math.max(0, Math.min(x, size.x - dp(56)));
        target.at.y = Math.max(0, Math.min(y, size.y - dp(56)));
        targets.add(target);
        target.view.setText(String.valueOf(targets.size()));
        movable(target.view, () -> target.view, () -> target.at, this::saveTargets);
        windows.addView(target.view, target.at);
    }

    private void addTarget() {
        if (targets.size() < plan.maximumPoints()) {
            placeNext();
            saveTargets();
            paint();
        }
    }

    private void removeTarget() {
        if (targets.size() > plan.minimumPoints()) {
            windows.removeView(targets.remove(targets.size() - 1).view);
            saveTargets();
            paint();
        }
    }

    private void paint() {
        if (bar == null || playIcon == null) {
            return;
        }
        playIcon.setImageResource(running ? R.drawable.ic_stop : R.drawable.ic_play);
        playLabel.setText(running ? "Parar" : "Começar");
        counter.setVisibility(running ? View.VISIBLE : View.GONE);
        for (View view : idleButtons) {
            view.setVisibility(running ? View.GONE : View.VISIBLE);
        }
        boolean severalPoints = plan.maximumPoints() > 1 && !running;
        addButton.setVisibility(severalPoints ? View.VISIBLE : View.GONE);
        removeButton.setVisibility(severalPoints ? View.VISIBLE : View.GONE);
        addButton.setAlpha(targets.size() < plan.maximumPoints() ? 1 : 0.35f);
        removeButton.setAlpha(targets.size() > plan.minimumPoints() ? 1 : 0.35f);
    }

    // Running

    private void toggleRun() {
        if (running) {
            stop();
        } else {
            start();
        }
    }

    private void start() {
        closePanel();
        running = true;
        session++;
        steps = 0;
        // The targets must let touches through, otherwise the taps would land on them.
        for (Target target : targets) {
            target.at.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
            target.view.setAlpha(0.35f);
            windows.updateViewLayout(target.view, target.at);
        }
        barAt.flags |= WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;
        windows.updateViewLayout(bar, barAt);
        // The window manager needs a moment to apply the pass-through flag.
        long wait = Math.max(250, plan.delay);
        startedAt = SystemClock.uptimeMillis() + wait;
        paint();
        int current = session;
        handler.postDelayed(() -> step(current), wait);
        tick(current);
    }

    private void stop() {
        if (!running) {
            return;
        }
        running = false;
        session++;
        for (Target target : targets) {
            target.at.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
            target.view.setAlpha(1);
            windows.updateViewLayout(target.view, target.at);
        }
        barAt.flags &= ~WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;
        windows.updateViewLayout(bar, barAt);
        paint();
    }

    private void tick(int current) {
        if (current != session || bar == null) {
            return;
        }
        long elapsed = SystemClock.uptimeMillis() - startedAt;
        counter.setText(elapsed < 0 ? "em " + (-elapsed + 999) / 1000 + " s" : steps + "x");
        handler.postDelayed(() -> tick(current), 200);
    }

    private void step(int current) {
        if (current != session) {
            return;
        }
        long now = SystemClock.uptimeMillis();
        if (plan.finished(steps, targets.size(), now - startedAt)) {
            stop();
            return;
        }
        boolean sent = dispatchGesture(gesture(), new GestureResultCallback() {
            @Override
            public void onCompleted(GestureDescription description) {
                if (current == session) {
                    steps++;
                    handler.postDelayed(() -> step(current), plan.waitAfter(steps, targets.size(), SystemClock.uptimeMillis() - now, random));
                }
            }

            @Override
            public void onCancelled(GestureDescription description) {
                handler.postDelayed(() -> step(current), AFTER_TOUCH);
            }
        }, handler);
        if (!sent) {
            stop();
            Toast.makeText(this, "O Android recusou o toque automático.", Toast.LENGTH_LONG).show();
        }
    }

    private GestureDescription gesture() {
        GestureDescription.Builder builder = new GestureDescription.Builder();
        long duration = plan.gestureMillis();
        if (TapPlan.SWIPE.equals(plan.mode)) {
            Path path = new Path();
            for (int i = 0; i < targets.size(); i++) {
                Point center = center(targets.get(i));
                if (i == 0) {
                    path.moveTo(center.x, center.y);
                } else {
                    path.lineTo(center.x, center.y);
                }
            }

            return builder.addStroke(new GestureDescription.StrokeDescription(path, 0, duration)).build();
        }
        boolean together = TapPlan.TOGETHER.equals(plan.mode);
        int first = together ? 0 : (int) (steps % targets.size());
        int last = together ? targets.size() - 1 : first;
        for (int i = first; i <= last; i++) {
            Point center = center(targets.get(i));
            Path path = new Path();
            path.moveTo(center.x, center.y);
            builder.addStroke(new GestureDescription.StrokeDescription(path, 0, duration));
        }

        return builder.build();
    }

    private Point center(Target target) {
        int[] corner = new int[2];
        target.view.getLocationOnScreen(corner);

        return new Point(Math.max(0, corner[0] + target.view.getWidth() / 2), Math.max(0, corner[1] + target.view.getHeight() / 2));
    }
}
