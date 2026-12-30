package com.grkit.app;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.io.FileReader;
import java.io.FileWriter;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/** One CSV of points plus one JSON summary per trip, named by the start time in milliseconds. */
class TripStore {
    private static final int FLUSH_EVERY_POINTS = 10;
    private final File folder;
    private BufferedWriter writer;
    private int pendingPoints;

    TripStore(Context context) {
        folder = new File(context.getFilesDir(), "trips");
        folder.mkdirs();
    }

    static boolean isValidId(String id) {
        return id != null && id.matches("\\d{10,16}");
    }

    synchronized void open(String id) {
        try {
            writer = new BufferedWriter(new FileWriter(new File(folder, id + ".csv"), true));
        } catch (IOException e) {
            writer = null;
        }
    }

    synchronized void append(long timeMs, double latitude, double longitude, double altitude, double speed, double bearing, double accuracy) {
        if (writer == null) {
            return;
        }
        try {
            writer.write(String.format(Locale.US, "%d,%.7f,%.7f,%.1f,%.2f,%.1f,%.1f\n", timeMs, latitude, longitude, altitude, speed, bearing, accuracy));
            pendingPoints += 1;
            if (pendingPoints >= FLUSH_EVERY_POINTS) {
                writer.flush();
                pendingPoints = 0;
            }
        } catch (IOException e) {
            writer = null;
        }
    }

    synchronized void close() {
        if (writer != null) {
            try {
                writer.close();
            } catch (IOException ignored) {
                // The points flushed so far stay readable.
            }
            writer = null;
        }
    }

    synchronized void saveSummary(String id, JSONObject summary) {
        try {
            Files.write(new File(folder, id + ".json").toPath(), summary.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException ignored) {
            // The next periodic save tries again.
        }
    }

    synchronized String list() {
        JSONArray trips = new JSONArray();
        String[] names = folder.list((directory, name) -> name.endsWith(".json"));
        if (names != null) {
            Arrays.sort(names, (first, second) -> second.compareTo(first));
            for (String name : names) {
                try {
                    trips.put(new JSONObject(new String(Files.readAllBytes(new File(folder, name).toPath()), StandardCharsets.UTF_8)));
                } catch (IOException | JSONException ignored) {
                    // A summary cut short by a crash is skipped instead of hiding the others.
                }
            }
        }

        return trips.toString();
    }

    private List<String> lines(String id) {
        List<String> lines = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new FileReader(new File(folder, id + ".csv")))) {
            String line = reader.readLine();
            while (line != null) {
                if (line.split(",").length == 7) {
                    lines.add(line);
                }
                line = reader.readLine();
            }
        } catch (IOException ignored) {
            // No points: the caller gets an empty track.
        }

        return lines;
    }

    synchronized String points(String id, int maximum) {
        List<String> lines = lines(id);
        int step = Math.max(1, (int) Math.ceil(lines.size() / (double) maximum));
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < lines.size(); i += step) {
            text.append(lines.get(i)).append('\n');
        }

        return text.toString();
    }

    synchronized void delete(String id) {
        new File(folder, id + ".csv").delete();
        new File(folder, id + ".json").delete();
    }

    synchronized String csv(String id) {
        StringBuilder text = new StringBuilder("time_ms,latitude,longitude,altitude_m,speed_ms,bearing_deg,accuracy_m\n");
        for (String line : lines(id)) {
            text.append(line).append('\n');
        }

        return text.toString();
    }

    synchronized String gpx(String id) {
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        StringBuilder text = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
            + "<gpx version=\"1.1\" creator=\"GRKit\" xmlns=\"http://www.topografix.com/GPX/1/1\">\n<trk><name>GRKit "
            + iso.format(new Date(Long.parseLong(id))) + "</name><trkseg>\n");
        for (String line : lines(id)) {
            String[] field = line.split(",");
            text.append("<trkpt lat=\"").append(field[1]).append("\" lon=\"").append(field[2]).append("\">");
            if (!"NaN".equals(field[3])) {
                text.append("<ele>").append(field[3]).append("</ele>");
            }
            text.append("<time>").append(iso.format(new Date(Long.parseLong(field[0])))).append("</time></trkpt>\n");
        }

        return text.append("</trkseg></trk>\n</gpx>\n").toString();
    }
}
