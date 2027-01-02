package com.astratechno.motionplay;

import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * The chain through a log that is only added to: every entry carries the hash of the one before it,
 * so an entry that was changed, taken out or put in between shows. (Entries cut off at the very end
 * do not show by this alone.) Pure Java, unit tested.
 */
final class LedgerChain {
    /** What the first entry has instead of a hash before it. */
    static final String START = "";

    static final class Entry {
        final String ns;
        /** 1, 2, 3 ... within its log. */
        final long n;
        final long at;
        final String kind;
        final String value;
        final String prev;
        final String hash;

        Entry(String ns, long n, long at, String kind, String value, String prev, String hash) {
            this.ns = ns;
            this.n = n;
            this.at = at;
            this.kind = kind;
            this.value = value;
            this.prev = prev;
            this.hash = hash;
        }
    }

    private LedgerChain() {}

    /** The entry after `last`, which is null for the first. */
    static Entry next(Entry last, String ns, long at, String kind, String value) {
        long n = last == null ? 1 : last.n + 1;
        String prev = last == null ? START : last.hash;
        return new Entry(ns, n, at, kind, value, prev, hash(ns, n, at, kind, value, prev));
    }

    /** With each part's length before it, so that no two different entries read the same. */
    static String hash(String ns, long n, long at, String kind, String value, String prev) {
        StringBuilder sb = new StringBuilder(value.length() + 160);
        for (String part : new String[] {prev, ns, Long.toString(n), Long.toString(at), kind, value}) {
            sb.append(part.length()).append(':').append(part);
        }
        StringBuilder hex = new StringBuilder(64);
        for (byte b : LinkCrypto.sha256(sb.toString().getBytes(StandardCharsets.UTF_8))) {
            hex.append(Character.forDigit((b >> 4) & 15, 16)).append(Character.forDigit(b & 15, 16));
        }
        return hex.toString();
    }

    /**
     * The number of the first entry that does not belong, or 0 when all do. entries: in order, and
     * `before` the one in front of them (null at the start of the log).
     */
    static long firstWrong(Entry before, List<Entry> entries) {
        Entry last = before;
        for (Entry e : entries) {
            long n = last == null ? 1 : last.n + 1;
            String prev = last == null ? START : last.hash;
            if (e.n != n || !e.prev.equals(prev)
                    || !e.hash.equals(hash(e.ns, e.n, e.at, e.kind, e.value, e.prev))) return n;
            last = e;
        }
        return 0;
    }
}
