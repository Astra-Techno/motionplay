package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.net.URL;

public class UpdateInfoTest {
    private static final String SHA =
            "8231b98fdfa482bd39a747e664faebce7bbedc0f1376cef31766bd7aee833b6b";

    private static UpdateInfo info(long build) {
        return UpdateInfo.parse("build=" + build + "\nsize=42448497\nsha256=" + SHA + "\n");
    }

    /** The version is for people: an app that knows nothing of it finds its update as before. */
    @Test
    public void takesNoNoticeOfTheVersion() {
        String file = "build=1798400000\nsize=42448497\nsha256=" + SHA + "\n";
        UpdateInfo with = UpdateInfo.parse(file + "version=1.10\n");
        assertNotNull(with);
        assertEquals(UpdateInfo.parse(file).text(), with.text());
    }

    @Test
    public void readsWhatTheWorkflowWrites() {
        UpdateInfo i = UpdateInfo.parse(
                "build=1798400000\nsize=42448497\nsha256=" + SHA + "\ncommit=2ad244f\n");
        assertNotNull(i);
        assertEquals(1798400000L, i.build);
        assertEquals(42448497L, i.size);
        assertEquals(SHA, i.sha256);
        UpdateInfo again = UpdateInfo.parse(i.text());
        assertNotNull(again);
        assertEquals(i.text(), again.text());
    }

    @Test
    public void refusesAnythingElse() {
        assertNull(UpdateInfo.parse(null));
        assertNull(UpdateInfo.parse(""));
        assertNull(UpdateInfo.parse("<html>Sign in to this Wi-Fi</html>"));
        assertNull(UpdateInfo.parse("build=5\nsize=10\nsha256=abc"));
        assertNull(UpdateInfo.parse("build=x\nsize=10\nsha256=" + SHA));
        assertNull(UpdateInfo.parse("build=5\nsize=-1\nsha256=" + SHA));
        assertNull(UpdateInfo.parse("build=5\nsize=99999999999\nsha256=" + SHA));
        assertNull(UpdateInfo.parse("build=\\u00zz\nsize=10\nsha256=" + SHA)); // a broken escape
    }

    @Test
    public void onlyALaterBuildIsNewer() {
        assertTrue(info(200).newerThan(100));
        assertFalse(info(200).newerThan(200));
        assertFalse(info(200).newerThan(300));
        assertFalse("a build made by hand", info(200).newerThan(0));
    }

    @Test
    public void onlyTheReleasePageAndItsStore() throws Exception {
        for (String ok : new String[] {
                "https://github.com/Astra-Techno/motionplay/releases/download/android-latest/x.apk",
                "https://objects.githubusercontent.com/a?b=c",
                "https://release-assets.githubusercontent.com/a"}) {
            assertTrue(ok, UpdateInfo.trusted(new URL(ok)));
        }
        for (String no : new String[] {
                "http://github.com/a",
                "https://github.com.evil.example/a",
                "https://evilgithubusercontent.com/a",
                "https://github.com@evil.example/a",
                "https://user@github.com/a",
                "https://github.com:8443/a",
                "https://192.168.1.1/login"}) {
            assertFalse(no, UpdateInfo.trusted(new URL(no)));
        }
    }

    @Test
    public void tellsThePage() {
        assertEquals("{\"t\":\"update\",\"state\":\"none\",\"here\":100,\"test\":false}",
                PoseJson.update("none", null, 100, false, 0, false, 0, 0));
        assertEquals("{\"t\":\"update\",\"state\":\"none\",\"here\":100,\"test\":true,\"build\":200,"
                        + "\"newer\":true,\"size\":9,\"done\":4,\"problem\":\"broke\"}",
                PoseJson.update("none", "broke", 100, true, 200, true, 9, 4));
    }
}
