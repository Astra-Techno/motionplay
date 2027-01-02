package com.astratechno.motionplay;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Whether this device's "Android System WebView", the part of Android that shows the games, is
 * there and new enough. Cheap TV boxes come with very old ones: without this check the person
 * would see a black or an empty screen. Pure Java (unit tested).
 */
final class WebViewCheck {
    /** Below this the menu stays empty (docs/KNOWN_LIMITATIONS.md). */
    static final int LEAST = 92;
    private static final Pattern CHROME = Pattern.compile("Chrome/(\\d{1,4})\\.");

    private WebViewCheck() {}

    /** The version from the WebView's own user agent, or 0 when it does not say. */
    static int version(String userAgent) {
        Matcher m = CHROME.matcher(userAgent == null ? "" : userAgent);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    /**
     * Null when the games can start; else "missing" or "old". userAgent: null when there is no
     * WebView. bridge: it can carry the messages between the app and the games.
     */
    static String problem(String userAgent, boolean bridge) {
        if (userAgent == null) return "missing";
        int v = version(userAgent);
        if (!bridge || (v > 0 && v < LEAST)) return "old";
        return null;
    }

    static String words(String problem, int version, String app) {
        if ("missing".equals(problem)) {
            return "This device has no Android System WebView, the part of Android that shows the "
                    + "games. Install or switch it on, then press Try again.";
        }
        return "The Android System WebView on this device is too old"
                + (version > 0 ? " (version " + version + ")" : "") + ". " + app + " needs version "
                + LEAST + " or newer. Update it, then press Try again. If there is no update for "
                + "this device, " + app + " can't run on it; please use a newer TV box.";
    }
}
