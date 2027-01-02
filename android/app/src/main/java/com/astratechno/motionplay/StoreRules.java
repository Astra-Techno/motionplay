package com.astratechno.motionplay;

import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/**
 * What the page may do with the app's own storage (NativeStore). Names and sizes have limits; what
 * begins with "log." can only be added to, never changed; and what belongs to licences and money is
 * written by the app itself, never by the page, which is easier to tamper with. Pure Java, tested.
 */
final class StoreRules {
    static final int MOST_VALUE_BYTES = 256 * 1024;
    static final int MOST_KEY_CHARS = 120;
    /** One answer to "list": this many entries, or about this many characters. */
    static final int MOST_LISTED = 200;
    static final int MOST_LISTED_CHARS = 1024 * 1024;
    static final String LOG = "log.";

    private static final Pattern NAME = Pattern.compile("[a-z][a-z0-9]*([.-][a-z0-9]+)*");
    private static final int MOST_NAME_CHARS = 40;
    /** The first word of a name, also after "log.". */
    private static final String[] RESERVED = {"native", "licence", "money"};

    private StoreRules() {}

    static boolean isLog(String ns) {
        return ns.startsWith(LOG);
    }

    static boolean reserved(String ns) {
        String rest = isLog(ns) ? ns.substring(LOG.length()) : ns;
        for (String r : RESERVED) {
            if (rest.equals(r) || rest.startsWith(r + ".") || rest.startsWith(r + "-")) return true;
        }
        return false;
    }

    /** Null when it is allowed, else the code that tells the page why not. */
    static String problem(String op, String ns, String key, String value, boolean fromPage) {
        boolean list = "list".equals(op);
        boolean append = "append".equals(op);
        boolean put = "put".equals(op);
        boolean del = "del".equals(op);
        boolean pack = "pack".equals(op);
        boolean room = "room".equals(op);
        if (!list && !append && !put && !del && !pack && !room && !"get".equals(op)) return "unknown";
        if (ns == null || ns.length() > MOST_NAME_CHARS || !NAME.matcher(ns).matches()) {
            return "bad_name";
        }
        if (isLog(ns) && (put || del)) return "append_only";
        if (!isLog(ns) && (append || pack)) return "not_a_log";
        if (room) return null;
        if (key == null ? !list : !goodKey(key, list)) return "bad_key";
        if ((put || append) && value == null) return "no_value";
        if (value != null && (value.length() > MOST_VALUE_BYTES
                || value.getBytes(StandardCharsets.UTF_8).length > MOST_VALUE_BYTES)) {
            return "too_big";
        }
        if (fromPage && reserved(ns) && (put || del || append || pack)) return "reserved";
        return null;
    }

    private static boolean goodKey(String key, boolean mayBeEmpty) {
        if (key.length() > MOST_KEY_CHARS || (key.isEmpty() && !mayBeEmpty)) return false;
        for (int i = 0; i < key.length(); i++) if (key.charAt(i) < 0x20) return false;
        return true;
    }
}
