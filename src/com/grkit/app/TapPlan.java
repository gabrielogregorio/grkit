package com.grkit.app;

import java.util.Locale;
import java.util.Random;

/** When and where the auto clicker taps. No Android classes, so it is tested on the JVM. */
class TapPlan {
    static final String SINGLE = "single";
    static final String SEQUENCE = "sequence";
    static final String TOGETHER = "together";
    static final String SWIPE = "swipe";
    static final String HOLD = "hold";
    static final int MAX_FINGERS = 10;
    static final int MAX_POINTS = 20;
    static final long SHORTEST_INTERVAL = 20;
    static final long USUAL_CYCLES = 100;
    static final long USUAL_MILLIS = 300_000;
    static final long LONGEST_GESTURE = 59_000;

    String mode = SINGLE;
    long delay = 3000;
    long interval = 1000;
    long jitter = 0;
    long press = 40;
    long cyclePause = 0;
    /** Zero means no limit. */
    long maxCycles = 0;
    long maxMillis = 0;

    static long usualPress(String mode) {
        return SWIPE.equals(mode) ? 400 : HOLD.equals(mode) ? 2000 : 40;
    }

    /** Next round value of a − or + button: small steps for short times, larger ones for long times, never under `finest`. */
    static long nextMillis(long value, boolean up, long minimum, long finest) {
        long reference = up ? value : value - 1;
        long step = reference < 100 ? 10 : reference < 1000 ? 50 : reference < 10_000 ? 500 : reference < 60_000 ? 5000 : 60_000;

        return Math.max(minimum, next(value, Math.max(finest, step), up));
    }

    static long nextCount(long value, boolean up) {
        long reference = up ? value : value - 1;

        return Math.max(1, next(value, reference < 10 ? 1 : reference < 100 ? 10 : reference < 1000 ? 50 : 500, up));
    }

    private static long next(long value, long step, boolean up) {
        return up ? (value / step + 1) * step : (value - 1) / step * step;
    }

    static String describe(long millis) {
        if (millis == 0) {
            return "0";
        }
        if (millis < 1000) {
            return millis + " ms";
        }
        if (millis < 60_000) {
            return (millis % 1000 == 0 ? String.valueOf(millis / 1000) : String.format(Locale.ROOT, "%.1f", millis / 1000.0).replace('.', ',')) + " s";
        }
        long seconds = millis % 60_000 / 1000;

        return millis / 60_000 + " min" + (seconds > 0 ? " " + seconds + " s" : "");
    }

    int minimumPoints() {
        return SINGLE.equals(mode) || HOLD.equals(mode) ? 1 : 2;
    }

    int maximumPoints() {
        if (SINGLE.equals(mode) || HOLD.equals(mode)) {
            return 1;
        }

        return TOGETHER.equals(mode) ? MAX_FINGERS : MAX_POINTS;
    }

    /** Gestures in one cycle: a sequence spends one per point, the other modes do everything at once. */
    int stepsPerCycle(int points) {
        return SEQUENCE.equals(mode) ? Math.max(1, points) : 1;
    }

    long gestureMillis() {
        return Math.max(1, Math.min(LONGEST_GESTURE, press));
    }

    /** The interval counts from the start of one gesture to the start of the next, never overlapping them. */
    long waitAfter(long doneSteps, int points, long sinceGestureStart, Random random) {
        boolean cycleEnded = doneSteps % stepsPerCycle(points) == 0;
        long variation = jitter > 0 ? (long) ((random.nextDouble() * 2 - 1) * jitter) : 0;
        long target = interval + variation + (cycleEnded && SEQUENCE.equals(mode) ? cyclePause : 0);

        return Math.max(1, target - sinceGestureStart);
    }

    boolean finished(long doneSteps, int points, long elapsed) {
        if (maxCycles > 0 && doneSteps / stepsPerCycle(points) >= maxCycles) {
            return true;
        }

        return maxMillis > 0 && elapsed >= maxMillis;
    }
}
