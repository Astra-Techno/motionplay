package com.astratechno.motionplay;

import java.util.Locale;

/** Content types for the bundled web games (wasm must be application/wasm to compile). */
public final class MimeTypes {
    private MimeTypes() {}

    public static String forPath(String path) {
        int dot = path.lastIndexOf('.');
        String ext = dot < 0 ? "" : path.substring(dot + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": return "text/html";
            case "js":
            case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "json":
            case "map": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "wasm": return "application/wasm";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg":
            case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "avif": return "image/avif";
            case "ico": return "image/x-icon";
            case "gif": return "image/gif";
            case "glb": return "model/gltf-binary";
            case "gltf": return "model/gltf+json";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "wav": return "audio/wav";
            case "m4a": return "audio/mp4";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "ttf": return "font/ttf";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    /** SPA routes ("/play/meteor-dodge") have no file extension and get index.html. */
    public static boolean isRoute(String path) {
        int slash = path.lastIndexOf('/');
        return path.indexOf('.', slash + 1) < 0;
    }

    /** True for text types that the WebView should read as UTF-8. */
    public static boolean isText(String mime) {
        return mime.startsWith("text/") || mime.endsWith("json") || mime.equals("image/svg+xml");
    }
}
