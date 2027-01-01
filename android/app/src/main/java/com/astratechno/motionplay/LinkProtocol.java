package com.astratechno.motionplay;

import java.nio.BufferUnderflowException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

/**
 * The messages between a phone used as a camera and the TV app, one UDP packet each, on the
 * home Wi-Fi (no server, no video: only the tracked body points).
 *
 * <pre>
 *   phone -> any TV   FIND                      who is there (broadcast)
 *   TV -> phone       HERE   port, tv name       answer to FIND
 *   phone -> TV       HELLO  phone name          "I am your camera", repeated until WELCOME
 *   TV -> phone       WELCOME tv name
 *   phone -> TV       POSE   seq, capture, model ms, size, bodies (Int16 fixed point), and what
 *                            they hold when the TV asked for it
 *   TV -> phone       PING   t0 (TV clock), wishes  every half second; also "still here"
 *   phone -> TV       PONG   t0, t1 (phone clock) for ClockSync, and how the phone is doing
 *   phone -> TV       STATUS code, message       the phone's camera or model failed
 *   TV -> phone       BUSY   tv name              another phone is the camera
 *   either            BYE
 * </pre>
 *
 * This is version 1, which anybody on the same Wi-Fi can speak. Version 2 (LinkV2) proves first
 * who is talking, then carries these same packets sealed (LinkSession). Which builds still take
 * version 1 in the open is a build setting.
 *
 * What was added later stands at the end of a packet: an older app reads up to there and leaves
 * the rest, and a newer one notices that it is missing.
 *
 * Every packet starts with 'M', 'P', the version and the type. A pose with two bodies and
 * world points is about 1.1 kB, well inside one Wi-Fi packet. Pure Java (no Android classes)
 * so it runs in unit tests.
 */
final class LinkProtocol {
    static final int VERSION = 1;
    /** UDP port for poses and discovery, and TCP port of the QR code's page, on the TV. */
    static final int PORT = 47821;
    static final int MAX_PACKET = 1500;
    /** The most that goes through the Wi-Fi in one piece (1500, less the IP and UDP heads). */
    static final int MAX_SENT = 1472;
    static final int MAX_BODIES = 4;
    static final int MAX_NAME_BYTES = 60;
    /** Body points are sent as Int16: value * SCALE, so +-3.27 in image units or metres. */
    static final float SCALE = 10000f;

    static final byte FIND = 1;
    static final byte HERE = 2;
    static final byte HELLO = 3;
    static final byte WELCOME = 4;
    static final byte POSE = 5;
    static final byte PING = 6;
    static final byte PONG = 7;
    static final byte STATUS = 8;
    static final byte BYE = 9;
    /** TV to phone: another phone is the camera now. Older apps do not know it and leave it. */
    static final byte BUSY = 10;
    /** Phone to TV: the first sealed packet of version 2, which proves the phone has the key. */
    static final byte READY = 11;

    /** PING's wishes: please also look for the bat. */
    static final int WISH_BAT = 1;
    /** PING's wishes: no game is on, so look only now and then (the phone stays cooler). */
    static final int WISH_REST = 2;
    /** In a BYE of the TV: somebody let this phone go on purpose, so it must not come back. */
    private static final byte RELEASED = 1;
    /** Before the bats at the end of a POSE. */
    private static final byte BATS = 'B';
    /** Optional torso colour summaries after the body points and any bats. */
    private static final byte TORSO = 'C';
    /** Before the phone's health at the end of a PONG. */
    private static final byte HEALTH = 'H';
    private static final int DARK = 1;
    private static final int PAUSED = 2;

    private static final int FLOATS = PoseJson.POINTS * 4;

    private LinkProtocol() {}

    /** One received packet; only the fields of its type are set. */
    static final class Message {
        final byte type;
        String name = "";
        int port;
        long t0;
        long t1;
        int wishes;
        /** With a BYE: the TV let this phone go. */
        boolean released;
        String code = "";
        String text = "";
        PoseFrame pose;
        /** With a PONG from a phone new enough to say it; else null. */
        DeviceHealth.Reading health;

        Message(byte type) {
            this.type = type;
        }
    }

    static byte[] find() {
        return head(FIND, 0).array();
    }

    static byte[] here(int port, String tvName) {
        ByteBuffer b = head(HERE, 2 + 1 + MAX_NAME_BYTES);
        b.putShort((short) port);
        putString(b, tvName);
        return done(b);
    }

    static byte[] hello(String phoneName) {
        ByteBuffer b = head(HELLO, 1 + MAX_NAME_BYTES);
        putString(b, phoneName);
        return done(b);
    }

    static byte[] welcome(String tvName) {
        ByteBuffer b = head(WELCOME, 1 + MAX_NAME_BYTES);
        putString(b, tvName);
        return done(b);
    }

    static byte[] ping(long t0, int wishes) {
        ByteBuffer b = head(PING, 9);
        b.putLong(t0);
        b.put((byte) wishes);
        return done(b);
    }

    static byte[] pong(long t0, long t1) {
        return pong(t0, t1, null);
    }

    static byte[] pong(long t0, long t1, DeviceHealth.Reading health) {
        ByteBuffer b = head(PONG, 16 + 6);
        b.putLong(t0);
        b.putLong(t1);
        if (health != null) {
            b.put(HEALTH);
            b.put((byte) Math.min(255, health.cameraFps));
            b.putShort((short) Math.max(0, Math.min(65535, Math.round(health.modelMs * 10))));
            b.put((byte) health.thermal);
            b.put((byte) ((health.dark ? DARK : 0) | (health.paused ? PAUSED : 0)));
        }
        return done(b);
    }

    static byte[] status(String code, String message) {
        ByteBuffer b = head(STATUS, 2 + 2 * MAX_NAME_BYTES);
        putString(b, code);
        putString(b, message);
        return done(b);
    }

    static byte[] bye() {
        return head(BYE, 0).array();
    }

    static byte[] bye(boolean released) {
        return released ? head(BYE, 1).put(RELEASED).array() : bye();
    }

    static byte[] busy(String tvName) {
        ByteBuffer b = head(BUSY, 1 + MAX_NAME_BYTES);
        putString(b, tvName);
        return done(b);
    }

    static byte[] ready() {
        return head(READY, 0).array();
    }

    static byte[] pose(PoseFrame f) {
        int n = Math.min(f.bodies.length, MAX_BODIES);
        boolean world = f.world != null && f.world.length == f.bodies.length;
        boolean bats = f.bats != null && f.bats.length == f.bodies.length;
        int bytes = 4 + 8 + 2 + 2 + 2 + 1 + 1 + n * FLOATS * 2 * (world ? 2 : 1)
                + (bats ? 1 + n * BatFinder.VALUES * 2 : 0);
        int colourBytes = 1 + n * (1 + TorsoAppearance.VALUES);
        boolean colour = n > 0 && f.appearances != null && f.appearances.length == f.bodies.length
                && 4 + bytes + colourBytes + LinkSession.EXTRA <= MAX_SENT;
        ByteBuffer b = head(POSE, bytes + (colour ? colourBytes : 0));
        b.putInt((int) f.seq);
        b.putLong(f.captureEpochMs);
        b.putShort((short) Math.max(0, Math.min(65535, Math.round(f.inferenceMs * 10))));
        b.putShort((short) Math.max(0, Math.min(65535, f.width)));
        b.putShort((short) Math.max(0, Math.min(65535, f.height)));
        b.put((byte) n);
        b.put((byte) (world ? 1 : 0));
        for (int i = 0; i < n; i++) putPoints(b, f.bodies[i]);
        if (world) for (int i = 0; i < n; i++) putPoints(b, f.world[i]);
        if (bats) {
            b.put(BATS);
            for (int i = 0; i < n; i++) {
                for (int k = 0; k < BatFinder.VALUES; k++) b.putShort(toShort(f.bats[i][k]));
            }
        }
        if (colour) {
            b.put(TORSO);
            for (int i = 0; i < n; i++) {
                float[] sample = f.appearances[i];
                boolean present = sample != null && sample.length == TorsoAppearance.VALUES;
                b.put((byte) (present ? 1 : 0));
                if (present) {
                    for (float v : sample) b.put((byte) Math.round(255 * Math.max(0, Math.min(1, v))));
                }
            }
        }
        return done(b);
    }

    /** The packet, or null when it is not one of ours (wrong magic, version or length). */
    static Message decode(byte[] data, int length) {
        if (data == null || length < 4 || length > data.length) return null;
        if (data[0] != 'M' || data[1] != 'P' || data[2] != VERSION) return null;
        ByteBuffer b = ByteBuffer.wrap(data, 4, length - 4);
        Message m = new Message(data[3]);
        try {
            switch (m.type) {
                case FIND:
                case READY:
                    break;
                case BYE:
                    m.released = b.hasRemaining() && b.get() == RELEASED;
                    break;
                case HERE:
                    m.port = b.getShort() & 0xffff;
                    m.name = getString(b);
                    break;
                case HELLO:
                case WELCOME:
                case BUSY:
                    m.name = getString(b);
                    break;
                case PING:
                    m.t0 = b.getLong();
                    if (b.hasRemaining()) m.wishes = b.get() & 0xff;
                    break;
                case PONG:
                    m.t0 = b.getLong();
                    m.t1 = b.getLong();
                    if (b.remaining() >= 6 && b.get() == HEALTH) {
                        int fps = b.get() & 0xff;
                        double ms = (b.getShort() & 0xffff) / 10.0;
                        int thermal = b.get() & 0xff;
                        int flags = b.get();
                        m.health = new DeviceHealth.Reading(fps, ms, (flags & DARK) != 0,
                                Math.min(6, thermal), (flags & PAUSED) != 0);
                    }
                    break;
                case STATUS:
                    m.code = getString(b);
                    m.text = getString(b);
                    break;
                case POSE:
                    m.pose = getPose(b);
                    if (m.pose == null) return null;
                    break;
                default:
                    return null;
            }
        } catch (BufferUnderflowException | IllegalArgumentException e) {
            return null;
        }
        return m;
    }

    private static PoseFrame getPose(ByteBuffer b) {
        long seq = b.getInt() & 0xffffffffL;
        long cap = b.getLong();
        double ms = (b.getShort() & 0xffff) / 10.0;
        int w = b.getShort() & 0xffff;
        int h = b.getShort() & 0xffff;
        int n = b.get();
        boolean world = b.get() == 1;
        if (n < 0 || n > MAX_BODIES || w == 0 || h == 0) return null;
        float[][] bodies = new float[n][];
        for (int i = 0; i < n; i++) bodies[i] = getPoints(b);
        float[][] worldPoints = null;
        if (world) {
            worldPoints = new float[n][];
            for (int i = 0; i < n; i++) worldPoints[i] = getPoints(b);
        }
        float[][] bats = null;
        if (b.hasRemaining() && b.get(b.position()) == BATS) {
            b.get();
            bats = new float[n][BatFinder.VALUES];
            for (float[] bat : bats) {
                for (int k = 0; k < bat.length; k++) bat[k] = b.getShort() / SCALE;
            }
        }
        float[][] appearances = null;
        if (b.hasRemaining() && b.get() == TORSO) {
            appearances = new float[n][];
            for (int i = 0; i < n; i++) {
                int present = b.get() & 0xff;
                if (present == 0) continue;
                if (present != 1) return null;
                float[] sample = new float[TorsoAppearance.VALUES];
                for (int k = 0; k < sample.length; k++) sample[k] = (b.get() & 0xff) / 255f;
                appearances[i] = sample;
            }
        }
        return new PoseFrame(seq, cap, ms, w, h, bodies, worldPoints, bats, appearances);
    }

    private static void putPoints(ByteBuffer b, float[] f) {
        for (int i = 0; i < FLOATS; i++) b.putShort(toShort(i < f.length ? f[i] : 0f));
    }

    private static float[] getPoints(ByteBuffer b) {
        float[] f = new float[FLOATS];
        for (int i = 0; i < FLOATS; i++) f[i] = b.getShort() / SCALE;
        return f;
    }

    static short toShort(float v) {
        if (Float.isNaN(v)) return 0;
        long n = Math.round(v * SCALE);
        return (short) Math.max(Short.MIN_VALUE, Math.min(Short.MAX_VALUE, n));
    }

    private static ByteBuffer head(byte type, int room) {
        ByteBuffer b = ByteBuffer.allocate(4 + room);
        b.put((byte) 'M').put((byte) 'P').put((byte) VERSION).put(type);
        return b;
    }

    private static byte[] done(ByteBuffer b) {
        byte[] out = new byte[b.position()];
        System.arraycopy(b.array(), 0, out, 0, out.length);
        return out;
    }

    /** UTF-8, at most MAX_NAME_BYTES, never cutting a character in half. */
    static void putString(ByteBuffer b, String s) {
        byte[] bytes = (s == null ? "" : s).getBytes(StandardCharsets.UTF_8);
        int len = Math.min(bytes.length, MAX_NAME_BYTES);
        while (len > 0 && len < bytes.length && (bytes[len] & 0xc0) == 0x80) len--;
        b.put((byte) len);
        b.put(bytes, 0, len);
    }

    static String getString(ByteBuffer b) {
        int len = b.get() & 0xff;
        if (len > MAX_NAME_BYTES) throw new IllegalArgumentException("name too long");
        byte[] bytes = new byte[len];
        b.get(bytes);
        return new String(bytes, StandardCharsets.UTF_8);
    }
}
