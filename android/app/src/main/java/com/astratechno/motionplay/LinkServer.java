package com.astratechno.motionplay;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Serves the one page behind the TV's QR code (LinkPage) on the home network. A few visitors at a
 * time, each with a short time for everything: a slow one, or one that never finishes asking,
 * holds nobody up. Pure Java.
 */
final class LinkServer {
    interface Page {
        /** The page for a visitor who reached this device at that address. */
        String html(String host);
    }

    /** A visitor must have asked, and a slow one must have read on, within this time. */
    static final int ASK_MS = 3000;
    private static final int MOST_ASKED_BYTES = 8192;
    private static final int AT_ONCE = 4;
    private static final int WAITING = 16;

    private final ServerSocket server;
    private final Page page;
    private final ThreadPoolExecutor workers = new ThreadPoolExecutor(AT_ONCE, AT_ONCE, 5,
            TimeUnit.SECONDS, new ArrayBlockingQueue<>(WAITING), r -> {
                Thread t = new Thread(r, "phone-camera-page");
                t.setDaemon(true);
                return t;
            });

    /** The usual port, or a free one when something else has it. */
    LinkServer(int port, Page page) throws IOException {
        this.page = page;
        server = bind(port);
        workers.allowCoreThreadTimeOut(true);
        Thread t = new Thread(this::loop, "phone-camera-door");
        t.setDaemon(true);
        t.start();
    }

    int port() {
        return server.getLocalPort();
    }

    void close() {
        try {
            server.close();
        } catch (IOException ignored) {
            // closing anyway
        }
        workers.shutdownNow();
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
            try {
                workers.execute(() -> answer(s));
            } catch (RuntimeException full) {
                close(s);
            }
        }
    }

    private void answer(Socket s) {
        try {
            s.setSoTimeout(ASK_MS);
            String path = readRequestPath(new InTime(s, ASK_MS));
            String host = s.getLocalAddress().getHostAddress();
            byte[] body = new byte[0];
            String status;
            if (path == null || !LinkPage.isPrivateIpv4(host)) {
                status = "400 Bad Request";
            } else if (path.equals("/") || path.startsWith("/?")) {
                status = "200 OK";
                body = page.html(host).getBytes(StandardCharsets.UTF_8);
            } else {
                status = "404 Not Found";
            }
            OutputStream out = s.getOutputStream();
            out.write(("HTTP/1.1 " + status + "\r\nContent-Type: text/html; charset=utf-8\r\n"
                    + "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\n"
                    + "X-Content-Type-Options: nosniff\r\nContent-Security-Policy: "
                    + LinkPage.POLICY + "\r\nContent-Length: " + body.length
                    + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            out.write(body);
            out.flush();
        } catch (IOException | RuntimeException ignored) {
            // the visitor went away, or took too long
        } finally {
            close(s);
        }
    }

    private static void close(Socket s) {
        try {
            s.close();
        } catch (IOException ignored) {
            // closing anyway
        }
    }

    /** The path of a GET request line, or null (at most 8 kB of headers are read). */
    static String readRequestPath(InputStream in) throws IOException {
        StringBuilder line = new StringBuilder();
        int total = 0;
        String first = null;
        int c;
        while ((c = in.read()) != -1 && total++ < MOST_ASKED_BYTES) {
            if (c == '\n') {
                String l = line.toString().trim();
                if (first == null) first = l;
                if (l.isEmpty()) break;
                line.setLength(0);
            } else {
                line.append((char) c);
            }
        }
        if (first == null) return null;
        String[] parts = first.split(" ");
        if (parts.length < 2 || !parts[0].equals("GET")) return null;
        return parts[1];
    }

    /** One time limit for all that is read, not a new one for each byte. */
    private static final class InTime extends InputStream {
        private final Socket socket;
        private final InputStream in;
        private final long untilNs;
        private final byte[] buf = new byte[1024];
        private int at;
        private int have;

        InTime(Socket socket, int ms) throws IOException {
            this.socket = socket;
            in = socket.getInputStream();
            untilNs = System.nanoTime() + ms * 1_000_000L;
        }

        @Override
        public int read() throws IOException {
            if (at == have) {
                long left = (untilNs - System.nanoTime()) / 1_000_000L;
                if (left <= 0) throw new SocketTimeoutException();
                socket.setSoTimeout((int) left);
                have = in.read(buf);
                at = 0;
                if (have <= 0) {
                    have = 0;
                    return -1;
                }
            }
            return buf[at++] & 0xff;
        }
    }
}
