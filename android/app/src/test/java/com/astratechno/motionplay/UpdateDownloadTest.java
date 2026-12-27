package com.astratechno.motionplay;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/** Against a small server on this computer that breaks off, stalls, redirects or lies. */
public class UpdateDownloadTest {
    /** Answers one request: `from` is where a resumed download goes on, or 0. */
    private interface Answer {
        void to(String path, int from, OutputStream out) throws IOException;
    }

    @Rule
    public final TemporaryFolder folder = new TemporaryFolder();
    private final byte[] app = new byte[300_000];
    private final List<String> asked = Collections.synchronizedList(new ArrayList<>());
    private ServerSocket server;
    private volatile Answer answer;
    private File part;
    private File to;

    @Before
    public void start() throws IOException {
        new Random(7).nextBytes(app);
        part = new File(folder.getRoot(), "a.part");
        to = new File(folder.getRoot(), "a.apk");
        server = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
        new Thread(() -> {
            while (!server.isClosed()) {
                try (Socket s = server.accept()) {
                    BufferedReader in = new BufferedReader(
                            new InputStreamReader(s.getInputStream(), StandardCharsets.US_ASCII));
                    String path = in.readLine().split(" ")[1];
                    int from = 0;
                    for (String l; !(l = in.readLine()).isEmpty(); ) {
                        if (l.startsWith("Range: bytes=")) {
                            from = Integer.parseInt(l.substring(13, l.length() - 1));
                        }
                    }
                    asked.add(path + "@" + from);
                    answer.to(path, from, s.getOutputStream());
                } catch (IOException | RuntimeException ignored) {
                    // the client hung up, or the test is over
                }
            }
        }).start();
    }

    @After
    public void stop() throws IOException {
        server.close();
    }

    private URL url(String path) throws IOException {
        return new URL("http://127.0.0.1:" + server.getLocalPort() + path);
    }

    private static void head(OutputStream out, String status, String... lines) throws IOException {
        StringBuilder sb = new StringBuilder("HTTP/1.1 ").append(status).append("\r\n");
        for (String l : lines) sb.append(l).append("\r\n");
        out.write(sb.append("Connection: close\r\n\r\n").toString()
                .getBytes(StandardCharsets.US_ASCII));
    }

    /** Sends the app from `from` on, `most` bytes at most, as GitHub's store does. */
    private void send(OutputStream out, int from, int most) throws IOException {
        if (from > 0) {
            head(out, "206 Partial Content", "Content-Length: " + (app.length - from),
                    "Content-Range: bytes " + from + "-" + (app.length - 1) + "/" + app.length);
        } else {
            head(out, "200 OK", "Content-Length: " + app.length);
        }
        out.write(app, from, Math.min(most, app.length - from));
        out.flush();
    }

    private UpdateInfo promise(byte[] bytes) throws IOException {
        File f = folder.newFile();
        Files.write(f.toPath(), bytes);
        return UpdateInfo.parse(
                "build=5\nsize=" + bytes.length + "\nsha256=" + UpdateDownload.sha256(f));
    }

    private UpdateDownload home(int... waits) {
        return new UpdateDownload(u -> "127.0.0.1".equals(u.getHost()), 400, waits);
    }

    @Test
    public void bringsTheWholeAppThroughARedirect() throws Exception {
        answer = (path, from, out) -> {
            if (path.equals("/app")) head(out, "302 Found", "Location: /store/app?sig=1");
            else send(out, from, app.length);
        };
        List<Long> seen = new ArrayList<>();
        home().file(url("/app"), promise(app), part, to, seen::add);
        assertArrayEquals(app, Files.readAllBytes(to.toPath()));
        assertFalse(part.exists());
        assertEquals(Long.valueOf(app.length), seen.get(seen.size() - 1));
        assertEquals(Arrays.asList("/app@0", "/store/app?sig=1@0"), asked);
    }

    @Test
    public void goesOnWhereItBrokeOff() throws Exception {
        // Every connection dies after 100 kB; only two waits, but each one brought something.
        answer = (path, from, out) -> send(out, from, 100_000);
        home(1).file(url("/app"), promise(app), part, to, b -> { });
        assertArrayEquals(app, Files.readAllBytes(to.toPath()));
        assertTrue("asked " + asked, asked.size() >= 3);
        assertFalse(asked.get(1).endsWith("@0"));
    }

    @Test
    public void givesUpOnADeadLineAndKeepsWhatItHas() throws Exception {
        answer = (path, from, out) -> {
            if (from == 0) send(out, 0, 100_000);
            // later connections say nothing at all
        };
        assertThrows(IOException.class,
                () -> home(1, 1).file(url("/app"), promise(app), part, to, b -> { }));
        assertFalse(to.exists());
        assertTrue(part.length() > 0);
        answer = (path, from, out) -> send(out, from, app.length); // the internet is back
        home().file(url("/app"), promise(app), part, to, b -> { });
        assertArrayEquals(app, Files.readAllBytes(to.toPath()));
    }

    @Test
    public void startsAgainWhenTheServerCannotGoOn() throws Exception {
        Files.write(part.toPath(), new byte[5000]); // zeros: must not stay in front
        answer = (path, from, out) -> send(out, 0, app.length);
        home().file(url("/app"), promise(app), part, to, b -> { });
        assertArrayEquals(app, Files.readAllBytes(to.toPath()));
    }

    @Test
    public void throwsAwayAnotherFile() throws Exception {
        answer = (path, from, out) -> send(out, from, app.length);
        byte[] other = app.clone();
        other[1000]++;
        assertThrows(UpdateDownload.WrongFile.class,
                () -> home(1, 1).file(url("/app"), promise(other), part, to, b -> { }));
        assertFalse(to.exists());
        assertFalse(part.exists());
        byte[] shorter = Arrays.copyOf(app, 1000);
        assertThrows(UpdateDownload.WrongFile.class,
                () -> home().file(url("/app"), promise(shorter), part, to, b -> { }));
        assertFalse(part.exists());
    }

    @Test
    public void neverLeavesOurAddresses() throws Exception {
        answer = (path, from, out) -> head(out, "302 Found", "Location: http://localhost/login");
        assertThrows(IOException.class, () -> home().text(url("/version"), 4096));
        answer = (path, from, out) -> head(out, "302 Found", "Location: " + path);
        assertThrows(IOException.class, () -> home().text(url("/version"), 4096));
    }

    @Test
    public void tellsAMissingFileFromMissingInternet() throws Exception {
        answer = (path, from, out) -> head(out, "404 Not Found");
        assertThrows(UpdateDownload.NotThere.class, () -> home(1).text(url("/version"), 4096));
        answer = (path, from, out) -> head(out, "503 Busy");
        try {
            home().text(url("/version"), 4096);
            throw new AssertionError("it answered");
        } catch (IOException e) {
            assertFalse(e instanceof UpdateDownload.NotThere);
        }
        answer = (path, from, out) -> {
            head(out, "200 OK");
            out.write("build=5".getBytes(StandardCharsets.US_ASCII));
        };
        assertEquals("build=5", home().text(url("/version"), 4096));
        assertThrows(UpdateDownload.WrongFile.class, () -> home().text(url("/version"), 3));
    }

    @Test
    public void stopsAtOnceAndKeepsWhatItHas() throws Exception {
        answer = (path, from, out) -> {
            send(out, from, 100_000);
            try {
                Thread.sleep(300);
            } catch (InterruptedException ignored) {
                // over
            }
        };
        UpdateDownload d = home(60_000);
        assertThrows(UpdateDownload.Stopped.class,
                () -> d.file(url("/app"), promise(app), part, to, b -> {
                    if (b > 50_000) d.stop();
                }));
        assertTrue(part.length() > 0);
        assertFalse(to.exists());
    }
}
