package com.grkit.app;

import java.util.Random;

public class TripTest {
    private static int passed;

    private static void near(String label, double actual, double expected, double tolerance) {
        if (!(Math.abs(actual - expected) <= tolerance)) {
            throw new AssertionError(label + ": expected " + expected + ", got " + actual);
        }
        passed += 1;
    }

    private static final double METERS_PER_DEGREE = 111194.93;

    public static void main(String[] args) {
        TripRecorder steady = new TripRecorder();
        steady.resume(0);
        for (int second = 0; second <= 100; second += 1) {
            steady.add(second * 1000L, -20 + second * 20 / METERS_PER_DEGREE, -50, 400, 20, 5);
        }
        near("steady distance", steady.distanceMeters, 2000, 0.01);
        near("steady average", steady.movingAverage(), 20, 0.01);

        TripRecorder parked = new TripRecorder();
        parked.resume(0);
        Random random = new Random(3);
        for (int second = 0; second < 600; second += 1) {
            parked.add(second * 1000L, -20 + random.nextGaussian() * 5 / METERS_PER_DEGREE, -50, 400 + random.nextGaussian() * 4, Math.abs(random.nextGaussian()) * 0.15, 6);
        }
        near("parked distance", parked.distanceMeters, 0, 2);
        near("parked climb", parked.ascentMeters, 0, 0.01);

        TripRecorder spiky = new TripRecorder();
        spiky.resume(0);
        spiky.add(0, -20, -50, 400, 10, 5);
        spiky.add(1000, -20, -50, 400, 90, 5);
        spiky.add(2000, -20, -50, 400, 10, 5);
        near("spike ignored", spiky.maxSpeed, 10, 0);

        TripRecorder tunnel = new TripRecorder();
        tunnel.resume(0);
        tunnel.add(0, -20, -50, 400, 20, 5);
        tunnel.add(60000, -20 + 1200 / METERS_PER_DEGREE, -50, 400, 20, 5);
        near("tunnel distance", tunnel.distanceMeters, 1200, 1);

        TripRecorder paused = new TripRecorder();
        paused.resume(0);
        paused.add(0, -20, -50, 400, 10, 5);
        paused.add(1000, -20, -50, 400, 10, 5);
        paused.pause(1000);
        paused.add(2000, -20, -50, 400, 10, 5);
        paused.resume(60000);
        paused.add(60000, -19, -50, 400, 10, 5);
        near("paused distance", paused.distanceMeters, 10, 0.001);
        near("paused clock", paused.elapsedMs(61000), 2000, 0);

        SprintTimer sprint = new SprintTimer(100 / 3.6);
        for (int second = 0; second <= 15; second += 1) {
            sprint.add(second * 1000L, second < 3 ? 0 : (second - 2) * 3.0);
        }
        near("0-100 at 3 m/s2", sprint.lastSeconds, (100 / 3.6 - 0.5) / 3, 0.01);
        System.out.println(passed + " passed (trip)");
    }
}
