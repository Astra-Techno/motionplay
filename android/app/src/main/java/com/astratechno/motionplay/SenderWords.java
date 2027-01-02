package com.astratechno.motionplay;

/** What the phone's camera screen says about the link to the TV. Pure Java (unit tested). */
final class SenderWords {
    private SenderWords() {}

    /** state: see TvCameraSender, or "off"; tv: its name, or empty; app: the product's name. */
    static String link(String state, String tv, boolean cameraOn, String app) {
        String name = tv.isEmpty() ? "the TV" : tv;
        switch (state) {
            case "connecting":
                return "Connecting to the TV…";
            case "connected":
                return (cameraOn ? "Sending your moves to " : "Connected to ") + name
                        + ". Keep this screen open.";
            case "lost":
                return "Lost " + name + ". Keep " + app + " open on the TV and both on the same "
                        + "Wi-Fi. Trying again…";
            case "scan":
                return (tv.isEmpty() ? "This TV" : tv) + " does not know this phone yet. Scan the "
                        + "code on the TV with the phone's camera app.";
            case "busy":
                return (tv.isEmpty() ? "The TV" : tv) + " already uses another phone as its camera. "
                        + "Let that phone go on the TV first, then pick the TV here.";
            case "released":
                return (tv.isEmpty() ? "The TV" : tv) + " let this phone go. Scan the code on the "
                        + "TV to use it again.";
            case "off":
                return "Not connected to a TV.";
            default:
                return "Looking for " + app + " on a TV on this Wi-Fi…";
        }
    }

    /** Whether the list of TVs and the box for an address belong on the screen now. */
    static boolean choosing(String state) {
        return "searching".equals(state) || "scan".equals(state) || "busy".equals(state)
                || "released".equals(state);
    }

    /** One TV's button. twice: another TV in the list has the same name. */
    static String button(String name, String host, boolean twice, boolean needsCode) {
        return "Use with " + (name.isEmpty() ? host : twice ? name + " (" + host + ")" : name)
                + (needsCode ? ": scan its code" : "");
    }
}
