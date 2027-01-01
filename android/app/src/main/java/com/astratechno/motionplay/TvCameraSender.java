package com.astratechno.motionplay;

import java.io.IOException;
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
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * The phone side of "a phone as the camera": finds MotionPlay TVs on the home Wi-Fi (broadcast
 * FIND), proves itself to the chosen one and sends it each tracked pose, sealed (LinkV2,
 * LinkSession). Answers the TV's PINGs so the TV can line up the two clocks. Nothing is queued: a
 * pose lost on the Wi-Fi is simply replaced by the next one.
 *
 * It knows a TV from the secret in its QR code, or from an earlier time (Pairings): then it comes
 * back by itself, also when the TV has another address now, because it looks for the TV's id.
 * TVs with the older app are reached without any proof, where the build allows it.
 *
 * States: "searching"; "connecting"; "connected"; "lost" (keeps trying); "scan" (this TV does not
 * know the phone); "busy" (another phone is its camera); "released" (let go on the TV). In the
 * last two the phone waits until somebody picks a TV again.
 */
class TvCameraSender {
    interface Listener {
        /** The TVs that answered lately (sender threads). */
        void onTvsFound(List<Tv> tvs);
        /** One of the states above (sender threads). */
        void onSenderState(String state, String tvName);
        /** What the TV wants, LinkProtocol.WISH_*; only when it changes (sender threads). */
        void onWishes(int wishes);
        /** How this phone is doing, told to the TV with every answer to its ping. */
        DeviceHealth.Reading health();
    }

    /** A TV that answered. */
    static final class Tv {
        /** Null: an older app, which says only its name. */
        final byte[] id;
        final String name;
        final String host;
        final int port;
        /** It also takes phones without a key. */
        final boolean open;
        /** This phone was paired with it. */
        final boolean paired;
        private final long atMs;

        Tv(byte[] id, String name, String host, int port, boolean open, boolean paired, long atMs) {
            this.id = id;
            this.name = name;
            this.host = host;
            this.port = port;
            this.open = open;
            this.paired = paired;
            this.atMs = atMs;
        }
    }

    /** The TV this phone wants to be the camera of. */
    private static final class Goal {
        String host;
        int port;
        String name = "";
        byte[] id;
        byte[] key;
        /** Speaks version 1 with it. */
        boolean open;
        boolean refused;
        long sinceMs;
        final byte[] nonce = LinkCrypto.random(LinkV2.NONCE_BYTES);

        SocketAddress address() {
            return new InetSocketAddress(literal(host), port);
        }
    }

    /** Where moves go to while connected. */
    private static final class Line {
        final SocketAddress to;
        final LinkSession session;

        Line(SocketAddress to, LinkSession session) {
            this.to = to;
            this.session = session;
        }

        byte[] wrap(byte[] packet) {
            return session == null ? packet : session.seal(packet);
        }
    }

    static final long TICK_MS = 500;
    static final long LOST_AFTER_MS = 2500;
    /** Other TVs get this long to answer before one is picked. */
    static final long COLLECT_MS = 1500;
    /** Not connected for this long: the TV may have another address now, so look for it. */
    static final long LOOK_AGAIN_MS = 5000;
    /** An unknown TV that answers nothing newer in this time has the older app. */
    private static final long OLDER_AFTER_MS = 1000;
    private static final long FORGET_TV_MS = 6000;

    private final String phoneName;
    private final Pairings pairings;
    private final boolean versionOne;
    private final Listener listener;
    private final LinkTime time;
    private final Map<String, Tv> found = new LinkedHashMap<>();
    private final RollingStats sent = new RollingStats(90);
    private final LinkSocket udp;
    private ScheduledExecutorService timer;
    private volatile boolean running;

    // Guarded by this.
    private Goal goal;
    private LinkSession offered;
    private long foundSinceMs = -1;
    private boolean pickByItself = true;
    private long heardMs;
    private int ticks;
    private int wishes;

    private volatile Line line;
    private volatile String tvName = "";
    private volatile String state = "searching";

    TvCameraSender(String phoneName, Pairings pairings, boolean versionOne, Listener listener) {
        this(phoneName, pairings, versionOne, listener, LinkTime.REAL);
    }

    TvCameraSender(String phoneName, Pairings pairings, boolean versionOne, Listener listener,
            LinkTime time) {
        this.phoneName = phoneName;
        this.pairings = pairings;
        this.versionOne = versionOne;
        this.listener = listener;
        this.time = time;
        udp = new LinkSocket(() -> {
            DatagramSocket s = new DatagramSocket(0);
            s.setBroadcast(true);
            return s;
        }, this::packet);
    }

    synchronized void start() throws IOException {
        if (running) return;
        udp.start("tv-camera-udp");
        running = true;
        timer = Executors.newSingleThreadScheduledExecutor();
        timer.scheduleWithFixedDelay(this::safeTick, 0, TICK_MS, TimeUnit.MILLISECONDS);
    }

    /** Not on the main thread: it says goodbye to the TV. */
    synchronized void stop() {
        if (!running) return;
        running = false;
        timer.shutdownNow();
        Line l = line;
        line = null;
        if (l != null) send(l.wrap(LinkProtocol.bye()), l.to);
        udp.close();
    }

    /**
     * To the TV at a private IPv4 address and port. secret: from its QR code; null when somebody
     * typed the address or the code was an older TV's.
     */
    synchronized void connect(String host, int port, String secret) {
        Goal g = new Goal();
        g.host = host;
        g.port = port;
        byte[] s = LinkCrypto.bytes(secret, LinkV2.SECRET_BYTES);
        if (s != null) {
            g.key = LinkV2.pairKey(s, pairings.self());
        } else {
            // The TV used last, where it was: known without asking who it is.
            Pairings.Peer last = pairings.last();
            if (last != null && last.host.equals(host) && last.port == port) {
                g.id = last.id;
                g.key = last.key;
                g.name = last.name;
            }
        }
        go(g);
    }

    /** To a TV from the list. */
    synchronized void connect(Tv tv) {
        Goal g = new Goal();
        g.host = tv.host;
        g.port = tv.port;
        g.name = tv.name;
        g.id = tv.id;
        Pairings.Peer known = tv.id == null ? null : pairings.find(tv.id);
        if (known != null) g.key = known.key;
        else if (versionOne && tv.open) g.open = true;
        go(g);
        if (g.key == null && !g.open) state("scan");
    }

    /** Back to the TV used last, as after Android closed the app in the background. */
    synchronized void resume() {
        Pairings.Peer last = pairings.last();
        if (last == null || last.host.isEmpty()) return;
        connect(new Tv(last.id, last.name, last.host, last.port, false, true, time.steady()));
    }

    private void go(Goal g) {
        g.sinceMs = time.steady();
        goal = g;
        Line before = line;
        line = null;
        offered = null;
        pickByItself = false;
        tvName = g.name;
        state("connecting");
        later(() -> {
            // The TV it was the camera of need not wait and wonder.
            if (before != null) send(before.wrap(LinkProtocol.bye()), before.to);
            safeTick();
        });
    }

    /** On the timer's thread: Android allows no sending on the main one. */
    private void later(Runnable r) {
        ScheduledExecutorService t = timer;
        if (t == null) return; // not started; the first tick does the rest
        try {
            t.execute(r);
        } catch (RejectedExecutionException ignored) {
            // stopping
        }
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

    int posesPerSecond() {
        return sent.perSecond(time.steady());
    }

    /** Where the wanted TV is; null and 0 while looking for one. */
    synchronized String goalHost() {
        return goal == null ? null : goal.host;
    }

    synchronized int goalPort() {
        return goal == null ? 0 : goal.port;
    }

    /** Tracking thread. Sent only while the TV answers. */
    void sendPose(PoseFrame f) {
        Line l = line;
        if (l == null || !connected()) return;
        send(l.wrap(LinkProtocol.pose(f)), l.to);
        sent.add(1, time.steady());
    }

    /** Not on the main thread. */
    void sendStatus(String code, String message) {
        Line l = line;
        if (l != null) send(l.wrap(LinkProtocol.status(code, message)), l.to);
    }

    /** Replaced in tests, which have no network. */
    void send(byte[] data, SocketAddress to) {
        udp.send(data, to);
    }

    private void state(String s) {
        if (s.equals(state)) return;
        state = s;
        listener.onSenderState(s, tvName);
    }

    // ---------------------------------------------------------------- twice a second

    private void safeTick() {
        try {
            tick();
        } catch (RuntimeException ignored) {
            // keep ticking
        }
    }

    /** Package-private for tests. */
    synchronized void tick() {
        long now = time.steady();
        int t = ticks++;
        Goal g = goal;
        if (g == null) {
            if (t % 2 == 0) lookForTvs();
            if ("searching".equals(state) && pickByItself && foundSinceMs >= 0
                    && now - foundSinceMs >= COLLECT_MS) {
                Tv tv = pick(tvs(now));
                if (tv != null) connect(tv);
            }
            return;
        }
        if (connected() && now - heardMs > LOST_AFTER_MS) {
            g.sinceMs = now;
            state("lost");
        }
        if (connected()) return;
        if (!g.refused || t % 10 == 0) knock(g, now);
        boolean lookAgain = "lost".equals(state) || now - g.sinceMs > LOOK_AGAIN_MS;
        if (lookAgain && t % 4 == 0) broadcastFind();
    }

    private void knock(Goal g, long now) {
        SocketAddress to = g.address();
        if (g.key != null) {
            if (offered != null) send(offered.seal(LinkProtocol.ready()), to);
            send(LinkV2.hello(g.key, pairings.self(), g.nonce, phoneName), to);
            return;
        }
        if (!g.open && "scan".equals(state)) return;
        if (!g.open && versionOne && now - g.sinceMs >= OLDER_AFTER_MS) g.open = true;
        if (g.open) send(LinkProtocol.hello(phoneName), to);
        else send(LinkV2.find(), to); // who are you? It may be a TV this phone knows
    }

    /**
     * The TV to take without asking: the one this phone was the camera of last, of those that
     * answered. A phone that knows none takes a single TV with an open door, as it always did;
     * with several, or one that wants its code scanned, the person chooses.
     */
    private Tv pick(List<Tv> tvs) {
        Tv known = null;
        for (Tv tv : tvs) {
            if (!tv.paired) continue;
            Pairings.Peer last = pairings.last();
            if (last != null && LinkCrypto.same(last.id, tv.id)) return tv;
            known = known == null ? tv : null;
            if (known == null) return null; // two it knows, neither the last: ask
        }
        if (known != null) return known;
        boolean only = tvs.size() == 1 && pairings.isEmpty();
        return only && versionOne && tvs.get(0).open ? tvs.get(0) : null;
    }

    private List<Tv> tvs(long now) {
        List<Tv> out = new ArrayList<>();
        for (Tv tv : found.values()) if (now - tv.atMs <= FORGET_TV_MS) out.add(tv);
        return out;
    }

    private void lookForTvs() {
        broadcastFind();
        Pairings.Peer last = pairings.last();
        // Some Wi-Fi boxes swallow broadcasts: ask the TV used last directly as well.
        if (last != null && !last.host.isEmpty()) {
            send(LinkV2.find(), new InetSocketAddress(literal(last.host), last.port));
        }
    }

    private void broadcastFind() {
        for (InetAddress a : broadcastAddresses()) {
            SocketAddress to = new InetSocketAddress(a, LinkProtocol.PORT);
            send(LinkV2.find(), to);
            if (versionOne) send(LinkProtocol.find(), to);
        }
    }

    private static InetAddress literal(String ip) {
        try {
            return InetAddress.getByName(ip); // no lookup: it is four numbers
        } catch (IOException e) {
            throw new IllegalArgumentException(e);
        }
    }

    /** Every network's own broadcast address, and the general one. Replaced in tests. */
    List<InetAddress> broadcastAddresses() {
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
        out.add(literal("255.255.255.255"));
        return out;
    }

    // ---------------------------------------------------------------- what comes in

    /** Any packet, as it came. */
    synchronized void packet(byte[] data, int length, SocketAddress from) {
        if (LinkSession.idOf(data, length) >= 0) {
            sealed(data, length);
            return;
        }
        LinkV2.Message two = LinkV2.decode(data, length);
        if (two != null) {
            if (two.type == LinkV2.HERE) here(two.id, two.name, two.port, from);
            else answer(two, from);
            return;
        }
        if (!versionOne) return;
        LinkProtocol.Message one = LinkProtocol.decode(data, length);
        if (one == null) return;
        if (one.type == LinkProtocol.HERE) {
            here(null, one.name, one.port, from);
            return;
        }
        Goal g = goal;
        if (g == null || !g.open || !from.equals(g.address())) return;
        if (one.type == LinkProtocol.WELCOME) {
            tvName = one.name;
            g.name = one.name;
        } else if (one.type == LinkProtocol.BUSY) {
            busy(one.name);
            return;
        } else if (one.type != LinkProtocol.PING && one.type != LinkProtocol.BYE) {
            return;
        }
        fromTv(one, new Line(g.address(), null));
    }

    /** A TV said that it is there. Only a hint: whoever it is must still prove it. */
    private void here(byte[] id, String name, int port, SocketAddress from) {
        InetAddress a = from instanceof InetSocketAddress
                ? ((InetSocketAddress) from).getAddress() : null;
        String host = a == null ? null : a.getHostAddress();
        if (!LinkPage.isPrivateIpv4(host) || !LinkPage.validPort(port)) return;
        long now = time.steady();
        String place = host + ":" + port;
        Tv before = found.get(place);
        // A newer TV answers twice, once for older phones: one line in the list.
        byte[] tvId = id != null || before == null ? id : before.id;
        boolean open = id == null || (before != null && before.open);
        if (id != null) {
            found.values().removeIf(t -> t.id != null && LinkCrypto.same(t.id, id)
                    && !(t.host + ":" + t.port).equals(place));
        }
        found.put(place, new Tv(tvId, name, host, port, open,
                tvId != null && pairings.find(tvId) != null, now));
        if (foundSinceMs < 0) foundSinceMs = now;
        listener.onTvsFound(tvs(now));
        follow(id, name, host, port, now);
    }

    /** What the answer means for the TV this phone wants. */
    private void follow(byte[] id, String name, String host, int port, long now) {
        Goal g = goal;
        if (g == null || connected()) return;
        boolean there = g.host.equals(host) && g.port == port;
        if (there && id != null && g.key == null) {
            Pairings.Peer known = pairings.find(id);
            g.id = id;
            g.name = tvName = name;
            if (known != null) {
                g.key = known.key;
                g.open = false;
                knock(g, now);
            } else if (!versionOne) {
                state("scan");
            }
            return;
        }
        if (there) return;
        // The same TV at another address: it was restarted, or the Wi-Fi gave it a new one.
        boolean same = id != null ? g.id != null && LinkCrypto.same(g.id, id)
                : g.open && g.id == null
                        && sameTv("lost".equals(state) ? g.name : "", name, host, port) != null;
        if (!same) return;
        g.host = host;
        g.port = port;
        offered = null;
        knock(g, now);
    }

    /** An older TV that was lost, found at another place by its name; null when it is another. */
    static Tv sameTv(String lostName, String name, String host, int port) {
        return !lostName.isEmpty() && lostName.equals(name)
                ? new Tv(null, name, host, port, true, false, 0) : null;
    }

    /** The TV's answer to HELLO. */
    private void answer(LinkV2.Message m, SocketAddress from) {
        Goal g = goal;
        if (g == null || g.key == null || connected() || !from.equals(g.address())
                || !LinkCrypto.same(m.phoneNonce, g.nonce)) return;
        if (m.type == LinkV2.REFUSED) {
            // Not proven, so only the words change and the phone goes on, more slowly.
            g.refused = true;
            state("scan");
            return;
        }
        if (!m.proven(g.key)) return;
        if (m.type == LinkV2.BUSY) {
            busy(m.name);
        } else if (m.type == LinkV2.WELCOME) {
            g.id = m.id;
            g.name = tvName = m.name;
            if (offered == null || offered.id != m.session) {
                offered = LinkSession.make(false, m.session, g.key, m.id, pairings.self(),
                        g.nonce, m.tvNonce);
            }
            send(offered.seal(LinkProtocol.ready()), from);
        }
    }

    private void busy(String name) {
        tvName = name;
        stay("busy");
    }

    /** Stops trying, and shows the TVs to choose from. */
    private void stay(String why) {
        goal = null;
        line = null;
        offered = null;
        state(why);
    }

    private void sealed(byte[] data, int length) {
        Goal g = goal;
        if (g == null) return;
        Line l = line;
        byte[] plain = l == null || l.session == null ? null : l.session.open(data, length);
        if (plain == null && offered != null) {
            plain = offered.open(data, length);
            if (plain == null) return;
            l = new Line(g.address(), offered);
            offered = null;
            pairings.keep(new Pairings.Peer(g.id, g.key, g.host, g.port, g.name));
        }
        if (plain == null) return;
        LinkProtocol.Message m = LinkProtocol.decode(plain, plain.length);
        if (m != null) fromTv(m, l);
    }

    private void fromTv(LinkProtocol.Message m, Line l) {
        Goal g = goal;
        heardMs = time.steady();
        if (m.type == LinkProtocol.BYE) {
            if (m.released) {
                if (g.id != null && l.session != null) pairings.forget(g.id);
                stay("released");
                return;
            }
            line = null;
            g.sinceMs = heardMs;
            state("lost");
            return;
        }
        line = l;
        g.refused = false;
        state("connected");
        if (m.type != LinkProtocol.PING) return;
        send(l.wrap(LinkProtocol.pong(m.t0, time.wall(), listener.health())), l.to);
        if (m.wishes != wishes) {
            wishes = m.wishes;
            listener.onWishes(wishes);
        }
    }
}
