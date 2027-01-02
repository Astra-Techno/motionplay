package com.astratechno.motionplay;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

/**
 * The operator's console for a phone in the same Wi-Fi: gives out one small page of its own
 * (assets/console/) and takes its messages at POST /m, which ConsolePhones checks. Nothing else can
 * be asked for. Apart from the phone camera's page (LinkServer) on purpose: another port, and it
 * runs only while the owner has switched it on at the desk.
 *
 * Limits: private addresses only, the exact Host (a page from the internet can't lead a browser
 * here under another name), a short time for everything that is read, small sizes, a few visitors
 * at a time and fewer from one address. Pure Java, unit tested.
 */
final class ConsoleServer {
    /** The page's files; null when there is none of that name. */
    interface Files {
        byte[] read(String name) throws IOException;
    }

    /** Whom to ask what a phone wants to know. Called on a visitor's own thread; may take a while. */
    interface Desk {
        /** What the desk answers, JSON; null: it did not answer. */
        String ask(ConsolePhones.Phone phone, String json);

        /** The list of phones has changed. */
        void phonesChanged();
    }

    static final int PORT = 47823;
    static final int ASK_MS = 3000;
    static final int MOST_HEAD_BYTES = 8192;
    static final int MOST_BODY_BYTES = 16 * 1024;
    private static final int AT_ONCE = 8;
    private static final int WAITING = 16;
    private static final int FROM_ONE = 4;

    /** What there is, and nothing else. */
    private static final String[][] PAGE = {
        {"/", "index.html", "text/html; charset=utf-8"},
        {"/console.js", "console.js", "text/javascript; charset=utf-8"},
        {"/crypto.js", "crypto.js", "text/javascript; charset=utf-8"},
        {"/console.css", "console.css", "text/css; charset=utf-8"},
    };
    /** connect-src http: because one page can look after several TVs of the same Wi-Fi. */
    static final String POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; "
            + "connect-src http:; img-src data:; base-uri 'none'; form-action 'none'; "
            + "frame-ancestors 'none'";
    private static final Pattern ORIGIN = Pattern.compile("http://([0-9.]{7,15}):([0-9]{1,5})");

    private final ServerSocket server;
    private final ConsolePhones phones;
    private final Files files;
    private final Desk desk;
    private final boolean alsoThisDevice;
    private final Map<InetAddress, Integer> visitors = new HashMap<>();
    private final ThreadPoolExecutor workers = new ThreadPoolExecutor(AT_ONCE, AT_ONCE, 5,
            TimeUnit.SECONDS, new ArrayBlockingQueue<>(WAITING), r -> {
                Thread t = new Thread(r, "console-visitor");
                t.setDaemon(true);
                return t;
            });

    /**
     * The usual port, or a free one when something else has it.
     *
     * @param alsoThisDevice tests only: 127.0.0.1 counts as the home network
     */
    ConsoleServer(int port, ConsolePhones phones, Files files, Desk desk, boolean alsoThisDevice)
            throws IOException {
        this.phones = phones;
        this.files = files;
        this.desk = desk;
        this.alsoThisDevice = alsoThisDevice;
        server = bind(port);
        workers.allowCoreThreadTimeOut(true);
        Thread t = new Thread(this::loop, "console-door");
        t.setDaemon(true);
        t.start();
    }

    private static ServerSocket bind(int port) throws IOException {
        ServerSocket s = new ServerSocket();
        try {
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(port));
            return s;
        } catch (IOException e) {
            s.close();
            return new ServerSocket(0);
        }
    }

    int port() {
        return server.getLocalPort();
    }

    /** The QR code's address; the browser keeps what is after the '#' to itself. */
    static String url(String address, int port, String secret) {
        return "http://" + address + ":" + port + "/#c=" + secret;
    }

    void close() {
        close(server);
        workers.shutdownNow();
    }

    private void loop() {
        while (!server.isClosed()) {
            Socket s;
            try {
                s = server.accept();
            } catch (IOException | RuntimeException e) {
                if (server.isClosed()) return;
                try {
                    Thread.sleep(200); // an error that stays must not spin
                } catch (InterruptedException stop) {
                    return;
                }
                continue;
            }
            InetAddress from = s.getInetAddress();
            if (!enter(from)) {
                close(s);
                continue;
            }
            try {
                workers.execute(() -> {
                    try {
                        answer(s);
                    } catch (IOException | RuntimeException ignored) {
                        // went away, took too long, or asked nonsense
                    } finally {
                        close(s);
                        leave(from);
                    }
                });
            } catch (RuntimeException full) {
                close(s);
                leave(from);
            }
        }
    }

    private boolean enter(InetAddress from) {
        synchronized (visitors) {
            Integer n = visitors.get(from);
            if (n != null && n >= FROM_ONE) return false;
            visitors.put(from, n == null ? 1 : n + 1);
            return true;
        }
    }

    private void leave(InetAddress from) {
        synchronized (visitors) {
            Integer n = visitors.get(from);
            if (n == null || n <= 1) visitors.remove(from);
            else visitors.put(from, n - 1);
        }
    }

    private static void close(java.io.Closeable c) {
        try {
            c.close();
        } catch (IOException ignored) {
            // closing anyway
        }
    }

    // ---------------------------------------------------------------- one visitor

    private void answer(Socket s) throws IOException {
        InTime in = new InTime(s, ASK_MS);
        OutputStream out = s.getOutputStream();
        String here = s.getLocalAddress().getHostAddress();
        if (!near(here) || !near(s.getInetAddress().getHostAddress())) return;
        Map<String, String> head = head(in);
        if (head == null) {
            say(out, "400 Bad Request", null);
            return;
        }
        if (!(here + ":" + server.getLocalPort()).equals(head.get("host"))) {
            say(out, "421 Misdirected Request", null);
            return;
        }
        String path = head.get(" path");
        if ("GET".equals(head.get(" method"))) {
            file(out, path);
        } else if ("POST".equals(head.get(" method")) && "/m".equals(path)) {
            message(in, out, head);
        } else {
            say(out, "404 Not Found", null);
        }
    }

    private boolean near(String address) {
        return LinkPage.isPrivateIpv4(address)
                || (alsoThisDevice && "127.0.0.1".equals(address));
    }

    /** Names in small letters; the first line as " method" and " path". Null: no proper request. */
    private static Map<String, String> head(InputStream in) throws IOException {
        Map<String, String> out = new HashMap<>();
        StringBuilder line = new StringBuilder();
        for (int total = 0; total < MOST_HEAD_BYTES; total++) {
            int c = in.read();
            if (c == -1) return null;
            if (c != '\n') {
                line.append((char) c);
                continue;
            }
            String l = line.toString().trim();
            line.setLength(0);
            if (out.isEmpty()) {
                String[] parts = l.split(" ");
                if (parts.length != 3 || !parts[2].startsWith("HTTP/1.")) return null;
                out.put(" method", parts[0]);
                out.put(" path", parts[1]);
            } else if (l.isEmpty()) {
                return out;
            } else {
                int colon = l.indexOf(':');
                if (colon <= 0) return null;
                String name = l.substring(0, colon).trim().toLowerCase(Locale.ROOT);
                // Two Hosts or two lengths: somebody plays tricks.
                if (out.put(name, l.substring(colon + 1).trim()) != null
                        && (name.equals("host") || name.equals("content-length")
                        || name.equals("origin"))) {
                    return null;
                }
            }
        }
        return null;
    }

    private void file(OutputStream out, String path) throws IOException {
        for (String[] f : PAGE) {
            if (!f[0].equals(path)) continue;
            byte[] body = files.read(f[1]);
            if (body == null) break;
            send(out, "200 OK", f[2], null, body);
            return;
        }
        say(out, "404 Not Found", null);
    }

    private void message(InputStream in, OutputStream out, Map<String, String> head)
            throws IOException {
        String origin = head.get("origin");
        if (!originOk(origin) || head.containsKey("transfer-encoding")) {
            say(out, "403 Forbidden", null);
            return;
        }
        int length = length(head.get("content-length"));
        if (length < 0) {
            say(out, "413 Content Too Large", null);
            return;
        }
        ByteArrayOutputStream body = new ByteArrayOutputStream(length);
        for (int i = 0; i < length; i++) {
            int c = in.read();
            if (c == -1) return;
            body.write(c);
        }
        Map<String, Object> m =
                FlatJson.read(new String(body.toByteArray(), StandardCharsets.UTF_8));
        boolean ownPage = origin.equals("http://" + head.get("host"));
        if (m != null && m.containsKey("p")) {
            String paired = ownPage ? phones.pair(m) : null;
            if (paired != null) desk.phonesChanged();
            if (paired == null) say(out, "403 Forbidden", null);
            else send(out, "200 OK", "application/json", null, paired);
            return;
        }
        ConsolePhones.Heard heard = m == null ? null : phones.hear(m);
        // Another page gets no word, not even why, unless the message proves who it is.
        if (heard == null || heard.phone == null) {
            say(out, "403 Forbidden", null);
            return;
        }
        String allowed = ownPage ? null : origin;
        if ("replay".equals(heard.problem)) {
            say(out, "409 Conflict", allowed);
            return;
        }
        send(out, "200 OK", "application/json", allowed, phones.answer(heard, said(heard)));
    }

    private String said(ConsolePhones.Heard heard) {
        if (heard.problem != null) return "{\"e\":\"" + heard.problem + "\"}";
        Map<String, Object> m = FlatJson.read(heard.text);
        if (m != null && "bye".equals(m.get("a"))) {
            phones.end(heard.phone.session);
            desk.phonesChanged();
            return "{\"e\":\"ended\"}";
        }
        String answer = desk.ask(heard.phone, heard.text);
        return answer == null ? "{\"e\":\"busy\"}" : answer;
    }

    private boolean originOk(String origin) {
        if (origin == null) return false;
        java.util.regex.Matcher m = ORIGIN.matcher(origin);
        return m.matches() && near(m.group(1));
    }

    private static int length(String text) {
        if (text == null || !text.matches("[0-9]{1,6}")) return -1;
        int n = Integer.parseInt(text);
        return n <= MOST_BODY_BYTES ? n : -1;
    }

    private static void say(OutputStream out, String status, String allowed) throws IOException {
        send(out, status, "text/plain; charset=utf-8", allowed, new byte[0]);
    }

    private static void send(OutputStream out, String status, String type, String allowed,
            String body) throws IOException {
        send(out, status, type, allowed, body.getBytes(StandardCharsets.UTF_8));
    }

    /** allowed: the other page that may read the answer, or null. */
    private static void send(OutputStream out, String status, String type, String allowed,
            byte[] body) throws IOException {
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\n"
                + "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\n"
                + "X-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\n"
                + "Content-Security-Policy: " + POLICY + "\r\n"
                + (allowed == null ? "" : "Access-Control-Allow-Origin: " + allowed
                        + "\r\nVary: Origin\r\n")
                + "Content-Length: " + body.length + "\r\nConnection: close\r\n\r\n")
                .getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }
}
