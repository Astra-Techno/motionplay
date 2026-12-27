package com.astratechno.motionplay;

/** File names and types for saved clips. Pure Java so it runs in unit tests. */
final class ClipName {
    private ClipName() {
    }

    /** A plain file name whatever the page sent: no folders, no odd letters, webm or mp4. */
    static String safe(String name) {
        String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "-");
        while (n.startsWith(".")) n = n.substring(1);
        if (n.length() > 60) n = n.substring(n.length() - 60);
        if (!n.endsWith(".webm") && !n.endsWith(".mp4")) n = "motionplay.webm";
        return n;
    }

    static String video(String mime) {
        return mime != null && mime.startsWith("video/mp4") ? "video/mp4" : "video/webm";
    }
}
