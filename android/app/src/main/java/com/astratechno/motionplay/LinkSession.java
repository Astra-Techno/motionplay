package com.astratechno.motionplay;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;

/**
 * One connection of a phone with a TV (phone link version 2). Every packet after the handshake
 * goes through here: it is encrypted, so nobody on the Wi-Fi can read where the players'
 * shoulders are, and nobody without the key can send one, change one or send an old one again.
 *
 * <pre>
 *   'M' 'P' 2 SEALED | u32 connection | u32 counter | AES-GCM( a version 1 packet ) + 16 byte tag
 * </pre>
 *
 * The TV's and the phone's packets have keys of their own. The counter starts at 1; a packet
 * with a counter that was seen, or is far behind the newest, is refused. Safe for any thread.
 */
final class LinkSession {
    static final byte SEALED = 32;
    static final int HEAD = 12;
    /** What sealing adds to a packet. */
    static final int EXTRA = HEAD + LinkCrypto.TAG_BYTES;
    /** Packets that overtook each other on the Wi-Fi are still taken this far back. */
    private static final int WINDOW = 64;
    private static final long MOST = 0xffffffffL;

    final int id;
    private final byte[] sendKey;
    private final byte[] receiveKey;
    private long sent;
    private long newest;
    /** Bit n: the packet with the counter (newest - n) came. */
    private long seen;

    private LinkSession(int id, byte[] sendKey, byte[] receiveKey) {
        this.id = id;
        this.sendKey = sendKey;
        this.receiveKey = receiveKey;
    }

    /** Both sides make the same two keys from the pairing key and the two numbers used once. */
    static LinkSession make(boolean tv, int id, byte[] pairKey, byte[] tvId, byte[] phoneId,
            byte[] phoneNonce, byte[] tvNonce) {
        byte[] keys = LinkCrypto.hkdf(pairKey, LinkCrypto.join(phoneNonce, tvNonce),
                LinkCrypto.join(LinkCrypto.ascii("motionplay link 2"), tvId, phoneId),
                2 * LinkCrypto.KEY_BYTES);
        byte[] phoneToTv = LinkCrypto.part(keys, 0, LinkCrypto.KEY_BYTES);
        byte[] tvToPhone = LinkCrypto.part(keys, LinkCrypto.KEY_BYTES, LinkCrypto.KEY_BYTES);
        return new LinkSession(id, tv ? tvToPhone : phoneToTv, tv ? phoneToTv : tvToPhone);
    }

    /** The packet to send, or null when this connection has sent all it may. */
    synchronized byte[] seal(byte[] packet) {
        if (sent >= MOST) return null; // years of play; a new connection starts again at 1
        long counter = ++sent;
        byte[] head = ByteBuffer.allocate(HEAD)
                .put((byte) 'M').put((byte) 'P').put(LinkV2.VERSION).put(SEALED)
                .putInt(id).putInt((int) counter).array();
        try {
            return LinkCrypto.join(head, LinkCrypto.seal(sendKey, counter, head, packet));
        } catch (GeneralSecurityException e) {
            return null;
        }
    }

    /** The version 1 packet inside, or null when it is not from the other side, or not new. */
    synchronized byte[] open(byte[] data, int length) {
        if (!isIt(idOf(data, length))) return null;
        long counter = ByteBuffer.wrap(data, 8, 4).getInt() & MOST;
        long behind = newest - counter;
        if (counter == 0 || behind >= WINDOW) return null;
        if (behind >= 0 && (seen & (1L << behind)) != 0) return null;
        byte[] plain;
        try {
            plain = LinkCrypto.open(receiveKey, counter, LinkCrypto.part(data, 0, HEAD),
                    data, HEAD, length - HEAD);
        } catch (GeneralSecurityException | RuntimeException e) {
            return null;
        }
        // Only now: a made-up packet must not move the window.
        if (behind < 0) {
            long step = -behind;
            seen = step >= WINDOW ? 1 : (seen << step) | 1;
            newest = counter;
        } else {
            seen |= 1L << behind;
        }
        return plain;
    }

    /** Whether this is the connection that idOf() read from a packet. */
    boolean isIt(long packetId) {
        return packetId == (id & MOST);
    }

    /** The connection a sealed packet says it belongs to, or -1 when it is none. */
    static long idOf(byte[] data, int length) {
        if (data == null || length < EXTRA || length > data.length) return -1;
        if (data[0] != 'M' || data[1] != 'P' || data[2] != LinkV2.VERSION || data[3] != SEALED) {
            return -1;
        }
        return ByteBuffer.wrap(data, 4, 4).getInt() & MOST;
    }
}
