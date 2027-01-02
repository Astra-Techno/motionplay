package com.astratechno.motionplay;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The few building blocks the phone link's version 2 is made of: HMAC-SHA256, HKDF and AES-GCM
 * from Java's own library (no cipher of our own), random numbers and a compare that takes as
 * long for a wrong value as for a right one. Pure Java, unit tested with published test values.
 */
final class LinkCrypto {
    static final int MAC_BYTES = 32;
    static final int TAG_BYTES = 16;
    static final int KEY_BYTES = 16;
    private static final int IV_BYTES = 12;
    private static final SecureRandom RANDOM = new SecureRandom();

    private LinkCrypto() {}

    static byte[] random(int bytes) {
        byte[] out = new byte[bytes];
        RANDOM.nextBytes(out);
        return out;
    }

    static byte[] hmac(byte[] key, byte[]... parts) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            for (byte[] p : parts) mac.update(p);
            return mac.doFinal();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e); // every Android has it
        }
    }

    /** HKDF with SHA-256 (RFC 5869). */
    static byte[] hkdf(byte[] key, byte[] salt, byte[] info, int bytes) {
        byte[] prk = hmac(salt.length == 0 ? new byte[MAC_BYTES] : salt, key);
        byte[] out = new byte[bytes];
        byte[] block = new byte[0];
        int have = 0;
        for (int i = 1; have < bytes; i++) {
            block = hmac(prk, block, info, new byte[] {(byte) i});
            int take = Math.min(block.length, bytes - have);
            System.arraycopy(block, 0, out, have, take);
            have += take;
        }
        return out;
    }

    /** In constant time, so the answer's delay says nothing about the right value. */
    static boolean same(byte[] a, byte[] b) {
        return MessageDigest.isEqual(a, b);
    }

    /**
     * AES-GCM. The number used once is the packet's counter, which never repeats under one key:
     * each side has a key of its own, and both are new for each connection.
     */
    static byte[] seal(byte[] key, long counter, byte[] head, byte[] plain)
            throws GeneralSecurityException {
        Cipher c = cipher(Cipher.ENCRYPT_MODE, key, counter);
        c.updateAAD(head);
        return c.doFinal(plain);
    }

    /** Throws when a single bit of the head, the text or the tag was changed. */
    static byte[] open(byte[] key, long counter, byte[] head, byte[] sealed, int from, int length)
            throws GeneralSecurityException {
        Cipher c = cipher(Cipher.DECRYPT_MODE, key, counter);
        c.updateAAD(head);
        return c.doFinal(sealed, from, length);
    }

    private static Cipher cipher(int mode, byte[] key, long counter)
            throws GeneralSecurityException {
        byte[] iv = new byte[IV_BYTES];
        for (int i = 0; i < 8; i++) iv[IV_BYTES - 1 - i] = (byte) (counter >>> (8 * i));
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(8 * TAG_BYTES, iv));
        return c;
    }

    static byte[] sha256(byte[] data) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(data);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    static byte[] ascii(String s) {
        return s.getBytes(StandardCharsets.US_ASCII);
    }

    /** Letters that need no escaping in an address (base64url, no padding). */
    static String text(byte[] data) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(data);
    }

    /** Exactly this many bytes, or null. */
    static byte[] bytes(String text, int length) {
        if (text == null || text.length() > 200) return null;
        try {
            byte[] out = Base64.getUrlDecoder().decode(text);
            return out.length == length ? out : null;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    static byte[] join(byte[]... parts) {
        int n = 0;
        for (byte[] p : parts) n += p.length;
        byte[] out = new byte[n];
        int at = 0;
        for (byte[] p : parts) {
            System.arraycopy(p, 0, out, at, p.length);
            at += p.length;
        }
        return out;
    }

    static byte[] part(byte[] data, int from, int length) {
        return Arrays.copyOfRange(data, from, from + length);
    }
}
