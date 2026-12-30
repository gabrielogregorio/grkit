package com.grkit.app;

import java.time.ZonedDateTime;

/** Color, strength and schedule of the night filter. No Android classes, so it is tested on the JVM. */
class NightPlan {
    static final String MANUAL = "manual";
    static final String HOURS = "hours";
    static final String SUN = "sun";
    /** The screen always stays readable, whatever the sliders say. */
    private static final double MOST_COVER = 0.92;
    /**
     * A layer can only blend, not multiply, so a bright tint would turn black into glowing orange.
     * A darker tint keeps black dark and takes a little of the white instead.
     */
    private static final double TINT_LIGHT = 0.35;
    private static final int DAY = 24 * 60;
    private static final double SUNSET_DEGREES = -0.833;
    private static final double TWILIGHT_DEGREES = 6;
    private static final double SCREEN_GAMMA = 2.2;

    boolean enabled;
    String mode = MANUAL;
    /** All three from 0 to 1. Tone goes from light amber to pure red. */
    double tone = 0.4;
    double intensity = 0.7;
    double dim = 0.1;
    int start = 20 * 60;
    int end = 6 * 60;
    int fadeMinutes = 30;
    double latitude = Double.NaN;
    double longitude = Double.NaN;

    private static double unit(double value) {
        return Math.max(0, Math.min(1, value));
    }

    /** How much of the filter applies at this moment, from 0 to 1. */
    double strength(ZonedDateTime now) {
        if (!enabled) {
            return 0;
        }
        if (HOURS.equals(mode)) {
            int length = Math.floorMod(end - start, DAY);
            if (length == 0) {
                return 1;
            }
            double since = Math.floorMod(now.getHour() * 60 + now.getMinute() - start, DAY) + now.getSecond() / 60.0;
            if (since >= length) {
                return 0;
            }

            return fadeMinutes <= 0 ? 1 : unit(Math.min(since, length - since) / Math.min(fadeMinutes, length / 2.0));
        }
        if (SUN.equals(mode)) {
            if (Double.isNaN(latitude) || Double.isNaN(longitude)) {
                return 0;
            }
            double altitude = sunAltitude(now.toEpochSecond(), latitude, longitude);

            return fadeMinutes <= 0 ? (altitude < SUNSET_DEGREES ? 1 : 0) : unit((TWILIGHT_DEGREES - altitude) / (2 * TWILIGHT_DEGREES));
        }

        return 1;
    }

    /** The layer color as ARGB for a strength from 0 to 1. Zero means no layer. */
    int color(double strength) {
        double warm = unit(intensity) * unit(strength);
        double darkness = unit(dim) * unit(strength);
        double[] gain = tint();
        double greenGain = 1 - warm * (1 - gain[1]);
        double blueGain = 1 - warm * (1 - gain[2]);
        double cover = 1 - blueGain;
        double green = cover > 0 ? (greenGain - blueGain) / cover : 0;
        double total = Math.min(MOST_COVER, 1 - (1 - darkness) * (1 - cover));
        if (total < 0.004) {
            return 0;
        }
        double light = (1 - darkness) * cover * TINT_LIGHT / total;

        return channel(total) << 24 | channel(light) << 16 | channel(light * green) << 8;
    }

    /** Share of the blue light of a white screen that the layer removes. */
    static double blueCut(int color) {
        return 1 - Math.pow(1 - (color >>> 24) / 255.0, SCREEN_GAMMA);
    }

    private static int channel(double value) {
        return (int) Math.round(unit(value) * 255);
    }

    /** Black-body color from 3400 K down to 1000 K, then green fades out until only red is left. */
    private double[] tint() {
        double blackBody = Math.min(1, unit(tone) / 0.8);
        double hundreds = 34 - 24 * blackBody;
        double green = unit((99.4708025861 * Math.log(hundreds) - 161.1195681661) / 255);
        double blue = hundreds <= 19 ? 0 : unit((138.5177312231 * Math.log(hundreds - 10) - 305.0447927307) / 255);
        if (tone > 0.8) {
            green *= unit((1 - tone) / 0.2);
        }

        return new double[] {1, green, blue};
    }

    static double sunAltitude(long epochSeconds, double latitude, double longitude) {
        double days = epochSeconds / 86400.0 - 10957.5;
        double anomaly = Math.toRadians(357.529 + 0.98560028 * days);
        double ecliptic = Math.toRadians(280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly));
        double tilt = Math.toRadians(23.439 - 0.00000036 * days);
        double ascension = Math.atan2(Math.cos(tilt) * Math.sin(ecliptic), Math.cos(ecliptic));
        double declination = Math.asin(Math.sin(tilt) * Math.sin(ecliptic));
        double sidereal = Math.toRadians((18.697374558 + 24.06570982441908 * days) * 15 + longitude);
        double place = Math.toRadians(latitude);

        return Math.toDegrees(Math.asin(Math.sin(place) * Math.sin(declination) + Math.cos(place) * Math.cos(declination) * Math.cos(sidereal - ascension)));
    }
}
