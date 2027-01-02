package com.astratechno.motionplay;

import java.io.IOException;
import java.io.StringReader;
import java.net.URL;
import java.util.Locale;
import java.util.Properties;

/**
 * What the website says about its app: the small text file that every build of main puts
 * beside the APK (see .github/workflows/android.yml).
 *
 * `build` is the time the app was built, in seconds. Android's own versionCode stays 1 in every
 * build on purpose: Android refuses to install a lower one, and test apps and older apps must
 * still install over each other.
 */
final class UpdateInfo {
    /** An app of ours is about 40 MB; anything far bigger is not our app. */
    static final long MOST_BYTES = 400L * 1024 * 1024;

    final long build;
    final long size;
    final String sha256;

    private UpdateInfo(long build, long size, String sha256) {
        this.build = build;
        this.size = size;
        this.sha256 = sha256;
    }

    /** Lines of name=value; null when a needed one is missing or makes no sense. */
    static UpdateInfo parse(String text) {
        if (text == null) return null;
        Properties p = new Properties();
        try {
            p.load(new StringReader(text));
        } catch (IOException | IllegalArgumentException e) {
            return null;
        }
        long build = number(p.getProperty("build"));
        long size = number(p.getProperty("size"));
        String sha = String.valueOf(p.getProperty("sha256")).trim().toLowerCase(Locale.ROOT);
        if (build <= 0 || size <= 0 || size > MOST_BYTES || !sha.matches("[0-9a-f]{64}")) return null;
        return new UpdateInfo(build, size, sha);
    }

    String text() {
        return "build=" + build + "\nsize=" + size + "\nsha256=" + sha256 + "\n";
    }

    /** A build made by hand has number 0: nothing is known to be newer than it. */
    boolean newerThan(long here) {
        return here > 0 && build > here;
    }

    /**
     * Only the host of the page itself, and only https. `store`: for a test page that hands its files
     * on to another host, the end of that host's name with the dot in front; empty in every real app.
     */
    static boolean trusted(URL url, String page, String store) {
        String host = url.getHost().toLowerCase(Locale.ROOT);
        return "https".equals(url.getProtocol())
                && url.getUserInfo() == null
                && (url.getPort() == -1 || url.getPort() == 443)
                && (page.startsWith("https://" + host + "/")
                        || (store.startsWith(".") && host.endsWith(store)));
    }

    private static long number(String v) {
        try {
            return Long.parseLong(String.valueOf(v).trim());
        } catch (NumberFormatException e) {
            return -1;
        }
    }
}
