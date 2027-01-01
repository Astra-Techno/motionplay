package com.astratechno.motionplay;

import java.io.IOException;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.SocketAddress;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * The TV side of "a phone as the camera": waits on the home Wi-Fi for the MotionPlay app on a
 * phone, takes its tracked poses (UDP) and hands them on with the capture time moved to this
 * TV's clock (ClockSync). Also answers the phones looking for a TV, and serves the small page
 * behind the TV's QR code (LinkServer) on the same port number over TCP.
 *
 * One phone is the camera. While it is heard from, no other phone can take its place: a second one
 * is told BUSY. A phone that went silent keeps its place for some seconds, so that a short Wi-Fi
 * hiccup changes nothing; only a phone that scanned the code on the TV does not have to wait. The
 * operator can let the phone go (release()); it then has to scan again.
 *
 * A phone proves with the QR code's secret, or with the key kept from an earlier time, that it
 * belongs here, and everything it sends is sealed (LinkV2, LinkSession). Phones with the older app
 * speak version 1 without any proof: taken only where the build allows it.
 *
 * No video and no server: only body points, and only inside the home network.
 */
class PhoneCameraHost {
    interface Listener {
        /** A pose from the phone, capture time on this device's clock (host thread). */
        void onPhonePose(PoseFrame frame);
        /** "waiting", "connected" or "lost"; also when another phone took over (host thread). */
        void onLinkChanged(String state);
        /** The phone's camera or model failed (host thread). */
        void onPhoneStatus(String code, String message);
        /** How the phone is doing, about twice a second; not from older apps (host thread). */
        void onPhoneHealth(DeviceHealth.Reading health);
    }

    /** No packet for this long: the phone is gone (it pings every half second). */
    static final long LOST_AFTER_MS = 2500;
    static final long PING_EVERY_MS = 500;
    /** A phone that went silent keeps its place this long, counted from its last packet. */
    static final long KEEPS_PLACE_MS = 10_000;
    /** A phone with the older app that was let go is not taken again for this long. */
    static final long RELEASED_FOR_MS = 60_000;
    private static final long HANDSHAKE_MS = 10_000;
    private static final int MOST_HANDSHAKES = 8;
    /** The wall clock moved against the steady one by this much: somebody set it. */
    private static final long CLOCK_JUMP_MS = 200;
    /** The page numbers the phone's poses from here, above any count of its own camera. */
    static final long SEQ_BASE = 1_000_000_000L;

    /** The phone that is the camera now. */
    private static final class Owner {
        /** Null: an older app, known only by its address. */
        final byte[] id;
        final LinkSession session;
        final String name;
        SocketAddress address;
        long heardMs;

        Owner(byte[] id, LinkSession session, String name, SocketAddress address, long now) {
            this.id = id;
            this.session = session;
            this.name = name;
            this.address = address;
            heardMs = now;
        }
    }

    /** A phone that said HELLO rightly and was welcomed, but has not yet sent a sealed packet. */
    private static final class Handshake {
        byte[] id;
        byte[] nonce;
        byte[] key;
        byte[] welcome;
        LinkSession session;
        String name;
        boolean scanned;
        long atMs;
    }

    private final String tvName;
    private final LinkPage.App app;
    private final Pairings pairings;
    private final boolean versionOne;
    private final Listener listener;
    private final LinkTime time;
    private final ClockSync clock = new ClockSync();
    private final RollingStats poses = new RollingStats(90);

    private final LinkSocket udp;
    private LinkServer page;
    private ScheduledExecutorService timer;
    private volatile boolean running;

    // Host threads (udp receive, timer) and the main thread; guarded by this.
    private Owner owner;
    private final List<Handshake> handshakes = new ArrayList<>();
    private byte[] secret = LinkCrypto.random(LinkV2.SECRET_BYTES);
    private InetAddress released;
    private long releasedUntilMs;
    private long lastPhoneSeq = -1;
    private long seq = SEQ_BASE;
    private long clockGapMs = Long.MIN_VALUE;
    private volatile String phoneName = "";
    private volatile String state = "waiting";
    private volatile int wishes;

    PhoneCameraHost(String tvName, LinkPage.App app, Pairings pairings, boolean versionOne,
            Listener listener) {
        this(tvName, app, pairings, versionOne, listener, LinkTime.REAL);
    }

    PhoneCameraHost(String tvName, LinkPage.App app, Pairings pairings, boolean versionOne,
            Listener listener, LinkTime time) {
        this.tvName = tvName;
        this.app = app;
        this.pairings = pairings;
        this.versionOne = versionOne;
        this.listener = listener;
        this.time = time;
        udp = new LinkSocket(PhoneCameraHost::bindUdp, this::packet);
    }

    /** Opens the ports (the usual ones, or free ones when another app holds them). */
    synchronized void start() throws IOException {
        if (running) return;
        udp.start("phone-camera-udp");
        try {
            page = new LinkServer(LinkProtocol.PORT,
                    host -> LinkPage.html(host, udpPort(), app, tvName));
        } catch (IOException e) {
            udp.close();
            throw e;
        }
        running = true;
        timer = Executors.newSingleThreadScheduledExecutor();
        timer.scheduleWithFixedDelay(() -> {
            try {
                tick();
            } catch (RuntimeException ignored) {
                // an exception would end the timer, and with it every "lost"
            }
        }, PING_EVERY_MS, PING_EVERY_MS, TimeUnit.MILLISECONDS);
    }

    /** Any thread: the goodbye goes out, and the sockets close, on a thread of its own. */
    synchronized void stop() {
        if (!running) return;
        running = false;
        timer.shutdownNow();
        page.close();
        Owner o = owner;
        byte[] bye = o == null ? null : wrap(o, LinkProtocol.bye());
        Thread t = new Thread(() -> {
            if (o != null) udp.send(bye, o.address);
            udp.close();
        }, "phone-camera-bye");
        t.start();
    }

    /** The game follows a bat: the phone should look for it, or stop looking. */
    void wantBat(boolean on) {
        wish(LinkProtocol.WISH_BAT, on);
    }

    /** No game is on: the phone may rest until one is. */
    void wantRest(boolean on) {
        wish(LinkProtocol.WISH_REST, on);
    }

    private synchronized void wish(int bit, boolean on) {
        int now = on ? wishes | bit : wishes & ~bit;
        if (now == wishes) return;
        wishes = now;
        later(this::ping); // at once: a game that starts should not wait for the next ping
    }

    /**
     * The operator lets the phone go: it is told, forgotten, and must scan a new code to come back.
     * Any thread. Returns whether there was one.
     */
    boolean release() {
        synchronized (this) {
            Owner o = owner;
            if (o == null) return false;
            byte[] bye = wrap(o, LinkProtocol.bye(true));
            if (o.id == null) {
                released = ip(o.address);
                releasedUntilMs = time.steady() + RELEASED_FOR_MS;
            } else {
                pairings.forget(o.id);
            }
            owner = null;
            phoneName = "";
            handshakes.clear();
            secret = LinkCrypto.random(LinkV2.SECRET_BYTES);
            SocketAddress to = o.address;
            later(() -> send(bye, to));
        }
        setState("waiting");
        return true;
    }

    private void later(Runnable r) {
        ScheduledExecutorService t = timer;
        if (t == null) { // not started
            r.run();
            return;
        }
        try {
            t.execute(r);
        } catch (RejectedExecutionException ignored) {
            // stopping
        }
    }

    boolean isRunning() {
        return running;
    }

    int udpPort() {
        return udp.port();
    }

    synchronized int pagePort() {
        return page == null ? 0 : page.port();
    }

    /** The QR code's secret as it is now; it changes when a phone was paired with it. */
    synchronized String secret() {
        return LinkCrypto.text(secret);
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
        DatagramSocket s = new DatagramSocket(null);
        try {
            s.setReuseAddress(true);
            s.setBroadcast(true);
            s.bind(new InetSocketAddress(LinkProtocol.PORT));
            return s;
        } catch (IOException e) {
            s.close();
            DatagramSocket any = new DatagramSocket(0);
            any.setBroadcast(true);
            return any;
        }
    }

    /** Replaced in tests, which have no network. */
    void send(byte[] data, SocketAddress to) {
        udp.send(data, to);
    }

    private static byte[] wrap(Owner o, byte[] packet) {
        return o.session == null ? packet : o.session.seal(packet);
    }

    private void setState(String s) {
        if (s.equals(state)) return;
        state = s;
        listener.onLinkChanged(s);
    }

    // ---------------------------------------------------------------- what comes in

    /** Any packet, as it came. */
    void packet(byte[] data, int length, SocketAddress from) {
        long session = LinkSession.idOf(data, length);
        if (session >= 0) {
            sealed(session, data, length, from);
            return;
        }
        LinkV2.Message two = LinkV2.decode(data, length);
        if (two != null) {
            if (two.type == LinkV2.FIND) {
                send(LinkV2.here(pairings.self(), udpPort(), tvName), from);
            } else if (two.type == LinkV2.HELLO) {
                hello(two, from);
            }
            return;
        }
        if (!versionOne) return;
        LinkProtocol.Message one = LinkProtocol.decode(data, length);
        if (one != null) open(one, from);
    }

    /** A phone with a key, or with the secret from the QR code. */
    private synchronized void hello(LinkV2.Message m, SocketAddress from) {
        long now = time.steady();
        Pairings.Peer known = pairings.find(m.id);
        byte[] fromCode = LinkV2.pairKey(secret, m.id);
        byte[] key = null;
        boolean scanned = false;
        if (known != null && m.proven(known.key)) {
            key = known.key;
        } else if (m.proven(fromCode)) {
            key = fromCode;
            scanned = true;
        }
        if (key == null) {
            send(LinkV2.refused(pairings.self(), m.phoneNonce), from);
            return;
        }
        if (!free(m.id, from, now, scanned)) {
            send(LinkV2.busy(key, pairings.self(), m.phoneNonce, tvName), from);
            return;
        }
        Handshake h = null;
        for (Iterator<Handshake> i = handshakes.iterator(); i.hasNext();) {
            Handshake x = i.next();
            if (!LinkCrypto.same(x.id, m.id)) continue;
            if (LinkCrypto.same(x.nonce, m.phoneNonce) && LinkCrypto.same(x.key, key)) h = x;
            else i.remove();
        }
        if (h == null) {
            h = new Handshake();
            h.id = m.id;
            h.nonce = m.phoneNonce;
            h.key = key;
            h.scanned = scanned;
            byte[] tvNonce = LinkCrypto.random(LinkV2.NONCE_BYTES);
            int id = newSessionId();
            h.session = LinkSession.make(true, id, key, pairings.self(), m.id, m.phoneNonce, tvNonce);
            h.welcome = LinkV2.welcome(key, pairings.self(), m.phoneNonce, tvNonce, id, tvName);
            handshakes.add(h);
            while (handshakes.size() > MOST_HANDSHAKES) handshakes.remove(0);
        }
        h.name = m.name;
        h.atMs = now;
        send(h.welcome, from);
    }

    private int newSessionId() {
        while (true) {
            byte[] b = LinkCrypto.random(4);
            int id = ByteBuffer.wrap(b).getInt();
            boolean used = owner != null && owner.session != null && owner.session.id == id;
            for (Handshake h : handshakes) used |= h.session.id == id;
            if (!used) return id;
        }
    }

    /** Whether this phone may be the camera now. */
    private boolean free(byte[] id, SocketAddress from, long now, boolean scanned) {
        Owner o = owner;
        if (o == null) return true;
        boolean same = id == null
                ? o.id == null && ip(o.address) != null && ip(o.address).equals(ip(from))
                : o.id != null && LinkCrypto.same(o.id, id);
        if (same) return true;
        long silent = now - o.heardMs;
        return silent > KEEPS_PLACE_MS || (scanned && silent > LOST_AFTER_MS);
    }

    private static InetAddress ip(SocketAddress a) {
        return a instanceof InetSocketAddress ? ((InetSocketAddress) a).getAddress() : null;
    }

    private void sealed(long session, byte[] data, int length, SocketAddress from) {
        LinkProtocol.Message m = null;
        boolean took = false;
        synchronized (this) {
            long now = time.steady();
            Owner o = owner;
            if (o != null && o.session != null && o.session.isIt(session)) {
                byte[] plain = o.session.open(data, length);
                if (plain == null) return;
                o.address = from; // proven: the phone got another address
                m = LinkProtocol.decode(plain, plain.length);
            } else {
                Handshake h = null;
                for (Handshake x : handshakes) {
                    if (x.session.isIt(session)) h = x;
                }
                if (h == null) return;
                byte[] plain = h.session.open(data, length);
                if (plain == null) return;
                handshakes.remove(h);
                if (!free(h.id, from, now, h.scanned)) {
                    send(LinkV2.busy(h.key, pairings.self(), h.nonce, tvName), from);
                    return;
                }
                pairings.keep(new Pairings.Peer(h.id, h.key, "", 0, h.name));
                if (h.scanned) secret = LinkCrypto.random(LinkV2.SECRET_BYTES); // used once
                take(new Owner(h.id, h.session, h.name, from, now));
                took = true;
                m = LinkProtocol.decode(plain, plain.length);
            }
        }
        if (took) announce();
        if (m != null && m.type != LinkProtocol.READY) fromOwner(m);
        else if (m != null) heard();
    }

    /** This phone is the camera from now on. Guarded by this. */
    private void take(Owner o) {
        owner = o;
        phoneName = o.name;
        clock.reset();
        lastPhoneSeq = -1;
        send(wrap(o, LinkProtocol.ping(time.wall(), wishes)), o.address);
    }

    /** Also when the state's word stays the same: the phone is another one. */
    private void announce() {
        state = "connected";
        listener.onLinkChanged("connected");
    }

    /** Version 1: a packet in the open. Package-private for tests without sockets. */
    void open(LinkProtocol.Message m, SocketAddress from) {
        if (m.type == LinkProtocol.FIND) {
            send(LinkProtocol.here(udpPort(), tvName), from);
            return;
        }
        boolean took = false;
        synchronized (this) {
            long now = time.steady();
            if (m.type == LinkProtocol.HELLO) {
                boolean letGo = released != null && released.equals(ip(from))
                        && now < releasedUntilMs;
                if (letGo || !free(null, from, now, false)) {
                    send(LinkProtocol.busy(tvName), from);
                    return;
                }
                send(LinkProtocol.welcome(tvName), from);
                if (owner == null || !from.equals(owner.address)) {
                    take(new Owner(null, null, m.name, from, now));
                    took = true;
                } else {
                    owner.heardMs = now;
                    send(LinkProtocol.ping(time.wall(), wishes), from);
                }
            } else if (owner == null || owner.session != null || !from.equals(owner.address)) {
                return; // only the phone that said HELLO, and never for one with a key
            }
        }
        if (took) announce();
        else if (m.type == LinkProtocol.HELLO) heard();
        else fromOwner(m);
    }

    private void heard() {
        synchronized (this) {
            if (owner == null) return;
            owner.heardMs = time.steady();
        }
        setState("connected");
    }

    /** One of version 1's packets from the phone that is the camera. */
    private void fromOwner(LinkProtocol.Message m) {
        PoseFrame out = null;
        long wall = time.wall();
        boolean bye = false;
        synchronized (this) {
            if (owner == null) return;
            owner.heardMs = time.steady();
            watchClock(wall);
            if (m.type == LinkProtocol.PONG) {
                clock.add(m.t0, m.t1, wall);
            } else if (m.type == LinkProtocol.POSE) {
                long s = m.pose.seq;
                // Older than the last one (UDP may reorder); a big step back is a restart.
                if (s <= lastPhoneSeq && lastPhoneSeq - s < 1000) return;
                lastPhoneSeq = s;
                out = new PoseFrame(seq++, clock.toLocal(m.pose.captureEpochMs, wall),
                        m.pose.inferenceMs, m.pose.width, m.pose.height,
                        m.pose.bodies, m.pose.world, m.pose.bats, m.pose.appearances);
            } else if (m.type == LinkProtocol.BYE) {
                owner = null;
                phoneName = "";
                bye = true;
            }
        }
        setState(bye ? "waiting" : "connected");
        if (m.type == LinkProtocol.STATUS) listener.onPhoneStatus(m.code, m.text);
        if (m.health != null) listener.onPhoneHealth(m.health);
        if (out != null) {
            poses.add(1, time.steady());
            listener.onPhonePose(out);
        }
    }

    /** This TV's clock was set: what was measured against the phone's before says nothing now. */
    private void watchClock(long wall) {
        long gap = wall - time.steady();
        if (clockGapMs != Long.MIN_VALUE && Math.abs(gap - clockGapMs) > CLOCK_JUMP_MS) {
            clock.reset();
        }
        clockGapMs = gap;
    }

    int posesPerSecond() {
        return poses.perSecond(time.steady());
    }

    private synchronized void ping() {
        Owner o = owner;
        if (o != null) send(wrap(o, LinkProtocol.ping(time.wall(), wishes)), o.address);
    }

    /** Twice a second. Package-private for tests. */
    void tick() {
        boolean lost;
        synchronized (this) {
            long now = time.steady();
            handshakes.removeIf(h -> now - h.atMs > HANDSHAKE_MS);
            if (owner == null) return;
            watchClock(time.wall());
            ping();
            lost = connected() && now - owner.heardMs > LOST_AFTER_MS;
        }
        if (lost) setState("lost");
    }
}
