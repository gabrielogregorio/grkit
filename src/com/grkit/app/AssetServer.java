package com.grkit.app;

import android.content.Context;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Serves the packaged page on an https origin, which ES modules and the camera API require. */
class AssetServer extends WebViewClient {
    static final String HOST = "appassets.local";
    private final Context context;
    private final TileServer tiles;

    AssetServer(Context context) {
        this.context = context;
        tiles = new TileServer(context);
    }

    private static String mimeType(String path) {
        if (path.endsWith(".js")) {
            return "text/javascript";
        }
        if (path.endsWith(".css")) {
            return "text/css";
        }
        if (path.endsWith(".html")) {
            return "text/html";
        }

        return "application/octet-stream";
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        String path = request.getUrl().getPath();
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-store");
        try {
            if (HOST.equals(request.getUrl().getHost()) && TileServer.handles(path)) {
                WebResourceResponse tile = tiles.open(path);
                if (tile != null) {
                    return tile;
                }
            } else if (HOST.equals(request.getUrl().getHost()) && path != null) {
                return new WebResourceResponse(mimeType(path), "utf-8", 200, "OK", headers, context.getAssets().open(path.substring(1)));
            }
        } catch (IOException ignored) {
            // Falls through to the 404 below.
        }

        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
        return !HOST.equals(request.getUrl().getHost());
    }
}
