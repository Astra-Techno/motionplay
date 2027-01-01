package com.astratechno.motionplay;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * The phones that may ask the desk of this TV: how a phone is paired, and how each message is
 * proven, hidden and used only once. The page on the phone comes over plain http, where a browser
 * has no cryptography of its own, so the page brings SHA-256 along and everything here is made of
 * HMAC-SHA-256 alone (console.js does the same; console-vectors.jsonl holds both to it).
 *
 * The QR code has a secret of 16 random bytes after the '#', which a browser never sends. It is
 * good for one phone and ten minutes. From it and two random numbers come four keys: to prove and
 * to hide, for each direction. Nothing is written down: a restart of the app ends every pairing.
 *
 * Pure Java, thread safe, unit tested. What this protects from, and what not, is in
 * docs/commercial-edition/OPERATOR_DASHBOARD_GUIDE.md.
 */
final class ConsolePhones {
    static final int MOST = 6;
    static final long CODE_MS = 10 * 60_000L;
    static final long LIFE_MS = 12 * 3_600_000L;
    /** How far the phone's idea of the time may be off; it learns the time from every answer. */
    static final long CLOCK_MS = 60_000;
    private static final int ID_BYTES = 16;
    private static final int NONCE_BYTES = 12;
    private static final int KEY = 32;
    private static final int MOST_NAME = 40;
    private static final String MARK = "mp-console 1|";

    static final class Phone {
        final String session;
        final String id;
        final String name;
        /** Epoch ms, for the list. */
        final long since;
        private final long endsAt; // steady
        private final byte[] upProof;
        private final byte[] upHide;
        private final byte[] downProof;
        private final byte[] downHide;
        private long counter;
        /** Ended from the TV: it is told so, and nothing else. */
        private boolean ended;

        private Phone(String session, String id, String name, long since, long endsAt,
                byte[] keys) {
            this.session = session;
            this.id = id;
            this.name = name;
            this.since = since;
            this.endsAt = endsAt;
            upProof = LinkCrypto.part(keys, 0, KEY);
            upHide = LinkCrypto.part(keys, KEY, KEY);
            downProof = LinkCrypto.part(keys, 2 * KEY, KEY);
            downHide = LinkCrypto.part(keys, 3 * KEY, KEY);
        }
    }

    /** What came of one message. */
    static final class Heard {
        /** Null: nobody we know, or changed on its way. */
        final Phone phone;
        final long counter;
        /** What it says; null when there is a problem. */
        final String text;
        /** "replay", "time" or "ended"; else null. */
        final String problem;

        private Heard(Phone phone, long counter, String text, String problem) {
            this.phone = phone;
            this.counter = counter;
            this.text = text;
            this.problem = problem;
        }
    }

    private final LinkTime time;
    private final String tv;
    private byte[] secret;
    private long secretUntil;
    private final List<Phone> phones = new ArrayList<>();

    ConsolePhones(LinkTime time, String tvName) {
        this.time = time;
        tv = tvName;
    }

    // ---------------------------------------------------------------- the code

    /** For the QR code. A new one after it was used or has run out. */
    synchronized String secret() {
        if (secret == null || time.steady() >= secretUntil) newSecret();
        return LinkCrypto.text(secret);
    }

    /** Ms until the code on the screen must be a new one. */
    synchronized long secretLeftMs() {
        secret();
        return secretUntil - time.steady();
    }

    private void newSecret() {
        useSecret(LinkCrypto.random(ID_BYTES));
    }

    /** Tests give their own. */
    synchronized void useSecret(byte[] bytes) {
        secret = bytes;
        secretUntil = time.steady() + CODE_MS;
    }

    /** The answer for a phone that has the code, or null. m: {"p","n","w","m"}. */
    synchronized String pair(Map<String, Object> m) {
        String id = text(m, "p");
        String nonce = text(m, "n");
        String name = text(m, "w");
        byte[] tag = LinkCrypto.bytes(text(m, "m"), LinkCrypto.MAC_BYTES);
        if (LinkCrypto.bytes(id, ID_BYTES) == null || LinkCrypto.bytes(nonce, ID_BYTES) == null
                || name == null || name.length() > MOST_NAME || tag == null || secret == null
                || time.steady() >= secretUntil) {
            return null;
        }
        byte[] used = secret;
        if (!LinkCrypto.same(tag, hmac(used, MARK + "pair|" + id + "|" + nonce + "|" + name))) {
            return null;
        }
        drop();
        int active = 0;
        for (Phone p : phones) if (!p.ended && !p.id.equals(id)) active++;
        if (active >= MOST) return "{\"e\":\"full\"}";
        secret = null; // for one phone only
        String session = LinkCrypto.text(LinkCrypto.random(ID_BYTES));
        String ours = LinkCrypto.text(LinkCrypto.random(ID_BYTES));
        Phone p = new Phone(session, id, name.trim(), time.wall(), time.steady() + LIFE_MS,
                keys(used, nonce, ours, session));
        for (int i = phones.size() - 1; i >= 0; i--) {
            if (phones.get(i).id.equals(id)) phones.remove(i); // the same phone once more
        }
        phones.add(p);
        long now = time.wall();
        String proof = LinkCrypto.text(hmac(used, MARK + "paired|" + id + "|" + nonce + "|"
                + session + "|" + ours + "|" + now + "|" + (now + LIFE_MS) + "|" + tv));
        StringBuilder sb = new StringBuilder("{\"s\":\"").append(session).append("\",\"n\":\"")
                .append(ours).append("\",\"t\":").append(now).append(",\"u\":")
                .append(now + LIFE_MS).append(",\"w\":");
        PoseJson.appendString(sb, tv);
        return sb.append(",\"m\":\"").append(proof).append("\"}").toString();
    }

    static byte[] keys(byte[] secret, String phoneNonce, String tvNonce, String session) {
        return LinkCrypto.hkdf(secret, utf8(phoneNonce + "|" + tvNonce), utf8(MARK + session),
                4 * KEY);
    }

    // ---------------------------------------------------------------- messages

    /** m: {"s","c","t","n","b","m"}. */
    synchronized Heard hear(Map<String, Object> m) {
        Heard nobody = new Heard(null, 0, null, null);
        String session = text(m, "s");
        String nonce = text(m, "n");
        String body = text(m, "b");
        byte[] tag = LinkCrypto.bytes(text(m, "m"), LinkCrypto.MAC_BYTES);
        Object c = m.get("c");
        Object t = m.get("t");
        if (session == null || LinkCrypto.bytes(nonce, NONCE_BYTES) == null || body == null
                || tag == null || !(c instanceof Long) || !(t instanceof Long)) {
            return nobody;
        }
        drop();
        Phone phone = null;
        for (Phone p : phones) if (p.session.equals(session)) phone = p;
        if (phone == null || !LinkCrypto.same(tag,
                proof(phone.upProof, "up", session, (Long) c, (Long) t, nonce, body))) {
            return nobody;
        }
        long counter = (Long) c;
        if (counter <= phone.counter) return new Heard(phone, counter, null, "replay");
        phone.counter = counter;
        if (phone.ended) return new Heard(phone, counter, null, "ended");
        if (Math.abs((Long) t - time.wall()) > CLOCK_MS) {
            return new Heard(phone, counter, null, "time");
        }
        byte[] hidden;
        try {
            hidden = java.util.Base64.getUrlDecoder().decode(body);
        } catch (IllegalArgumentException e) {
            return nobody;
        }
        return new Heard(phone, counter,
                new String(hide(phone.upHide, nonce, hidden), StandardCharsets.UTF_8), null);
    }

    /** The answer to one message. It names that message's number, so it fits no other. */
    String answer(Heard to, String text) {
        return sealed(to.phone.downProof, to.phone.downHide, "down", to.phone.session, to.counter,
                time.wall(), LinkCrypto.text(LinkCrypto.random(NONCE_BYTES)), text);
    }

    static String sealed(byte[] proofKey, byte[] hideKey, String way, String session, long counter,
            long at, String nonce, String text) {
        String body = LinkCrypto.text(hide(hideKey, nonce, utf8(text)));
        return "{\"s\":\"" + session + "\",\"c\":" + counter + ",\"t\":" + at + ",\"n\":\"" + nonce
                + "\",\"b\":\"" + body + "\",\"m\":\"" + LinkCrypto.text(
                proof(proofKey, way, session, counter, at, nonce, body)) + "\"}";
    }

    private static byte[] proof(byte[] key, String way, String session, long counter, long at,
            String nonce, String body) {
        return hmac(key, MARK + way + "|" + session + "|" + counter + "|" + at + "|" + nonce + "|"
                + body);
    }

    /** Counter mode: HMAC makes the bytes that are laid over the text. The same call undoes it. */
    private static byte[] hide(byte[] key, String nonce, byte[] text) {
        byte[] out = text.clone();
        for (int at = 0, block = 0; at < out.length; block++) {
            byte[] over = hmac(key, nonce + "|" + block);
            for (int i = 0; i < over.length && at < out.length; i++) out[at++] ^= over[i];
        }
        return out;
    }

    // ---------------------------------------------------------------- the list

    /** Those that may ask now, as JSON for the desk. */
    synchronized String json() {
        drop();
        StringBuilder sb = new StringBuilder("[");
        for (Phone p : phones) {
            if (p.ended) continue;
            if (sb.length() > 1) sb.append(',');
            sb.append("{\"id\":\"").append(p.session).append("\",\"name\":");
            PoseJson.appendString(sb, p.name);
            sb.append(",\"since\":").append(p.since).append('}');
        }
        return sb.append(']').toString();
    }

    synchronized boolean end(String session) {
        for (Phone p : phones) {
            if (p.session.equals(session) && !p.ended) return p.ended = true;
        }
        return false;
    }

    synchronized void endAll() {
        for (Phone p : phones) p.ended = true;
        secret = null;
    }

    /** After twelve hours; and of the ended ones only a few stay, to be told so. */
    private void drop() {
        int ended = 0;
        for (int i = phones.size() - 1; i >= 0; i--) {
            Phone p = phones.get(i);
            if (time.steady() >= p.endsAt || (p.ended && ++ended > MOST)) phones.remove(i);
        }
    }

    private static String text(Map<String, Object> m, String name) {
        Object v = m.get(name);
        return v instanceof String ? (String) v : null;
    }

    private static byte[] hmac(byte[] key, String text) {
        return LinkCrypto.hmac(key, utf8(text));
    }

    private static byte[] utf8(String s) {
        return s.getBytes(StandardCharsets.UTF_8);
    }
}
