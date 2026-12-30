package com.grkit.app;

import android.content.Context;
import android.net.http.HttpResponseCache;
import android.webkit.WebResourceResponse;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Map pictures from OpenStreetMap, the only thing this app downloads. No key. Their policy asks for a clear
 * User-Agent, a cache that follows the server headers and only the tiles being looked at (no bulk download).
 */
class TileServer {
    private static final Pattern PATH = Pattern.compile("/tiles/(\\d{1,2})/(\\d{1,7})/(\\d{1,7})\\.png");
    private static final long CACHE_BYTES = 80L * 1024 * 1024;
    private static final int TIMEOUT_MS = 8000;
    private static final int MAX_STALE_SECONDS = 365 * 24 * 3600;
    private final String userAgent;

    TileServer(Context context) {
        String version = "";
        try {
            version = context.getPackageManager().getPackageInfo(context.getPackageName(), 0).versionName;
            if (HttpResponseCache.getInstalled() == null) {
                HttpResponseCache.install(new File(context.getCacheDir(), "tiles"), CACHE_BYTES);
            }
        } catch (IOException | android.content.pm.PackageManager.NameNotFoundException e) {
            android.util.Log.w("GRKit", "tile cache unavailable", e);
        }
        userAgent = "GRKit/" + version + " (Android app com.grkit.app)";
    }

    static boolean handles(String path) {
        return path != null && path.startsWith("/tiles/");
    }

    /** Null when the tile cannot be had, online or from the cache. */
    WebResourceResponse open(String path) {
        Matcher parts = PATH.matcher(path);
        if (!parts.matches()) {
            return null;
        }
        String address = "https://tile.openstreetmap.org/" + parts.group(1) + "/" + parts.group(2) + "/" + parts.group(3) + ".png";
        try {
            return fetch(address, false);
        } catch (IOException offline) {
            try {
                return fetch(address, true);
            } catch (IOException notCached) {
                return null;
            }
        }
    }

    private WebResourceResponse fetch(String address, boolean cacheOnly) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(TIMEOUT_MS);
        connection.setReadTimeout(TIMEOUT_MS);
        connection.setRequestProperty("User-Agent", userAgent);
        if (cacheOnly) {
            connection.addRequestProperty("Cache-Control", "only-if-cached, max-stale=" + MAX_STALE_SECONDS);
        }
        if (connection.getResponseCode() != 200) {
            connection.disconnect();
            throw new IOException("tile answered " + connection.getResponseCode());
        }

        return new WebResourceResponse("image/png", null, 200, "OK", Map.of("Cache-Control", "max-age=86400"), new BufferedInputStream(connection.getInputStream()));
    }
}
