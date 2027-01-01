package com.astratechno.motionplay;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * One message from the page to the account part:
 *
 * <pre>
 *   {"t":"account","do":"hello","lang"?}
 *   {"t":"account","do":"call","id","method","path","body"?}
 *   {"t":"account","do":"google","id"}
 *   {"t":"account","do":"cancel","id"}
 * </pre>
 *
 * The page names a path on the account server, never an address, and never the paths that deal in
 * tokens: those belong to the app.
 */
final class AccountAsk {
    private static final Pattern PATH =
            Pattern.compile("/[a-z0-9/-]{1,120}(\\?[a-z0-9=&._:%-]{0,300})?");
    private static final Set<String> METHODS =
            new HashSet<>(Arrays.asList("GET", "POST", "PATCH", "DELETE"));
    /** More than fifty rounds and a whole family's progress. */
    static final int MOST_BODY = 256 * 1024;

    final String what;
    final int id;
    final String method;
    final String path;
    /** As the page wrote it, or null. */
    final String body;
    /** en or ta when the page said so, else null. */
    final String lang;

    private AccountAsk(String what, int id, String method, String path, String body, String lang) {
        this.what = what;
        this.id = id;
        this.method = method;
        this.path = path;
        this.body = body;
        this.lang = lang;
    }

    /** Null for anything that is not one of the four. Whether a call may go out: see allowed(). */
    static AccountAsk parse(String message) {
        Map<String, String> m = JsonParts.of(message);
        String what = JsonParts.text(m, "do");
        if (what == null) return null;
        long id = JsonParts.number(m, "id", -1);
        String lang = JsonParts.text(m, "lang");
        if (!"en".equals(lang) && !"ta".equals(lang)) lang = null;
        if ("hello".equals(what)) return new AccountAsk(what, 0, null, null, null, lang);
        if (id < 0 || id > Integer.MAX_VALUE) return null;
        if ("google".equals(what) || "cancel".equals(what)) {
            return new AccountAsk(what, (int) id, null, null, null, lang);
        }
        if (!"call".equals(what)) return null;
        String body = m.get("body");
        if ("null".equals(body)) body = null;
        return new AccountAsk(what, (int) id, JsonParts.text(m, "method"),
                JsonParts.text(m, "path"), body, lang);
    }

    boolean allowed() {
        return METHODS.contains(String.valueOf(method)) && open(path)
                && (body == null || body.charAt(0) == '{' && body.length() <= MOST_BODY);
    }

    /** Small letters, no dots, no second slash: nothing a server could read as another path. */
    static boolean open(String path) {
        if (path == null || !PATH.matcher(path).matches()) return false;
        String p = route(path);
        return !p.contains("//") && !p.endsWith("/")
                && !p.equals("/auth/refresh") && !p.startsWith("/auth/refresh/")
                && !p.equals("/auth/google") && !p.startsWith("/auth/google/");
    }

    /** The path without its question. */
    static String route(String path) {
        int q = path.indexOf('?');
        return q < 0 ? path : path.substring(0, q);
    }

    /** Asking again later is the same: a page that is gone needs no answer to this. */
    boolean onlyReads() {
        return "GET".equals(method);
    }
}
