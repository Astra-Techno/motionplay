package com.astratechno.motionplay;

import java.net.MalformedURLException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;

/**
 * Signed news of an update, for the sold app: update.json with update.json.sig beside it, made by
 * scripts/release/sign-update.mjs. Whoever can write to the release page still can't hand out an
 * app: the news must be signed (ECDSA P-256 with SHA-256, over the exact bytes of the file) with a
 * key that is neither on the page nor in the repository. Old news can't be given out as new: it
 * runs out, and a version below the highest one ever seen is refused. Pure Java (unit tested).
 */
final class UpdateNews {
    /** Why news is not used. */
    static final class Refused extends Exception {
        /** Nothing is wrong with it: this device just has seen a newer one. */
        final boolean older;

        Refused(String why) {
            this(why, false);
        }

        Refused(String why, boolean older) {
            super(why);
            this.older = older;
        }
    }

    /** The file is small; the newest keys need about 70 bytes of signature. */
    static final int MOST_BYTES = 8192;
    private static final long SCHEMA = 1;

    final long versionCode;
    /** Devices with a build below this should not go on without the update. */
    final long minBuild;
    final long issuedAt;
    final String notes;
    final URL url;
    /** Build, size and SHA-256, as the download and the page know them. */
    final UpdateInfo info;

    private UpdateNews(long versionCode, long minBuild, long issuedAt, String notes, URL url,
            UpdateInfo info) {
        this.versionCode = versionCode;
        this.minBuild = minBuild;
        this.issuedAt = issuedAt;
        this.notes = notes;
        this.url = url;
        this.info = info;
    }

    /**
     * @param keys    the public keys, base64 (X.509), comma between: the one in use and the next
     * @param app     this app's id; channel: "stable" or "beta"
     * @param nowSec  the time; a TV box's clock may be wrong, so give the latest time known
     * @param highest the highest versionCode this device has seen, its own included
     * @param from    where an app may come from
     */
    static UpdateNews read(byte[] json, byte[] signature, String keys, String app, String channel,
            long nowSec, long highest, UpdateDownload.Allow from) throws Refused {
        if (json.length > MOST_BYTES) throw new Refused("too long");
        if (!signed(json, signature, keys)) throw new Refused("not signed by us");
        Map<String, Object> m = FlatJson.read(new String(json, StandardCharsets.UTF_8));
        if (m == null) throw new Refused("not readable");
        if (number(m, "schema") != SCHEMA) throw new Refused("another kind of news");
        if (!app.equals(m.get("app"))) throw new Refused("for another app");
        if (!channel.equals(m.get("channel"))) throw new Refused("for another channel");
        long issued = number(m, "issuedAt");
        long expires = number(m, "expiresAt");
        if (issued <= 0 || expires <= issued) throw new Refused("no times");
        if (nowSec > expires) throw new Refused("run out");
        long version = number(m, "versionCode");
        if (version <= 0) throw new Refused("no version");
        if (version < highest) throw new Refused("an older version", true);
        UpdateInfo info = UpdateInfo.parse("build=" + number(m, "build") + "\nsize="
                + number(m, "size") + "\nsha256=" + String.valueOf(m.get("sha256"))
                .toLowerCase(Locale.ROOT).replaceAll("[^0-9a-f]", "?"));
        if (info == null) throw new Refused("no file");
        URL url;
        try {
            url = new URL(String.valueOf(m.get("url")));
        } catch (MalformedURLException e) {
            throw new Refused("no address");
        }
        if (!from.allowed(url)) throw new Refused("a strange address");
        Object notes = m.get("notes");
        return new UpdateNews(version, Math.max(0, number(m, "minBuild")), issued,
                notes instanceof String ? (String) notes : "", url, info);
    }

    private static long number(Map<String, Object> m, String name) {
        Object v = m.get(name);
        return v instanceof Long ? (Long) v : -1;
    }

    /** With any of the keys, so that the next key can take over without leaving a device behind. */
    static boolean signed(byte[] data, byte[] signature, String keys) {
        for (String k : keys.split(",")) {
            if (k.trim().isEmpty()) continue;
            try {
                PublicKey key = KeyFactory.getInstance("EC").generatePublic(
                        new X509EncodedKeySpec(Base64.getDecoder().decode(k.trim())));
                Signature s = Signature.getInstance("SHA256withECDSA");
                s.initVerify(key);
                s.update(data);
                if (s.verify(signature)) return true;
            } catch (GeneralSecurityException | IllegalArgumentException e) {
                // a broken key or signature is no signature; the next key may fit
            }
        }
        return false;
    }
}
