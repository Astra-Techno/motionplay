package com.astratechno.motionplay;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * One question to the account server, as docs/account-growth-platform/API_CONTRACTS.md wants it.
 * It goes to the address that was built in and nowhere else: a server that sends us on to another
 * address gets no second request. No Android in here. Blocking: never on the main thread.
 */
final class AccountHttp implements AccountSession.Server {
    /** A whole account's export fits; anything bigger is not our server. */
    private static final int MOST_BYTES = 2 * 1024 * 1024;

    private final String address;
    private final String version;
    private final String device;
    private final int connectMs;
    private final int readMs;
    private final int wholeMs;

    /** `version`: "" for a test build, which then sends none and counts as new enough. */
    AccountHttp(String address, String version, String device) {
        this(address, version, device, 10_000, 20_000, 60_000);
    }

    AccountHttp(String address, String version, String device, int connectMs, int readMs, int wholeMs) {
        this.address = address;
        this.version = version;
        this.device = device;
        this.connectMs = connectMs;
        this.readMs = readMs;
        this.wholeMs = wholeMs;
    }

    @Override
    public AccountSession.Answer ask(AccountSession.Question q, AccountStop stop) throws IOException {
        long until = System.nanoTime() + wholeMs * 1_000_000L;
        HttpURLConnection c = (HttpURLConnection) new URL(address + q.path).openConnection();
        stop.on(c);
        try {
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setConnectTimeout(connectMs);
            c.setReadTimeout(readMs);
            c.setRequestProperty("User-Agent", "MotionPlay");
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("X-Client", "app");
            c.setRequestProperty("X-Install", q.install);
            if (!version.isEmpty()) c.setRequestProperty("X-App-Version", version);
            c.setRequestProperty("X-Device", device);
            c.setRequestProperty("X-Lang", q.lang);
            if (q.access != null) c.setRequestProperty("Authorization", "Bearer " + q.access);
            if (!"GET".equals(q.method)) {
                c.setRequestMethod("POST");
                // Shared hostings often refuse the real ones.
                if (!"POST".equals(q.method)) c.setRequestProperty("X-HTTP-Method-Override", q.method);
                c.setRequestProperty("Content-Type", "application/json");
                c.setDoOutput(true);
                try (OutputStream out = c.getOutputStream()) {
                    out.write((q.body == null ? "{}" : q.body).getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) throw new AccountSession.Strange("sent elsewhere: " + code);
            InputStream from = code >= 400 ? c.getErrorStream() : c.getInputStream();
            return new AccountSession.Answer(code, from == null ? "" : read(from, until));
        } finally {
            stop.on(null);
            c.disconnect();
        }
    }

    private static String read(InputStream from, long until) throws IOException {
        try (InputStream in = from) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) >= 0; ) {
                out.write(buf, 0, n);
                if (out.size() > MOST_BYTES) throw new AccountSession.Strange("too long");
                // A line that brings a few bytes now and then never runs into the read timeout.
                if (System.nanoTime() > until) throw new SocketTimeoutException("too slow");
            }
            return out.toString("UTF-8");
        }
    }
}
