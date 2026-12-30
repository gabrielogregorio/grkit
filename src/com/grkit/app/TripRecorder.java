package com.grkit.app;

/**
 * Trip arithmetic with no Android dependency, so it can be tested on a plain JVM.
 * Distance integrates the Doppler speed while fixes are continuous, because summing
 * position-to-position hops counts GPS jitter as travel when the phone is parked.
 */
public class TripRecorder {
    static final double MAX_ACCURACY_M = 50;
    static final double STILL_SPEED_MS = 0.6;
    static final double MAX_ACCELERATION_MS2 = 15;
    static final int MAX_CONSECUTIVE_REJECTIONS = 3;
    static final long MAX_CONTINUOUS_GAP_MS = 4000;
    static final double ALTITUDE_HYSTERESIS_M = 6;
    static final double ALTITUDE_SMOOTHING = 0.2;
    private static final double EARTH_RADIUS_M = 6371008.8;

    public double distanceMeters;
    public double maxSpeed;
    public double ascentMeters;
    public double descentMeters;
    public long movingMs;
    public int acceptedFixes;
    public int rejectedFixes;

    private long activeMs;
    private long resumedAtMs = -1;
    private boolean hasPrevious;
    private long previousMs;
    private double previousLatitude;
    private double previousLongitude;
    private double previousSpeed;
    private double previousAccuracy;
    private int consecutiveRejections;
    private double smoothedAltitude = Double.NaN;
    private double referenceAltitude = Double.NaN;

    public synchronized void resume(long nowMs) {
        if (resumedAtMs < 0) {
            resumedAtMs = nowMs;
            hasPrevious = false;
        }
    }

    public synchronized void pause(long nowMs) {
        if (resumedAtMs >= 0) {
            activeMs += nowMs - resumedAtMs;
            resumedAtMs = -1;
            hasPrevious = false;
        }
    }

    public synchronized boolean isRunning() {
        return resumedAtMs >= 0;
    }

    public synchronized long elapsedMs(long nowMs) {
        return resumedAtMs < 0 ? activeMs : activeMs + nowMs - resumedAtMs;
    }

    /** Returns true when the fix was good enough to count. Unknown values are NaN. */
    public synchronized boolean add(long nowMs, double latitude, double longitude, double altitude, double speed, double accuracy) {
        if (resumedAtMs < 0) {
            return false;
        }
        if (accuracy > MAX_ACCURACY_M) {
            rejectedFixes += 1;

            return false;
        }
        double hop = hasPrevious ? haversine(previousLatitude, previousLongitude, latitude, longitude) : 0;
        long gapMs = hasPrevious ? nowMs - previousMs : 0;
        if (hasPrevious && gapMs <= 0) {
            return false;
        }
        double measured = speed;
        if (Double.isNaN(measured)) {
            measured = hasPrevious ? hop / (gapMs / 1000.0) : 0;
        }
        if (hasPrevious) {
            double acceleration = Math.abs(measured - previousSpeed) / (gapMs / 1000.0);
            if (acceleration > MAX_ACCELERATION_MS2 && consecutiveRejections < MAX_CONSECUTIVE_REJECTIONS) {
                consecutiveRejections += 1;
                rejectedFixes += 1;

                return false;
            }
        }
        consecutiveRejections = 0;
        if (measured < STILL_SPEED_MS) {
            measured = 0;
        }
        if (hasPrevious) {
            if (gapMs <= MAX_CONTINUOUS_GAP_MS) {
                distanceMeters += (previousSpeed + measured) / 2 * (gapMs / 1000.0);
                if (previousSpeed > 0 || measured > 0) {
                    movingMs += gapMs;
                }
            } else if (hop > accuracy + previousAccuracy) {
                distanceMeters += hop;
                movingMs += gapMs;
            }
        }
        maxSpeed = Math.max(maxSpeed, measured);
        addAltitude(altitude);
        hasPrevious = true;
        previousMs = nowMs;
        previousLatitude = latitude;
        previousLongitude = longitude;
        previousSpeed = measured;
        previousAccuracy = accuracy;
        acceptedFixes += 1;

        return true;
    }

    private void addAltitude(double altitude) {
        if (Double.isNaN(altitude)) {
            return;
        }
        if (Double.isNaN(smoothedAltitude)) {
            smoothedAltitude = altitude;
            referenceAltitude = altitude;
            return;
        }
        smoothedAltitude += (altitude - smoothedAltitude) * ALTITUDE_SMOOTHING;
        double change = smoothedAltitude - referenceAltitude;
        if (change >= ALTITUDE_HYSTERESIS_M) {
            ascentMeters += change;
            referenceAltitude = smoothedAltitude;
        } else if (change <= -ALTITUDE_HYSTERESIS_M) {
            descentMeters -= change;
            referenceAltitude = smoothedAltitude;
        }
    }

    public synchronized double movingAverage() {
        return movingMs == 0 ? 0 : distanceMeters / (movingMs / 1000.0);
    }

    public static double haversine(double latitude1, double longitude1, double latitude2, double longitude2) {
        double halfLatitude = Math.toRadians(latitude2 - latitude1) / 2;
        double halfLongitude = Math.toRadians(longitude2 - longitude1) / 2;
        double chord = Math.pow(Math.sin(halfLatitude), 2)
            + Math.cos(Math.toRadians(latitude1)) * Math.cos(Math.toRadians(latitude2)) * Math.pow(Math.sin(halfLongitude), 2);

        return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(chord)));
    }
}
