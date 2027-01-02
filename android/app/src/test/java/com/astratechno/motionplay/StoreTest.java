package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.ArrayList;
import java.util.List;

/** What the page may store, and the chain through the logs. The database itself needs a device. */
public class StoreTest {
    private static String page(String op, String ns, String key, String value) {
        return StoreRules.problem(op, ns, key, value, true);
    }

    @Test
    public void thePageStoresItsOwnThings() {
        assertNull(page("put", "sessions", "2027-01-08/1", "{}"));
        assertNull(page("get", "sessions", "a b தமிழ்", null));
        assertNull(page("del", "studio.packages", "x", null));
        assertNull(page("list", "sessions", null, null));
        assertNull(page("list", "sessions", "", "after"));
        assertNull(page("append", "log.sessions", "started", "{}"));
    }

    @Test
    public void licencesAndMoneyAreWrittenByTheAppOnly() {
        for (String ns : new String[] {"licence", "money", "money.today", "native", "native-x",
                "log.money", "log.licence.events"}) {
            String op = ns.startsWith("log.") ? "append" : "put";
            assertEquals(ns, "reserved", page(op, ns, "k", "1"));
            assertNull("the app itself", StoreRules.problem(op, ns, "k", "1", false));
            assertNull("reading is fine", page("get", ns, "1", null));
        }
        assertEquals("reserved", page("del", "licence", "k", null));
        assertNull("only whole words", page("put", "moneybox", "k", "1"));
    }

    @Test
    public void aLogIsOnlyAddedTo() {
        assertEquals("append_only", page("put", "log.sessions", "1", "x"));
        assertEquals("append_only", page("del", "log.sessions", "1", null));
        assertEquals("append_only", StoreRules.problem("del", "log.money", "1", null, false));
        assertEquals("not_a_log", page("append", "sessions", "1", "x"));
    }

    @Test
    public void strangeNamesAndBigValuesAreRefused() {
        assertEquals("unknown", page("drop", "a", "k", null));
        for (String ns : new String[] {null, "", "A", "a b", "a'--", "log.", ".a", "a..b", "1a",
                "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}) {
            assertEquals(ns, "bad_name", page("get", ns, "k", null));
        }
        assertEquals("bad_key", page("get", "a", null, null));
        assertEquals("bad_key", page("get", "a", "", null));
        assertEquals("bad_key", page("get", "a", "x\n", null));
        assertEquals("bad_key", page("get", "a", new String(new char[121]).replace('\0', 'k'), null));
        assertEquals("no_value", page("put", "a", "k", null));
        String most = new String(new char[StoreRules.MOST_VALUE_BYTES]).replace('\0', 'x');
        assertNull(page("put", "a", "k", most));
        assertEquals("too_big", page("put", "a", "k", most + "x"));
        assertEquals("counted in bytes", "too_big",
                page("put", "a", "k", most.substring(most.length() / 2).replace('x', 'த')));
    }

    @Test
    public void aChangedLogShows() {
        List<LedgerChain.Entry> log = new ArrayList<>();
        LedgerChain.Entry last = null;
        for (int i = 0; i < 5; i++) {
            last = LedgerChain.next(last, "log.money", 1000 + i, "paid", "{\"rupees\":" + 100 * i + "}");
            log.add(last);
        }
        assertEquals(5, last.n);
        assertEquals(64, last.hash.length());
        assertEquals(0, LedgerChain.firstWrong(null, log));
        assertEquals("from the middle", 0, LedgerChain.firstWrong(log.get(1), log.subList(2, 5)));

        LedgerChain.Entry e = log.get(2);
        List<LedgerChain.Entry> changed = new ArrayList<>(log);
        changed.set(2, new LedgerChain.Entry(e.ns, e.n, e.at, e.kind, "{\"rupees\":1}", e.prev, e.hash));
        assertEquals("a changed amount", 3, LedgerChain.firstWrong(null, changed));
        // Changed with a fitting hash of its own: then the next one does not follow it.
        changed.set(2, LedgerChain.next(log.get(1), e.ns, e.at, e.kind, "{\"rupees\":1}"));
        assertEquals(4, LedgerChain.firstWrong(null, changed));
        List<LedgerChain.Entry> without = new ArrayList<>(log);
        without.remove(1);
        assertEquals("one taken out", 2, LedgerChain.firstWrong(null, without));
        assertNotEquals("parts can't be shifted", LedgerChain.hash("log.a", 1, 2, "ab", "c", ""),
                LedgerChain.hash("log.a", 1, 2, "a", "bc", ""));
    }

    @Test
    public void oldEntriesPressedTogetherAreTheSameEntries() {
        List<LedgerChain.Entry> log = new ArrayList<>();
        LedgerChain.Entry last = null;
        int chars = 0;
        for (int i = 0; i < 500; i++) {
            String value = "{\"station\":\"a-station\",\"seq\":" + i + ",\"events\":[{\"kind\":"
                    + "\"round_played\",\"alias\":\"தமிழ்\",\"score\":" + i * 7 + "}]}";
            last = LedgerChain.next(last, "log.desk", 1000 + i, "entry", value);
            log.add(last);
            chars += value.length();
        }
        List<LedgerChain.Entry> old = log.subList(100, 400);
        byte[] small = Pressed.entries(old);
        assertTrue("a good deal smaller", small.length * 6 < chars);
        List<LedgerChain.Entry> again =
                Pressed.entries(small, "log.desk", 101, log.get(99).hash);
        assertEquals(300, again.size());
        for (int i = 0; i < 300; i++) {
            assertEquals(old.get(i).n, again.get(i).n);
            assertEquals(old.get(i).at, again.get(i).at);
            assertEquals(old.get(i).kind, again.get(i).kind);
            assertEquals(old.get(i).value, again.get(i).value);
            assertEquals(old.get(i).hash, again.get(i).hash);
        }
        assertEquals("the chain goes on", 0,
                LedgerChain.firstWrong(again.get(299), log.subList(400, 500)));
        assertNotEquals("another beginning shows at the end", old.get(299).hash,
                Pressed.entries(small, "log.desk", 101, "x").get(299).hash);
    }

    @Test
    public void onlyLongValuesArePressed() {
        assertNull(Pressed.value("{\"short\":true}"));
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < 2000; i++) sb.append("{\"id\":").append(i).append(",\"a\":\"அ\"},");
        String text = sb.append("0]").toString();
        byte[] small = Pressed.value(text);
        assertTrue(small.length * 4 < text.length());
        assertEquals(text, Pressed.value(small));
    }

    @Test
    public void thePageAsksForPacksAndRoom() {
        assertNull(page("pack", "log.desk", "500", null));
        assertEquals("not_a_log", page("pack", "desk", "500", null));
        assertEquals("reserved", page("pack", "log.money", "5", null));
        assertNull(page("room", "native", null, null));
    }

    @Test
    public void aLongListComesInParts() {
        StoreListing l = new StoreListing();
        assertEquals("{\"items\":[],\"more\":false}", l.json());
        assertTrue(l.add("a", 5, null, "1"));
        assertTrue(l.add("b", 6, "paid", "\"x\""));
        assertEquals("{\"items\":[{\"key\":\"a\",\"at\":5,\"value\":\"1\"},{\"key\":\"b\",\"at\":6,"
                + "\"kind\":\"paid\",\"value\":\"\\\"x\\\"\"}],\"more\":false}", l.json());
        String big = new String(new char[StoreRules.MOST_VALUE_BYTES]).replace('\0', 'x');
        int n = 0;
        StoreListing full = new StoreListing();
        while (full.add("k" + n, 1, null, big)) n++;
        assertEquals("about a megabyte", 3, n);
        assertTrue(full.json().endsWith("],\"more\":true}"));
        StoreListing many = new StoreListing();
        for (int i = 0; i < StoreRules.MOST_LISTED; i++) assertTrue(many.add("k" + i, 1, null, "1"));
        assertFalse(many.add("one too many", 1, null, "1"));
    }

    @Test
    public void theAnswerToThePage() {
        assertEquals("{\"t\":\"stored\",\"id\":3,\"ok\":true,\"value\":\"{\\\"a\\\":1}\"}",
                PoseJson.stored(3, true, "{\"a\":1}", null));
        assertEquals("{\"t\":\"stored\",\"id\":4,\"ok\":false,\"code\":\"reserved\"}",
                PoseJson.stored(4, false, null, "reserved"));
        assertFalse(PoseJson.stored(5, true, null, null).contains("value"));
        assertTrue(PoseJson.stored(5, true, null, null).endsWith("\"ok\":true}"));
    }
}
