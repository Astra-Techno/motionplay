package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Test;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;

/** Signed update news: what the sold app believes, and what it does not. */
public class UpdateNewsTest {
    private static final String APP = "com.astratechno.motionplay.commercial";

    /** Made by scripts/release/sign-update.mjs with a key that was thrown away. */
    private static final String FROM_SCRIPT = "{\n"
            + "  \"schema\": 1,\n"
            + "  \"app\": \"com.astratechno.motionplay.commercial\",\n"
            + "  \"channel\": \"stable\",\n"
            + "  \"versionCode\": 526000,\n"
            + "  \"build\": 1798785600,\n"
            + "  \"minBuild\": 0,\n"
            + "  \"size\": 17,\n"
            + "  \"sha256\": \"24797f39647844e813e7453416d4d157ac8eaf2a798dec890983a18433a38fa8\",\n"
            + "  \"url\": \"https://github.com/Astra-Techno/motionplay/releases/download/"
            + "android-commercial-stable/motionplay-commercial.apk\",\n"
            + "  \"issuedAt\": 1798815215,\n"
            + "  \"expiresAt\": 1806591215,\n"
            + "  \"notes\": \"Quicker start. தமிழ்\"\n"
            + "}\n";
    private static final String SCRIPT_KEY =
            "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEWrvvSNjBc8NupLKRPG/xTyrZm+Ovh8A6d4BBX0z3NQHWURTx+HloUe7L2OoQLNNSQBw6gh2SOr2nDzr5kAxQ1g==";
    private static final String SCRIPT_SIGNATURE =
            "MEUCIDB+p40oWzOcxTJWJJDvz4CpByFwSN4JhkhrDpLGsG+dAiEA/O437ltY+IvXAEqILivEYeOVc2wLTMyxp2i+oOmLhg4=";

    private static final UpdateDownload.Allow GITHUB = url -> UpdateInfo.trusted(url,
            "https://github.com/Astra-Techno/motionplay/releases/download/android-commercial-", "");

    private static byte[] utf8(String s) {
        return s.getBytes(StandardCharsets.UTF_8);
    }

    @Test
    public void theScriptsSignatureIsBelieved() throws Exception {
        byte[] signature = Base64.getDecoder().decode(SCRIPT_SIGNATURE);
        UpdateNews n = UpdateNews.read(utf8(FROM_SCRIPT), signature, "AAAA," + SCRIPT_KEY, APP,
                "stable", 1_800_000_000L, 1, GITHUB);
        assertEquals(526_000, n.versionCode);
        assertEquals(1_798_785_600L, n.info.build);
        assertEquals(17, n.info.size);
        assertEquals("Quicker start. தமிழ்", n.notes);
        assertEquals("github.com", n.url.getHost());
        // One byte more, and it is not what was signed.
        assertRefused("not signed by us", utf8(FROM_SCRIPT + "\n"), signature, SCRIPT_KEY, APP,
                "stable", 1_800_000_000L, 1, GITHUB);
    }

    private static void assertRefused(String why, byte[] json, byte[] signature, String keys,
            String app, String channel, long now, long highest) {
        try {
            UpdateNews.read(json, signature, keys, app, channel, now, highest, GITHUB);
            fail("believed, though " + why);
        } catch (UpdateNews.Refused e) {
            assertEquals(why, e.getMessage());
        }
    }

    @Test
    public void everythingElseIsRefused() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair ours = g.generateKeyPair();
        KeyPair next = g.generateKeyPair();
        String keys = Base64.getEncoder().encodeToString(ours.getPublic().getEncoded()) + ","
                + Base64.getEncoder().encodeToString(next.getPublic().getEncoded());
        long now = 1_800_000_000L;
        String good = FROM_SCRIPT;
        assertNotNull(UpdateNews.read(utf8(good), sign(ours, good), keys, APP, "stable", now, 526_000, GITHUB));
        assertNotNull("the next key", UpdateNews.read(utf8(good), sign(next, good), keys, APP,
                "stable", now, 1, GITHUB));
        KeyPair stranger = g.generateKeyPair();
        assertRefused("not signed by us", utf8(good), sign(stranger, good), keys, APP, "stable", now, 1);
        assertRefused("not signed by us", utf8(good), new byte[0], keys, APP, "stable", now, 1);
        assertRefused("not signed by us", utf8(good), sign(ours, good), "", APP, "stable", now, 1);
        assertRefused("for another app", utf8(good), sign(ours, good), keys, APP + ".x", "stable", now, 1);
        assertRefused("for another channel", utf8(good), sign(ours, good), keys, APP, "beta", now, 1);
        assertRefused("run out", utf8(good), sign(ours, good), keys, APP, "stable", 1_900_000_000L, 1);
        assertRefused("an older version", utf8(good), sign(ours, good), keys, APP, "stable", now, 526_001);
        String[][] changes = {
                {"\"schema\": 1", "\"schema\": 2", "another kind of news"},
                {"\"size\": 17", "\"size\": 0", "no file"},
                {"\"sha256\": \"", "\"sha256\": \"zz", "no file"},
                {"https://github.com/", "http://github.com/", "a strange address"},
                {"https://github.com/", "https://evil.example/", "a strange address"},
                {"\"versionCode\": 526000", "\"versionCode\": \"526000\"", "no version"},
                {"\"channel\": \"stable\",", "\"channel\": \"stable\", \"channel\": \"stable\",",
                        "not readable"},
        };
        for (String[] c : changes) {
            String bad = good.replace(c[0], c[1]);
            assertFalse(bad.equals(good));
            assertRefused(c[2], utf8(bad), sign(ours, bad), keys, APP, "stable", now, 1);
        }
    }

    private static byte[] sign(KeyPair pair, String text) throws Exception {
        Signature s = Signature.getInstance("SHA256withECDSA");
        s.initSign(pair.getPrivate());
        s.update(utf8(text));
        return s.sign();
    }

    @Test
    public void onlyOneFlatObjectIsRead() {
        assertEquals("{a=x\"\n\u0BA4, b=-5}",
                FlatJson.read(" {\"a\":\"x\\\"\\n\\u0ba4\" , \"b\" : -5 } ").toString());
        assertTrue(FlatJson.read("{}").isEmpty());
        for (String bad : new String[] {"", "[]", "{", "{\"a\":1", "{\"a\":1}x", "{\"a\":1.5}",
                "{\"a\":{}}", "{\"a\":[1]}", "{\"a\":true}", "{a:1}", "{\"a\":1,}", "{\"a\":\"\\x\"}",
                "{\"a\":1,\"a\":2}", "{\"a\":99999999999999999999}", "{\"a\":-}", "{\"a\":\"\\u00\"}"}) {
            assertNull(bad, FlatJson.read(bad));
        }
    }
}
