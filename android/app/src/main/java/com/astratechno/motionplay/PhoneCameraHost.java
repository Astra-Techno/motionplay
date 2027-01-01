package com.astratechno.motionplay;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * The TV side of "a phone as the camera": waits on the home Wi-Fi for the MotionPlay app on a
 * phone, takes its tracked poses (LinkProtocol, UDP) and hands them on with the capture time
 * moved to this TV's clock (ClockSync). Also answers the phones looking for a TV, and serves
 * the small page behind the TV's QR code (LinkPage) on the same port number over TCP.
 *
 * The newest phone that says HELLO is the camera. No video and no server: only body points,
 * and only inside the home network. Everything runs on this class's own threads.
 */
final class PhoneCameraHost {
    interface Listener {
        /** A pose from the phone, capture time on this device's clock (host thread). */
        void onPhonePose(PoseFrame frame);
        /** "waiting", "connected" or "lost" (host thread). */
        void onLinkChanged(String state);
        /** The phone's camera or model failed (host thread). */
        void onPhoneStatus(String code, String message);
        /** How the phone is doing, about twice a second; not from older apps (host thread). */
        void onPhoneHealth(DeviceHealth.Reading health);
    }

    /** No packet for this long: the phone is gone (it pings every half second). */
    static final long LOST_AFTER_MS = 2500;
    static final long PING_EVERY_MS = 500;
    /** The page numbers the phone's poses from here, above any count of its own camera. */
    static final long SEQ_BASE = 1_000_000_000L;

    private final String tvName;
    private final String packageName;
    private final Listener listener;
    private final ClockSync clock = new ClockSync();
    final RollingStats poses = new RollingStats(90);

    private DatagramSocket udp;
    private ServerSocket http;
    private ScheduledExecutorService timer;
    private Thread udpThread;
    private Thread httpThread;
    private volatile boolean running;

    // Host threads (udp receive and timer); guarded by this.
    private SocketAddress phone;
    private volatile String phoneName = "";
    private volatile String state = "waiting";
    private long lastHeardMs;
    private long lastPhoneSeq = -1;
    private long seq = SEQ_BASE;
    private volatile int wishes;

    PhoneCameraHost(String tvName, String packageName, Listener listener) {
        this.tvName = tvName;
        this.packageName = packageName;
        this.listener = listener;
    }

    /** Opens the ports (the usual ones, or free ones when another app holds them). */
    synchronized void start() throws IOException {
        if (running) return;
        udp = bindUdp();
        http = bindTcp();
        running = true;
        udpThread = new Thread(this::receiveLoop, "phone-camera-udp");
        udpThread.setDaemon(true);
        udpThread.start();
        httpThread = new Thread(this::serveLoop, "phone-camera-page");
        httpThread.setDaemon(true);
        httpThread.start();
        timer = Executors.newSingleThreadScheduledExecutor();
        timer.scheduleWithFixedDelay(this::tick, PING_EVERY_MS, PING_EVERY_MS, TimeUnit.MILLISECONDS);
    }

    synchronized void stop() {
        if (!running) return;
        running = false;
        if (phone != null) send(LinkProtocol.bye(), phone);
        if (timer != null) timer.shutdownNow();
        udp.close();
        try {
            http.close();
        } catch (IOException ignored) {
            // closing anyway
        }
    }

    /** The game follows a bat: the phone should look for it, or stop looking. */
    void wantBat(boolean on) {
        wishes = on ? LinkProtocol.WISH_BAT : 0; // the next ping says so
    }

    boolean isRunning() {
        return running;
    }

    int udpPort() {
        DatagramSocket s = udp;
        return s == null ? 0 : s.getLocalPort();
    }

    int pagePort() {
        ServerSocket s = http;
        return s == null ? 0 : s.getLocalPort();
    }

    String state() {
        return state;
    }

    boolean connected() {
        return "connected".equals(state);
    }

    String phoneName() {
        return phoneName;
    }

    synchronized long clockOffsetMs() {
        return clock.offsetMs();
    }

    synchronized long roundTripMs() {
        return clock.bestRttMs();
    }

    private static DatagramSocket bindUdp() throws IOException {
        try {
            DatagramSocket s = new DatagramSocket(null);
            s.setReuseAddress(true);
            s.setBroadcast(true);
            s.bind(new InetSocketAddress(LinkProtocol.PORT));
            return s;
        } catch (IOException e) {
            DatagramSocket s = new DatagramSocket(0);
            s.setBroadcast(true);
            return s;
        }
    }

    private static ServerSocket bindTcp() throws IOException {
        try {
            ServerSocket s = new ServerSocket();
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(LinkProtocol.PORT));
            return s;
        } catch (IOException e) {
            return new ServerSocket(0);
        }
    }

    private void send(byte[] data, SocketAddress to) {
        try {
            udp.send(new DatagramPacket(data, data.length, to));
        } catch (IOException | RuntimeException ignored) {
            // Wi-Fi gone for a moment: the timer notices if it stays gone
        }
    }

    private void setState(String s) {
        if (s.equals(state)) return;
        state = s;
        listener.onLinkChanged(s);
    }

    private void receiveLoop() {
        byte[] buf = new byte[LinkProtocol.MAX_PACKET];
        DatagramPacket packet = new DatagramPacket(buf, buf.length);
        while (running) {
            try {
                packet.setLength(buf.length);
                udp.receive(packet);
            } catch (IOException e) {
                if (!running) return;
                continue;
            }
            long now = System.currentTimeMillis();
            LinkProtocol.Message m = LinkProtocol.decode(buf, packet.getLength());
            if (m == null) continue;
            SocketAddress from = packet.getSocketAddress();
            handle(m, from, now);
        }
    }

    /** Package-private for tests of the message handling without sockets. */
    void handle(LinkProtocol.Message m, SocketAddress from, long now) {
        PoseFrame out = null;
        DeviceHealth.Reading health = null;
        String newState = null;
        synchronized (this) {
            switch (m.type) {
                case LinkProtocol.FIND:
                    send(LinkProtocol.here(udpPort(), tvName), from);
                    return;
                case LinkProtocol.HELLO:
                    if (!from.equals(phone)) {
                        clock.reset();
                        lastPhoneSeq = -1;
                    }
                    phone = from;
                    phoneName = m.name;
                    lastHeardMs = now;
                    send(LinkProtocol.welcome(tvName), from);
                    send(LinkProtocol.ping(now, wishes), from);
                    newState = "connected";
                    break;
                default:
                    if (!from.equals(phone)) return; // only the phone that said HELLO
                    lastHeardMs = now;
                    if ("lost".equals(state)) newState = "connected";
                    if (m.type == LinkProtocol.PONG) {
                        clock.add(m.t0, m.t1, now);
                        health = m.health;
                    } else if (m.type == LinkProtocol.POSE) {
                        long s = m.pose.seq;
                        // Older than the last one (UDP may reorder); a big step back is a restart.
                        if (s <= lastPhoneSeq && lastPhoneSeq - s < 1000) break;
                        lastPhoneSeq = s;
                        out = new PoseFrame(seq++, clock.toLocal(m.pose.captureEpochMs, now),
                                m.pose.inferenceMs, m.pose.width, m.pose.height,
                                m.pose.bodies, m.pose.world, m.pose.bats, m.pose.appearances);
                    } else if (m.type == LinkProtocol.STATUS) {
                        listener.onPhoneStatus(m.code, m.text);
                    } else if (m.type == LinkProtocol.BYE) {
                        phone = null;
                        phoneName = "";
                        newState = "waiting";
                    }
                    break;
            }
        }
        if (newState != null) setState(newState);
        if (health != null) listener.onPhoneHealth(health);
        if (out != null) {
            poses.add(1, now);
            listener.onPhonePose(out);
        }
    }

    private void tick() {
        long now = System.currentTimeMillis();
        boolean lost = false;
        synchronized (this) {
            if (phone == null) return;
            send(LinkProtocol.ping(now, wishes), phone);
            if (connected() && now - lastHeardMs > LOST_AFTER_MS) lost = true;
        }
        if (lost) setState("lost");
    }

    // ---------------------------------------------------------------- the QR code's page

    private void serveLoop() {
        while (running) {
            try (Socket s = http.accept()) {
                s.setSoTimeout(2000);
                String path = readRequestPath(s.getInputStream());
                String host = s.getLocalAddress().getHostAddress();
                byte[] body;
                String status;
                if (path == null || !LinkPage.isPrivateIpv4(host)) {
                    status = "400 Bad Request";
                    body = new byte[0];
                } else if (path.equals("/") || path.startsWith("/?")) {
                    status = "200 OK";
                    body = LinkPage.html(host, udpPort(), packageName, tvName)
                            .getBytes(StandardCharsets.UTF_8);
                } else {
                    status = "404 Not Found";
                    body = new byte[0];
                }
                OutputStream out = s.getOutputStream();
                out.write(("HTTP/1.1 " + status + "\r\nContent-Type: text/html; charset=utf-8\r\n"
                        + "Cache-Control: no-store\r\nContent-Length: " + body.length
                        + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                out.write(body);
                out.flush();
            } catch (IOException | RuntimeException e) {
                if (!running) return;
            }
        }
    }

    /** The path of a GET request line, or null (at most 8 kB of headers are read). */
    static String readRequestPath(InputStream in) throws IOException {
        StringBuilder line = new StringBuilder();
        int total = 0;
        String first = null;
        int c;
        while ((c = in.read()) != -1 && total++ < 8192) {
            if (c == '\n') {
                String l = line.toString().trim();
                if (first == null) first = l;
                if (l.isEmpty()) break;
                line.setLength(0);
            } else {
                line.append((char) c);
            }
        }
        if (first == null) return null;
        String[] parts = first.split(" ");
        if (parts.length < 2 || !parts[0].equals("GET")) return null;
        return parts[1];
    }
}
