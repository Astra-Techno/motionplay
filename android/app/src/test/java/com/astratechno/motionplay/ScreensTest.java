package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

/** What the app itself says when something is missing, and what it does after a crash. */
public class ScreensTest {
    private static final String AGENT = "Mozilla/5.0 (Linux; Android 9; BOX) AppleWebKit/537.36 "
            + "(KHTML, like Gecko) Version/4.0 Chrome/%s Mobile Safari/537.36";

    @Test
    public void anOldOrMissingWebViewIsNoticedBeforeAnythingIsLoaded() {
        assertNull(WebViewCheck.problem(String.format(AGENT, "131.0.6778.39"), true));
        assertNull(WebViewCheck.problem(String.format(AGENT, "92.0.1.1"), true));
        assertEquals("old", WebViewCheck.problem(String.format(AGENT, "91.0.4472.114"), true));
        assertEquals("old", WebViewCheck.problem(String.format(AGENT, "131.0.1.1"), false));
        assertEquals("missing", WebViewCheck.problem(null, false));
        assertNull("says nothing, but has the bridge", WebViewCheck.problem("Other/1", true));
        String words = WebViewCheck.words("old", 66, "MotionPlay");
        assertTrue(words, words.contains("version 66") && words.contains("version 92"));
        assertFalse(WebViewCheck.words("old", 0, "X").contains("version 0"));
        assertTrue(WebViewCheck.words("missing", 0, "X").contains("no Android System WebView"));
    }

    @Test
    public void aCrashShowsThePageAgainButNotForEver() {
        RestartGuard g = new RestartGuard();
        assertEquals(RestartGuard.Next.SAME_PAGE, g.ended(1000));
        assertEquals(RestartGuard.Next.START_PAGE, g.ended(20_000));
        assertEquals(RestartGuard.Next.WAIT, g.ended(40_000));
        g.again();
        assertEquals(RestartGuard.Next.SAME_PAGE, g.ended(50_000));
        assertEquals("much later", RestartGuard.Next.SAME_PAGE,
                g.ended(50_000 + RestartGuard.APART_MS + 1));
        assertEquals(5, g.total());
    }

    @Test
    public void thePageHearsWhichAppItIsAndThatItWasRestarted() {
        assertEquals("{\"t\":\"app\",\"v\":2,\"id\":\"a.b\",\"name\":\"Play \\\"X\\\"\",\"build\":7,"
                        + "\"commercial\":true,\"can\":[\"say\",\"store\"]}",
                PoseJson.app("a.b", "Play \"X\"", 7, true, new String[] {"say", "store"}, null,
                        true, 3));
        assertEquals("{\"t\":\"app\",\"v\":2,\"id\":\"a\",\"name\":\"n\",\"build\":0,"
                        + "\"commercial\":false,\"can\":[],\"restarted\":{\"path\":\"/play/x\","
                        + "\"crashed\":false,\"times\":2}}",
                PoseJson.app("a", "n", 0, false, new String[0], "/play/x", false, 2));
    }

    @Test
    public void thePhoneSaysWhatToDoInEveryState() {
        String busy = SenderWords.link("busy", "Hall TV", true, "MotionPlay");
        assertTrue(busy, busy.startsWith("Hall TV already uses another phone"));
        assertTrue(SenderWords.link("scan", "", true, "M").contains("Scan the code"));
        assertTrue(SenderWords.link("released", "TV", true, "M").contains("Scan the code"));
        assertEquals("Sending your moves to TV. Keep this screen open.",
                SenderWords.link("connected", "TV", true, "M"));
        assertEquals("Connected to the TV. Keep this screen open.",
                SenderWords.link("connected", "", false, "M"));
        for (String s : new String[] {"searching", "scan", "busy", "released"}) {
            assertTrue(s, SenderWords.choosing(s));
        }
        for (String s : new String[] {"connecting", "connected", "lost", "off"}) {
            assertFalse(s, SenderWords.choosing(s));
        }
        assertEquals("Use with Box", SenderWords.button("Box", "192.168.1.2", false, false));
        assertEquals("Use with Box (192.168.1.2): scan its code",
                SenderWords.button("Box", "192.168.1.2", true, true));
        assertEquals("Use with 192.168.1.2", SenderWords.button("", "192.168.1.2", false, false));
    }

    @Test
    public void thePhonePageAsksTheStoreWhenThereIsNoDownload() {
        LinkPage.App app = new LinkPage.App("Play & Co", "a.b", "");
        String html = LinkPage.html("192.168.1.2", 1, app, "TV");
        assertTrue(html.contains("your phone&#39;s app store") || html.contains("your phone's app store"));
        assertFalse(html.contains("browser_fallback_url"));
        assertTrue(html.contains("Open Play &amp; Co"));
    }
}
