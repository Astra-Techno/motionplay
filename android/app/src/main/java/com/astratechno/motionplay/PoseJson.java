package com.astratechno.motionplay;

/**
 * Builds the JSON messages the web page reads (see packages/game-kit/src/input/nativeApp.ts).
 * Hand-written so a pose message (2 bodies x 33 points x 4 numbers, twice) costs no
 * allocations beyond one StringBuilder, 30 times a second.
 */
public final class PoseJson {
    public static final int POINTS = 33;

    private PoseJson() {}

    /**
     * @param bodies flat x,y,z,visibility arrays of POINTS*4 floats, one per body
     * @param world  the same for world points in metres, or null
     * @param bats   BatFinder.VALUES numbers per body, or null when nobody asked for the bat
     */
    public static String pose(
            long seq,
            long captureEpochMs,
            double inferenceMs,
            int width,
            int height,
            float[][] bodies,
            float[][] world,
            float[][] bats) {
        return pose(seq, captureEpochMs, inferenceMs, width, height, bodies, world, bats, null);
    }

    /**
     * @param appearances TorsoAppearance.VALUES floats per body, or null when skipped
     */
    public static String pose(
            long seq,
            long captureEpochMs,
            double inferenceMs,
            int width,
            int height,
            float[][] bodies,
            float[][] world,
            float[][] bats,
            float[][] appearances) {
        StringBuilder sb = new StringBuilder(256 + bodies.length * 2400);
        sb.append("{\"t\":\"pose\",\"seq\":").append(seq)
                .append(",\"cap\":").append(captureEpochMs)
                .append(",\"ms\":");
        appendFixed(sb, inferenceMs, 1);
        sb.append(",\"w\":").append(width).append(",\"h\":").append(height).append(",\"p\":");
        appendBodies(sb, bodies);
        if (world != null && world.length == bodies.length) {
            sb.append(",\"wp\":");
            appendBodies(sb, world);
        }
        if (bats != null && bats.length == bodies.length) {
            sb.append(",\"bat\":");
            appendBodies(sb, bats);
        }
        if (appearances != null && appearances.length == bodies.length) {
            sb.append(",\"ap\":[");
            for (int b = 0; b < appearances.length; b++) {
                if (b > 0) sb.append(',');
                float[] ap = appearances[b];
                if (ap == null || ap.length != TorsoAppearance.VALUES) {
                    sb.append("null");
                    continue;
                }
                sb.append('[');
                for (int i = 0; i < ap.length; i++) {
                    if (i > 0) sb.append(',');
                    appendFixed(sb, ap[i], 4);
                }
                sb.append(']');
            }
            sb.append(']');
        }
        return sb.append('}').toString();
    }

    public static String status(String state, String code, String message, String delegate) {
        StringBuilder sb = new StringBuilder(96);
        sb.append("{\"t\":\"status\",\"state\":");
        appendString(sb, state);
        if (code != null) appendField(sb, "code", code);
        if (message != null) appendField(sb, "message", message);
        if (delegate != null) appendField(sb, "delegate", delegate);
        return sb.append('}').toString();
    }

    /**
     * Where the phone camera link stands on a TV: state "waiting" (with the QR code's url and
     * the TV's address), "connected" (with the phone's name), "lost" or "off" (no Wi-Fi
     * address, with a message). note: what the phone last reported, such as a camera error.
     */
    public static String link(String state, String url, String address, String tv, String phone,
            String note) {
        StringBuilder sb = new StringBuilder(160);
        sb.append("{\"t\":\"link\",\"state\":");
        appendString(sb, state);
        if (url != null) appendField(sb, "url", url);
        if (address != null) appendField(sb, "address", address);
        if (tv != null) appendField(sb, "tv", tv);
        if (phone != null && !phone.isEmpty()) appendField(sb, "phone", phone);
        if (note != null && !note.isEmpty()) appendField(sb, "note", note);
        return sb.append('}').toString();
    }

    /**
     * What the app can do with voice: speak (text to speech), in which languages, and listen
     * (speech recognition).
     */
    public static String voiceReady(boolean speak, boolean listen, String[] languages) {
        StringBuilder sb = new StringBuilder(96);
        sb.append("{\"t\":\"voice\",\"state\":\"ready\",\"speak\":").append(speak)
                .append(",\"listen\":").append(listen).append(",\"langs\":[");
        for (int i = 0; i < languages.length; i++) {
            if (i > 0) sb.append(',');
            appendString(sb, languages[i]);
        }
        return sb.append("]}").toString();
    }

    /**
     * The end of one say or listen request: state "spoken", "heard" (with texts, best first),
     * "none" (nothing understood) or "error" (with a code).
     */
    public static String voice(String state, int id, String[] texts, String code) {
        StringBuilder sb = new StringBuilder(96);
        sb.append("{\"t\":\"voice\",\"state\":");
        appendString(sb, state);
        sb.append(",\"id\":").append(id);
        if (texts != null) {
            sb.append(",\"texts\":[");
            for (int i = 0; i < texts.length; i++) {
                if (i > 0) sb.append(',');
                appendString(sb, texts[i] == null ? "" : texts[i]);
            }
            sb.append(']');
        }
        if (code != null) appendField(sb, "code", code);
        return sb.append('}').toString();
    }

    /** One camera frame the page asked for; data is a JPEG data URL, or null when none. */
    public static String photo(int id, String data) {
        StringBuilder sb = new StringBuilder(data == null ? 48 : data.length() + 48);
        sb.append("{\"t\":\"photo\",\"id\":").append(id).append(",\"data\":");
        if (data == null) sb.append("null");
        else appendString(sb, data);
        return sb.append('}').toString();
    }

    /** A small camera picture for the start screen; data is a JPEG data URL. */
    public static String view(String data, boolean mirror) {
        StringBuilder sb = new StringBuilder(data.length() + 48);
        sb.append("{\"t\":\"view\",\"mirror\":").append(mirror).append(",\"data\":");
        appendString(sb, data);
        return sb.append('}').toString();
    }

    /**
     * How the camera's device is doing, once a second: the camera's own pictures a second, the
     * model's time, whether the room is dark, Android's thermal status (0 to 6) and, for a phone
     * that is a TV's camera, whether its app is in the background and the Wi-Fi round trip.
     */
    static String health(DeviceHealth.Reading r, boolean phone, long roundTripMs) {
        StringBuilder sb = new StringBuilder(96);
        sb.append("{\"t\":\"health\",\"camera\":").append(r.cameraFps).append(",\"model\":");
        appendFixed(sb, r.modelMs, 1);
        sb.append(",\"dark\":").append(r.dark).append(",\"hot\":").append(r.thermal)
                .append(",\"phone\":").append(phone).append(",\"paused\":").append(r.paused);
        if (roundTripMs >= 0) sb.append(",\"rtt\":").append(roundTripMs);
        return sb.append('}').toString();
    }

    /** A clip the page sent is in the gallery (where), or could not be kept. */
    static String saved(int id, boolean ok, String where) {
        StringBuilder sb = new StringBuilder(64);
        sb.append("{\"t\":\"saved\",\"id\":").append(id).append(",\"ok\":").append(ok);
        if (where != null) {
            sb.append(",\"where\":");
            appendString(sb, where);
        }
        return sb.append('}').toString();
    }

    /** The answer to a "store" message: after the data is on the disk, or why not (code). */
    static String stored(int id, boolean ok, String value, String code) {
        StringBuilder sb = new StringBuilder(value == null ? 64 : value.length() + 96);
        sb.append("{\"t\":\"stored\",\"id\":").append(id).append(",\"ok\":").append(ok);
        if (value != null) appendField(sb, "value", value);
        if (code != null) appendField(sb, "code", code);
        return sb.append('}').toString();
    }

    /**
     * The Update button: this app's build and, when the release page has an app to offer, that
     * one's build and size, and how much of it is here. Builds are the time they were made, in
     * seconds; 0 is a build made by hand. See Updater for the states and problems.
     */
    static String update(String state, String problem, long here, boolean test, long build,
            boolean newer, long size, long done) {
        StringBuilder sb = new StringBuilder(160);
        sb.append("{\"t\":\"update\",\"state\":");
        appendString(sb, state);
        sb.append(",\"here\":").append(here).append(",\"test\":").append(test);
        if (build > 0) {
            sb.append(",\"build\":").append(build).append(",\"newer\":").append(newer)
                    .append(",\"size\":").append(size).append(",\"done\":").append(done);
        }
        if (problem != null) appendField(sb, "problem", problem);
        return sb.append('}').toString();
    }

    /**
     * The answer to the page's hello: which app this is and which messages it knows. restarted:
     * null, or where the last page was when Android stopped it; it was shown anew since.
     */
    static String app(String id, String name, long build, boolean commercial, String[] can,
            String restarted, boolean crashed, int times) {
        StringBuilder sb = new StringBuilder(320);
        sb.append("{\"t\":\"app\",\"v\":2,\"id\":");
        appendString(sb, id);
        appendField(sb, "name", name);
        sb.append(",\"build\":").append(build).append(",\"commercial\":").append(commercial)
                .append(",\"can\":[");
        for (int i = 0; i < can.length; i++) {
            if (i > 0) sb.append(',');
            appendString(sb, can[i]);
        }
        sb.append(']');
        if (restarted != null) {
            sb.append(",\"restarted\":{\"path\":");
            appendString(sb, restarted);
            sb.append(",\"crashed\":").append(crashed).append(",\"times\":").append(times)
                    .append('}');
        }
        return sb.append('}').toString();
    }

    /** The phone lies flat, or stands up again. */
    public static String flat(boolean on) {
        return "{\"t\":\"flat\",\"on\":" + on + "}";
    }

    private static void appendField(StringBuilder sb, String key, String value) {
        sb.append(',');
        appendString(sb, key);
        sb.append(':');
        appendString(sb, value);
    }

    private static void appendBodies(StringBuilder sb, float[][] bodies) {
        sb.append('[');
        for (int b = 0; b < bodies.length; b++) {
            if (b > 0) sb.append(',');
            sb.append('[');
            float[] f = bodies[b];
            for (int i = 0; i < f.length; i++) {
                if (i > 0) sb.append(',');
                appendFixed(sb, f[i], 4);
            }
            sb.append(']');
        }
        sb.append(']');
    }

    /** Appends v with at most `decimals` decimals and no exponent; NaN and infinity become 0. */
    static void appendFixed(StringBuilder sb, double v, int decimals) {
        if (Double.isNaN(v) || Double.isInfinite(v)) {
            sb.append('0');
            return;
        }
        long scale = 1;
        for (int i = 0; i < decimals; i++) scale *= 10;
        long n = Math.round(Math.abs(v) * scale);
        if (n == 0) {
            sb.append('0');
            return;
        }
        if (v < 0) sb.append('-');
        sb.append(n / scale);
        long frac = n % scale;
        if (frac == 0) return;
        sb.append('.');
        // Leading zeros, then the digits without trailing zeros.
        for (long d = scale / 10; d > frac; d /= 10) sb.append('0');
        while (frac % 10 == 0) frac /= 10;
        sb.append(frac);
    }

    static void appendString(StringBuilder sb, String s) {
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
            }
        }
        sb.append('"');
    }
}
