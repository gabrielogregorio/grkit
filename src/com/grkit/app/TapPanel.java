package com.grkit.app;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** The auto clicker settings as a floating panel over any app. The service owns the window, this is only its content. */
class TapPanel extends LinearLayout {
    static final int WIDTH_DP = 278;
    private static final int ORANGE = 0xFFFF7440;
    private static final int INK = 0xFFECEDEA;
    private static final int MUTE = 0xFFA9AFB2;
    private static final int KEY = 0xFF34393C;
    private static final int LINE = 0xFF575D61;
    private static final long REPEAT = 90;
    private static final String[][] MODES = {
        {TapPlan.SINGLE, "Um ponto"}, {TapPlan.SEQUENCE, "Sequência"}, {TapPlan.TOGETHER, "Juntos"}, {TapPlan.SWIPE, "Deslizar"}, {TapPlan.HOLD, "Segurar"},
    };

    interface Host {
        TapPlan plan();

        void switchMode(String mode);

        /** The plan was edited in place. */
        void changed();

        void closePanel();
    }

    private interface Read {
        long get();
    }

    private interface Write {
        void set(long value);
    }

    private final Host host;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final LinearLayout content;
    final View grip;

    TapPanel(Context context, Host host, int maximumHeight) {
        super(context);
        this.host = host;
        setOrientation(VERTICAL);
        setPadding(dp(12), dp(4), dp(12), dp(12));
        GradientDrawable body = box(0xF61F2224, 16);
        body.setStroke(dp(1), LINE);
        setBackground(body);

        LinearLayout header = row();
        LinearLayout handle = row();
        ImageView arrows = new ImageView(context);
        arrows.setImageResource(R.drawable.ic_move);
        arrows.setColorFilter(MUTE);
        handle.addView(arrows, new LayoutParams(dp(20), dp(20)));
        TextView title = text("Ajustes do autoclicker", 16, INK);
        title.setPadding(dp(8), 0, 0, 0);
        handle.addView(title);
        handle.setContentDescription("Arraste para mover os ajustes");
        grip = handle;
        header.addView(handle, new LayoutParams(0, dp(48), 1));
        ImageView close = new ImageView(context);
        close.setImageResource(R.drawable.ic_close);
        close.setColorFilter(INK);
        close.setPadding(dp(12), dp(12), dp(12), dp(12));
        close.setContentDescription("Fechar ajustes");
        close.setOnClickListener(view -> host.closePanel());
        header.addView(close, new LayoutParams(dp(48), dp(48)));
        addView(header);

        content = new LinearLayout(context);
        content.setOrientation(VERTICAL);
        ScrollView scroll = new ScrollView(context) {
            @Override
            protected void onMeasure(int width, int height) {
                super.onMeasure(width, MeasureSpec.makeMeasureSpec(maximumHeight - dp(68), MeasureSpec.AT_MOST));
            }
        };
        scroll.addView(content);
        addView(scroll);
        fill();
    }

    /** Rebuilds the rows, because each mode has its own. */
    void fill() {
        content.removeAllViews();
        TapPlan plan = host.plan();
        LinearLayout first = row();
        LinearLayout second = row();
        for (int i = 0; i < MODES.length; i++) {
            String[] mode = MODES[i];
            (i < 3 ? first : second).addView(choice(mode[1], mode[0].equals(plan.mode), () -> host.switchMode(mode[0])), cell());
        }
        content.addView(first);
        content.addView(second);
        stepper("Intervalo", TapPlan.SHORTEST_INTERVAL, 10, () -> plan.interval, value -> plan.interval = value);
        stepper("Espera pra começar", 0, 500, () -> plan.delay, value -> plan.delay = value);
        String press = TapPlan.SWIPE.equals(plan.mode) ? "Duração do deslize" : TapPlan.HOLD.equals(plan.mode) ? "Tempo segurando" : "Duração do toque";
        stepper(press, 10, 10, () -> plan.press, value -> plan.press = Math.min(TapPlan.LONGEST_GESTURE, value));
        stepper("Variação (±)", 0, 10, () -> plan.jitter, value -> plan.jitter = value);
        if (TapPlan.SEQUENCE.equals(plan.mode)) {
            stepper("Pausa entre voltas", 0, 500, () -> plan.cyclePause, value -> plan.cyclePause = value);
        }
        boolean times = plan.maxCycles > 0;
        boolean time = !times && plan.maxMillis > 0;
        TextView label = text("Parar", 14, MUTE);
        label.setPadding(0, dp(10), 0, 0);
        content.addView(label);
        LinearLayout stop = row();
        stop.addView(choice("Pra sempre", !times && !time, () -> limit(0, 0)), cell());
        stop.addView(choice("Por vezes", times, () -> limit(TapPlan.USUAL_CYCLES, 0)), cell());
        stop.addView(choice("Por tempo", time, () -> limit(0, TapPlan.USUAL_MILLIS)), cell());
        content.addView(stop);
        if (times) {
            boolean laps = TapPlan.SEQUENCE.equals(plan.mode);
            addStepper(laps ? "Voltas" : "Vezes", () -> String.valueOf(plan.maxCycles), up -> plan.maxCycles = TapPlan.nextCount(plan.maxCycles, up));
        } else if (time) {
            stepper("Tempo total", 1000, 1000, () -> plan.maxMillis, value -> plan.maxMillis = value);
        }
    }

    private void limit(long cycles, long millis) {
        TapPlan plan = host.plan();
        plan.maxCycles = cycles;
        plan.maxMillis = millis;
        host.changed();
        fill();
    }

    private void stepper(String label, long minimum, long finest, Read read, Write write) {
        addStepper(label, () -> TapPlan.describe(read.get()), up -> write.set(TapPlan.nextMillis(read.get(), up, minimum, finest)));
    }

    private interface Label {
        String get();
    }

    private interface Move {
        void go(boolean up);
    }

    private void addStepper(String label, Label value, Move move) {
        LinearLayout row = row();
        row.setPadding(0, dp(6), 0, 0);
        row.addView(text(label, 14, MUTE), new LayoutParams(0, LayoutParams.WRAP_CONTENT, 1));
        TextView shown = text(value.get(), 15, INK);
        shown.setGravity(Gravity.CENTER);
        shown.setTypeface(Typeface.DEFAULT_BOLD);
        row.addView(key("−", "Diminuir " + label, () -> { move.go(false); shown.setText(value.get()); }), new LayoutParams(dp(46), dp(44)));
        row.addView(shown, new LayoutParams(dp(76), LayoutParams.WRAP_CONTENT));
        row.addView(key("+", "Aumentar " + label, () -> { move.go(true); shown.setText(value.get()); }), new LayoutParams(dp(46), dp(44)));
        content.addView(row);
    }

    /** One step per tap, many while held. The change is stored when the finger leaves. */
    private View key(String sign, String description, Runnable step) {
        TextView key = text(sign, 22, INK);
        key.setGravity(Gravity.CENTER);
        key.setBackground(box(KEY, 10));
        key.setContentDescription(description);
        Runnable repeat = new Runnable() {
            @Override
            public void run() {
                step.run();
                handler.postDelayed(this, REPEAT);
            }
        };
        // Screen readers click without touching.
        key.setOnClickListener(view -> {
            step.run();
            host.changed();
        });
        key.setOnTouchListener((view, event) -> {
            int action = event.getActionMasked();
            if (action == MotionEvent.ACTION_DOWN) {
                view.setAlpha(0.6f);
                handler.postDelayed(repeat, ViewConfiguration.getLongPressTimeout());
            } else if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                view.setAlpha(1);
                handler.removeCallbacks(repeat);
                if (action == MotionEvent.ACTION_UP && event.getEventTime() - event.getDownTime() < ViewConfiguration.getLongPressTimeout()) {
                    view.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY);
                    view.performClick();
                } else {
                    host.changed();
                }
            }

            return true;
        });

        return key;
    }

    @Override
    protected void onDetachedFromWindow() {
        super.onDetachedFromWindow();
        handler.removeCallbacksAndMessages(null);
    }

    private View choice(String label, boolean selected, Runnable action) {
        TextView view = text(label, 14, selected ? Color.BLACK : INK);
        view.setGravity(Gravity.CENTER);
        view.setBackground(box(selected ? ORANGE : KEY, 10));
        view.setSelected(selected);
        view.setOnClickListener(tapped -> action.run());

        return view;
    }

    private LayoutParams cell() {
        LayoutParams cell = new LayoutParams(0, dp(44), 1);
        cell.setMargins(dp(2), dp(4), dp(2), 0);

        return cell;
    }

    private LinearLayout row() {
        LinearLayout row = new LinearLayout(getContext());
        row.setGravity(Gravity.CENTER_VERTICAL);

        return row;
    }

    private TextView text(String value, int size, int color) {
        TextView view = new TextView(getContext());
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);

        return view;
    }

    private GradientDrawable box(int color, int radius) {
        GradientDrawable box = new GradientDrawable();
        box.setColor(color);
        box.setCornerRadius(dp(radius));

        return box;
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
