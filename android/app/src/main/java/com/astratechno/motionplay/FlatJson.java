package com.astratechno.motionplay;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Reads one small JSON object of texts and whole numbers, and nothing else: no lists, no objects
 * inside, no name twice. Enough for the signed update news, and it runs in unit tests, which
 * Android's own JSON reader does not. Values are String or Long.
 */
final class FlatJson {
    private final String s;
    private int at;

    private FlatJson(String s) {
        this.s = s;
    }

    /** Null when it is anything else. */
    static Map<String, Object> read(String text) {
        try {
            return new FlatJson(text).object();
        } catch (IllegalArgumentException | IndexOutOfBoundsException e) {
            return null;
        }
    }

    private Map<String, Object> object() {
        Map<String, Object> out = new LinkedHashMap<>();
        want('{');
        if (next() == '}') {
            at++;
        } else {
            while (true) {
                if (next() != '"') throw new IllegalArgumentException();
                String name = string();
                want(':');
                Object value = next() == '"' ? string() : number();
                if (out.put(name, value) != null) throw new IllegalArgumentException("twice");
                if (next() == ',') {
                    at++;
                    continue;
                }
                want('}');
                break;
            }
        }
        while (at < s.length()) if (!space(s.charAt(at++))) throw new IllegalArgumentException();
        return out;
    }

    private static boolean space(char c) {
        return c == ' ' || c == '\n' || c == '\r' || c == '\t';
    }

    /** The next character that is not a space; it stays there. */
    private char next() {
        while (space(s.charAt(at))) at++;
        return s.charAt(at);
    }

    private void want(char c) {
        if (next() != c) throw new IllegalArgumentException();
        at++;
    }

    private String string() {
        StringBuilder sb = new StringBuilder();
        at++;
        while (true) {
            char c = s.charAt(at++);
            if (c == '"') return sb.toString();
            if (c < 0x20) throw new IllegalArgumentException();
            if (c != '\\') {
                sb.append(c);
                continue;
            }
            char e = s.charAt(at++);
            switch (e) {
                case '"':
                case '\\':
                case '/':
                    sb.append(e);
                    break;
                case 'n': sb.append('\n'); break;
                case 't': sb.append('\t'); break;
                case 'r': sb.append('\r'); break;
                case 'b': sb.append('\b'); break;
                case 'f': sb.append('\f'); break;
                case 'u':
                    sb.append((char) Integer.parseInt(s.substring(at, at + 4), 16));
                    at += 4;
                    break;
                default:
                    throw new IllegalArgumentException();
            }
        }
    }

    private Long number() {
        int from = at;
        if (s.charAt(at) == '-') at++;
        while (at < s.length() && s.charAt(at) >= '0' && s.charAt(at) <= '9') at++;
        return Long.parseLong(s.substring(from, at)); // throws for none, and for 1.5 at the next
    }
}
