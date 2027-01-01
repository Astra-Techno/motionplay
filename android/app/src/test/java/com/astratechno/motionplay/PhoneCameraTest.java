package com.astratechno.motionplay;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayInputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class PhoneCameraTest {
    private static float[] body(float seed) {
        float[] f = new float[PoseJson.POINTS * 4];
        for (int i = 0; i < f.length; i++) f[i] = seed + (i % 7) * 0.1234f - 0.3f;
        return f;
    }

    private static LinkProtocol.Message roundTrip(byte[] packet) {
        byte[] buf = Arrays.copyOf(packet, LinkProtocol.MAX_PACKET);
        return LinkProtocol.decode(buf, packet.length);
    }

    @Test
    public void poseSurvivesTheTripWithinInt16Precision() {
        PoseFrame f = new PoseFrame(41, 1_766_500_000_123L, 23.46, 640, 480,
                new float[][] {body(0.5f), body(0.2f)}, new float[][] {body(0.1f), body(-0.1f)});
        byte[] packet = LinkProtocol.pose(f);
        assertTrue("fits one Wi-Fi packet: " + packet.length, packet.length <= 1200);
        LinkProtocol.Message m = roundTrip(packet);
        assertNotNull(m);
        assertEquals(LinkProtocol.POSE, m.type);
        PoseFrame g = m.pose;
        assertEquals(41, g.seq);
        assertEquals(1_766_500_000_123L, g.captureEpochMs);
        assertEquals(23.5, g.inferenceMs, 1e-9);
        assertEquals(640, g.width);
        assertEquals(480, g.height);
        assertEquals(2, g.bodies.length);
        assertNotNull(g.world);
        for (int b = 0; b < 2; b++) {
            for (int i = 0; i < PoseJson.POINTS * 4; i++) {
                assertEquals(f.bodies[b][i], g.bodies[b][i], 0.00006);
                assertEquals(f.world[b][i], g.world[b][i], 0.00006);
            }
        }
    }

    @Test
    public void emptyPoseAndPoseWithoutWorldPoints() {
        LinkProtocol.Message none = roundTrip(LinkProtocol.pose(
                new PoseFrame(1, 5, 1, 320, 240, new float[0][], new float[0][])));
        assertNotNull(none);
        assertEquals(0, none.pose.bodies.length);
        LinkProtocol.Message noWorld = roundTrip(LinkProtocol.pose(
                new PoseFrame(2, 5, 1, 320, 240, new float[][] {body(0)}, null)));
        assertNotNull(noWorld);
        assertNull(noWorld.pose.world);
    }

    @Test
    public void theBatTravelsAtTheEndOfAPose() {
        float[][] bats = {{0.41f, 0.52f, 0.38f, 0.81f, 0.77f}, {0, 0, 0, 0, -1}};
        PoseFrame f = new PoseFrame(1, 5, 1, 640, 480,
                new float[][] {body(0.5f), body(0.2f)}, new float[][] {body(0.1f), body(0)}, bats);
        byte[] packet = LinkProtocol.pose(f);
        assertTrue("fits one Wi-Fi packet: " + packet.length, packet.length <= 1200);
        PoseFrame g = roundTrip(packet).pose;
        for (int b = 0; b < 2; b++) assertArrayEquals(bats[b], g.bats[b], 0.0001f);
        assertNull(roundTrip(LinkProtocol.pose(new PoseFrame(1, 5, 1, 640, 480,
                new float[][] {body(0)}, null))).pose.bats);
    }

    /** One of the two devices still has the app from before the bat. */
    @Test
    public void anOlderAppOnTheOtherSideStillWorks() {
        byte[] ping = LinkProtocol.ping(7, LinkProtocol.WISH_BAT);
        LinkProtocol.Message old = LinkProtocol.decode(ping, ping.length - 1); // as it sent it
        assertEquals(7, old.t0);
        assertEquals(0, old.wishes);
        // What an older app reads of the new packets is exactly what it always was.
        PoseFrame plain = new PoseFrame(1, 5, 1, 640, 480, new float[][] {body(0.5f)}, null);
        byte[] before = LinkProtocol.pose(plain);
        byte[] now = LinkProtocol.pose(new PoseFrame(1, 5, 1, 640, 480,
                new float[][] {body(0.5f)}, null, new float[][] {{0, 0, 0, 0, 0}}));
        assertArrayEquals(before, Arrays.copyOf(now, before.length));
    }

    @Test
    public void torsoColoursKeepTheirBodyOrderAndAreOptional() {
        float[] colour = new float[TorsoAppearance.VALUES];
        colour[3] = 1f;
        colour[8] = 0.39f;
        float[][] people = {body(0.5f), body(0.2f)};
        float[][] bats = {{0.41f, 0.52f, 0.38f, 0.81f, 0.77f}, {0, 0, 0, 0, -1}};
        byte[] before = LinkProtocol.pose(new PoseFrame(1, 5, 1, 640, 480, people, people, bats));
        byte[] after = LinkProtocol.pose(new PoseFrame(1, 5, 1, 640, 480, people, people, bats,
                new float[][] {null, colour}));
        assertTrue(after.length <= 1200);
        assertArrayEquals(before, Arrays.copyOf(after, before.length));
        assertNull(roundTrip(before).pose.appearances);
        PoseFrame result = roundTrip(after).pose;
        assertNull(result.appearances[0]);
        assertArrayEquals(colour, result.appearances[1], 1f / 255);
        assertArrayEquals(bats[0], result.bats[0], 0.0001f);
        assertNull(LinkProtocol.decode(after, after.length - 1));
    }

    @Test
    public void outOfRangePointsAreClampedNotWrapped() {
        assertEquals(Short.MAX_VALUE, LinkProtocol.toShort(9f));
        assertEquals(Short.MIN_VALUE, LinkProtocol.toShort(-9f));
        assertEquals(0, LinkProtocol.toShort(Float.NaN));
        assertEquals(5000, LinkProtocol.toShort(0.5f));
    }

    @Test
    public void controlMessagesRoundTrip() {
        LinkProtocol.Message here = roundTrip(LinkProtocol.here(47821, "Living room TV"));
        assertEquals(LinkProtocol.HERE, here.type);
        assertEquals(47821, here.port);
        assertEquals("Living room TV", here.name);
        assertEquals("Galaxy A54", roundTrip(LinkProtocol.hello("Galaxy A54")).name);
        assertEquals("டிவி", roundTrip(LinkProtocol.welcome("டிவி")).name);
        LinkProtocol.Message pong = roundTrip(LinkProtocol.pong(100, 250));
        assertEquals(100, pong.t0);
        assertEquals(250, pong.t1);
        assertEquals(7, roundTrip(LinkProtocol.ping(7, 0)).t0);
        assertEquals(0, roundTrip(LinkProtocol.ping(7, 0)).wishes);
        assertEquals(1, roundTrip(LinkProtocol.ping(7, LinkProtocol.WISH_BAT)).wishes);
        LinkProtocol.Message st = roundTrip(LinkProtocol.status("no_camera", "No camera"));
        assertEquals("no_camera", st.code);
        assertEquals("No camera", st.text);
        assertEquals(LinkProtocol.FIND, roundTrip(LinkProtocol.find()).type);
        assertEquals(LinkProtocol.BYE, roundTrip(LinkProtocol.bye()).type);
    }

    @Test
    public void longNamesAreCutOnACharacterBoundary() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 40; i++) sb.append('த');
        String name = roundTrip(LinkProtocol.hello(sb.toString())).name;
        assertTrue(name.length() > 0);
        assertTrue(name.getBytes(StandardCharsets.UTF_8).length <= LinkProtocol.MAX_NAME_BYTES);
        assertFalse(name.contains("\uFFFD"));
    }

    @Test
    public void foreignAndBrokenPacketsAreIgnored() {
        assertNull(LinkProtocol.decode(new byte[] {'X', 'P', 1, 1}, 4));
        assertNull(LinkProtocol.decode(new byte[] {'M', 'P', 2, 1}, 4));
        assertNull(LinkProtocol.decode(new byte[] {'M', 'P', 1, 99}, 4));
        byte[] pose = LinkProtocol.pose(new PoseFrame(1, 5, 1, 320, 240, new float[][] {body(0)}, null));
        assertNull("cut short", LinkProtocol.decode(pose, pose.length - 10));
        assertNull(LinkProtocol.decode(new byte[2], 2));
    }

    @Test
    public void clockOffsetUsesTheFastestRoundTrip() {
        ClockSync c = new ClockSync();
        assertFalse(c.known());
        assertEquals(5000, c.toLocal(123, 5000)); // unknown: arrival time
        // Phone clock 300 ms ahead of the TV. A slow trip (one way 90 ms, back 10 ms) misleads.
        c.add(1000, 1000 + 90 + 300, 1100);
        c.add(2000, 2000 + 4 + 300, 2008);
        assertEquals(300, c.offsetMs());
        assertEquals(8, c.bestRttMs());
        assertEquals(4700, c.toLocal(5000, 4800));
        // A capture can not lie after the arrival.
        assertEquals(4800, c.toLocal(5200, 4800));
        c.add(3000, 0, 2000); // negative round trip: ignored
        c.add(3000, 0, 9000); // too slow: ignored
        assertEquals(300, c.offsetMs());
    }

    @Test
    public void addressPickingPrefersTheHomeWifi() {
        List<String[]> c = new ArrayList<>();
        c.add(new String[] {"rmnet_data0", "10.45.3.2"});
        c.add(new String[] {"eth0", "192.168.1.40"});
        c.add(new String[] {"wlan0", "192.168.1.23"});
        c.add(new String[] {"tun0", "10.8.0.2"});
        assertEquals("192.168.1.23", LinkPage.pickAddress(c));
        c.remove(2);
        assertEquals("192.168.1.40", LinkPage.pickAddress(c));
        List<String[]> none = new ArrayList<>();
        none.add(new String[] {"wlan0", "169.254.1.1"});
        none.add(new String[] {"wlan0", "8.8.8.8"});
        assertNull(LinkPage.pickAddress(none));
    }

    @Test
    public void onlyHomeNetworkAddressesAreAccepted() {
        assertTrue(LinkPage.isPrivateIpv4("192.168.0.5"));
        assertTrue(LinkPage.isPrivateIpv4("10.0.0.1"));
        assertTrue(LinkPage.isPrivateIpv4("172.20.1.1"));
        assertFalse(LinkPage.isPrivateIpv4("172.32.1.1"));
        assertFalse(LinkPage.isPrivateIpv4("192.168.1"));
        assertFalse(LinkPage.isPrivateIpv4("192.168.1.256"));
        assertFalse(LinkPage.isPrivateIpv4("example.com"));
        assertFalse(LinkPage.isPrivateIpv4("192.168.1.2\"><script>"));
        assertFalse(LinkPage.isPrivateIpv4(null));
    }

    @Test
    public void qrPageOpensTheAppWithTheTvAddress() {
        LinkPage.App app = new LinkPage.App("MotionPlay", "com.astratechno.motionplay.debug",
                "https://example.com/motionplay.apk");
        String html = LinkPage.html("192.168.1.23", 47821, app, "Sony <TV>");
        assertTrue(html.contains("intent://link?h=192.168.1.23&amp;p=47821#Intent;scheme=motionplay;"
                + "package=com.astratechno.motionplay.debug;S.browser_fallback_url=https%3A%2F%2F"));
        assertTrue(html.contains("motionplay://link?h=192.168.1.23&amp;p=47821"));
        assertTrue(html.contains("Sony &lt;TV&gt;"));
        assertFalse(html.contains("<TV>"));
        assertTrue(html.contains("href=\"https://example.com/motionplay.apk\""));
        assertEquals("http://192.168.1.23:47821/#k=abc",
                LinkPage.pageUrl("192.168.1.23", 47821, "abc"));
    }

    @Test
    public void requestPathIsReadFromTheRequestLine() throws Exception {
        String req = "GET /?x=1 HTTP/1.1\r\nHost: 192.168.1.23:47821\r\n\r\n";
        assertEquals("/?x=1", LinkServer.readRequestPath(
                new ByteArrayInputStream(req.getBytes(StandardCharsets.US_ASCII))));
        assertNull(LinkServer.readRequestPath(new ByteArrayInputStream(
                "POST / HTTP/1.1\r\n\r\n".getBytes(StandardCharsets.US_ASCII))));
        assertNull(LinkServer.readRequestPath(new ByteArrayInputStream(new byte[0])));
    }

    /** The TV's message handling, without sockets (its answers are dropped). */
    private static final class Recorder implements PhoneCameraHost.Listener {
        final List<PoseFrame> poses = new ArrayList<>();
        final List<String> states = new ArrayList<>();
        String status;
        DeviceHealth.Reading health;

        @Override
        public void onPhonePose(PoseFrame frame) {
            poses.add(frame);
        }

        @Override
        public void onLinkChanged(String state) {
            states.add(state);
        }

        @Override
        public void onPhoneStatus(String code, String message) {
            status = code + ":" + message;
        }

        @Override
        public void onPhoneHealth(DeviceHealth.Reading r) {
            health = r;
        }
    }

    private static LinkProtocol.Message msg(byte[] packet) {
        return roundTrip(packet);
    }

    @Test
    public void tvTakesPosesOnlyFromThePhoneThatSaidHello() {
        Recorder r = new Recorder();
        LinkTest.Time time = new LinkTest.Time();
        PhoneCameraHost host = new PhoneCameraHost("TV", new LinkPage.App("MotionPlay", "pkg", ""),
                new Pairings(new LinkTest.Memory()), true, r, time);
        InetSocketAddress phone = new InetSocketAddress("192.168.1.50", 40000);
        InetSocketAddress other = new InetSocketAddress("192.168.1.51", 40000);
        PoseFrame f = new PoseFrame(5, 10_300, 20, 640, 480, new float[][] {body(0.5f)}, null);

        time.at(10_000);
        host.open(msg(LinkProtocol.pose(f)), phone);
        assertTrue("no HELLO yet", r.poses.isEmpty());

        time.at(10_000);
        host.open(msg(LinkProtocol.hello("Phone")), phone);
        assertEquals(Arrays.asList("connected"), r.states);
        assertEquals("Phone", host.phoneName());
        assertTrue(host.connected());

        // Phone clock 300 ms ahead; one fast round trip lines them up.
        time.at(10_004);
        host.open(msg(LinkProtocol.pong(10_000, 10_302)), phone);
        assertNull("an older phone", r.health);
        time.at(10_014);
        host.open(msg(LinkProtocol.pong(10_010, 10_312,
                new DeviceHealth.Reading(12, 90, true, 0, false))), phone);
        assertEquals(12, r.health.cameraFps);
        time.at(10_040);
        host.open(msg(LinkProtocol.pose(f)), phone);
        assertEquals(1, r.poses.size());
        PoseFrame got = r.poses.get(0);
        assertEquals(10_000, got.captureEpochMs);
        assertEquals(PhoneCameraHost.SEQ_BASE, got.seq);
        assertEquals(0.2f, got.bodies[0][0], 0.0001f);
        assertNull(got.bats);

        // Late (reordered) and foreign poses are dropped.
        time.at(10_050);
        host.open(msg(LinkProtocol.pose(new PoseFrame(4, 10_200, 20, 640, 480,
                new float[0][], null))), phone);
        time.at(10_060);
        host.open(msg(LinkProtocol.pose(new PoseFrame(6, 10_400, 20, 640, 480,
                new float[0][], null))), other);
        assertEquals(1, r.poses.size());
        time.at(10_120);
        host.open(msg(LinkProtocol.pose(new PoseFrame(6, 10_400, 20, 640, 480,
                new float[0][], null))), phone);
        assertEquals(2, r.poses.size());
        assertEquals(PhoneCameraHost.SEQ_BASE + 1, r.poses.get(1).seq);

        time.at(10_200);
        host.open(msg(LinkProtocol.status("permission_denied", "Allow the camera")), phone);
        assertEquals("permission_denied:Allow the camera", r.status);

        time.at(10_300);
        host.open(msg(LinkProtocol.bye()), phone);
        assertFalse(host.connected());
        assertEquals(Arrays.asList("connected", "waiting"), r.states);
    }

    @Test
    public void tvLinkMessageForThePage() {
        assertEquals("{\"t\":\"link\",\"state\":\"waiting\",\"url\":\"http://192.168.1.23:47821/\","
                        + "\"address\":\"192.168.1.23\",\"tv\":\"TV\"}",
                PoseJson.link("waiting", "http://192.168.1.23:47821/", "192.168.1.23", "TV", "", null));
        assertArrayEquals(new byte[] {'M', 'P', 1, LinkProtocol.FIND}, LinkProtocol.find());
    }
}
