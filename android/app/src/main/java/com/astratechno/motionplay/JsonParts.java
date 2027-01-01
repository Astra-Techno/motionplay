package com.astratechno.motionplay;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Takes a JSON object apart into its members and leaves every value exactly as it was written. The
 * account part needs no more: it takes the tokens out of an answer and hands the rest to the page
 * unread. Strict: what is not JSON is null, never half an object. No Android in here, so it is
 * tested on a computer (Android's own org.json is not there in unit tests).
 */
final class JsonParts {
    private static final int DEEPEST = 32;

    private final String s;
    private int at;

    private JsonParts(String s) {
        this.s = s;
    }

    /** The members of an object, name to raw value, in order; null for anything else. */
    static Map<String, String> of(String json) {
        if (json == null) return null;
        JsonParts p = new JsonParts(json);
        try {
            p.space();
            Map<String, String> all = new LinkedHashMap<>();
            p.object(1, all);
            p.space();
            return p.at == json.length() ? all : null;
        } catch (IllegalArgumentException | IndexOutOfBoundsException e) {
            return null;
        }
    }

    /** The object again. A name that stood there twice stands there once, with its last value. */
    static String join(Map<String, String> members) {
        StringBuilder sb = new StringBuilder(256).append('{');
        for (Map.Entry<String, String> m : members.entrySet()) {
            if (sb.length() > 1) sb.append(',');
            PoseJson.appendString(sb, m.getKey());
            sb.append(':').append(m.getValue());
        }
        return sb.append('}').toString();
    }

    /** A member's text, or null when it is missing or no text. */
    static String text(Map<String, String> members, String name) {
        String raw = members == null ? null : members.get(name);
        if (raw == null || raw.charAt(0) != '"') return null;
        JsonParts p = new JsonParts(raw);
        return p.string();
    }

    /** A whole number that fits, or `instead`. */
    static long number(Map<String, String> members, String name, long instead) {
        String raw = members == null ? null : members.get(name);
        if (raw == null) return instead;
        try {
            return Long.parseLong(raw);
        } catch (NumberFormatException e) {
            return instead;
        }
    }

    // ---------------------------------------------------------------- the reader

    private void object(int deep, Map<String, String> into) {
        take('{');
        space();
        if (peek() == '}') {
            at++;
            return;
        }
        while (true) {
            space();
            String name = string();
            space();
            take(':');
            space();
            int from = at;
            value(deep);
            if (into != null) into.put(name, s.substring(from, at));
            space();
            if (peek() == ',') {
                at++;
                continue;
            }
            take('}');
            return;
        }
    }

    private void list(int deep) {
        take('[');
        space();
        if (peek() == ']') {
            at++;
            return;
        }
        while (true) {
            space();
            value(deep);
            space();
            if (peek() == ',') {
                at++;
                continue;
            }
            take(']');
            return;
        }
    }

    private void value(int deep) {
        if (deep > DEEPEST) throw new IllegalArgumentException("too deep");
        char c = peek();
        if (c == '{') object(deep + 1, null);
        else if (c == '[') list(deep + 1);
        else if (c == '"') string();
        else if (c == 't') word("true");
        else if (c == 'f') word("false");
        else if (c == 'n') word("null");
        else number();
    }

    private void word(String w) {
        if (!s.startsWith(w, at)) throw new IllegalArgumentException("not a word");
        at += w.length();
    }

    private void number() {
        if (peek() == '-') at++;
        if (peek() == '0') at++;
        else digits();
        if (at < s.length() && s.charAt(at) == '.') {
            at++;
            digits();
        }
        if (at < s.length() && (s.charAt(at) == 'e' || s.charAt(at) == 'E')) {
            at++;
            if (peek() == '+' || peek() == '-') at++;
            digits();
        }
    }

    private void digits() {
        int from = at;
        while (at < s.length() && s.charAt(at) >= '0' && s.charAt(at) <= '9') at++;
        if (at == from) throw new IllegalArgumentException("no number");
    }

    private String string() {
        take('"');
        StringBuilder sb = new StringBuilder();
        while (true) {
            char c = s.charAt(at++);
            if (c == '"') return sb.toString();
            if (c < 0x20) throw new IllegalArgumentException("a bare control character");
            if (c != '\\') {
                sb.append(c);
                continue;
            }
            char e = s.charAt(at++);
            switch (e) {
                case '"':
                case '\\':
                case '/': sb.append(e); break;
                case 'b': sb.append('\b'); break;
                case 'f': sb.append('\f'); break;
                case 'n': sb.append('\n'); break;
                case 'r': sb.append('\r'); break;
                case 't': sb.append('\t'); break;
                case 'u': sb.append(hex()); break;
                default: throw new IllegalArgumentException("a strange escape");
            }
        }
    }

    private char hex() {
        int v = 0;
        for (int i = 0; i < 4; i++) {
            char c = s.charAt(at++);
            int d = c < 128 ? Character.digit(c, 16) : -1;
            if (d < 0) throw new IllegalArgumentException("a strange escape");
            v = v * 16 + d;
        }
        return (char) v;
    }

    private void space() {
        while (at < s.length()) {
            char c = s.charAt(at);
            if (c != ' ' && c != '\n' && c != '\r' && c != '\t') return;
            at++;
        }
    }

    private char peek() {
        return s.charAt(at);
    }

    private void take(char c) {
        if (s.charAt(at) != c) throw new IllegalArgumentException("not " + c);
        at++;
    }
}
