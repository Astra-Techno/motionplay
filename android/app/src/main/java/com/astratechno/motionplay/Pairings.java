package com.astratechno.motionplay;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * What a device remembers about the phone link: its own id, which never changes while the app is
 * installed, and the devices it was paired with. With the remembered key a phone comes back to
 * its TV without scanning again, also after either was switched off. One class for both sides: a
 * TV keeps phones, a phone keeps TVs. Kept as a few lines of text; safe for any thread.
 */
final class Pairings {
    /** Where the text lives (Android's preferences; a variable in tests). */
    interface Store {
        String read();
        void write(String text);
    }

    static final int MOST = 12;

    static final class Peer {
        final byte[] id;
        final byte[] key;
        /** Where a TV was last; empty for a phone. */
        final String host;
        final int port;
        final String name;

        Peer(byte[] id, byte[] key, String host, int port, String name) {
            this.id = id;
            this.key = key;
            this.host = host == null ? "" : host;
            this.port = port;
            this.name = name == null ? "" : name;
        }
    }

    private final Store store;
    private byte[] self;
    /** The one used last comes first. */
    private final List<Peer> peers = new ArrayList<>();

    Pairings(Store store) {
        this.store = store;
        read(store.read());
        if (self == null) {
            self = LinkCrypto.random(LinkV2.ID_BYTES);
            save();
        }
    }

    synchronized byte[] self() {
        return self.clone();
    }

    synchronized Peer find(byte[] id) {
        for (Peer p : peers) if (LinkCrypto.same(p.id, id)) return p;
        return null;
    }

    /** The one used last, or null. */
    synchronized Peer last() {
        return peers.isEmpty() ? null : peers.get(0);
    }

    synchronized boolean isEmpty() {
        return peers.isEmpty();
    }

    /** Keeps it, as the one used last. The one not used for longest makes room. */
    synchronized void keep(Peer p) {
        Peer before = find(p.id);
        if (before != null && peers.get(0) == before && LinkCrypto.same(before.key, p.key)
                && before.host.equals(p.host) && before.port == p.port
                && before.name.equals(p.name)) {
            return; // nothing new to write
        }
        peers.remove(before);
        peers.add(0, p);
        while (peers.size() > MOST) peers.remove(peers.size() - 1);
        save();
    }

    synchronized void forget(byte[] id) {
        Peer p = find(id);
        if (p == null) return;
        peers.remove(p);
        save();
    }

    private void save() {
        StringBuilder sb = new StringBuilder();
        sb.append("self ").append(LinkCrypto.text(self)).append('\n');
        for (Peer p : peers) {
            sb.append("peer ").append(LinkCrypto.text(p.id)).append(' ')
                    .append(LinkCrypto.text(p.key)).append(' ')
                    .append(p.host.isEmpty() ? "-" : p.host).append(' ')
                    .append(p.port).append(" n")
                    .append(LinkCrypto.text(p.name.getBytes(StandardCharsets.UTF_8))).append('\n');
        }
        store.write(sb.toString());
    }

    /** A line that makes no sense is left out; the worst case is scanning once more. */
    private void read(String text) {
        if (text == null) return;
        for (String line : text.split("\n")) {
            String[] w = line.trim().split(" ");
            if (w.length == 2 && w[0].equals("self")) {
                self = LinkCrypto.bytes(w[1], LinkV2.ID_BYTES);
            } else if (w.length == 6 && w[0].equals("peer") && peers.size() < MOST) {
                byte[] id = LinkCrypto.bytes(w[1], LinkV2.ID_BYTES);
                byte[] key = LinkCrypto.bytes(w[2], LinkV2.PAIR_KEY_BYTES);
                boolean place = LinkPage.isPrivateIpv4(w[3]);
                if (id == null || key == null || find(id) != null) continue;
                peers.add(new Peer(id, key, place ? w[3] : "", place ? number(w[4]) : 0,
                        name(w[5])));
            }
        }
    }

    private static int number(String s) {
        try {
            int n = Integer.parseInt(s);
            return LinkPage.validPort(n) ? n : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static String name(String s) {
        try {
            return new String(java.util.Base64.getUrlDecoder().decode(s.substring(1)),
                    StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return "";
        }
    }
}
