package com.astratechno.motionplay;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.SocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Phones and TVs on a pretended Wi-Fi, with a pretended clock: who becomes the camera, who does
 * not, and what somebody on the same Wi-Fi can do about it.
 */
public class LinkTest {
    static final class Time implements LinkTime {
        long steady = 1_000_000;
        long wall = 1_766_500_000_000L;

        @Override
        public long wall() {
            return wall;
        }

        @Override
        public long steady() {
            return steady;
        }

        /** Both clocks at this number, as the older tests have it. */
        void at(long ms) {
            steady = wall = ms;
        }
    }

    static final class Memory implements Pairings.Store {
        String text;

        @Override
        public String read() {
            return text;
        }

        @Override
        public void write(String t) {
            text = t;
        }
    }

    private static final class Packet {
        final byte[] data;
        final InetSocketAddress from;
        final InetSocketAddress to;

        Packet(byte[] data, InetSocketAddress from, InetSocketAddress to) {
            this.data = data;
            this.from = from;
            this.to = to;
        }
    }

    private static InetSocketAddress at(String ip, int port) {
        return new InetSocketAddress(ip, port);
    }

    /** The Wi-Fi: packets arrive when deliver() is called. */
    private final class Air {
        final List<Packet> waiting = new ArrayList<>();
        final List<Packet> heard = new ArrayList<>();
        final List<Tv> tvs = new ArrayList<>();
        final List<Phone> phones = new ArrayList<>();

        void deliver() {
            while (!waiting.isEmpty()) {
                Packet p = waiting.remove(0);
                heard.add(p);
                boolean all = p.to.getAddress().getHostAddress().equals("192.168.1.255");
                for (Tv tv : new ArrayList<>(tvs)) {
                    if (tv.on && (all || p.to.equals(tv.address))) {
                        tv.host.packet(p.data, p.data.length, p.from);
                    }
                }
                for (Phone ph : new ArrayList<>(phones)) {
                    if (ph.on && p.to.equals(ph.address)) {
                        ph.sender.packet(p.data, p.data.length, p.from);
                    }
                }
            }
        }
    }

    private final Time time = new Time();
    private final Air air = new Air();

    private final class Tv implements PhoneCameraHost.Listener {
        final Memory memory;
        InetSocketAddress address;
        boolean on = true;
        PhoneCameraHost host;
        final List<PoseFrame> poses = new ArrayList<>();
        final List<String> owners = new ArrayList<>();
        String status;

        Tv(String ip, boolean versionOne, Memory memory) {
            this.memory = memory;
            address = at(ip, LinkProtocol.PORT);
            host = new PhoneCameraHost("Box", new LinkPage.App("MotionPlay", "pkg", ""),
                    new Pairings(memory), versionOne, this, time) {
                @Override
                void send(byte[] data, SocketAddress to) {
                    air.waiting.add(new Packet(data, address, (InetSocketAddress) to));
                }

                @Override
                int udpPort() {
                    return LinkProtocol.PORT;
                }
            };
            air.tvs.add(this);
        }

        @Override
        public void onPhonePose(PoseFrame frame) {
            poses.add(frame);
        }

        @Override
        public void onLinkChanged(String state) {
            owners.add(state + ":" + host.phoneName());
        }

        @Override
        public void onPhoneStatus(String code, String message) {
            status = code;
        }

        @Override
        public void onPhoneHealth(DeviceHealth.Reading r) {
        }
    }

    private final class Phone implements TvCameraSender.Listener {
        InetSocketAddress address;
        boolean on = true;
        final TvCameraSender sender;
        List<TvCameraSender.Tv> tvs = new ArrayList<>();
        int wishes;
        long wallAhead;
        private long seq;

        Phone(String ip, String name, boolean versionOne, Memory memory) {
            address = at(ip, 40000);
            LinkTime own = new LinkTime() {
                @Override
                public long wall() {
                    return time.wall + wallAhead;
                }

                @Override
                public long steady() {
                    return time.steady;
                }
            };
            sender = new TvCameraSender(name, new Pairings(memory), versionOne, this, own) {
                @Override
                void send(byte[] data, SocketAddress to) {
                    if (data != null) {
                        air.waiting.add(new Packet(data, address, (InetSocketAddress) to));
                    }
                }

                @Override
                List<InetAddress> broadcastAddresses() {
                    return Collections.singletonList(at("192.168.1.255", 1).getAddress());
                }
            };
            air.phones.add(this);
        }

        void scan(Tv tv) {
            sender.connect(tv.address.getAddress().getHostAddress(), tv.address.getPort(),
                    tv.host.secret());
        }

        PoseFrame pose() {
            return new PoseFrame(++seq, time.wall + wallAhead, 20, 640, 480, new float[0][], null);
        }

        String state() {
            return sender.state();
        }

        @Override
        public void onTvsFound(List<TvCameraSender.Tv> list) {
            tvs = list;
        }

        @Override
        public void onSenderState(String state, String tvName) {
        }

        @Override
        public void onWishes(int w) {
            wishes = w;
        }

        @Override
        public DeviceHealth.Reading health() {
            return new DeviceHealth.Reading(30, 20, false, 0, false);
        }
    }

    /** Time goes by: everybody ticks twice a second, and every connected phone sends a pose. */
    private void run(long ms) {
        for (long t = 0; t < ms; t += 500) {
            time.steady += 500;
            time.wall += 500;
            for (Phone p : air.phones) {
                if (!p.on) continue;
                p.sender.tick();
                p.sender.sendPose(p.pose());
            }
            air.deliver();
            for (Tv tv : air.tvs) if (tv.on) tv.host.tick();
            air.deliver();
        }
    }

    private Tv tv(String ip) {
        return new Tv(ip, false, new Memory());
    }

    private Phone phone(String ip, String name) {
        return new Phone(ip, name, false, new Memory());
    }

    // ---------------------------------------------------------------- the building blocks

    private static byte[] hex(String s) {
        byte[] out = new byte[s.length() / 2];
        for (int i = 0; i < out.length; i++) {
            out[i] = (byte) Integer.parseInt(s.substring(2 * i, 2 * i + 2), 16);
        }
        return out;
    }

    @Test
    public void keysAreMadeAsThePublishedExamplesSay() {
        // RFC 5869, test case 1.
        assertArrayEquals(hex("3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf"
                        + "34007208d5b887185865"),
                LinkCrypto.hkdf(hex("0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b0b"),
                        hex("000102030405060708090a0b0c"), hex("f0f1f2f3f4f5f6f7f8f9"), 42));
        // RFC 4231, test case 2.
        assertArrayEquals(hex("5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"),
                LinkCrypto.hmac(LinkCrypto.ascii("Jefe"),
                        LinkCrypto.ascii("what do ya want "), LinkCrypto.ascii("for nothing?")));
    }

    private static LinkSession[] pair() {
        byte[] key = LinkCrypto.random(32);
        byte[] tv = LinkCrypto.random(8);
        byte[] phone = LinkCrypto.random(8);
        byte[] a = LinkCrypto.random(16);
        byte[] b = LinkCrypto.random(16);
        return new LinkSession[] {LinkSession.make(true, -5, key, tv, phone, a, b),
                LinkSession.make(false, -5, key, tv, phone, a, b)};
    }

    @Test
    public void sealedPacketsAreReadOnceOnlyAndOnlyWhole() {
        LinkSession[] s = pair();
        byte[] one = s[1].seal(LinkProtocol.pong(1, 2));
        byte[] two = s[1].seal(LinkProtocol.pong(3, 4));
        assertArrayEquals("the second overtook the first", LinkProtocol.pong(3, 4),
                s[0].open(two, two.length));
        assertArrayEquals(LinkProtocol.pong(1, 2), s[0].open(one, one.length));
        assertNull("again", s[0].open(one, one.length));
        assertNull("again", s[0].open(two, two.length));
        assertNull("its own packet sent back", s[1].open(one, one.length));
        byte[] three = s[1].seal(LinkProtocol.pong(5, 6));
        for (int i = 0; i < three.length; i++) {
            byte[] changed = three.clone();
            changed[i] ^= 1;
            assertNull("bit in byte " + i, s[0].open(changed, changed.length));
        }
        assertNull("cut short", s[0].open(three, three.length - 1));
        assertNotNull("the real one is still taken", s[0].open(three, three.length));
        byte[] old = s[1].seal(LinkProtocol.bye());
        for (int i = 0; i < 70; i++) {
            byte[] p = s[1].seal(LinkProtocol.bye());
            assertNotNull(s[0].open(p, p.length));
        }
        assertNull("far behind", s[0].open(old, old.length));
    }

    @Test
    public void twoBodiesWithEverythingFitOneWifiPacketAndCannotBeRead() {
        float[] body = new float[PoseJson.POINTS * 4];
        float[][] two = {body, body};
        float[][] colours = {new float[TorsoAppearance.VALUES], new float[TorsoAppearance.VALUES]};
        byte[] open = LinkProtocol.pose(new PoseFrame(1, 5, 1, 640, 480, two, two,
                new float[2][BatFinder.VALUES], colours));
        byte[] packet = pair()[1].seal(open);
        assertEquals(open.length + LinkSession.EXTRA, packet.length);
        assertTrue("" + packet.length, packet.length <= 1300);
        // 1.1 kB of zeros inside, nothing of them to be seen outside.
        int zeros = 0;
        for (int i = LinkSession.HEAD; i < packet.length; i++) if (packet[i] == 0) zeros++;
        assertTrue("zeros " + zeros, zeros < 40);
    }

    @Test
    public void handshakePacketsAreProvenByTheKeyAndNothingElse() {
        byte[] key = LinkCrypto.random(32);
        byte[] id = LinkCrypto.random(8);
        byte[] n = LinkCrypto.random(16);
        byte[] hello = LinkV2.hello(key, id, n, "Galaxy டிவி");
        LinkV2.Message m = LinkV2.decode(hello, hello.length);
        assertEquals("Galaxy டிவி", m.name);
        assertArrayEquals(id, m.id);
        assertTrue(m.proven(key));
        assertFalse(m.proven(LinkCrypto.random(32)));
        for (int i = 4; i < hello.length; i++) {
            byte[] bad = hello.clone();
            bad[i] ^= 0x10;
            LinkV2.Message b = LinkV2.decode(bad, bad.length);
            assertTrue("byte " + i, b == null || !b.proven(key));
        }
        byte[] other = hello.clone();
        other[3] = LinkV2.BUSY;
        assertFalse("one kind for another", LinkV2.decode(other, other.length).proven(key));
        for (int len = 0; len < hello.length; len++) {
            LinkV2.Message b = LinkV2.decode(hello, len);
            assertTrue("cut at " + len, b == null);
        }
        assertFalse("nothing signed", LinkV2.decode(LinkV2.refused(id, n), 28).proven(key));
    }

    @Test
    public void pairingsAreKeptInOrderAndRubbishIsLeftOut() {
        Memory mem = new Memory();
        Pairings p = new Pairings(mem);
        byte[] self = p.self();
        for (int i = 0; i < Pairings.MOST + 2; i++) {
            byte[] id = new byte[8];
            id[0] = (byte) i;
            p.keep(new Pairings.Peer(id, LinkCrypto.random(32), "192.168.1." + i, 47821, "Box " + i));
        }
        Pairings again = new Pairings(mem);
        assertArrayEquals("the same device", self, again.self());
        assertEquals("Box 13", again.last().name);
        assertEquals("192.168.1.13", again.last().host);
        assertNull("the oldest made room", again.find(new byte[8]));
        again.forget(again.last().id);
        assertEquals("Box 12", new Pairings(mem).last().name);
        mem.text = "self x\npeer a b c d e\npeer\n\nfoo";
        Pairings fresh = new Pairings(mem);
        assertTrue(fresh.isEmpty());
        assertEquals(8, fresh.self().length);
    }

    // ---------------------------------------------------------------- pairing

    @Test
    public void scanningTheCodeConnectsAndThePosesArrive() {
        Tv tv = tv("192.168.1.10");
        Phone p = phone("192.168.1.50", "Galaxy");
        p.wallAhead = 300_000;
        p.sender.tick();
        p.scan(tv);
        run(1500);
        assertEquals("connected", p.state());
        assertEquals("connected:Galaxy", tv.owners.get(0));
        assertFalse(tv.poses.isEmpty());
        assertEquals("the phone's clock is five minutes ahead", time.wall,
                tv.poses.get(tv.poses.size() - 1).captureEpochMs, 20);
        p.sender.sendStatus("no_camera", "x");
        air.deliver();
        assertEquals("no_camera", tv.status);
    }

    @Test
    public void nothingAfterTheHandshakeGoesInTheOpen() {
        Tv tv = tv("192.168.1.10");
        Phone p = phone("192.168.1.50", "Galaxy");
        String secret = tv.host.secret();
        p.scan(tv);
        run(3000);
        byte[] raw = LinkCrypto.bytes(secret, 16);
        for (Packet x : air.heard) {
            assertEquals("version", 2, x.data[2]);
            assertFalse("the secret itself", contains(x.data, raw));
            assertFalse(contains(x.data, secret.getBytes(StandardCharsets.US_ASCII)));
        }
    }

    private static boolean contains(byte[] data, byte[] part) {
        for (int i = 0; i + part.length <= data.length; i++) {
            int k = 0;
            while (k < part.length && data[i + k] == part[k]) k++;
            if (k == part.length) return true;
        }
        return false;
    }

    @Test
    public void aWrongSecretGetsNothing() {
        Tv tv = tv("192.168.1.10");
        Phone p = phone("192.168.1.50", "Stranger");
        p.sender.connect("192.168.1.10", LinkProtocol.PORT,
                LinkCrypto.text(LinkCrypto.random(16)));
        run(8000);
        assertEquals("scan", p.state());
        assertTrue(tv.owners.isEmpty());
        assertTrue(tv.poses.isEmpty());
    }

    @Test
    public void theCodeWorksForOnePhoneOnly() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        Phone b = phone("192.168.1.51", "B");
        String code = tv.host.secret();
        a.scan(tv);
        run(1000);
        assertNotEquals("a new one for the next phone", code, tv.host.secret());
        a.on = false; // gone for good
        run(20_000);
        b.sender.connect("192.168.1.10", LinkProtocol.PORT, code);
        run(2000);
        assertEquals("a photo of the old code", "scan", b.state());
        b.scan(tv);
        run(2000);
        assertEquals("connected", b.state());
    }

    // ---------------------------------------------------------------- two phones

    @Test
    public void aSecondPhoneIsToldBusyAndTheFirstPlaysOn() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        Phone b = phone("192.168.1.51", "B");
        a.scan(tv);
        run(1000);
        b.scan(tv);
        run(16_000);
        assertEquals("busy", b.state());
        assertEquals("Box", b.sender.tvName());
        assertEquals("connected", a.state());
        assertEquals("one owner all the time", Collections.singletonList("connected:A"), tv.owners);
    }

    @Test
    public void twoOlderPhonesDoNotStealTheTvFromEachOther() {
        Tv tv = new Tv("192.168.1.10", true, new Memory());
        Phone a = new Phone("192.168.1.50", "A", true, new Memory());
        Phone b = new Phone("192.168.1.51", "B", true, new Memory());
        a.sender.connect("192.168.1.10", LinkProtocol.PORT, null);
        run(3000);
        b.sender.connect("192.168.1.10", LinkProtocol.PORT, null);
        run(16_000);
        assertEquals(Collections.singletonList("connected:A"), tv.owners);
        assertEquals("connected", a.state());
        assertEquals("busy", b.state());
    }

    @Test
    public void aSilentPhoneKeepsItsPlaceForAMomentButNotFromAFreshScan() {
        Tv tv = tv("192.168.1.10");
        Memory bMemory = new Memory();
        Phone b = new Phone("192.168.1.51", "B", false, bMemory);
        b.scan(tv);
        run(1000);
        assertTrue(tv.host.release());
        b.on = false;
        air.phones.remove(b);

        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(1000);
        a.on = false;
        run(4000);
        assertEquals("lost:A", tv.owners.get(tv.owners.size() - 1));
        Phone c = phone("192.168.1.52", "C");
        c.scan(tv);
        run(1000);
        assertEquals("somebody stands at the TV and scanned", "connected", c.state());
        a.on = true;
        run(4000);
        assertEquals("busy", a.state());
        assertEquals("C", tv.host.phoneName());
    }

    @Test
    public void theOperatorLetsAPhoneGoAndItStaysAway() {
        for (boolean goodbyeArrives : new boolean[] {true, false}) {
            air.tvs.clear();
            air.phones.clear();
            Tv tv = tv("192.168.1.10");
            Phone a = phone("192.168.1.50", "A");
            a.scan(tv);
            run(1000);
            assertTrue(tv.host.release());
            assertEquals("waiting", tv.host.state());
            if (!goodbyeArrives) air.waiting.clear();
            run(20_000);
            assertEquals(goodbyeArrives ? "released" : "scan", a.state());
            assertEquals("waiting", tv.host.state());
            assertFalse("nobody to let go", tv.host.release());
            a.scan(tv);
            run(1500);
            assertEquals("connected", a.state());
        }
    }

    @Test
    public void anOlderPhoneThatWasLetGoIsNotTakenAgainAtOnce() {
        Tv tv = new Tv("192.168.1.10", true, new Memory());
        InetSocketAddress old = at("192.168.1.60", 40000);
        byte[] hello = LinkProtocol.hello("Old");
        tv.host.packet(hello, hello.length, old);
        assertEquals("connected", tv.host.state());
        assertTrue(tv.host.release());
        tv.host.packet(hello, hello.length, old);
        assertEquals("waiting", tv.host.state());
        time.steady += PhoneCameraHost.RELEASED_FOR_MS + 1;
        tv.host.packet(hello, hello.length, old);
        assertEquals("connected", tv.host.state());
    }

    @Test
    public void aSealedGoodbyeOfTheTvEndsThePairingOnThePhone() {
        LinkSession[] s = pair();
        byte[] p = s[0].seal(LinkProtocol.bye(true));
        byte[] plain = s[1].open(p, p.length);
        assertTrue(LinkProtocol.decode(plain, plain.length).released);
        assertFalse(LinkProtocol.decode(LinkProtocol.bye(), 4).released);
    }

    // ---------------------------------------------------------------- somebody on the same Wi-Fi

    @Test
    public void recordedAndForgedPacketsChangeNothing() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(2000);
        List<Packet> recorded = new ArrayList<>(air.heard);
        int before = tv.poses.size();
        InetSocketAddress thief = at("192.168.1.66", 50000);
        for (Packet p : recorded) {
            if (!p.to.equals(tv.address)) continue;
            tv.host.packet(p.data, p.data.length, thief); // from elsewhere
            tv.host.packet(p.data, p.data.length, a.address); // and with the phone's address
        }
        byte[] bye = LinkProtocol.bye();
        tv.host.packet(bye, bye.length, a.address);
        byte[] hello = LinkProtocol.hello("Thief");
        tv.host.packet(hello, hello.length, thief);
        a.sender.packet(bye, bye.length, tv.address);
        air.waiting.clear();
        assertEquals(before, tv.poses.size());
        assertEquals("connected", tv.host.state());
        assertEquals("A", tv.host.phoneName());
        assertEquals("connected", a.state());
        run(1500);
        assertTrue("the real phone plays on", tv.poses.size() > before);
        assertEquals(Collections.singletonList("connected:A"), tv.owners);
    }

    @Test
    public void aRecordedHelloAloneTakesNoTvThatIsFree() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(1000);
        List<Packet> recorded = new ArrayList<>(air.heard);
        a.on = false;
        run(20_000);
        tv.owners.clear();
        for (Packet p : recorded) {
            if (p.to.equals(tv.address)) tv.host.packet(p.data, p.data.length, at("192.168.1.66", 5));
        }
        assertTrue("nobody took it: " + tv.owners, tv.owners.isEmpty());
    }

    @Test
    public void aTvThatOnlySaysItIsTheRightOneLearnsNothing() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(1000);
        tv.on = false;
        // A false TV with the same id answers from another address.
        Memory copy = new Memory();
        copy.text = tv.memory.text.split("\n")[0] + "\n";
        Tv fake = new Tv("192.168.1.66", false, copy);
        run(10_000);
        assertNotEquals("connected", a.state());
        assertTrue(fake.poses.isEmpty());
        fake.on = false;
        tv.on = true;
        run(8000);
        assertEquals("connected", a.state());
    }

    // ---------------------------------------------------------------- coming back

    @Test
    public void aTvThatWasSwitchedOffIsFoundAgainAlsoAtAnotherAddress() {
        Memory memory = new Memory();
        Tv tv = new Tv("192.168.1.10", false, memory);
        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(1000);
        tv.on = false;
        air.tvs.clear();
        run(5000);
        assertEquals("lost", a.state());
        // The one next to it has the same name, and is not it.
        Tv other = tv("192.168.1.30");
        Tv back = new Tv("192.168.1.20", false, memory);
        run(4000);
        assertEquals("connected", a.state());
        assertEquals("connected:A", back.owners.get(0));
        assertTrue(other.owners.isEmpty());
    }

    @Test
    public void aPhoneThatWasClosedComesBackWithoutScanning() {
        Tv tv = tv("192.168.1.10");
        Memory memory = new Memory();
        Phone a = new Phone("192.168.1.50", "A", false, memory);
        a.scan(tv);
        run(1000);
        air.phones.clear();
        run(500);
        Phone again = new Phone("192.168.1.50", "A", false, memory);
        again.sender.resume();
        run(1000);
        assertEquals("its own place, at once", "connected", again.state());
        air.phones.clear();
        Phone third = new Phone("192.168.1.77", "A", false, memory);
        run(3000);
        assertEquals("by looking, too", "connected", third.state());
    }

    @Test
    public void aPhoneWithANewAddressPlaysOn() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(1000);
        a.address = at("192.168.1.88", 40001);
        int before = tv.poses.size();
        run(2000);
        assertEquals("connected", a.state());
        assertTrue(tv.poses.size() >= before + 3);
        assertEquals(1, tv.owners.size());
    }

    @Test
    public void aStaleAddressInTheCodeIsLookedForAgain() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(1000);
        a.sender.connect("192.168.1.99", LinkProtocol.PORT, null);
        run(3000);
        assertEquals("nobody is there", "connecting", a.state());
        a.sender.resume();
        run(1000);
        assertEquals("connected", a.state());
    }

    // ---------------------------------------------------------------- several TVs

    @Test
    public void withSeveralTvsThePersonChooses() {
        Tv one = new Tv("192.168.1.10", true, new Memory());
        Tv two = new Tv("192.168.1.11", true, new Memory());
        Phone a = new Phone("192.168.1.50", "A", true, new Memory());
        run(5000);
        assertEquals("searching", a.state());
        assertEquals(2, a.tvs.size());
        a.sender.connect(a.tvs.get(1));
        run(1500);
        assertEquals("connected", a.state());
        assertTrue(one.owners.isEmpty());
        assertEquals("connected:A", two.owners.get(0));
    }

    @Test
    public void aSingleOpenTvIsTakenAfterAMomentAndACommercialOneNever() {
        Tv open = new Tv("192.168.1.10", true, new Memory());
        Phone a = new Phone("192.168.1.50", "A", true, new Memory());
        run(1000);
        assertEquals("others may still answer", "searching", a.state());
        run(3000);
        assertEquals("connected", a.state());
        open.on = false;
        air.tvs.clear();
        Tv strict = tv("192.168.1.20");
        Phone b = new Phone("192.168.1.51", "B", true, new Memory());
        run(5000);
        assertEquals("searching", b.state());
        b.sender.connect(b.tvs.get(0));
        run(5000);
        assertEquals("scan", b.state());
        assertTrue(strict.owners.isEmpty());
    }

    @Test
    public void aCommercialTvTakesNoOlderPhone() {
        Tv strict = tv("192.168.1.20");
        InetSocketAddress old = at("192.168.1.60", 40000);
        for (byte[] p : new byte[][] {LinkProtocol.find(), LinkProtocol.hello("Old"),
                LinkProtocol.pose(new PoseFrame(1, 1, 1, 640, 480, new float[0][], null))}) {
            strict.host.packet(p, p.length, old);
        }
        assertTrue("not even an answer", air.waiting.isEmpty());
        assertTrue(strict.owners.isEmpty());
    }

    @Test
    public void newAppsPreferTheKeyAndOldOnesStillWork() {
        Tv tv = new Tv("192.168.1.10", true, new Memory());
        Phone a = new Phone("192.168.1.50", "A", true, new Memory());
        a.scan(tv);
        run(1500);
        assertEquals("connected", a.state());
        for (Packet p : air.heard) {
            if (p.from.equals(a.address) && p.to.equals(tv.address)) assertEquals(2, p.data[2]);
        }
        // An older TV: its code has no secret, and it knows nothing of version 2.
        Tv older = new Tv("192.168.1.11", true, new Memory()) ;
        PhoneCameraHost host = older.host;
        air.tvs.remove(older);
        Phone b = new Phone("192.168.1.51", "B", true, new Memory());
        b.sender.connect("192.168.1.11", LinkProtocol.PORT, null);
        for (int i = 0; i < 6; i++) {
            time.steady += 500;
            time.wall += 500;
            b.sender.tick();
            List<Packet> now = new ArrayList<>(air.waiting);
            air.waiting.clear();
            for (Packet p : now) {
                if (p.to.equals(older.address) && p.data[2] == 1) {
                    host.packet(p.data, p.data.length, p.from);
                }
            }
            air.deliver();
        }
        assertEquals("connected", b.state());
    }

    // ---------------------------------------------------------------- clocks and wishes

    @Test
    public void aClockThatJumpsNeitherLosesThePhoneNorMovesTheMoves() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        a.scan(tv);
        run(3000);
        for (long jump : new long[] {86_400_000L, -3_600_000L, 1500}) {
            time.wall += jump; // the TV box gets the time from the internet
            a.wallAhead -= jump; // the phone's stays as it was
            run(1000);
            assertEquals(Collections.singletonList("connected:A"), tv.owners);
            PoseFrame last = tv.poses.get(tv.poses.size() - 1);
            assertEquals("after " + jump, time.wall, last.captureEpochMs, 20);
        }
        a.on = false;
        time.wall -= 10_000_000;
        run(3500);
        assertEquals("still noticed when it goes", "lost", tv.host.state());
    }

    @Test
    public void aPhoneClockThatJumpsIsMeasuredAnew() {
        ClockSync c = new ClockSync();
        c.add(1000, 1002, 1004);
        assertEquals(0, c.offsetMs());
        c.add(2000, 2000 + 60_000 + 20, 2040); // a slower trip, but it can't be the same clock
        assertEquals(60_000, c.offsetMs());
    }

    @Test
    public void thePhoneRestsWhileNoGameIsOn() {
        Tv tv = tv("192.168.1.10");
        Phone a = phone("192.168.1.50", "A");
        tv.host.wantRest(true);
        a.scan(tv);
        run(1000);
        assertEquals(LinkProtocol.WISH_REST, a.wishes);
        tv.host.wantRest(false);
        tv.host.wantBat(true);
        run(1000);
        assertEquals(LinkProtocol.WISH_BAT, a.wishes);
    }
}
