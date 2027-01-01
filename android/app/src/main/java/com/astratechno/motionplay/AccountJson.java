package com.astratechno.motionplay;

/** The account part's messages to the page (packages/game-kit/src/input/nativeApp.ts reads them). */
final class AccountJson {
    /** No accounts here. What the device is was not even looked at. */
    static final String OFF = ready(false, false, false, "", "other", "", "", "", true);

    private AccountJson() {}

    /**
     * `remember`: this device can keep a sign-in. Without a working Android Keystore it lasts until
     * the app is closed, and the page can say so.
     */
    static String ready(boolean on, boolean google, boolean signedIn, String install, String kind,
            String name, String os, String version, boolean remember) {
        StringBuilder sb = new StringBuilder(256);
        sb.append("{\"t\":\"account\",\"state\":\"ready\",\"on\":").append(on)
                .append(",\"google\":").append(google)
                .append(",\"signedIn\":").append(signedIn).append(",\"install\":");
        PoseJson.appendString(sb, install);
        sb.append(",\"device\":").append(device(kind, name, os)).append(",\"version\":");
        PoseJson.appendString(sb, version);
        return sb.append(",\"remember\":").append(remember).append('}').toString();
    }

    /** `kind` null: as the server wants it in a body, where the kind is a header. */
    static String device(String kind, String name, String os) {
        StringBuilder sb = new StringBuilder(96).append('{');
        if (kind != null) {
            sb.append("\"kind\":");
            PoseJson.appendString(sb, kind);
            sb.append(',');
        }
        sb.append("\"name\":");
        PoseJson.appendString(sb, name);
        sb.append(",\"os\":");
        PoseJson.appendString(sb, os);
        return sb.append('}').toString();
    }

    /** `body`: a JSON object that has no tokens in it any more. */
    static String answer(int id, int status, String body) {
        return "{\"t\":\"account\",\"id\":" + id + ",\"status\":" + status + ",\"body\":" + body + "}";
    }

    /** offline, timeout, cancelled, no_google or failed. */
    static String problem(int id, String why) {
        return "{\"t\":\"account\",\"id\":" + id + ",\"problem\":\"" + why + "\"}";
    }

    /** The server ended this sign-in: gone, old, out, all, device, reused, suspended, deleted, again. */
    static String signedOut(String why) {
        StringBuilder sb = new StringBuilder(64);
        sb.append("{\"t\":\"account\",\"state\":\"signedOut\",\"why\":");
        PoseJson.appendString(sb, why);
        return sb.append('}').toString();
    }
}
