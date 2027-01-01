package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** What really goes over the line, against a small server on this computer. */
public class AccountHttpTest {
    private interface Answer {
        void to(OutputStream out) throws Exception;
    }

    private final List<String> heads = Collections.synchronizedList(new ArrayList<>());
    private final List<String> bodies = Collections.synchronizedList(new ArrayList<>());
    private ServerSocket server;
    private volatile Answer answer;

    @Before
    public void start() throws IOException {
        server = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
        new Thread(() -> {
            while (!server.isClosed()) {
                try (Socket s = server.accept()) {
                    InputStream in = s.getInputStream();
                    StringBuilder head = new StringBuilder();
                    while (head.indexOf("\r\n\r\n") < 0) head.append((char) in.read());
                    String text = head.toString();
                    String small = text.toLowerCase(Locale.ROOT);
                    int at = small.indexOf("content-length: ");
                    int length = at < 0 ? 0 : Integer.parseInt(
                            small.substring(at + 16, small.indexOf('\r', at)));
                    ByteArrayOutputStream body = new ByteArrayOutputStream();
                    for (int i = 0; i < length; i++) body.write(in.read());
                    heads.add(text);
                    bodies.add(body.toString("UTF-8"));
                    answer.to(s.getOutputStream());
                } catch (Exception ignored) {
                    // the client hung up, or the test is over
                }
            }
        }).start();
    }

    @After
    public void stop() throws IOException {
        server.close();
    }

    private static Answer say(String status, String body, String... lines) {
        return out -> {
            byte[] b = body.getBytes(StandardCharsets.UTF_8);
            StringBuilder sb = new StringBuilder("HTTP/1.1 ").append(status).append("\r\n");
            for (String l : lines) sb.append(l).append("\r\n");
            out.write(sb.append("Content-Length: ").append(b.length).append("\r\nConnection: close\r\n\r\n")
                    .toString().getBytes(StandardCharsets.US_ASCII));
            out.write(b);
        };
    }

    private AccountHttp http(String version, int readMs, int wholeMs) {
        return new AccountHttp("http://127.0.0.1:" + server.getLocalPort() + "/api/v1", version,
                "android-tv", 2000, readMs, wholeMs);
    }

    private AccountSession.Answer ask(AccountHttp http, String method, String path, String body,
            String access, AccountStop stop) throws IOException {
        return http.ask(new AccountSession.Question(method, path, body, access, "install-1", "ta"), stop);
    }

    private static void has(String head, String line) {
        assertTrue(line + " in\n" + head, head.toLowerCase(Locale.ROOT).contains(
                "\r\n" + line.toLowerCase(Locale.ROOT) + "\r\n"));
    }

    private static void hasNot(String head, String name) {
        assertFalse(name + " in\n" + head, head.toLowerCase(Locale.ROOT).contains(name.toLowerCase(Locale.ROOT)));
    }

    @Test
    public void everyRequestSaysWhoAsks() throws Exception {
        answer = say("200 OK", "{\"ok\":true,\"name\":\"அனு\"}");
        AccountSession.Answer a = ask(http("1.4", 2000, 5000), "GET", "/games?page=1", null, null, new AccountStop());
        assertEquals(200, a.status);
        assertEquals("{\"ok\":true,\"name\":\"அனு\"}", a.body);
        String head = heads.get(0);
        assertTrue(head, head.startsWith("GET /api/v1/games?page=1 HTTP/1.1\r\n"));
        has(head, "X-Client: app");
        has(head, "X-Install: install-1");
        has(head, "X-App-Version: 1.4");
        has(head, "X-Device: android-tv");
        has(head, "X-Lang: ta");
        hasNot(head, "Authorization");
        hasNot(head, "Origin");
        hasNot(head, "X-HTTP-Method-Override");
    }

    @Test
    public void changesAreSentAsPost() throws Exception {
        answer = say("200 OK", "{\"ok\":true}");
        AccountHttp http = http("", 2000, 5000);
        ask(http, "PATCH", "/account", "{\"name\":\"அனு\"}", "token-1", new AccountStop());
        ask(http, "DELETE", "/profiles/a", null, "token-1", new AccountStop());
        ask(http, "POST", "/auth/logout", null, null, new AccountStop());
        assertTrue(heads.get(0).startsWith("POST /api/v1/account HTTP/1.1\r\n"));
        has(heads.get(0), "X-HTTP-Method-Override: PATCH");
        has(heads.get(0), "Authorization: Bearer token-1");
        has(heads.get(0), "Content-Type: application/json");
        hasNot(heads.get(0), "X-App-Version");
        assertEquals("{\"name\":\"அனு\"}", bodies.get(0));
        assertTrue(heads.get(1).startsWith("POST /api/v1/profiles/a HTTP/1.1\r\n"));
        has(heads.get(1), "X-HTTP-Method-Override: DELETE");
        assertEquals("{}", bodies.get(1));
        hasNot(heads.get(2), "X-HTTP-Method-Override");
    }

    @Test
    public void refusalsHaveABodyToo() throws Exception {
        answer = say("429 Too Many Requests", "{\"ok\":false,\"error\":\"rate_limited\",\"retryAfter\":60}");
        AccountSession.Answer a = ask(http("", 2000, 5000), "GET", "/games", null, null, new AccountStop());
        assertEquals(429, a.status);
        assertTrue(a.body.contains("retryAfter"));
        answer = say("401 Unauthorized", "{\"ok\":false,\"error\":\"sign_in\"}");
        a = ask(http("", 2000, 5000), "POST", "/profiles", "{}", "token-1", new AccountStop());
        assertEquals(401, a.status);
        assertTrue(a.body.contains("sign_in"));
    }

    @Test
    public void neverGoesToAnotherAddress() {
        answer = say("302 Found", "", "Location: http://127.0.0.1:" + server.getLocalPort() + "/elsewhere");
        assertThrows(AccountSession.Strange.class,
                () -> ask(http("", 2000, 5000), "GET", "/games", null, "token-1", new AccountStop()));
        assertEquals(1, heads.size());
    }

    @Test
    public void tooLongTooSlowOrNobodyThere() throws Exception {
        answer = say("200 OK", new String(new char[2 * 1024 * 1024 + 100]).replace('\0', ' '));
        assertThrows(AccountSession.Strange.class,
                () -> ask(http("", 2000, 20_000), "GET", "/games", null, null, new AccountStop()));
        answer = out -> Thread.sleep(600);
        assertThrows(SocketTimeoutException.class,
                () -> ask(http("", 200, 5000), "GET", "/games", null, null, new AccountStop()));
        answer = out -> {
            out.write("HTTP/1.1 200 OK\r\nContent-Length: 1000\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
            for (int i = 0; i < 100; i++) {
                out.write(' ');
                out.flush();
                Thread.sleep(20);
            }
        };
        assertThrows("a few bytes now and then", SocketTimeoutException.class,
                () -> ask(http("", 2000, 300), "GET", "/games", null, null, new AccountStop()));
        AccountHttp http = http("", 200, 500);
        server.close();
        IOException e = assertThrows(IOException.class,
                () -> ask(http, "GET", "/games", null, null, new AccountStop()));
        assertFalse(e instanceof AccountSession.Strange);
    }

    @Test
    public void canBeTakenBackWhileItWaits() throws Exception {
        answer = out -> Thread.sleep(3000);
        AccountStop stop = new AccountStop();
        new Thread(() -> {
            try {
                while (heads.isEmpty()) Thread.sleep(10);
                Thread.sleep(50);
            } catch (InterruptedException ignored) {
                // the test is over
            }
            stop.stop();
        }).start();
        long began = System.nanoTime();
        assertNotNull(assertThrows(IOException.class,
                () -> ask(http("", 10_000, 20_000), "GET", "/games", null, null, stop)));
        assertTrue("at once", System.nanoTime() - began < 2_000_000_000L);
        assertTrue(stop.stopped());
    }
}
