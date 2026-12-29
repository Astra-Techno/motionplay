package com.astratechno.motionplay;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class DeviceHealthTest {
    @Test
    public void countsThePicturesOfTheCameraItself() {
        DeviceHealth h = new DeviceHealth();
        for (int i = 0; i < 60; i++) h.picture(1000 + i * 66);
        DeviceHealth.Reading r = h.read(40, 1000 + 59 * 66);
        assertEquals(16, r.cameraFps);
        assertEquals(40, r.modelMs, 0);
        h.restart();
        assertEquals(0, h.read(40, 5000).cameraFps);
    }

    @Test
    public void aRoomIsDarkOnlyWhenItStaysDark() {
        DeviceHealth h = new DeviceHealth();
        for (int i = 0; i < 5; i++) h.brightness(100);
        h.brightness(5); // a hand over the lens
        assertFalse(h.read(1, 0).dark);
        for (int i = 0; i < 8; i++) h.brightness(20);
        assertTrue(h.read(1, 0).dark);
        for (int i = 0; i < 20; i++) h.brightness(52); // a little better: no flicker of the hint
        assertTrue(h.read(1, 0).dark);
        for (int i = 0; i < 8; i++) h.brightness(90);
        assertFalse(h.read(1, 0).dark);
    }

    @Test
    public void onlyAHotDeviceSlowsDown() {
        DeviceHealth h = new DeviceHealth();
        for (int warm = 0; warm < DeviceHealth.HOT; warm++) {
            h.thermal(warm);
            assertEquals(0, h.leastGapMs());
        }
        h.thermal(DeviceHealth.HOT);
        assertEquals(50, h.leastGapMs());
        h.thermal(DeviceHealth.VERY_HOT);
        assertEquals(66, h.leastGapMs());
    }

    @Test
    public void thePhoneTellsTheTvHowItIsDoing() {
        byte[] p = LinkProtocol.pong(7, 9, new DeviceHealth.Reading(24, 38.4, true, 3, true));
        LinkProtocol.Message m = LinkProtocol.decode(p, p.length);
        assertEquals(7, m.t0);
        assertEquals(9, m.t1);
        assertNotNull(m.health);
        assertEquals(24, m.health.cameraFps);
        assertEquals(38.4, m.health.modelMs, 0.01);
        assertTrue(m.health.dark);
        assertTrue(m.health.paused);
        assertEquals(3, m.health.thermal);
        assertEquals("{\"t\":\"health\",\"camera\":24,\"model\":38.4,\"dark\":true,\"hot\":3,"
                + "\"phone\":true,\"paused\":true,\"rtt\":6}", PoseJson.health(m.health, true, 6));
        // An older phone app says nothing of it, and an older TV app reads the times only.
        byte[] old = LinkProtocol.pong(7, 9);
        assertNull(LinkProtocol.decode(old, old.length).health);
    }

    @Test
    public void everyGameAsksForFifteenPicturesOrMore() {
        assertArrayEquals(new int[] {15, 30}, FpsChoice.flowing(
                new int[][] {{7, 30}, {15, 15}, {15, 30}, {24, 30}, {30, 30}, {30, 60}}));
        assertNull(FpsChoice.flowing(new int[][] {{7, 30}}));
    }

    @Test
    public void theFasterModelIsRememberedForThisInstall() {
        String kept = DelegateChoice.keep("a/1", 2, "gpu");
        assertEquals("gpu", DelegateChoice.remembered(kept, "a/1", 2));
        assertNull(DelegateChoice.remembered(kept, "a/2", 2)); // updated: measured again
        assertNull(DelegateChoice.remembered(kept, "a/1", 1));
        assertNull(DelegateChoice.remembered("a/1|2|npu", "a/1", 2));
        assertNull(DelegateChoice.remembered(null, "a/1", 2));
        assertFalse(DelegateChoice.clearlySlower(30, 100, 7));
        assertTrue(DelegateChoice.clearlySlower(30, 100, 8));
        assertFalse(DelegateChoice.clearlySlower(30, 36, 20));
    }

    @Test
    public void aClipGetsAPlainNameWhateverThePageSends() {
        assertEquals("dance-twin-1.webm", ClipName.safe("dance-twin-1.webm"));
        assertEquals("-..-etc-x.mp4", ClipName.safe("/../etc/x.mp4"));
        assertEquals("motionplay.webm", ClipName.safe("run.sh"));
        assertEquals("motionplay.webm", ClipName.safe(null));
        assertEquals("video/mp4", ClipName.video("video/mp4;codecs=avc1"));
        assertEquals("video/webm", ClipName.video("text/html"));
        assertEquals("{\"t\":\"saved\",\"id\":3,\"ok\":true,\"where\":\"Movies/MotionPlay\"}",
                PoseJson.saved(3, true, "Movies/MotionPlay"));
    }

    @Test
    public void aPictureGoesByItsOwnTypeAndName() {
        assertEquals("image/png", ClipName.image("image/png"));
        assertEquals("image/jpeg", ClipName.image("image/jpeg"));
        assertNull(ClipName.image("video/mp4"));
        assertNull(ClipName.image("image/svg+xml"));
        assertNull(ClipName.image(null));
        assertEquals("paint-1.png", ClipName.safeImage("paint-1.png", "image/png"));
        assertEquals("paint-1.jpg", ClipName.safeImage("paint-1.jpeg", "image/jpeg"));
        assertEquals("-..-DCIM-x.jpg", ClipName.safeImage("/../DCIM/x.jpg", "image/jpeg"));
        assertEquals("motionplay.png", ClipName.safeImage("x.webm", "image/png"));
        assertEquals("motionplay.jpg", ClipName.safeImage(".jpg", "image/jpeg"));
        assertEquals("motionplay.png", ClipName.safeImage(null, "image/png"));
    }

    @Test
    public void aLostTvIsFoundAgainAtItsNewAddress() {
        TvCameraSender.Tv tv = TvCameraSender.sameTv("Hall TV", "Hall TV", "192.168.1.9", 47821);
        assertEquals("192.168.1.9", tv.host);
        assertNull(TvCameraSender.sameTv("Hall TV", "Other TV", "192.168.1.9", 47821));
        assertNull(TvCameraSender.sameTv("", "Hall TV", "192.168.1.9", 47821));
    }
}
