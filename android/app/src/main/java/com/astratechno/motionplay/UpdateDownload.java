package com.astratechno.motionplay;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Fetches the new app over a home Wi-Fi: a download that breaks off goes on where it stopped, and
 * the file only counts when every byte is the one the release page promised. No Android in here,
 * so it is tested on a computer. Blocking: never on the main thread.
 */
final class UpdateDownload {
    interface Allow {
        boolean allowed(URL url);
    }

    interface Progress {
        void at(long bytes);
    }

    /** The bytes are not the promised ones: going on from here makes no sense. */
    static final class WrongFile extends IOException {
        WrongFile(String message) {
            super(message);
        }
    }

    /** The server says there is nothing (or refuses): not a problem of the player's internet. */
    static final class NotThere extends IOException {
        NotThere(int code) {
            super("answer " + code);
        }
    }

    static final class Stopped extends IOException {
        Stopped() {
            super("stopped");
        }
    }

    private static final int MOST_REDIRECTS = 5;
    static final int CONNECT_MS = 15_000;

    private final Allow allow;
    private final int readMs;
    /** Waits between tries, ms; one more try than waits. */
    private final int[] waits;
    private volatile boolean stopped;
    private volatile HttpURLConnection open;

    UpdateDownload(Allow allow, int readMs, int... waits) {
        this.allow = allow;
        this.readMs = readMs;
        this.waits = waits;
    }

    /** From any thread. What is already here stays, so the next try goes on from it. */
    void stop() {
        stopped = true;
        HttpURLConnection c = open;
        // Not here: Android allows no network on the main thread, not even hanging up.
        if (c != null) new Thread(c::disconnect).start();
    }

    /** A small text file. */
    String text(URL url, int mostBytes) throws IOException {
        return new String(bytes(url, mostBytes), StandardCharsets.UTF_8);
    }

    /** A small file, exactly as it is. */
    byte[] bytes(URL url, int mostBytes) throws IOException {
        HttpURLConnection c = connect(url, 0);
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[2048];
            for (int n; (n = in.read(buf)) >= 0; ) {
                out.write(buf, 0, n);
                if (out.size() > mostBytes) throw new WrongFile("too long");
            }
            return out.toByteArray();
        } finally {
            close(c);
        }
    }

    /** The whole file into `to`; `part` holds what a broken download already brought. */
    void file(URL url, UpdateInfo info, File part, File to, Progress progress) throws IOException {
        int tries = 0;
        while (true) {
            long before = part.length();
            try {
                more(url, info, part, progress);
                break;
            } catch (WrongFile | NotThere | Stopped e) {
                throw e;
            } catch (IOException e) {
                if (stopped) throw new Stopped();
                // A slow line that still brings something is not given up.
                if (part.length() > before) tries = 0;
                if (tries >= waits.length) throw e;
                rest(waits[tries++]);
            }
        }
        if (!info.sha256.equals(sha256(part))) {
            delete(part);
            throw new WrongFile("not the promised file");
        }
        delete(to);
        if (!part.renameTo(to)) throw new IOException("could not keep the file");
    }

    private void more(URL url, UpdateInfo info, File part, Progress progress) throws IOException {
        long have = part.length();
        if (have > info.size) {
            delete(part);
            have = 0;
        }
        if (have == info.size) return;
        HttpURLConnection c = connect(url, have);
        try (InputStream in = c.getInputStream()) {
            boolean goesOn = have > 0 && c.getResponseCode() == HttpURLConnection.HTTP_PARTIAL
                    && startsAt(c.getHeaderField("Content-Range"), have);
            if (!goesOn) have = 0; // the server sends all of it again
            try (OutputStream out = new FileOutputStream(part, goesOn)) {
                byte[] buf = new byte[64 * 1024];
                progress.at(have);
                for (int n; (n = in.read(buf)) >= 0; ) {
                    if (stopped) throw new Stopped();
                    have += n;
                    if (have > info.size) {
                        out.close();
                        delete(part);
                        throw new WrongFile("longer than promised");
                    }
                    out.write(buf, 0, n);
                    progress.at(have);
                }
            }
        } finally {
            close(c);
        }
        if (stopped) throw new Stopped();
        if (have < info.size) throw new IOException("broke off");
    }

    /** Follows redirects by hand: each address must be one of ours. */
    private HttpURLConnection connect(URL url, long from) throws IOException {
        URL at = url;
        for (int i = 0; i <= MOST_REDIRECTS; i++) {
            if (stopped) throw new Stopped();
            // Also what a Wi-Fi that asks for a sign-in first does: it sends us somewhere else.
            if (!allow.allowed(at)) throw new IOException("not our address: " + at.getHost());
            HttpURLConnection c = (HttpURLConnection) at.openConnection();
            open = c;
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setConnectTimeout(CONNECT_MS);
            c.setReadTimeout(readMs);
            c.setRequestProperty("User-Agent", "MotionPlay");
            c.setRequestProperty("Accept-Encoding", "identity");
            if (from > 0) c.setRequestProperty("Range", "bytes=" + from + "-");
            int code;
            try {
                code = c.getResponseCode();
            } catch (IOException e) {
                close(c);
                throw e;
            }
            if (code == HttpURLConnection.HTTP_OK || code == HttpURLConnection.HTTP_PARTIAL) return c;
            String to = c.getHeaderField("Location");
            close(c);
            if (code >= 300 && code < 400 && to != null) at = new URL(at, to);
            else if (code >= 500 || code == 429) throw new IOException("answer " + code);
            else throw new NotThere(code);
        }
        throw new IOException("sent around in circles");
    }

    private void close(HttpURLConnection c) {
        c.disconnect();
        if (open == c) open = null;
    }

    private void rest(int ms) throws Stopped {
        long until = System.nanoTime() + ms * 1_000_000L;
        while (System.nanoTime() < until) {
            if (stopped) throw new Stopped();
            try {
                Thread.sleep(Math.min(100, Math.max(1, ms)));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new Stopped();
            }
        }
    }

    /** "bytes 1000-1999/2000" goes on at 1000. */
    static boolean startsAt(String contentRange, long from) {
        return contentRange != null && contentRange.trim().startsWith("bytes " + from + "-");
    }

    static String sha256(File f) throws IOException {
        MessageDigest d;
        try {
            d = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
        try (InputStream in = new FileInputStream(f)) {
            byte[] buf = new byte[64 * 1024];
            for (int n; (n = in.read(buf)) >= 0; ) d.update(buf, 0, n);
        }
        StringBuilder sb = new StringBuilder(64);
        for (byte b : d.digest()) {
            sb.append(Character.forDigit((b >> 4) & 15, 16)).append(Character.forDigit(b & 15, 16));
        }
        return sb.toString();
    }

    private static void delete(File f) throws IOException {
        if (f.exists() && !f.delete()) throw new IOException("the old file stays");
    }
}
