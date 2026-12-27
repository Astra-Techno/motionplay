package com.astratechno.motionplay;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketAddress;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * The phone side of "a phone as the camera": finds MotionPlay TVs on the home Wi-Fi
 * (broadcast FIND), says HELLO to the chosen one and sends it each tracked pose
 * (LinkProtocol, UDP). Answers the TV's PINGs so the TV can line up the two clocks.
 * Nothing is queued: a pose lost on the Wi-Fi is simply replaced by the next one.
 */
final class TvCameraSender {
    interface Listener {
        /** The TVs that answered so far (sender thread). */
        void onTvsFound(List<Tv> tvs);
        /** "searching", "connecting", "connected" or "lost" (sender threads). */
        void onSenderState(String state, String tvName);
        /** The TV's game follows a bat, or no longer (sender thread; only when it changes). */
        void onBatWanted(boolean on);
        /** How this phone is doing, told to the TV with every answer to its ping. */
        DeviceHealth.Reading health();
    }

    static final class Tv {
        final String name;
        final String host;
        final int port;

        Tv(String name, String host, int port) {
            this.name = name;
            this.host = host;
            this.port = port;
        }
    }

    static final long TICK_MS = 500;
    static final long LOST_AFTER_MS = 2500;

    private final String phoneName;
    private final Listener listener;
    private final Map<String, Tv> found = new LinkedHashMap<>();
    final RollingStats sent = new RollingStats(90);

    private DatagramSocket socket;
    private ScheduledExecutorService timer;
    private volatile boolean running;
    private volatile SocketAddress target;
    private volatile String tvName = "";
    private volatile String state = "searching";
    private volatile long lastHeardMs;
    private boolean batWanted;
    private int ticks;

    TvCameraSender(String phoneName, Listener listener) {
        this.phoneName = phoneName;
        this.listener = listener;
    }

    synchronized void start() throws IOException {
        if (running) return;
        socket = new DatagramSocket(0);
        socket.setBroadcast(true);
        running = true;
        Thread t = new Thread(this::receiveLoop, "tv-camera-udp");
        t.setDaemon(true);
        t.start();
        timer = Executors.newSingleThreadScheduledExecutor();
        timer.scheduleWithFixedDelay(this::tick, 0, TICK_MS, TimeUnit.MILLISECONDS);
    }

    synchronized void stop() {
        if (!running) return;
        running = false;
        SocketAddress to = target;
        if (to != null) send(LinkProtocol.bye(), to);
        timer.shutdownNow();
        socket.close();
    }

    /** Sends to this TV from now on (a private IPv4 address and a port). */
    void connect(String host, int port) {
        try {
            target = new InetSocketAddress(InetAddress.getByName(host), port);
        } catch (IOException e) {
            return;
        }
        tvName = "";
        setState("connecting");
    }

    boolean connected() {
        return "connected".equals(state);
    }

    String state() {
        return state;
    }

    String tvName() {
        return tvName;
    }

    /** Tracking thread. Sent only while the TV answers. */
    void sendPose(PoseFrame f) {
        SocketAddress to = target;
        if (to == null || !connected()) return;
        send(LinkProtocol.pose(f), to);
        sent.add(1, System.currentTimeMillis());
    }

    void sendStatus(String code, String message) {
        SocketAddress to = target;
        if (to != null) send(LinkProtocol.status(code, message), to);
    }

    private void send(byte[] data, SocketAddress to) {
        try {
            socket.send(new DatagramPacket(data, data.length, to));
        } catch (IOException | RuntimeException ignored) {
            // the Wi-Fi dropped for a moment: the next tick tries again
        }
    }

    private void setState(String s) {
        state = s;
        listener.onSenderState(s, tvName);
    }

    private void tick() {
        try {
            SocketAddress to = target;
            long now = System.currentTimeMillis();
            if (to == null) {
                if (ticks++ % 2 == 0) broadcastFind();
                return;
            }
            if (connected() && now - lastHeardMs > LOST_AFTER_MS) setState("lost");
            if (!connected()) {
                send(LinkProtocol.hello(phoneName), to);
                // The TV may have come back from a restart with another address or port: look for it.
                if ("lost".equals(state) && ticks++ % 4 == 0) broadcastFind();
            }
        } catch (RuntimeException ignored) {
            // keep ticking
        }
    }

    /** The TV that was lost, found again at another place; null when this is a different one. */
    static Tv sameTv(String lostName, String name, String host, int port) {
        return !lostName.isEmpty() && lostName.equals(name) ? new Tv(name, host, port) : null;
    }

    private void broadcastFind() {
        byte[] find = LinkProtocol.find();
        for (InetAddress a : broadcastAddresses()) {
            send(find, new InetSocketAddress(a, LinkProtocol.PORT));
        }
    }

    /** Every network's own broadcast address, and the general one. */
    private static List<InetAddress> broadcastAddresses() {
        List<InetAddress> out = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    InetAddress b = ia.getBroadcast();
                    if (b != null && !out.contains(b)) out.add(b);
                }
            }
        } catch (IOException | RuntimeException ignored) {
            // fall back to the general broadcast address
        }
        try {
            out.add(InetAddress.getByName("255.255.255.255"));
        } catch (IOException ignored) {
            // cannot happen for a literal address
        }
        return out;
    }

    private void receiveLoop() {
        byte[] buf = new byte[LinkProtocol.MAX_PACKET];
        DatagramPacket packet = new DatagramPacket(buf, buf.length);
        while (running) {
            try {
                packet.setLength(buf.length);
                socket.receive(packet);
            } catch (IOException e) {
                if (!running) return;
                continue;
            }
            LinkProtocol.Message m = LinkProtocol.decode(buf, packet.getLength());
            if (m == null) continue;
            long now = System.currentTimeMillis();
            SocketAddress from = packet.getSocketAddress();
            if (m.type == LinkProtocol.HERE) {
                String host = packet.getAddress().getHostAddress();
                if (!LinkPage.isPrivateIpv4(host) || !LinkPage.validPort(m.port)) continue;
                List<Tv> list;
                synchronized (found) {
                    found.put(host + ":" + m.port, new Tv(m.name, host, m.port));
                    list = new ArrayList<>(found.values());
                }
                listener.onTvsFound(list);
                Tv again = sameTv("lost".equals(state) ? tvName : "", m.name, host, m.port);
                if (again != null) connect(again.host, again.port);
                continue;
            }
            if (!from.equals(target)) continue;
            lastHeardMs = now;
            switch (m.type) {
                case LinkProtocol.WELCOME:
                    tvName = m.name;
                    setState("connected");
                    break;
                case LinkProtocol.PING:
                    send(LinkProtocol.pong(m.t0, System.currentTimeMillis(),
                            listener.health()), from);
                    if (!connected()) setState("connected");
                    boolean bat = (m.wishes & LinkProtocol.WISH_BAT) != 0;
                    if (bat != batWanted) {
                        batWanted = bat;
                        listener.onBatWanted(bat);
                    }
                    break;
                case LinkProtocol.BYE:
                    setState("lost");
                    break;
                default:
                    break;
            }
        }
    }
}
