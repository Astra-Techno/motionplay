package com.astratechno.motionplay;

import android.content.res.AssetManager;
import android.webkit.WebResourceResponse;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.webkit.WebViewAssetLoader;

import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Serves the bundled web build (assets/web/) at https://appassets.androidplatform.net/,
 * a secure origin, so the games run offline with no certificates. Routes without a file
 * extension get index.html, as the hosted server does for the single-page app.
 */
final class WebAssetHandler implements WebViewAssetLoader.PathHandler {
    private static final String ROOT = "web/";
    private final AssetManager assets;

    WebAssetHandler(AssetManager assets) {
        this.assets = assets;
    }

    @Nullable
    @Override
    public WebResourceResponse handle(@NonNull String path) {
        String clean = path.startsWith("/") ? path.substring(1) : path;
        if (clean.contains("..")) return notFound();
        if (clean.isEmpty()) clean = "index.html";
        try {
            return respond(clean, assets.open(ROOT + clean));
        } catch (FileNotFoundException e) {
            if (!MimeTypes.isRoute(clean)) return notFound();
        } catch (IOException e) {
            return notFound();
        }
        try {
            return respond("index.html", assets.open(ROOT + "index.html"));
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse respond(String path, InputStream body) {
        String mime = MimeTypes.forPath(path);
        Map<String, String> headers = new HashMap<>();
        // Hashed build files never change; index.html must be read fresh after an update.
        headers.put("Cache-Control", path.equals("index.html") ? "no-cache" : "max-age=31536000");
        headers.put("X-Content-Type-Options", "nosniff");
        return new WebResourceResponse(
                mime, MimeTypes.isText(mime) ? "utf-8" : null, 200, "OK", headers, body);
    }

    private static WebResourceResponse notFound() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", null);
        r.setStatusCodeAndReasonPhrase(404, "Not Found");
        return r;
    }
}
