package com.astratechno.motionplay;

import java.util.Locale;

/**
 * A device's code, which people read out on the phone: 14 letters from the SHA-256 of its public
 * key and two check letters, in groups of four, such as "K7QM-2XRP-9FHT-W3LC". There is no 0, 1, I
 * or O. The check letters find every single wrong letter and every two that changed places.
 * packages/game-kit/src/venue/licenceCheck.ts and scripts/licence/lib.mjs do the same.
 * Pure Java, unit tested.
 */
final class DeviceCode {
    static final String LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    private static final int FROM_KEY = 14;
    private static final int ALL = 16;
    /** The largest prime below 32 * 32. */
    private static final int PRIME = 1021;

    private DeviceCode() {}

    /** spki: the public key as Java, Node and browsers write it (X.509, DER). */
    static String of(byte[] spki) {
        byte[] hash = LinkCrypto.sha256(spki);
        StringBuilder sb = new StringBuilder(ALL);
        int have = 0;
        int bits = 0;
        int at = 0;
        while (sb.length() < FROM_KEY) {
            if (have < 5) {
                bits = (bits << 8) | (hash[at++] & 0xff);
                have += 8;
            }
            have -= 5;
            sb.append(LETTERS.charAt((bits >> have) & 31));
        }
        return grouped(sb + check(sb));
    }

    private static String check(CharSequence letters) {
        int sum = 0;
        for (int i = 0; i < FROM_KEY; i++) sum += (i + 1) * LETTERS.indexOf(letters.charAt(i));
        sum %= PRIME;
        return "" + LETTERS.charAt(sum >> 5) + LETTERS.charAt(sum & 31);
    }

    private static String grouped(String letters) {
        return letters.substring(0, 4) + "-" + letters.substring(4, 8) + "-"
                + letters.substring(8, 12) + "-" + letters.substring(12);
    }

    /** The code as it is written, from what somebody typed (small letters, spaces); or null. */
    static String read(String typed) {
        if (typed == null || typed.length() > 60) return null;
        String s = typed.toUpperCase(Locale.ROOT).replaceAll("[\\s-]", "");
        if (s.length() != ALL) return null;
        for (int i = 0; i < ALL; i++) if (LETTERS.indexOf(s.charAt(i)) < 0) return null;
        return check(s).equals(s.substring(FROM_KEY)) ? grouped(s) : null;
    }
}
