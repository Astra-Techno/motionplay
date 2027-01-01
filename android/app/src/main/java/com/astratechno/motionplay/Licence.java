package com.astratechno.motionplay;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * One licence, as scripts/licence/issue.mjs writes it:
 * "MPLIC1." + key id + "." + the JSON in base64url + "." + the signature in base64url. The signature
 * is ECDSA P-256 with SHA-256 (DER) over the exact JSON bytes. Times are whole seconds since 1970.
 * The format is described in docs/commercial-edition/LICENSING_GUIDE.md. Pure Java, unit tested with
 * the same test file as the page's own check (licence-vectors.jsonl).
 */
final class Licence {
    /** Why a text is not taken. The page has words for each code. */
    static final class Refused extends Exception {
        final String code;

        Refused(String code) {
            super(code);
            this.code = code;
        }
    }

    static final String PREFIX = "MPLIC1";
    /** A signed list of licence numbers that count no more. */
    static final String WITHDRAWN_PREFIX = "MPWDN1";
    static final int MOST_CHARS = 16_000;
    private static final List<String> KINDS =
            Arrays.asList("demo", "studio", "school", "event", "gaming_centre");

    final String text;
    final String number;
    final String kind;
    final String holder;
    final List<String> devices;
    final long stations;
    final List<String> features;
    /** null: all games. */
    final List<String> games;
    final long issuedAt;
    final long notBefore;
    /** 0: no end. */
    final long until;
    /** Renewed before this; 0: no lease. */
    final long leaseUntil;
    final long graceDays;
    /** The number of the licence this one takes the place of, or "". */
    final String replaces;

    private Licence(String text, Map<String, Object> m) throws Refused {
        this.text = text;
        if (number(m, "v") != 1) throw new Refused("newer_form"); // made for a later app
        number = word(m, "licence", 40);
        kind = word(m, "kind", 20);
        if (!KINDS.contains(kind)) throw new Refused("newer_form");
        holder = word(m, "holder", 120);
        devices = m.containsKey("devices") ? words(m, "devices")
                : Collections.singletonList(word(m, "device", 30));
        stations = number(m, "stations");
        features = words(m, "features");
        Object g = m.get("games");
        games = "all".equals(g) ? null : words(m, "games");
        issuedAt = number(m, "issuedAt");
        notBefore = number(m, "notBefore");
        until = end(m, "until");
        leaseUntil = end(m, "leaseUntil");
        graceDays = Math.min(number(m, "offlineGraceDays"), 366);
        Object r = m.get("replaces");
        replaces = r instanceof String ? (String) r : "";
    }

    /** The first day without it in order; 0: none. The end of the time or of the lease. */
    long end() {
        if (until == 0) return leaseUntil;
        return leaseUntil == 0 ? until : Math.min(until, leaseUntil);
    }

    /** From here on it is really over; 0: never. */
    long graceEnd() {
        return end() == 0 ? 0 : end() + graceDays * LicenceCheck.DAY;
    }

    /** @param keys the public keys, base64 (X.509), comma between */
    static Licence read(String text, String keys, String device, Set<String> withdrawn)
            throws Refused {
        String clean = clean(text);
        Licence l = new Licence(clean, signed(clean, PREFIX, keys));
        if (!l.devices.contains(device)) throw new Refused("other_device");
        if (withdrawn.contains(l.number)) throw new Refused("withdrawn");
        return l;
    }

    /** The numbers that were taken back, and when the list was made. */
    static final class Withdrawn {
        final String text;
        final long issuedAt;
        final Set<String> numbers;

        private Withdrawn(String text, Map<String, Object> m) throws Refused {
            this.text = text;
            if (number(m, "v") != 1) throw new Refused("newer_form");
            issuedAt = number(m, "issuedAt");
            numbers = new HashSet<>(words(m, "withdrawn"));
        }

        static Withdrawn read(String text, String keys) throws Refused {
            String clean = clean(text);
            return new Withdrawn(clean, signed(clean, WITHDRAWN_PREFIX, keys));
        }
    }

    static boolean isWithdrawnList(String text) {
        return clean(text).startsWith(WITHDRAWN_PREFIX + ".");
    }

    /** Messages and mails break long lines. */
    static String clean(String text) {
        return text == null || text.length() > 2 * MOST_CHARS ? "" : text.replaceAll("\\s", "");
    }

    /** What the signature covers, read; or why not. */
    private static Map<String, Object> signed(String text, String prefix, String keys)
            throws Refused {
        String[] parts = text.split("\\.", -1);
        if (text.length() > MOST_CHARS || parts.length != 4 || !parts[0].equals(prefix)) {
            throw new Refused("not_licence");
        }
        byte[] json;
        byte[] signature;
        try {
            json = Base64.getUrlDecoder().decode(parts[2]);
            signature = Base64.getUrlDecoder().decode(parts[3]);
        } catch (IllegalArgumentException e) {
            throw new Refused("not_licence");
        }
        byte[] key = key(keys, parts[1]);
        if (key == null) throw new Refused("unknown_key");
        if (!verify(key, json, signature)) throw new Refused("bad_signature");
        Map<String, Object> m =
                FlatJson.readWithLists(new String(json, StandardCharsets.UTF_8));
        if (m == null) throw new Refused("newer_form");
        return m;
    }

    /** The first 8 letters of the SHA-256 of a public key. */
    static String keyId(byte[] spki) {
        return LinkCrypto.text(LinkCrypto.sha256(spki)).substring(0, 8);
    }

    private static byte[] key(String keys, String id) {
        for (String k : keys.split(",")) {
            if (k.trim().isEmpty()) continue;
            try {
                byte[] spki = Base64.getDecoder().decode(k.trim());
                if (keyId(spki).equals(id)) return spki;
            } catch (IllegalArgumentException e) {
                // a broken key is no key; the next may fit
            }
        }
        return null;
    }

    private static boolean verify(byte[] spki, byte[] data, byte[] signature) {
        try {
            PublicKey key = KeyFactory.getInstance("EC")
                    .generatePublic(new X509EncodedKeySpec(spki));
            Signature s = Signature.getInstance("SHA256withECDSA");
            s.initVerify(key);
            s.update(data);
            return s.verify(signature);
        } catch (GeneralSecurityException e) {
            return false;
        }
    }

    private static long number(Map<String, Object> m, String name) throws Refused {
        Object v = m.get(name);
        if (!(v instanceof Long) || (Long) v < 0) throw new Refused("newer_form");
        return (Long) v;
    }

    private static long end(Map<String, Object> m, String name) throws Refused {
        return m.containsKey(name) && m.get(name) == null ? 0 : number(m, name);
    }

    private static String word(Map<String, Object> m, String name, int most) throws Refused {
        Object v = m.get(name);
        if (!(v instanceof String) || ((String) v).isEmpty() || ((String) v).length() > most) {
            throw new Refused("newer_form");
        }
        return (String) v;
    }

    private static List<String> words(Map<String, Object> m, String name) throws Refused {
        Object v = m.get(name);
        if (!(v instanceof List)) throw new Refused("newer_form");
        @SuppressWarnings("unchecked") // FlatJson makes no other lists
        List<String> out = (List<String>) v;
        return out;
    }
}
