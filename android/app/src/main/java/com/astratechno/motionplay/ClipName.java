package com.astratechno.motionplay;

/** File names and types for saved clips and pictures. Pure Java so it runs in unit tests. */
final class ClipName {
    private ClipName() {
    }

    /** A plain file name whatever the page sent: no folders, no odd letters, webm or mp4. */
    static String safe(String name) {
        String n = plain(name);
        if (!n.endsWith(".webm") && !n.endsWith(".mp4")) n = "motionplay.webm";
        return n;
    }

    static String video(String mime) {
        return mime != null && mime.startsWith("video/mp4") ? "video/mp4" : "video/webm";
    }

    /** The type of a picture, or null: then it is a clip. */
    static String image(String mime) {
        if (mime == null) return null;
        if (mime.startsWith("image/png")) return "image/png";
        return mime.startsWith("image/jpeg") ? "image/jpeg" : null;
    }

    /** The same for a picture of this type: the ending always tells the truth. */
    static String safeImage(String name, String mime) {
        String ending = "image/png".equals(mime) ? ".png" : ".jpg";
        String n = plain(name);
        if (n.endsWith(".jpeg")) n = n.substring(0, n.length() - 5) + ".jpg";
        return n.endsWith(ending) && n.length() > ending.length() ? n : "motionplay" + ending;
    }

    /** A table or a copy of the studio's desk, or null: then it is no document. */
    static String document(String mime) {
        if (mime == null) return null;
        if (mime.startsWith("text/csv")) return "text/csv";
        return mime.startsWith("application/json") ? "application/json" : null;
    }

    static String safeDocument(String name, String mime) {
        String ending = "text/csv".equals(mime) ? ".csv" : ".json";
        String n = plain(name);
        return n.endsWith(ending) && n.length() > ending.length() ? n : "motionplay" + ending;
    }

    private static String plain(String name) {
        String n = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "-");
        if (n.length() > 60) n = n.substring(n.length() - 60);
        while (n.startsWith(".")) n = n.substring(1);
        return n;
    }
}
