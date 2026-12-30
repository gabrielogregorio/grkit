package com.grkit.app;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.MultiFormatWriter;
import com.google.zxing.common.BitMatrix;

import java.time.ZonedDateTime;
import java.util.Map;
import java.util.Random;

/** Code reading and auto clicker timing, on the JVM. */
public class ToolsTest {
    private static int passed;

    private static void check(boolean condition, String label) {
        if (!condition) {
            throw new AssertionError(label);
        }
        passed++;
    }

    /** Draws the code inside a larger picture with uneven light, noise and, if asked, turned or inverted. */
    private static Map<String, String> read(String text, BarcodeFormat format, boolean turned, boolean inverted) throws Exception {
        boolean square = format == BarcodeFormat.QR_CODE || format == BarcodeFormat.AZTEC || format == BarcodeFormat.DATA_MATRIX;
        BitMatrix code = new MultiFormatWriter().encode(text, format, square ? 300 : 500, square ? 300 : 160);
        int width = 900;
        int height = 900;
        int[] pixels = new int[width * height];
        Random random = new Random(7);
        int left = (width - code.getWidth()) / 2;
        int top = (height - code.getHeight()) / 2;
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int column = (turned ? y : x) - left;
                int row = (turned ? width - 1 - x : y) - top;
                boolean dark = column >= 0 && row >= 0 && column < code.getWidth() && row < code.getHeight() && code.get(column, row);
                int gray = (int) ((dark != inverted ? 40 : 200) * (0.75 + 0.25 * x / width) + random.nextInt(16));
                pixels[y * width + x] = 0xFF000000 | gray * 0x010101;
            }
        }

        return new CodeFinder().find(pixels, width, height, false);
    }

    private static ZonedDateTime at(String moment) {
        return ZonedDateTime.parse(moment + "-03:00");
    }

    private static void night() {
        NightPlan plan = new NightPlan();
        check(plan.strength(at("2026-12-30T22:00:00")) == 0, "disabled filter is off");
        plan.enabled = true;
        check(plan.strength(at("2026-12-30T12:00:00")) == 1, "manual is always on");
        plan.mode = NightPlan.HOURS;
        check(plan.strength(at("2026-12-30T19:59:59")) == 0, "before the start");
        check(Math.abs(plan.strength(at("2026-12-30T20:15:00")) - 0.5) < 1e-9, "half way in");
        check(plan.strength(at("2026-12-31T00:30:00")) == 1, "after midnight");
        check(Math.abs(plan.strength(at("2026-12-31T05:45:00")) - 0.5) < 1e-9, "half way out");
        check(plan.strength(at("2026-12-31T06:00:00")) == 0, "ended");
        plan.fadeMinutes = 0;
        check(plan.strength(at("2026-12-30T20:00:00")) == 1, "no fade starts at once");
        plan.mode = NightPlan.SUN;
        check(plan.strength(at("2026-12-30T23:00:00")) == 0, "no position, no guess");
        plan.latitude = -23.55;
        plan.longitude = -46.63;
        // Sunset in Sao Paulo around 18:56 and sunrise around 5:22 at the end of December.
        check(plan.strength(at("2026-12-30T18:50:00")) == 0 && plan.strength(at("2026-12-30T19:02:00")) == 1, "sunset");
        check(plan.strength(at("2026-12-30T05:15:00")) == 1 && plan.strength(at("2026-12-30T05:30:00")) == 0, "sunrise");

        check(plan.color(0) == 0, "zero strength has no layer");
        int before = 0;
        for (int step = 1; step <= 10; step++) {
            int cover = plan.color(step / 10.0) >>> 24;
            check(cover > before, "stronger covers more");
            before = cover;
        }
        plan.tone = 1;
        plan.intensity = 1;
        plan.dim = 1;
        check((plan.color(1) >>> 24) <= 235, "never fully dark");
        plan.dim = 0;
        int red = plan.color(1);
        check((red & 0xFFFF) == 0 && (red >> 16 & 0xFF) > 60, "red has no green or blue");
        check(NightPlan.blueCut(red) > 0.98 && NightPlan.blueCut(0) == 0, "blue cut");
    }

    public static void main(String[] arguments) throws Exception {
        Object[][] codes = {
            {BarcodeFormat.QR_CODE, "https://exemplo.com/ação"}, {BarcodeFormat.DATA_MATRIX, "PECA-0042"}, {BarcodeFormat.AZTEC, "Bilhete 77"}, {BarcodeFormat.PDF_417, "CNH de teste 123"},
            {BarcodeFormat.EAN_13, "7891000315507"}, {BarcodeFormat.EAN_8, "96385074"}, {BarcodeFormat.UPC_A, "036000291452"}, {BarcodeFormat.UPC_E, "01234565"},
            {BarcodeFormat.CODE_39, "GRKIT-39"}, {BarcodeFormat.CODE_93, "GRKIT93"}, {BarcodeFormat.CODE_128, "Grkit 128"}, {BarcodeFormat.CODABAR, "A1234567B"},
            {BarcodeFormat.ITF, "34196166700000123451101234567880057123457000"},
        };
        for (Object[] code : codes) {
            BarcodeFormat format = (BarcodeFormat) code[0];
            String text = (String) code[1];
            String expected = format == BarcodeFormat.CODABAR ? "1234567" : text;
            for (boolean turned : new boolean[] {false, true}) {
                Map<String, String> found = read(text, format, turned, false);
                // UPC-A is EAN-13 with a leading zero, both names are right.
                check(found.containsKey(expected) || found.containsKey("0" + expected), format + (turned ? " turned" : "") + " read " + found);
            }
        }
        check(read("claro no escuro", BarcodeFormat.QR_CODE, false, true).containsKey("claro no escuro"), "inverted QR");
        check(new CodeFinder().find(new int[200 * 200], 200, 200, true).isEmpty(), "blank picture has no code");

        Random random = new Random(1);
        TapPlan plan = new TapPlan();
        plan.interval = 100;
        check(!plan.finished(1_000_000_000L, 1, 1_000_000_000L), "no limit runs forever");
        check(plan.waitAfter(1, 1, 40, random) == 60, "interval counts start to start");
        check(plan.waitAfter(1, 1, 400, random) == 1, "slow gesture never overlaps");
        plan.maxCycles = 3;
        check(!plan.finished(2, 1, 0) && plan.finished(3, 1, 0), "stops after 3 taps");
        plan.mode = TapPlan.SEQUENCE;
        plan.cyclePause = 500;
        check(!plan.finished(5, 2, 0) && plan.finished(6, 2, 0), "sequence counts whole laps");
        check(plan.waitAfter(1, 2, 0, random) == 100 && plan.waitAfter(2, 2, 0, random) == 600, "pause only between laps");
        plan.maxCycles = 0;
        plan.maxMillis = 5000;
        check(!plan.finished(9, 2, 4999) && plan.finished(9, 2, 5000), "stops by time");
        long value = 20;
        for (long expected : new long[] {30, 40}) {
            value = TapPlan.nextMillis(value, true, 20, 10);
            check(value == expected, "small step up");
        }
        check(TapPlan.nextMillis(100, true, 0, 10) == 150 && TapPlan.nextMillis(100, false, 0, 10) == 90, "steps around 100 ms");
        check(TapPlan.nextMillis(1234, true, 0, 10) == 1500 && TapPlan.nextMillis(1234, false, 0, 10) == 1000, "uneven value goes to a round one");
        check(TapPlan.nextMillis(60_000, true, 0, 10) == 120_000 && TapPlan.nextMillis(60_000, false, 0, 10) == 55_000, "steps around a minute");
        check(TapPlan.nextMillis(20, false, 20, 10) == 20 && TapPlan.nextMillis(0, false, 0, 10) == 0 && TapPlan.nextCount(1, false) == 1, "never below the minimum");
        check(TapPlan.nextMillis(0, true, 0, 500) == 500 && TapPlan.nextMillis(3000, false, 0, 500) == 2500, "coarse steps for the wait");
        check(TapPlan.nextCount(100, true) == 150 && TapPlan.nextCount(100, false) == 90, "count steps");
        check(TapPlan.describe(250).equals("250 ms") && TapPlan.describe(1500).equals("1,5 s") && TapPlan.describe(90_000).equals("1 min 30 s"), "readable times");
        plan.jitter = 50;
        long low = Long.MAX_VALUE;
        long high = 0;
        for (int i = 0; i < 2000; i++) {
            long wait = plan.waitAfter(1, 2, 0, random);
            low = Math.min(low, wait);
            high = Math.max(high, wait);
        }
        check(low >= 50 && low < 60 && high <= 150 && high > 140, "variation stays inside its range");
        plan.mode = TapPlan.SINGLE;
        check(plan.minimumPoints() == 1 && plan.maximumPoints() == 1, "single has one point");
        plan.mode = TapPlan.SWIPE;
        check(plan.minimumPoints() == 2, "swipe needs two points");
        night();
        System.out.println(passed + " passed (codes, taps and night filter)");
    }
}
