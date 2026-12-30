package com.grkit.app;

/** Standing-start timer (0 to target). Crossing instants are interpolated between fixes. */
public class SprintTimer {
    private static final double STANDSTILL_MS = 0.5;
    private static final long MAX_GAP_MS = 2500;

    private final double targetSpeed;
    public double lastSeconds = Double.NaN;
    public double bestSeconds = Double.NaN;

    private boolean armed;
    private boolean running;
    private double startedAtMs;
    private long previousMs;
    private double previousSpeed = Double.NaN;

    public SprintTimer(double targetSpeed) {
        this.targetSpeed = targetSpeed;
    }

    public synchronized void add(long nowMs, double speed) {
        if (Double.isNaN(speed)) {
            return;
        }
        if (!Double.isNaN(previousSpeed) && nowMs - previousMs > MAX_GAP_MS) {
            armed = false;
            running = false;
        }
        if (speed < STANDSTILL_MS) {
            armed = true;
            running = false;
        } else {
            if (armed && !running) {
                running = true;
                armed = false;
                startedAtMs = crossing(nowMs, speed, STANDSTILL_MS);
            }
            if (running && speed >= targetSpeed) {
                lastSeconds = (crossing(nowMs, speed, targetSpeed) - startedAtMs) / 1000.0;
                bestSeconds = Double.isNaN(bestSeconds) ? lastSeconds : Math.min(bestSeconds, lastSeconds);
                running = false;
            }
        }
        previousMs = nowMs;
        previousSpeed = speed;
    }

    private double crossing(long nowMs, double speed, double threshold) {
        double fraction = (threshold - previousSpeed) / (speed - previousSpeed);

        return previousMs + Math.max(0, Math.min(1, fraction)) * (nowMs - previousMs);
    }
}
