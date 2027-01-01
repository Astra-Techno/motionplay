package com.astratechno.motionplay;

import java.nio.BufferUnderflowException;
import java.nio.ByteBuffer;

/**
 * Version 2 of the phone link: how a phone proves to the TV, and the TV to the phone, that they
 * belong together, before anything else is taken from either.
 *
 * <pre>
 *   phone -> any TV  FIND                                         who is there (broadcast)
 *   TV -> phone      HERE     tv id, port, name                    answer to FIND
 *   phone -> TV      HELLO    phone id, number, name, MAC          until it is connected
 *   TV -> phone      WELCOME  tv id, number, tv's number, connection, name, MAC
 *   phone -> TV      sealed READY, then all of version 1's packets sealed (LinkSession)
 *   TV -> phone      BUSY     tv id, number, name, MAC             another phone is the camera
 *   TV -> phone      REFUSED  tv id, number                        this TV does not know the phone
 * </pre>
 *
 * The QR code on the TV holds a secret of 128 random bits after the '#', a part of an address
 * that browsers never send. Secret and phone id give the pairing key, which both sides keep; the
 * MACs are made with it. Each "number" is 16 random bytes used once. A HELLO that somebody
 * recorded and sends again gets them nothing: the phone only becomes the camera with its first
 * sealed packet, and that needs the key.
 *
 * FIND, HERE and REFUSED are not proven. They are hints: a wrong one can send a phone looking in
 * the wrong place, never make it trust anybody. Pure Java, unit tested.
 */
final class LinkV2 {
    static final byte VERSION = 2;
    static final int ID_BYTES = 8;
    static final int NONCE_BYTES = 16;
    static final int SECRET_BYTES = 16;
    static final int PAIR_KEY_BYTES = 32;

    static final byte FIND = 1;
    static final byte HERE = 2;
    static final byte HELLO = 3;
    static final byte WELCOME = 4;
    static final byte BUSY = 5;
    static final byte REFUSED = 6;

    private LinkV2() {}

    /** One packet of the handshake. Nothing in it is proven until proven() says so. */
    static final class Message {
        final byte type;
        int port;
        /** The sender's id: the phone's in HELLO, the TV's in all others. */
        byte[] id = new byte[0];
        byte[] phoneNonce = new byte[0];
        byte[] tvNonce = new byte[0];
        int session;
        String name = "";
        private byte[] signed = new byte[0];
        private byte[] mac = new byte[0];

        Message(byte type) {
            this.type = type;
        }

        /** Whether the one who sent it has this pairing key. */
        boolean proven(byte[] pairKey) {
            return mac.length == LinkCrypto.MAC_BYTES
                    && LinkCrypto.same(mac, LinkCrypto.hmac(pairKey, signed));
        }
    }

    /** What both sides keep: made from the QR code's secret, different for every phone. */
    static byte[] pairKey(byte[] secret, byte[] phoneId) {
        return LinkCrypto.hmac(secret, LinkCrypto.ascii("motionplay pair 2"), phoneId);
    }

    static byte[] find() {
        return done(head(FIND, 0));
    }

    static byte[] here(byte[] tvId, int port, String tvName) {
        ByteBuffer b = head(HERE, ID_BYTES + 2 + 1 + LinkProtocol.MAX_NAME_BYTES);
        b.put(tvId);
        b.putShort((short) port);
        LinkProtocol.putString(b, tvName);
        return done(b);
    }

    static byte[] hello(byte[] pairKey, byte[] phoneId, byte[] phoneNonce, String phoneName) {
        ByteBuffer b = head(HELLO, ID_BYTES + NONCE_BYTES + 1 + LinkProtocol.MAX_NAME_BYTES);
        b.put(phoneId);
        b.put(phoneNonce);
        LinkProtocol.putString(b, phoneName);
        return signed(b, pairKey);
    }

    static byte[] welcome(byte[] pairKey, byte[] tvId, byte[] phoneNonce, byte[] tvNonce,
            int session, String tvName) {
        ByteBuffer b = head(WELCOME,
                ID_BYTES + 2 * NONCE_BYTES + 4 + 1 + LinkProtocol.MAX_NAME_BYTES);
        b.put(tvId);
        b.put(phoneNonce);
        b.put(tvNonce);
        b.putInt(session);
        LinkProtocol.putString(b, tvName);
        return signed(b, pairKey);
    }

    static byte[] busy(byte[] pairKey, byte[] tvId, byte[] phoneNonce, String tvName) {
        ByteBuffer b = head(BUSY, ID_BYTES + NONCE_BYTES + 1 + LinkProtocol.MAX_NAME_BYTES);
        b.put(tvId);
        b.put(phoneNonce);
        LinkProtocol.putString(b, tvName);
        return signed(b, pairKey);
    }

    static byte[] refused(byte[] tvId, byte[] phoneNonce) {
        ByteBuffer b = head(REFUSED, ID_BYTES + NONCE_BYTES);
        b.put(tvId);
        b.put(phoneNonce);
        return done(b);
    }

    /** A packet of the handshake, or null (also for a sealed one, and for version 1). */
    static Message decode(byte[] data, int length) {
        if (data == null || length < 4 || length > data.length) return null;
        if (data[0] != 'M' || data[1] != 'P' || data[2] != VERSION) return null;
        Message m = new Message(data[3]);
        ByteBuffer b = ByteBuffer.wrap(data, 4, length - 4);
        try {
            switch (m.type) {
                case FIND:
                    return m;
                case HERE:
                    m.id = take(b, ID_BYTES);
                    m.port = b.getShort() & 0xffff;
                    m.name = LinkProtocol.getString(b);
                    return m;
                case REFUSED:
                    m.id = take(b, ID_BYTES);
                    m.phoneNonce = take(b, NONCE_BYTES);
                    return m;
                case HELLO:
                case BUSY:
                    m.id = take(b, ID_BYTES);
                    m.phoneNonce = take(b, NONCE_BYTES);
                    break;
                case WELCOME:
                    m.id = take(b, ID_BYTES);
                    m.phoneNonce = take(b, NONCE_BYTES);
                    m.tvNonce = take(b, NONCE_BYTES);
                    m.session = b.getInt();
                    break;
                default:
                    return null;
            }
            m.name = LinkProtocol.getString(b);
            m.signed = LinkCrypto.part(data, 0, length - b.remaining());
            m.mac = take(b, LinkCrypto.MAC_BYTES);
            return m;
        } catch (BufferUnderflowException | IllegalArgumentException e) {
            return null;
        }
    }

    private static byte[] take(ByteBuffer b, int bytes) {
        byte[] out = new byte[bytes];
        b.get(out);
        return out;
    }

    private static ByteBuffer head(byte type, int room) {
        ByteBuffer b = ByteBuffer.allocate(4 + room);
        b.put((byte) 'M').put((byte) 'P').put(VERSION).put(type);
        return b;
    }

    private static byte[] done(ByteBuffer b) {
        return LinkCrypto.part(b.array(), 0, b.position());
    }

    /** The type is part of what is signed, so one kind of packet can't pass for another. */
    private static byte[] signed(ByteBuffer b, byte[] pairKey) {
        byte[] body = done(b);
        return LinkCrypto.join(body, LinkCrypto.hmac(pairKey, body));
    }
}
