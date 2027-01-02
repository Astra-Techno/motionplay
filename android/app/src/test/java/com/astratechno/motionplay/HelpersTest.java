package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class HelpersTest {
    private static String fixed(double v, int d) {
        StringBuilder sb = new StringBuilder();
        PoseJson.appendFixed(sb, v, d);
        return sb.toString();
    }

    @Test
    public void numbersHaveNoExponentAndNoTrailingZeros() {
        assertEquals("0", fixed(0, 4));
        assertEquals("0", fixed(0.00004, 4));
        assertEquals("0.0001", fixed(0.0001, 4));
        assertEquals("0.0005", fixed(0.00049, 4));
        assertEquals("0.005", fixed(0.005, 4));
        assertEquals("-0.12", fixed(-0.12, 4));
        assertEquals("1.2346", fixed(1.23456, 4));
        assertEquals("3", fixed(2.99999, 4));
        assertEquals("21.5", fixed(21.46, 1));
        assertEquals("0", fixed(Double.NaN, 4));
    }

    @Test
    public void poseMessageMatchesThePageFormat() {
        float[] body = new float[PoseJson.POINTS * 4];
        body[0] = 0.5f;
        body[3] = 1f;
        String json = PoseJson.pose(7, 1700000000123L, 21.25, 480, 640,
                new float[][] {body}, new float[][] {body}, null);
        assertTrue(json.startsWith(
                "{\"t\":\"pose\",\"seq\":7,\"cap\":1700000000123,\"ms\":21.3,\"w\":480,\"h\":640,\"p\":[[0.5,0,0,1,0,"));
        assertTrue(json.contains("],\"wp\":[[0.5,"));
        assertTrue(json.endsWith("]]}"));
        String first = json.substring(json.indexOf("[[") + 2, json.indexOf(']'));
        assertEquals(PoseJson.POINTS * 4, first.split(",").length);
    }

    @Test
    public void aProfileFromANewerPageCountsAsBalanced() {
        assertEquals(PoseTracker.SURE_CONFIDENCE, PoseTracker.confidenceFor("high_accuracy"), 0);
        assertEquals(PoseTracker.MIN_CONFIDENCE, PoseTracker.confidenceFor("low_latency"), 0);
        assertEquals(PoseTracker.MIN_CONFIDENCE, PoseTracker.confidenceFor("something new"), 0);
        assertEquals(PoseTracker.LIGHT_GAP_MS, PoseTracker.gapFor("low_device"));
        assertEquals(0, PoseTracker.gapFor("balanced"));
        assertEquals(0, PoseTracker.gapFor(""));
    }

    @Test
    public void emptyFrameStillSendsAPose() {
        assertEquals("{\"t\":\"pose\",\"seq\":0,\"cap\":5,\"ms\":3,\"w\":4,\"h\":3,\"p\":[],\"wp\":[]}",
                PoseJson.pose(0, 5, 3, 4, 3, new float[0][], new float[0][], null));
    }

    @Test
    public void theBatStandsBehindTheBodies() {
        String json = PoseJson.pose(1, 5, 3, 4, 3, new float[][] {new float[PoseJson.POINTS * 4]}, null,
                new float[][] {{0.5f, 0.6f, 0.52f, 0.9f, 0.8f}});
        assertTrue(json, json.endsWith("]],\"bat\":[[0.5,0.6,0.52,0.9,0.8]]}"));
    }

    @Test
    public void statusEscapesText() {
        assertEquals("{\"t\":\"status\",\"state\":\"error\",\"code\":\"no_camera\",\"message\":\"say \\\"hi\\\"\\n\"}",
                PoseJson.status("error", "no_camera", "say \"hi\"\n", null));
        assertEquals("{\"t\":\"status\",\"state\":\"running\",\"delegate\":\"gpu\"}",
                PoseJson.status("running", null, null, "gpu"));
    }

    @Test
    public void captureTimeUsesThePlausibleClock() {
        CaptureClock.Capture real = CaptureClock.capture(1_000_000_000L, 1_040_000_000L, 9, 10_000);
        assertEquals(CaptureClock.Source.REALTIME, real.source);
        assertEquals(9_960, real.epochMs);
        assertEquals(40.0, real.ageMs, 1e-9);
        CaptureClock.Capture up = CaptureClock.capture(500_000_000L, 99_000_000_000L, 530_000_000L, 10_000);
        assertEquals(CaptureClock.Source.UPTIME, up.source);
        assertEquals(9_970, up.epochMs);
        CaptureClock.Capture none = CaptureClock.capture(5L, 99_000_000_000L, 99_000_000_000L, 10_000);
        assertEquals(CaptureClock.Source.ARRIVAL, none.source);
        assertEquals(10_000, none.epochMs);
    }

    @Test
    public void gpuStaysUnlessCpuIsClearlyFaster() {
        assertFalse(DelegateChoice.preferCpu(20, 19));
        assertTrue(DelegateChoice.preferCpu(20, 17));
        assertTrue(DelegateChoice.preferCpu(-1, 30));
        assertFalse(DelegateChoice.preferCpu(30, -1));
    }

    @Test
    public void mimeTypesAndRoutes() {
        assertEquals("application/wasm", MimeTypes.forPath("assets/havok.wasm"));
        assertEquals("text/javascript", MimeTypes.forPath("assets/index-abc.js"));
        assertEquals("model/gltf-binary", MimeTypes.forPath("models/Hero.GLB"));
        assertTrue(MimeTypes.isRoute("play/meteor-dodge"));
        assertFalse(MimeTypes.isRoute("play/x.js"));
        assertTrue(MimeTypes.isRoute("v1.2/play"));
    }

    @Test
    public void rollingStats() {
        RollingStats s = new RollingStats(10);
        for (int i = 1; i <= 20; i++) s.add(i, 1000 + i * 100);
        assertEquals(10, s.size());
        assertEquals(16.0, s.percentile(0.5), 0);
        assertEquals(20.0, s.percentile(0.95), 0);
        assertEquals(10, s.perSecond(3000));
        assertEquals(0, s.perSecond(10_000));
    }

    @Test
    public void voiceMessagesMatchThePageFormat() {
        assertEquals("{\"t\":\"voice\",\"state\":\"ready\",\"speak\":true,\"listen\":false,\"langs\":[\"en\",\"ta\"]}",
                PoseJson.voiceReady(true, false, new String[] {"en", "ta"}));
        assertEquals("{\"t\":\"voice\",\"state\":\"ready\",\"speak\":false,\"listen\":true,\"langs\":[]}",
                PoseJson.voiceReady(false, true, new String[0]));
        assertEquals("{\"t\":\"voice\",\"state\":\"heard\",\"id\":3,\"texts\":[\"my name is \\\"Anu\\\"\",\"anu\"]}",
                PoseJson.voice("heard", 3, new String[] {"my name is \"Anu\"", "anu"}, null));
        assertEquals("{\"t\":\"voice\",\"state\":\"error\",\"id\":4,\"code\":\"permission_denied\"}",
                PoseJson.voice("error", 4, null, "permission_denied"));
    }

    @Test
    public void photoMessageMatchesThePageFormat() {
        assertEquals("{\"t\":\"photo\",\"id\":2,\"data\":null}", PoseJson.photo(2, null));
        assertEquals("{\"t\":\"photo\",\"id\":5,\"data\":\"data:image/jpeg;base64,AAA=\"}",
                PoseJson.photo(5, "data:image/jpeg;base64,AAA="));
    }

    @Test
    public void tablesAndCopiesOfTheDeskAreDocumentsAndNotClips() {
        assertEquals("text/csv", ClipName.document("text/csv;charset=utf-8"));
        assertEquals("application/json", ClipName.document("application/json"));
        assertNull(ClipName.document("video/webm"));
        assertNull(ClipName.document(null));
        assertEquals("sessions-2027-01-09.csv",
                ClipName.safeDocument("sessions-2027-01-09.csv", "text/csv"));
        assertEquals("motionplay.json", ClipName.safeDocument("../evil.apk", "application/json"));
    }
}
