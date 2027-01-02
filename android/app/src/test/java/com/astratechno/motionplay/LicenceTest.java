package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Before;
import org.junit.Test;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;

/**
 * Licences: the cases all three programs share (licence-vectors.jsonl, made by
 * scripts/licence/make-vectors.mjs), and what this device keeps of them.
 */
public class LicenceTest {
    private static final long DAY = LicenceCheck.DAY;
    private static final long T = 1_800_000_000L;

    private List<Map<String, Object>> cases;
    private String keys;
    private String device;
    private KeyPair pair;

    @Before
    public void read() throws Exception {
        cases = new ArrayList<>();
        try (InputStream in = getClass().getResourceAsStream("/licence-vectors.jsonl")) {
            assertNotNull(in);
            BufferedReader r =
                    new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            String line;
            while ((line = r.readLine()) != null) {
                Map<String, Object> m = FlatJson.read(line);
                assertNotNull(line, m);
                cases.add(m);
            }
        }
        keys = (String) cases.get(0).get("keys");
        device = (String) cases.get(0).get("device");
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        pair = g.generateKeyPair();
    }

    // ---------------------------------------------------------------- the shared cases

    private List<Map<String, Object>> cases(String what, int least) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> m : cases) if (what.equals(m.get("do"))) out.add(m);
        assertTrue(what, out.size() >= least);
        return out;
    }

    @Test
    public void readsTheSharedLicences() {
        for (Map<String, Object> c : cases("read", 15)) {
            String gone = String.valueOf(c.get("withdrawn"));
            String got;
            try {
                Licence l = Licence.read((String) c.get("text"), keys, device,
                        new HashSet<>(Arrays.asList(gone.split(","))));
                got = "ok";
                assertEquals(c.get("number"), l.number);
                if (c.containsKey("holder")) assertEquals(c.get("holder"), l.holder);
            } catch (Licence.Refused e) {
                got = e.code;
            }
            assertEquals((String) c.get("name"), c.get("expect"), got);
        }
    }

    @Test
    public void readsTheSharedListsOfWithdrawnOnes() {
        for (Map<String, Object> c : cases("list", 2)) {
            try {
                Licence.Withdrawn w = Licence.Withdrawn.read((String) c.get("text"), keys);
                assertEquals("ok", c.get("expect"));
                assertEquals(c.get("issuedAt"), w.issuedAt);
                assertEquals(new HashSet<>(Arrays.asList(
                        ((String) c.get("withdrawn")).split(","))), w.numbers);
            } catch (Licence.Refused e) {
                assertEquals("bad", c.get("expect"));
            }
        }
    }

    @Test
    public void decidesTheSharedTimes() throws Exception {
        for (Map<String, Object> c : cases("decide", 15)) {
            List<Licence> held = new ArrayList<>();
            for (String t : ((String) c.get("texts")).split(" ")) {
                if (!t.isEmpty()) held.add(Licence.read(t, keys, device, Collections.emptySet()));
            }
            LicenceCheck got =
                    LicenceCheck.decide(held, (Long) c.get("demoFrom"), (Long) c.get("now"));
            String name = (String) c.get("name");
            assertEquals(name, c.get("state"), got.state);
            assertEquals(name, c.get("until"), got.until);
            assertEquals(name, c.get("number"), got.licence == null ? "" : got.licence.number);
            assertEquals(name, c.get("next"), got.next == null ? "" : got.next.number);
        }
    }

    @Test
    public void makesTheSameDeviceCodeAndFindsWrongLetters() {
        for (Map<String, Object> c : cases("code", 3)) {
            String code = (String) c.get("code");
            assertEquals(code, DeviceCode.of(Base64.getDecoder().decode((String) c.get("spki"))));
            assertEquals(code, DeviceCode.read(" " + code.toLowerCase().replace('-', ' ')));
            String letters = code.replace("-", "");
            for (int i = 0; i < letters.length(); i++) {
                for (char x : DeviceCode.LETTERS.toCharArray()) {
                    if (x == letters.charAt(i)) continue;
                    assertNull(DeviceCode.read(
                            letters.substring(0, i) + x + letters.substring(i + 1)));
                }
            }
            char[] swapped = letters.toCharArray();
            for (int i = 0; i < 13; i++) {
                char[] s = swapped.clone();
                s[i] = swapped[i + 1];
                s[i + 1] = swapped[i];
                if (s[i] != s[i + 1]) assertNull(DeviceCode.read(new String(s)));
            }
        }
        assertNull(DeviceCode.read("K7QM"));
        assertNull(DeviceCode.read(null));
    }

    // ---------------------------------------------------------------- what a device keeps

    private final LinkTest.Time time = new LinkTest.Time();
    private final Memory space = new Memory();

    private static final class Memory implements LicenceStore.Space {
        String value;
        boolean broken;
        final List<String> notes = new ArrayList<>();

        @Override
        public void read(Got got) {
            got.got(!broken, value);
        }

        @Override
        public void write(String v) {
            value = v;
        }

        @Override
        public void note(String what, String licence) {
            notes.add(what + " " + licence);
        }
    }

    private int told;

    private LicenceStore open(String withdrawn) {
        LicenceStore s = new LicenceStore(space, time,
                Base64.getEncoder().encodeToString(pair.getPublic().getEncoded()), withdrawn,
                T - 30 * DAY, device, () -> told++);
        s.open();
        return s;
    }

    private void day(double n) {
        time.wall = (long) ((T + n * DAY) * 1000);
    }

    /** Day 20 of a device whose demo ran from day 0. */
    private void demoOver() {
        space.value = null;
        day(0);
        open("");
        day(20);
    }

    private String seal(String prefix, String json) throws Exception {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        Signature s = Signature.getInstance("SHA256withECDSA");
        s.initSign(pair.getPrivate());
        s.update(bytes);
        return prefix + "." + Licence.keyId(pair.getPublic().getEncoded()) + "."
                + LinkCrypto.text(bytes) + "." + LinkCrypto.text(s.sign());
    }

    /** Days; lease 0: none. */
    private String licence(String number, double issued, double until, double lease, String more)
            throws Exception {
        return seal("MPLIC1", "{\"v\":1,\"licence\":\"" + number + "\",\"kind\":\"studio\","
                + "\"holder\":\"A\",\"device\":\"" + device + "\",\"stations\":1,"
                + "\"features\":[\"billing\"],\"games\":[\"cricket\"],\"issuedAt\":" + at(issued)
                + ",\"notBefore\":" + at(issued) + ",\"until\":" + at(until) + ",\"leaseUntil\":"
                + (lease == 0 ? "null" : at(lease)) + ",\"offlineGraceDays\":7" + more + "}");
    }

    private static long at(double day) {
        return (long) (T + day * DAY);
    }

    @Test
    public void withoutKeysNothingIsAskedFor() {
        LicenceStore s =
                new LicenceStore(space, time, "", "", 0, device, () -> told++);
        s.open();
        assertEquals("off", s.check().state);
        assertEquals("off", s.use("x"));
        assertNull("nothing is written either", space.value);
        assertTrue(s.json("").startsWith("{\"t\":\"licence\",\"state\":\"off\",\"code\":\""));
    }

    @Test
    public void theDemoCountsFromTheFirstStartAlsoAfterARestart() {
        day(0);
        assertEquals("demo", open("").check().state);
        day(13.9);
        LicenceStore s = open("");
        assertEquals("demo", s.check().state);
        int before = told;
        s.tick();
        day(14.1);
        s.tick();
        assertEquals("ended", s.check().state);
        assertEquals("told once at the start and once at the change", before + 2, told);
        s.tick();
        assertEquals(before + 2, told);
    }

    @Test
    public void aClockTurnedBackDoesNotHelp() {
        day(0);
        open("");
        day(20);
        LicenceStore s = open("");
        assertEquals("ended", s.check().state);
        assertFalse(s.clockBack());
        day(1);
        assertEquals("ended", s.check().state);
        assertEquals("ended", open("").check().state);
        assertTrue(open("").clockBack());
    }

    @Test
    public void aClockThatWasNeverSetDoesNotEatTheDemo() {
        time.wall = 1_000_000_000_000L; // 2001: a box without a battery
        LicenceStore s = open("");
        assertEquals("demo", s.check().state);
        assertEquals("it counts from the day the app was built",
                T - 30 * DAY + 14 * DAY, s.check().until);
    }

    @Test
    public void takesALicenceKeepsItAndTellsThePage() throws Exception {
        day(20);
        LicenceStore s = open("");
        assertNull(s.use("\n " + licence("MP-1", 20, 50, 0, "")));
        assertEquals("ok", s.check().state);
        s = open("");
        assertEquals("ok", s.check().state);
        assertEquals("{\"t\":\"licence\",\"state\":\"ok\",\"code\":\"" + device + "\",\"until\":"
                + at(50) * 1000 + ",\"number\":\"MP-1\",\"kind\":\"studio\",\"holder\":\"A\","
                + "\"stations\":1,\"features\":[\"billing\"],\"games\":[\"cricket\"],\"id\":4}",
                s.json(",\"id\":4"));
        assertEquals(Collections.singletonList("taken MP-1"), space.notes);
        assertEquals("not_licence", s.use("hello"));
        assertEquals("ok", s.check().state);
    }

    @Test
    public void aRenewalTakesThePlaceOfTheOldOneAndNotTheOtherWayRound() throws Exception {
        day(20);
        LicenceStore s = open("");
        String old = licence("MP-1", 20, 50, 0, "");
        assertNull(s.use(old));
        day(40);
        assertNull(s.use(licence("MP-1", 40, 400, 0, "")));
        assertEquals(at(400), s.check().until);
        assertEquals("older", s.use(old));
        assertNull(s.use(licence("MP-2", 41, 500, 0, ",\"replaces\":\"MP-1\"")));
        assertEquals("replaced", s.use(licence("MP-1", 42, 900, 0, "")));
        assertFalse(space.value.contains(old));
    }

    @Test
    public void aRunOutLicenceIsNotTakenAgain() throws Exception {
        day(20);
        LicenceStore s = open("");
        String text = licence("MP-1", 20, 50, 0, "");
        day(58);
        assertEquals("its date is newer than all, but the clock is right", "over", s.use(text));
        day(21);
        assertNull("the clock was wrong, not the licence", open("").use(text));
        space.value = null;
        day(58);
        s = open("");
        s.tick();
        day(21); // turned back to use an old licence once more
        assertNotEquals("ok", s.check().state);
    }

    @Test
    public void aClockThatWasFarAheadIsPutRightByANewLicenceOnly() throws Exception {
        day(0);
        LicenceStore s = open("");
        String first = licence("MP-1", 0, 100, 0, "");
        assertNull(s.use(first));
        day(9000);
        s.tick();
        day(3);
        assertEquals("ended", s.check().state);
        assertEquals("the same one again proves nothing", "over", s.use(first));
        assertNull(s.use(licence("MP-1", 3, 100, 0, "")));
        assertEquals("ok", s.check().state);
        assertFalse(s.clockBack());
    }

    @Test
    public void withdrawnLicencesGo() throws Exception {
        demoOver();
        LicenceStore s = open("");
        String text = licence("MP-1", 20, 50, 0, "");
        String list = seal("MPWDN1",
                "{\"v\":1,\"issuedAt\":" + at(21) + ",\"withdrawn\":[\"MP-1\"]}");
        assertNull(s.use(text));
        assertNull(s.use(list));
        assertEquals("ended", s.check().state);
        assertEquals("withdrawn", s.use(text));
        assertEquals("withdrawn", open("").use(text));
        assertEquals("older", s.use(seal("MPWDN1",
                "{\"v\":1,\"issuedAt\":" + at(20) + ",\"withdrawn\":[]}")));
        // The list that came with an app update does the same.
        demoOver();
        assertNull(open("").use(text));
        assertEquals("ended", open(list).check().state);
    }

    @Test
    public void whatCannotBeReadIsNotWrittenOver() throws Exception {
        day(20);
        space.value = "{\"something\":1}";
        space.broken = true;
        LicenceStore s = open("");
        assertEquals("nobody is locked out by a broken file", "demo", s.check().state);
        assertNull(s.use(licence("MP-1", 20, 50, 0, "")));
        assertEquals("{\"something\":1}", space.value);
    }

    // ---------------------------------------------------------------- the lease

    @Test
    public void aLeaseIsRenewedInGoodTimeAndNotTooOften() throws Exception {
        day(0);
        LicenceStore s = open("");
        assertNull(s.use(licence("MP-1", 0, 300, 30, "")));
        List<String> asked = new ArrayList<>();
        boolean[] offline = {true};
        LicenceRenewal r = new LicenceRenewal(s, text -> {
            asked.add(text);
            if (offline[0]) throw new IOException("no internet");
            try {
                return licence("MP-1", 17, 300, 47, "");
            } catch (Exception e) {
                throw new IOException(e);
            }
        }, time, Runnable::run);
        day(14);
        r.tick();
        assertEquals(0, asked.size());
        day(16);
        r.tick();
        r.tick();
        assertEquals("once in six hours", 1, asked.size());
        time.steady += LicenceRenewal.EVERY_MS;
        day(17);
        offline[0] = false;
        r.tick();
        assertEquals(2, asked.size());
        assertEquals(at(47), s.check().until);
        time.steady += LicenceRenewal.EVERY_MS;
        r.tick();
        assertEquals("nothing is due now", 2, asked.size());
    }

    @Test
    public void withoutAnAddressThereIsNoServer() {
        assertNull(HttpLicenceServer.at("", null, time));
        assertNull("only https", HttpLicenceServer.at("http://example.com", null, time));
        new LicenceRenewal(open(""), null, time, r -> fail("nobody to ask")).tick();
    }
}
