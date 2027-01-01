package com.astratechno.motionplay;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.SocketAddress;

/**
 * The UDP socket of either side of the phone link, with the thread that listens on it. An error
 * that stays (the network card went away) neither spins nor ends the link: it waits longer and
 * longer, and opens the socket anew. Pure Java.
 */
final class LinkSocket {
    interface Opener {
        DatagramSocket open() throws IOException;
    }

    interface Receiver {
        void packet(byte[] data, int length, SocketAddress from);
    }

    private static final int REOPEN_AFTER = 3;
    private static final long WAIT_MS = 100;
    private static final long WAIT_MOST_MS = 2000;

    private final Opener opener;
    private final Receiver receiver;
    private volatile DatagramSocket socket;
    private volatile boolean running;

    LinkSocket(Opener opener, Receiver receiver) {
        this.opener = opener;
        this.receiver = receiver;
    }

    synchronized void start(String threadName) throws IOException {
        socket = opener.open();
        running = true;
        Thread t = new Thread(this::loop, threadName);
        t.setDaemon(true);
        t.start();
    }

    synchronized void close() {
        running = false;
        DatagramSocket s = socket;
        if (s != null) s.close();
    }

    int port() {
        DatagramSocket s = socket;
        return s == null ? 0 : s.getLocalPort();
    }

    /** Never on Android's main thread: it may not use the network, and the packet is lost. */
    void send(byte[] data, SocketAddress to) {
        DatagramSocket s = socket;
        if (s == null || data == null || to == null) return;
        try {
            s.send(new DatagramPacket(data, data.length, to));
        } catch (IOException | RuntimeException ignored) {
            // the Wi-Fi dropped for a moment: the next packet tries again
        }
    }

    private void loop() {
        byte[] buf = new byte[LinkProtocol.MAX_PACKET];
        DatagramPacket packet = new DatagramPacket(buf, buf.length);
        int errors = 0;
        while (running) {
            try {
                packet.setLength(buf.length);
                socket.receive(packet);
                errors = 0;
            } catch (IOException | RuntimeException e) {
                if (!running) return;
                if (!pause(Math.min(WAIT_MOST_MS, WAIT_MS << Math.min(errors++, 5)))) return;
                if (errors >= REOPEN_AFTER) reopen();
                continue;
            }
            try {
                receiver.packet(buf, packet.getLength(), packet.getSocketAddress());
            } catch (RuntimeException ignored) {
                // one packet that upset us must not end the link
            }
        }
    }

    private synchronized void reopen() {
        if (!running) return;
        socket.close();
        try {
            socket = opener.open();
        } catch (IOException ignored) {
            // still no network: tried again after the next wait
        }
    }

    private static boolean pause(long ms) {
        try {
            Thread.sleep(ms);
            return true;
        } catch (InterruptedException e) {
            return false;
        }
    }
}
