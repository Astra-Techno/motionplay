package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.InetAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

/**
 * The console for a phone: who is let in, what is refused, and that the messages are the same as
 * the page's (console-vectors.jsonl, made by tests/unit/helpers/consoleTv.mjs).
 */
public class ConsoleTest {
    private final LinkTest.Time time = new LinkTest.Time();
    private final ConsolePhones phones = new ConsolePhones(time, "டிவி 1");
    private final List<String> asked = new ArrayList<>();
    private int changes;
    private ConsoleServer server;
    private String host;

    @Before
    public void open() throws IOException {
        server = new ConsoleServer(0, phones,
                name -> name.equals("crypto.js") ? null : ("<" + name + ">").getBytes(
                        StandardCharsets.UTF_8),
                new ConsoleServer.Desk() {
                    @Override
                    public String ask(ConsolePhones.Phone phone, String json) {
                        synchronized (asked) {
                            asked.add(phone.name + " " + json);
                        }
                        return json.contains("nobody") ? null : "{\"a\":\"state\"}";
                    }

                    @Override
                    public void phonesChanged() {
                        changes++;
                    }
                }, true);
        host = "127.0.0.1:" + server.port();
    }

    @After
    public void close() {
        server.close();
    }

    // ---------------------------------------------------------------- a phone

    /** What the page does, in Java. */
    private final class Visitor {
        final String id = LinkCrypto.text(LinkCrypto.random(16));
        final String name;
        String session;
        byte[] keys;
        long counter = 100;

        Visitor(String name) {
            this.name = name;
        }

        String request(byte[] secret, String nonce) {
            String m = LinkCrypto.text(LinkCrypto.hmac(secret,
                    ("mp-console 1|pair|" + id + "|" + nonce + "|" + name)
                            .getBytes(StandardCharsets.UTF_8)));
            return "{\"p\":\"" + id + "\",\"n\":\"" + nonce + "\",\"w\":\"" + name + "\",\"m\":\""
                    + m + "\"}";
        }

        Visitor pair() throws IOException {
            byte[] secret = LinkCrypto.bytes(phones.secret(), 16);
            String nonce = LinkCrypto.text(LinkCrypto.random(16));
            String got = post(request(secret, nonce), "http://" + host);
            assertTrue(got, got.startsWith("HTTP/1.1 200"));
            Map<String, Object> m = FlatJson.read(body(got));
            session = (String) m.get("s");
            keys = ConsolePhones.keys(secret, nonce, (String) m.get("n"), session);
            return this;
        }

        String message(String text, long at) {
            return ConsolePhones.sealed(LinkCrypto.part(keys, 0, 32), LinkCrypto.part(keys, 32, 32),
                    "up", session, ++counter, at, LinkCrypto.text(LinkCrypto.random(12)), text);
        }

        /** What the TV says to this message, in the clear; the status line when it says nothing. */
        String send(String message) throws IOException {
            String got = post(message, "http://" + host);
            if (!got.startsWith("HTTP/1.1 200")) return got.substring(9, 12);
            return read(body(got));
        }

        /** Made again with the keys for answers: it must come out the same. */
        String read(String answer) {
            Map<String, Object> m = FlatJson.read(answer);
            assertEquals(counter, m.get("c"));
            byte[] hidden = Base64.getUrlDecoder().decode((String) m.get("b"));
            byte[] proof = LinkCrypto.part(keys, 64, 32);
            byte[] hide = LinkCrypto.part(keys, 96, 32);
            // Laying the same bytes over it once more gives the text back.
            String twice = ConsolePhones.sealed(proof, hide, "down", session, counter,
                    (Long) m.get("t"), (String) m.get("n"), "\0".repeat(hidden.length));
            byte[] over = Base64.getUrlDecoder().decode((String) FlatJson.read(twice).get("b"));
            for (int i = 0; i < hidden.length; i++) hidden[i] ^= over[i];
            String text = new String(hidden, StandardCharsets.UTF_8);
            assertEquals(answer, ConsolePhones.sealed(proof, hide, "down", session, counter,
                    (Long) m.get("t"), (String) m.get("n"), text));
            return text;
        }

        String ask(String text) throws IOException {
            return send(message(text, time.wall));
        }
    }

    private String post(String body, String origin) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        return ask("POST /m HTTP/1.1\r\nHost: " + host + "\r\n"
                + (origin == null ? "" : "Origin: " + origin + "\r\n")
                + "Content-Length: " + bytes.length + "\r\n\r\n" + body);
    }

    private String ask(String request) throws IOException {
        try (Socket s = new Socket(InetAddress.getLoopbackAddress(), server.port())) {
            s.setSoTimeout(10_000);
            s.getOutputStream().write(request.getBytes(StandardCharsets.UTF_8));
            InputStream in = s.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            int c;
            while ((c = in.read()) != -1) out.write(c);
            return out.toString("UTF-8");
        }
    }

    private static String body(String answer) {
        return answer.substring(answer.indexOf("\r\n\r\n") + 4);
    }

    private String get(String path, String host) throws IOException {
        return ask("GET " + path + " HTTP/1.1\r\nHost: " + host + "\r\n\r\n");
    }

    private static void status(String want, String got) {
        assertTrue(want + " but " + got, got.startsWith("HTTP/1.1 " + want));
    }

    // ---------------------------------------------------------------- the shared messages

    @Test
    public void makesTheSameMessagesAsThePage() throws IOException {
        int seen = 0;
        try (InputStream in = getClass().getResourceAsStream("/console-vectors.jsonl")) {
            BufferedReader r =
                    new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
            String line;
            while ((line = r.readLine()) != null) {
                Map<String, Object> c = FlatJson.read(line);
                assertNotNull(line, c);
                seen++;
                if (c.get("do").equals("keys")) {
                    assertEquals(c.get("keys"), LinkCrypto.text(ConsolePhones.keys(
                            LinkCrypto.bytes((String) c.get("secret"), 16), (String) c.get("pn"),
                            (String) c.get("n"), (String) c.get("s"))));
                } else if (c.get("do").equals("pair")) {
                    phones.useSecret(LinkCrypto.bytes((String) c.get("secret"), 16));
                    assertNotNull(phones.pair(c));
                } else if (c.get("do").equals("seal")) {
                    byte[] keys = Base64.getUrlDecoder().decode((String) c.get("keys"));
                    int at = c.get("way").equals("up") ? 0 : 64;
                    Map<String, Object> m = FlatJson.read(ConsolePhones.sealed(
                            LinkCrypto.part(keys, at, 32), LinkCrypto.part(keys, at + 32, 32),
                            (String) c.get("way"), (String) c.get("s"), (Long) c.get("c"),
                            (Long) c.get("t"), (String) c.get("n"), (String) c.get("text")));
                    assertEquals(c.get("b"), m.get("b"));
                    assertEquals(c.get("m"), m.get("m"));
                }
            }
        }
        assertTrue(seen >= 15);
    }

    // ---------------------------------------------------------------- the page

    @Test
    public void givesOutThePageAndNothingElse() throws IOException {
        String page = get("/", host);
        status("200", page);
        assertEquals("<index.html>", body(page));
        assertTrue(page.contains("\r\nContent-Security-Policy: default-src 'none'; "));
        assertTrue(page.contains("frame-ancestors 'none'"));
        assertFalse(page.contains("Access-Control-Allow-Origin"));
        status("200", get("/console.js", host));
        for (String path : new String[] {"/../index.html", "/index.html", "/m", "/?x", "//",
                "/web/index.html", "/crypto.js"}) {
            status("404", get(path, host));
        }
        status("404", ask("POST /x HTTP/1.1\r\nHost: " + host + "\r\n\r\n"));
        status("404", ask("OPTIONS /m HTTP/1.1\r\nHost: " + host + "\r\n\r\n"));
    }

    @Test
    public void anotherHostIsRefused() throws IOException {
        status("421", get("/", "evil.example"));
        status("421", get("/", "127.0.0.1"));
        status("421", get("/", "127.0.0.1:1"));
        status("421", ask("GET / HTTP/1.1\r\n\r\n"));
        status("400", ask("GET / HTTP/1.1\r\nHost: " + host + "\r\nHost: evil\r\n\r\n"));
        status("400", ask("nonsense\r\n\r\n"));
    }

    @Test
    public void onlyPagesOfTheHomeNetworkMaySendMessages() throws IOException {
        Visitor v = new Visitor("A").pair();
        String m = v.message("{}", time.wall);
        for (String origin : new String[] {null, "null", "https://127.0.0.1:1", "http://8.8.8.8:80",
                "http://evil.example", "http://192.168.1.5.evil.example:80"}) {
            status("403", post(m, origin));
        }
        // The page of another TV: it may read the answer, because the message proves itself.
        String got = post(m, "http://192.168.1.5:47823");
        status("200", got);
        assertTrue(got.contains("\r\nAccess-Control-Allow-Origin: http://192.168.1.5:47823\r\n"));
        assertEquals("{\"a\":\"state\"}", v.read(body(got)));
        // Without proof it learns nothing, and it can't pair from there.
        got = post(m.replace("\"m\":\"", "\"m\":\"A"), "http://192.168.1.5:47823");
        status("403", got);
        assertFalse(got.contains("Access-Control"));
        String nonce = LinkCrypto.text(LinkCrypto.random(16));
        status("403", post(new Visitor("B").request(LinkCrypto.bytes(phones.secret(), 16), nonce),
                "http://192.168.1.5:47823"));
    }

    @Test
    public void sizesAndTimesHaveLimits() throws Exception {
        String start = "POST /m HTTP/1.1\r\nHost: " + host + "\r\nOrigin: http://" + host + "\r\n";
        status("413", ask(start + "\r\n"));
        status("413", ask(start + "Content-Length: 16385\r\n\r\n"));
        status("413", ask(start + "Content-Length: -1\r\n\r\n"));
        status("403", ask(start + "Transfer-Encoding: chunked\r\nContent-Length: 2\r\n\r\n{}"));
        status("400", ask("GET / HTTP/1.1\r\nX: " + "x".repeat(ConsoleServer.MOST_HEAD_BYTES)
                + "\r\n\r\n"));
        // Slow ones, one letter at a time: each is sent away in time, and holds up nobody.
        long from = System.nanoTime();
        try (Socket slow = new Socket(InetAddress.getLoopbackAddress(), server.port())) {
            slow.setSoTimeout(10_000);
            Thread drip = new Thread(() -> {
                try {
                    while (true) {
                        slow.getOutputStream().write('G');
                        Thread.sleep(300);
                    }
                } catch (IOException | InterruptedException done) {
                    // sent away
                }
            });
            drip.start();
            status("200", get("/", host));
            assertTrue("nobody waits for it", ms(from) < 2000);
            try {
                assertEquals(-1, slow.getInputStream().read());
            } catch (IOException reset) {
                // also gone
            }
            assertTrue("" + ms(from), ms(from) < ConsoleServer.ASK_MS + 2500);
            drip.join();
        }
    }

    private static long ms(long from) {
        return (System.nanoTime() - from) / 1_000_000;
    }

    @Test
    public void oneAddressCannotTakeEveryPlace() throws Exception {
        List<Socket> open = new ArrayList<>();
        try {
            for (int i = 0; i < 4; i++) {
                open.add(new Socket(InetAddress.getLoopbackAddress(), server.port()));
            }
            Thread.sleep(200);
            String got;
            try {
                got = get("/", host);
            } catch (IOException reset) {
                got = "";
            }
            assertEquals("the fifth is sent away at once", "", got);
        } finally {
            for (Socket s : open) s.close();
        }
        Thread.sleep(200);
        status("200", get("/", host));
    }

    // ---------------------------------------------------------------- who may ask

    @Test
    public void aPairedPhoneIsHeardAndAnswered() throws IOException {
        Visitor v = new Visitor("Anu").pair();
        assertEquals("{\"a\":\"state\"}", v.ask("{\"a\":\"state\"}"));
        assertEquals("Anu {\"a\":\"state\"}", asked.get(0));
        assertEquals("the desk did not answer", "{\"e\":\"busy\"}", v.ask("nobody"));
        assertEquals(1, changes);
    }

    @Test
    public void nothingIsReadableOnTheWay() throws IOException {
        Visitor v = new Visitor("Anu").pair();
        String m = v.message("{\"a\":\"pin\",\"pin\":\"4711\"}", time.wall);
        assertFalse(m.contains("4711") || m.contains("pin"));
        byte[] body = Base64.getUrlDecoder().decode((String) FlatJson.read(m).get("b"));
        assertFalse(new String(body, StandardCharsets.ISO_8859_1).contains("4711"));
        // The same words twice look different.
        assertNotEquals(FlatJson.read(m).get("b"), FlatJson.read(
                v.message("{\"a\":\"pin\",\"pin\":\"4711\"}", time.wall)).get("b"));
    }

    @Test
    public void aCodeIsGoodForOnePhoneAndTenMinutes() throws IOException {
        byte[] first = LinkCrypto.bytes(phones.secret(), 16);
        String nonce = LinkCrypto.text(LinkCrypto.random(16));
        new Visitor("A").pair();
        assertFalse(phones.secret().equals(LinkCrypto.text(first)));
        status("403", post(new Visitor("B").request(first, nonce), "http://" + host));
        byte[] second = LinkCrypto.bytes(phones.secret(), 16);
        status("403", post(new Visitor("B").request(LinkCrypto.random(16), nonce),
                "http://" + host));
        time.steady += ConsolePhones.CODE_MS;
        status("403", post(new Visitor("B").request(second, nonce), "http://" + host));
        assertFalse(phones.secret().equals(LinkCrypto.text(second)));
        new Visitor("B").pair();
    }

    @Test
    public void aMessageCountsOnceAndOnlyUnchanged() throws IOException {
        Visitor v = new Visitor("A").pair();
        String stop = v.message("{\"a\":\"do\"}", time.wall);
        assertEquals("{\"a\":\"state\"}", v.send(stop));
        assertEquals("heard once more", "409", v.send(stop));
        String next = v.message("{\"a\":\"do\"}", time.wall);
        for (String part : new String[] {"s", "c", "t", "n", "b", "m"}) {
            Object old = FlatJson.read(next).get(part);
            String changed = old instanceof Long ? next.replace(":" + old, ":" + ((Long) old + 1))
                    : next.replace("\"" + old, "\"" + (((String) old).startsWith("A") ? "B" : "A")
                            + ((String) old).substring(1));
            assertNotEquals(next, changed);
            assertEquals(part, "403", v.send(changed));
        }
        assertEquals("the real one still counts", "{\"a\":\"state\"}", v.send(next));
        assertEquals(2, asked.size());
        // An answer of the TV can't be sent back to it as a question.
        String down = ConsolePhones.sealed(LinkCrypto.part(v.keys, 64, 32),
                LinkCrypto.part(v.keys, 96, 32), "down", v.session, 999, time.wall,
                LinkCrypto.text(LinkCrypto.random(12)), "{}");
        assertEquals("403", v.send(down));
    }

    @Test
    public void anOldMessageIsNotTakenLater() throws IOException {
        Visitor v = new Visitor("A").pair();
        String held = v.message("{\"a\":\"do\"}", time.wall);
        time.wall += ConsolePhones.CLOCK_MS + 1;
        assertEquals("{\"e\":\"time\"}", v.send(held));
        assertEquals(0, asked.size());
        assertEquals("{\"a\":\"state\"}", v.ask("{}"));
    }

    @Test
    public void twoPhonesAtOnceAndOneIsSentAway() throws IOException {
        Visitor a = new Visitor("Anu").pair();
        Visitor b = new Visitor("Banu").pair();
        assertEquals("{\"a\":\"state\"}", a.ask("{}"));
        assertEquals("{\"a\":\"state\"}", b.ask("{}"));
        String list = phones.json();
        assertTrue(list, list.contains("\"name\":\"Anu\"") && list.contains("\"name\":\"Banu\""));
        // A message of one under the name of the other.
        String mixed = a.message("{}", time.wall).replace(a.session, b.session);
        assertEquals("403", a.send(mixed));
        assertTrue(phones.end(a.session));
        assertFalse(phones.end(a.session));
        assertEquals("it is told", "{\"e\":\"ended\"}", a.ask("{}"));
        assertEquals("{\"a\":\"state\"}", b.ask("{}"));
        assertFalse(phones.json().contains("Anu"));
        assertEquals("it goes by itself", "{\"e\":\"ended\"}", b.ask("{\"a\":\"bye\"}"));
        assertEquals("[]", phones.json());
    }

    @Test
    public void aPairingLivesTwelveHoursAndThereIsRoomForSix() throws IOException {
        Visitor v = new Visitor("0").pair();
        for (int i = 1; i < ConsolePhones.MOST; i++) new Visitor("" + i).pair();
        String nonce = LinkCrypto.text(LinkCrypto.random(16));
        String secret = phones.secret();
        assertEquals("{\"e\":\"full\"}", body(post(
                new Visitor("7").request(LinkCrypto.bytes(secret, 16), nonce), "http://" + host)));
        v.pair(); // the same phone once more takes no second place
        assertEquals(ConsolePhones.MOST, phones.json().split("\"id\"").length - 1);
        time.steady += ConsolePhones.LIFE_MS;
        assertEquals("403", v.ask("{}"));
        assertEquals("[]", phones.json());
        new Visitor("8").pair();
    }

    // ---------------------------------------------------------------- the page where the desk is

    @Test
    public void questionsGoToThePageAndComeBack() {
        AtomicReference<ConsoleQuestions> q = new AtomicReference<>();
        List<String> sent = new ArrayList<>();
        q.set(new ConsoleQuestions(json -> {
            sent.add(json);
            Map<String, Object> m = FlatJson.read(json);
            assertEquals("console", m.get("t"));
            assertEquals("{\"a\":\"x\"}", m.get("ask"));
            int id = ((Long) m.get("id")).intValue();
            q.get().answer(id + 1, "another"); // nobody waits for that one
            q.get().answer(id, "first");
            q.get().answer(id, "too late");
        }));
        phones.useSecret(new byte[16]);
        Visitor v = new Visitor("A \\u0022quote\\u0022");
        assertNull(phones.pair(FlatJson.read("{}")));
        String nonce = LinkCrypto.text(LinkCrypto.random(16));
        String name = "A \"quote\"";
        String tag = LinkCrypto.text(LinkCrypto.hmac(new byte[16], ("mp-console 1|pair|" + v.id
                + "|" + nonce + "|" + name).getBytes(StandardCharsets.UTF_8)));
        Map<String, Object> m = FlatJson.read(v.request(new byte[16], nonce));
        assertEquals(name, m.get("w"));
        m.put("m", tag);
        Map<String, Object> a = FlatJson.read(phones.pair(m));
        v.session = (String) a.get("s");
        v.keys = ConsolePhones.keys(new byte[16], nonce, (String) a.get("n"), v.session);
        ConsolePhones.Phone p = phones.hear(FlatJson.read(v.message("{}", time.wall))).phone;
        assertEquals("first", q.get().ask(p, "{\"a\":\"x\"}"));
        assertEquals(1, sent.size());
    }
}
