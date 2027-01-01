package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/** The link's real sockets, on this computer's own address. */
public class LinkNetworkTest {
    private static String ask(int port, String request) throws IOException {
        try (Socket s = new Socket(InetAddress.getLoopbackAddress(), port)) {
            s.setSoTimeout(10_000);
            s.getOutputStream().write(request.getBytes(StandardCharsets.US_ASCII));
            InputStream in = s.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            int c;
            while ((c = in.read()) != -1) out.write(c);
            return out.toString("UTF-8");
        }
    }

    @Test
    public void aSlowVisitorHoldsNobodyUpAndIsSentAway() throws Exception {
        LinkServer server = new LinkServer(0, host -> "page");
        List<Socket> slow = new ArrayList<>();
        try {
            for (int i = 0; i < 2; i++) {
                Socket s = new Socket(InetAddress.getLoopbackAddress(), server.port());
                s.getOutputStream().write('G');
                slow.add(s);
            }
            long t0 = System.nanoTime();
            // Not a home network address, so no page; but an answer, and at once.
            String got = ask(server.port(), "GET / HTTP/1.1\r\n\r\n");
            long ms = (System.nanoTime() - t0) / 1_000_000;
            assertTrue(got, got.startsWith("HTTP/1.1 400 "));
            assertTrue(got.contains("Content-Security-Policy: default-src 'none'; script-src 'sha256-"));
            assertTrue("took " + ms, ms < LinkServer.ASK_MS - 500);
            // One more letter now and then does not buy the slow one more time.
            Socket s = slow.get(0);
            s.setSoTimeout(LinkServer.ASK_MS + 3000);
            Thread drip = new Thread(() -> {
                try {
                    while (true) {
                        Thread.sleep(500);
                        s.getOutputStream().write('x');
                    }
                } catch (IOException | InterruptedException gone) {
                    // closed by the server
                }
            });
            drip.setDaemon(true);
            drip.start();
            int c;
            try {
                c = s.getInputStream().read();
            } catch (java.net.SocketException reset) {
                c = -1;
            }
            assertEquals("closed", -1, c);
        } finally {
            for (Socket s : slow) s.close();
            server.close();
        }
    }

    @Test
    public void aSocketThatBreaksIsOpenedAgain() throws Exception {
        List<DatagramSocket> opened = new ArrayList<>();
        CountDownLatch came = new CountDownLatch(1);
        AtomicInteger calls = new AtomicInteger();
        LinkSocket link = new LinkSocket(() -> {
            DatagramSocket s = new DatagramSocket(0, InetAddress.getLoopbackAddress());
            synchronized (opened) {
                opened.add(s);
            }
            return s;
        }, (data, length, from) -> {
            if (calls.incrementAndGet() == 1) throw new IllegalStateException("a bad packet");
            came.countDown();
        });
        link.start("test");
        try {
            int first = link.port();
            opened.get(0).close(); // the network card went away
            long until = System.nanoTime() + 10_000_000_000L;
            while (link.port() == first || link.port() <= 0) {
                assertTrue("opened again", System.nanoTime() < until);
                Thread.sleep(20);
            }
            LinkSocket other = new LinkSocket(() -> new DatagramSocket(0), (d, l, f) -> { });
            other.start("other");
            while (came.getCount() > 0 && System.nanoTime() < until) {
                other.send(new byte[] {1}, new InetSocketAddress(
                        InetAddress.getLoopbackAddress(), link.port()));
                came.await(50, TimeUnit.MILLISECONDS);
            }
            other.close();
            assertEquals("an exception did not end it", 0, came.getCount());
        } finally {
            link.close();
        }
        assertFalse(opened.size() > 4);
    }
}
