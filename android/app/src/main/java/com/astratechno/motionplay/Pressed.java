package com.astratechno.motionplay;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.Deflater;
import java.util.zip.DeflaterOutputStream;
import java.util.zip.InflaterInputStream;

/**
 * Makes what the store keeps smaller: long values one by one, and old entries of a log many
 * together (about a sixth of their size). Pure Java, unit tested.
 */
final class Pressed {
    /** Shorter values stay as they are: nothing would be won. */
    static final int FROM_CHARS = 4096;
    /** One pack: so many entries, or about so many characters. A few hundred ms on a slow box. */
    static final int MOST_ENTRIES = 500;
    static final int MOST_CHARS = 1024 * 1024;

    private Pressed() {}

    /** Null when it is better kept as text. */
    static byte[] value(String text) {
        if (text.length() < FROM_CHARS) return null;
        byte[] plain = text.getBytes(StandardCharsets.UTF_8);
        byte[] small = press(plain);
        return small.length < plain.length ? small : null;
    }

    static String value(byte[] small) {
        return new String(open(small), StandardCharsets.UTF_8);
    }

    /**
     * Without the hashes: they follow from the entries and from the hash before the first one. The
     * numbers follow too, so the entries have to be one after the other.
     */
    static byte[] entries(List<LedgerChain.Entry> entries) {
        try {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            DataOutputStream out = new DataOutputStream(bytes);
            out.writeInt(entries.size());
            for (LedgerChain.Entry e : entries) {
                byte[] value = e.value.getBytes(StandardCharsets.UTF_8);
                out.writeLong(e.at);
                out.writeUTF(e.kind);
                out.writeInt(value.length);
                out.write(value);
            }
            return press(bytes.toByteArray());
        } catch (IOException e) {
            throw new IllegalStateException(e); // never: it is all in the memory
        }
    }

    /** first: the number of the first one; prev: the hash before it. The chain is worked out again. */
    static List<LedgerChain.Entry> entries(byte[] small, String ns, long first, String prev) {
        try {
            DataInputStream in = new DataInputStream(new ByteArrayInputStream(open(small)));
            int count = in.readInt();
            List<LedgerChain.Entry> out = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                long at = in.readLong();
                String kind = in.readUTF();
                byte[] value = new byte[in.readInt()];
                in.readFully(value);
                String text = new String(value, StandardCharsets.UTF_8);
                String hash = LedgerChain.hash(ns, first + i, at, kind, text, prev);
                out.add(new LedgerChain.Entry(ns, first + i, at, kind, text, prev, hash));
                prev = hash;
            }
            return out;
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static byte[] press(byte[] plain) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream(plain.length / 4 + 64);
        Deflater deflater = new Deflater(Deflater.BEST_COMPRESSION);
        try (DeflaterOutputStream out = new DeflaterOutputStream(bytes, deflater)) {
            out.write(plain);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        } finally {
            deflater.end();
        }
        return bytes.toByteArray();
    }

    private static byte[] open(byte[] small) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream(small.length * 6);
        byte[] some = new byte[16 * 1024];
        try (InflaterInputStream in = new InflaterInputStream(new ByteArrayInputStream(small))) {
            for (int n; (n = in.read(some)) > 0; ) bytes.write(some, 0, n);
        } catch (IOException e) {
            throw new IllegalStateException(e); // damaged: told as "failed"
        }
        return bytes.toByteArray();
    }
}
