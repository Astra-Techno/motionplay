package com.astratechno.motionplay;

import java.util.Locale;

/**
 * What this device calls itself to the account server, so that a family finds it in its list of
 * devices (website/contracts/devices.json). Nothing but a kind, a name and Android's version: no
 * serial number, no hardware address, no advertising or Android id.
 */
final class DeviceKind {
    /** How a TV shows its picture: on its own screen, through a cable, or Android does not say. */
    enum Screen { OWN, CABLE, UNKNOWN }

    private DeviceKind() {}

    /**
     * A TV is what Android calls one, and also a box that runs the Android of tablets but has no
     * touch screen. Of those a screen of its own makes a TV, and a cable to the screen a box. Before
     * Android 12 nobody says which: then a loudspeaker of its own makes it a TV, because a box sends
     * its sound through the cable. A wrong guess only shows another word in the list.
     *
     * @param television the TV mode, or the feature every Android TV has
     * @param smallest   the smallest width of the screen in dp; 600 and more is a tablet
     */
    static String of(boolean television, boolean touch, Screen screen, boolean speaker, int smallest) {
        if (television || !touch) {
            boolean own = screen == Screen.OWN || screen == Screen.UNKNOWN && speaker;
            return own ? "android-tv" : "android-tv-box";
        }
        return smallest >= 600 ? "android-tablet" : "android-phone";
    }

    /** The name its owner gave it, else maker and model, each said once. */
    static String name(String given, String maker, String model) {
        String name = line(given);
        if (name.isEmpty()) {
            String who = line(maker);
            String what = line(model);
            boolean twice = what.toLowerCase(Locale.ROOT)
                    .startsWith(who.toLowerCase(Locale.ROOT));
            name = twice ? what : (who + " " + what).trim();
        }
        return cut(name.isEmpty() ? "Android" : name, 60);
    }

    static String os(String release) {
        return cut(("Android " + line(release)).trim(), 40);
    }

    /**
     * Whether Google's own sign-in can work, so that the page offers it. It lives in Google Play
     * services; on a TV Google supports it from Android 14 and its services of the 30th week of 2026
     * on (developer.android.com/identity/form-factors). The e-mail code works everywhere.
     *
     * @param services the version number of Google Play services; 0 when they are missing or off
     */
    static boolean google(boolean tv, int sdk, long services) {
        return tv ? sdk >= 34 && services >= 263_000_000L : services >= 230_815_045L;
    }

    private static String line(String s) {
        return s == null ? "" : s.replaceAll("[\\p{Cntrl}\\s]+", " ").trim();
    }

    /** Never through the middle of a letter that takes two places, like most pictures. */
    private static String cut(String s, int most) {
        if (s.codePointCount(0, s.length()) <= most) return s;
        return s.substring(0, s.offsetByCodePoints(0, most)).trim();
    }
}
