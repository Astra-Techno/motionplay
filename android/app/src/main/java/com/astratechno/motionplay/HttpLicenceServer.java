package com.astratechno.motionplay;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

/**
 * POST (address)/renew with the licence and this device's public key, signed with the device's own
 * key, so that nobody else can ask for this device. Only https; the answer is believed only
 * because it is signed like every licence.
 */
final class HttpLicenceServer implements LicenceServer {
    /** This device's key pair. */
    interface Signer {
        byte[] publicKey();

        /** SHA256withECDSA, DER. */
        byte[] sign(byte[] data) throws IOException;
    }

    private static final int TIMEOUT_MS = 10_000;
    private static final int MOST_BYTES = 64 * 1024;

    private final String address;
    private final Signer signer;
    private final LinkTime time;

    private HttpLicenceServer(String address, Signer signer, LinkTime time) {
        this.address = address;
        this.signer = signer;
        this.time = time;
    }

    /** Null while there is no address: then no lease is ever renewed by itself. */
    static HttpLicenceServer at(String address, Signer signer, LinkTime time) {
        return address.startsWith("https://") ? new HttpLicenceServer(address, signer, time) : null;
    }

    @Override
    public String renew(String licence) throws IOException {
        byte[] body = ("{\"licence\":\"" + licence + "\",\"publicKey\":\""
                + Base64.getEncoder().encodeToString(signer.publicKey()) + "\",\"at\":"
                + time.wall() / 1000 + ",\"nonce\":\"" + LinkCrypto.text(LinkCrypto.random(16))
                + "\"}").getBytes(StandardCharsets.UTF_8);
        HttpURLConnection c = (HttpURLConnection) new URL(address + "/renew").openConnection();
        try {
            c.setConnectTimeout(TIMEOUT_MS);
            c.setReadTimeout(TIMEOUT_MS);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("X-Device-Signature",
                    Base64.getEncoder().encodeToString(signer.sign(body)));
            try (OutputStream out = c.getOutputStream()) {
                out.write(body);
            }
            if (c.getResponseCode() != 200) throw new IOException("answer " + c.getResponseCode());
            Map<String, Object> m = FlatJson.read(read(c.getInputStream()));
            Object text = m == null ? null : m.get("licence");
            if (!(text instanceof String)) throw new IOException("no licence in the answer");
            return (String) text;
        } finally {
            c.disconnect();
        }
    }

    private static String read(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > MOST_BYTES) throw new IOException("too long");
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }
}
