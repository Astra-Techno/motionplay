package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.ArrayList;
import java.util.Map;

/** The small parts of the accounts: reading, checking and writing. */
public class AccountPartsTest {
    private static String repeat(String s, int times) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < times; i++) sb.append(s);
        return sb.toString();
    }

    // ---------------------------------------------------------------- JSON

    @Test
    public void takesAnObjectApartAndLeavesItsValuesAlone() {
        Map<String, String> m = JsonParts.of(
                " {\"a\" : 1.50 , \"b\":{\"x\":[1,{\"y\":null}]},\"c\":\"\\u0ba4 \\\"}\\\"\", \"d\":[ ] }\n");
        assertNotNull(m);
        assertEquals("[a, b, c, d]", new ArrayList<>(m.keySet()).toString());
        assertEquals("1.50", m.get("a"));
        assertEquals("{\"x\":[1,{\"y\":null}]}", m.get("b"));
        assertEquals("த \"}\"", JsonParts.text(m, "c"));
        assertNull(JsonParts.text(m, "a"));
        assertNull(JsonParts.text(m, "not there"));
        assertEquals("{\"a\":1.50,\"b\":{\"x\":[1,{\"y\":null}]},\"c\":\"\\u0ba4 \\\"}\\\"\",\"d\":[ ]}",
                JsonParts.join(m));
        assertEquals("{}", JsonParts.join(JsonParts.of("{}")));
    }

    @Test
    public void halfAnObjectIsNone() {
        for (String no : new String[] {null, "", "[]", "1", "null", "{", "{\"a\"}", "{\"a\":}",
                "{\"a\":1,}", "{\"a\":1}x", "{\"a\":1}{}", "{'a':1}", "{\"a\":01}", "{\"a\":1.}",
                "{\"a\":+1}", "{\"a\":truth}", "{\"a\":\"\n\"}", "{\"a\":\"\\x\"}", "{\"a\":\"\\u00g0\"}",
                "{\"a\":\"open", "<html>Sign in to this Wi-Fi</html>",
                "{\"a\":" + repeat("[", 60) + repeat("]", 60) + "}", repeat("{\"a\":", 50_000)}) {
            assertNull(no, JsonParts.of(no));
        }
    }

    @Test
    public void numbers() {
        Map<String, String> m = JsonParts.of("{\"a\":7,\"b\":1e3,\"c\":\"7\",\"d\":99999999999999999999}");
        assertEquals(7, JsonParts.number(m, "a", -1));
        assertEquals(-1, JsonParts.number(m, "b", -1));
        assertEquals(-1, JsonParts.number(m, "c", -1));
        assertEquals(-1, JsonParts.number(m, "d", -1));
    }

    // ---------------------------------------------------------------- what the page may ask

    @Test
    public void onlyPlainPathsOfTheAccountServer() {
        for (String ok : new String[] {"/games", "/account/devices/3f0b2576-8f6e", "/auth/email/request",
                "/progress?profile=ab-12", "/game-sessions?page=1&per=50", "/auth/logout",
                "/auth/refresher", "/x?at=2027-01-01t10:00:00%2b"}) {
            assertTrue(ok, AccountAsk.open(ok));
        }
        for (String no : new String[] {null, "", "/", "games", "//evil/x", "/a//b", "/games/", "/../x",
                "/a.php", "/Games", "/a b", "/a\n", "/a#b", "/a?b?c", "/a?b=/c", "/a?b=@x", "/a\\b",
                "https://evil.example/x", "@evil", ":80/x", "/auth/refresh", "/auth/refresh?x=1",
                "/auth/refresh/x", "/auth/google", "/auth/google/start", "/auth/google/web?return=x",
                "/auth//refresh", "/auth/refresh/", "/%61uth/refresh", "/" + repeat("a", 121),
                "/a?" + repeat("b", 301)}) {
            assertFalse(no, AccountAsk.open(no));
        }
    }

    @Test
    public void readsThePagesQuestions() {
        AccountAsk a = AccountAsk.parse("{\"t\":\"account\",\"do\":\"call\",\"id\":4,\"method\":\"PATCH\","
                + "\"path\":\"/account\",\"body\":{\"name\":\"அனு\"},\"lang\":\"ta\"}");
        assertNotNull(a);
        assertEquals("call", a.what);
        assertEquals(4, a.id);
        assertEquals("{\"name\":\"அனு\"}", a.body);
        assertEquals("ta", a.lang);
        assertTrue(a.allowed());
        assertFalse(a.onlyReads());

        AccountAsk get = AccountAsk.parse(
                "{\"do\":\"call\",\"id\":5,\"method\":\"GET\",\"path\":\"/games\",\"body\":null,\"lang\":\"xx\"}");
        assertTrue(get.allowed());
        assertTrue(get.onlyReads());
        assertNull(get.body);
        assertNull(get.lang);

        assertEquals("hello", AccountAsk.parse("{\"t\":\"account\",\"do\":\"hello\"}").what);
        assertEquals(9, AccountAsk.parse("{\"do\":\"google\",\"id\":9}").id);
        assertEquals(9, AccountAsk.parse("{\"do\":\"cancel\",\"id\":9}").id);
    }

    @Test
    public void refusesStrangeQuestions() {
        for (String no : new String[] {"", "hello", "{}", "{\"do\":\"open\",\"id\":1}",
                "{\"do\":\"call\",\"path\":\"/games\",\"method\":\"GET\"}", "{\"do\":\"google\"}",
                "{\"do\":\"google\",\"id\":-1}", "{\"do\":\"google\",\"id\":1.5}"}) {
            assertNull(no, AccountAsk.parse(no));
        }
        String call = "{\"do\":\"call\",\"id\":1,\"method\":\"%s\",\"path\":\"%s\",\"body\":%s}";
        assertTrue(AccountAsk.parse(String.format(call, "POST", "/auth/logout", "{}")).allowed());
        for (String[] no : new String[][] {{"PUT", "/games", "{}"}, {"get", "/games", "{}"},
                {"GET", "/auth/refresh", "{}"}, {"POST", "/games", "[1]"}, {"POST", "/games", "\"x\""},
                {"POST", "/games", "{\"a\":\"" + repeat("x", AccountAsk.MOST_BODY) + "\"}"}}) {
            assertFalse(AccountAsk.parse(String.format(call, (Object[]) no)).allowed());
        }
        assertFalse(AccountAsk.parse("{\"do\":\"call\",\"id\":1}").allowed());
    }

    // ---------------------------------------------------------------- what is built in

    @Test
    public void onlyASafeAddressTurnsAccountsOn() {
        for (String ok : new String[] {"https://api.movenwow.com/v1", "https://www.movenwow.com/api/v1",
                "http://10.0.2.2:8080/v1", "http://127.0.0.1:8099/api/v1", "http://localhost/v1"}) {
            assertEquals(ok, AccountConfig.address(ok));
            assertEquals(ok, AccountConfig.address(" " + ok + "/ "));
        }
        for (String no : new String[] {null, "", " ", "https://", "https://movenwow/v1",
                "https://api.movenwow.com", "https://api.movenwow.com/v1/x", "https://api.movenwow.com/v1//",
                "http://api.movenwow.com/v1", "http://10.0.2.20/v1", "http://localhost.evil.example/v1",
                "https://api.movenwow.com:8443/v1", "https://me@api.movenwow.com/v1",
                "https://api.movenwow.com/../v1", "https://api.movenwow.com/v1?x=/v1",
                "https://api.movenwow.com/v1#/v1", "https://api..com/v1", "https://-a.com/v1",
                "HTTPS://API.MOVENWOW.COM/v1", "ftp://api.movenwow.com/v1", "https://a.com/v1\nx/v1"}) {
            assertEquals(String.valueOf(no), "", AccountConfig.address(no));
        }
    }

    @Test
    public void googleIdsAndVersions() {
        assertEquals("123-abc9.apps.googleusercontent.com",
                AccountConfig.googleClient("123-abc9.apps.googleusercontent.com"));
        assertEquals("", AccountConfig.googleClient(""));
        assertEquals("", AccountConfig.googleClient(null));
        assertEquals("", AccountConfig.googleClient("GOCSPX-a-secret"));
        assertEquals("1.4", AccountConfig.version("1.4"));
        assertEquals("1.10.2", AccountConfig.version("1.10.2"));
        for (String no : new String[] {null, "", "test", "1", "1.4-debug", "1.4.5.6"}) {
            assertEquals("", AccountConfig.version(no));
        }
    }

    // ---------------------------------------------------------------- the device

    @Test
    public void kindsOfDevices() {
        DeviceKind.Screen own = DeviceKind.Screen.OWN;
        DeviceKind.Screen cable = DeviceKind.Screen.CABLE;
        DeviceKind.Screen unknown = DeviceKind.Screen.UNKNOWN;
        assertEquals("android-phone", DeviceKind.of(false, true, unknown, true, 411));
        assertEquals("android-phone", DeviceKind.of(false, true, unknown, true, 599));
        assertEquals("android-tablet", DeviceKind.of(false, true, unknown, true, 600));
        assertEquals("android-tv", DeviceKind.of(true, false, own, false, 540));
        assertEquals("android-tv-box", DeviceKind.of(true, false, cable, true, 540));
        assertEquals("before Android 12", "android-tv", DeviceKind.of(true, false, unknown, true, 540));
        assertEquals("before Android 12", "android-tv-box", DeviceKind.of(true, false, unknown, false, 540));
        assertEquals("a box with a tablet's Android", "android-tv-box",
                DeviceKind.of(false, false, cable, false, 720));
        assertEquals("a TV that can be touched", "android-tv", DeviceKind.of(true, true, own, true, 540));
    }

    @Test
    public void namesOfDevices() {
        assertEquals("Living room", DeviceKind.name(" Living\n room ", "Sony", "BRAVIA 4K"));
        assertEquals("Sony BRAVIA 4K", DeviceKind.name(null, "Sony", "BRAVIA 4K"));
        assertEquals("samsung SM-A155F", DeviceKind.name("  ", "samsung", "SM-A155F"));
        assertEquals("OnePlus 9", DeviceKind.name("", "OnePlus", "OnePlus 9"));
        assertEquals("Android", DeviceKind.name(null, null, null));
        String cut = DeviceKind.name(repeat("📺", 80), "", "");
        assertEquals(60, cut.codePointCount(0, cut.length()));
        assertEquals("Android 12", DeviceKind.os("12"));
        assertEquals("Android", DeviceKind.os(null));
    }

    @Test
    public void whereGooglesSignInCanWork() {
        assertTrue("a phone", DeviceKind.google(false, 26, 244_000_000L));
        assertFalse("without Play services", DeviceKind.google(false, 36, 0));
        assertFalse("with very old ones", DeviceKind.google(false, 30, 220_000_000L));
        assertTrue("a new TV", DeviceKind.google(true, 34, 263_100_000L));
        assertFalse("a TV with Android 12", DeviceKind.google(true, 31, 263_100_000L));
        assertFalse("a TV with old Play services", DeviceKind.google(true, 34, 262_900_000L));
    }

    // ---------------------------------------------------------------- what the page hears

    @Test
    public void messagesMatchThePageFormat() {
        assertEquals("{\"t\":\"account\",\"state\":\"ready\",\"on\":false,\"google\":false,\"signedIn\":false,"
                        + "\"install\":\"\",\"device\":{\"kind\":\"other\",\"name\":\"\",\"os\":\"\"},"
                        + "\"version\":\"\",\"remember\":true}",
                AccountJson.OFF);
        assertEquals("{\"t\":\"account\",\"state\":\"ready\",\"on\":true,\"google\":true,\"signedIn\":true,"
                        + "\"install\":\"u\",\"device\":{\"kind\":\"android-tv\",\"name\":\"Mum\\\"s TV\","
                        + "\"os\":\"Android 12\"},\"version\":\"1.4\",\"remember\":false}",
                AccountJson.ready(true, true, true, "u", "android-tv", "Mum\"s TV", "Android 12", "1.4", false));
        assertEquals("{\"t\":\"account\",\"id\":3,\"status\":200,\"body\":{\"ok\":true}}",
                AccountJson.answer(3, 200, "{\"ok\":true}"));
        assertEquals("{\"t\":\"account\",\"id\":3,\"problem\":\"offline\"}", AccountJson.problem(3, "offline"));
        assertEquals("{\"t\":\"account\",\"state\":\"signedOut\",\"why\":\"reused\"}",
                AccountJson.signedOut("reused"));
        assertEquals("{\"name\":\"a\",\"os\":\"b\"}", AccountJson.device(null, "a", "b"));
    }
}
