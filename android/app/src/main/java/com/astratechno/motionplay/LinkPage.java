package com.astratechno.motionplay;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

/**
 * The small page behind the TV's QR code, and the addresses in it. The phone's camera app
 * opens http://TV-ADDRESS:47821/ in the phone's browser; its button opens the MotionPlay app
 * on the phone, which then sends its moves to that TV. A phone without the app gets the
 * download link instead.
 *
 * The QR code's address ends in "#k=" and the pairing secret. A browser keeps that part to itself:
 * it is not in the request, so it never goes over the Wi-Fi. The page's own few lines of script
 * hand it on to the app. Pure Java (unit-tested).
 */
final class LinkPage {
    static final String SCHEME = "motionplay";

    /** The app the phone needs for this TV. */
    static final class App {
        final String name;
        /** Its Android id. */
        final String id;
        /** Where a phone without it gets it; empty: from its app store. */
        final String download;

        App(String name, String id, String download) {
            this.name = name;
            this.id = id;
            this.download = download;
        }
    }

    /**
     * Takes the secret from this page's address into the links to the app. Without one the links
     * stay as they are: the app then says what to do.
     */
    static final String SCRIPT = "(function(){"
            + "var k=/[#&]k=([A-Za-z0-9_-]{22})(?:&|$)/.exec(location.hash);if(!k)return;"
            + "var a=document.querySelectorAll('a[data-app]');"
            + "for(var i=0;i<a.length;i++)a[i].setAttribute('href',"
            + "a[i].getAttribute('href').replace(/(&p=\\d+)/,'$1&k='+k[1]));"
            + "})();";

    private static final String STYLE =
            "body{font-family:system-ui,sans-serif;background:#10152b;color:#fff;margin:0;"
            + "padding:24px;text-align:center}h1{font-size:1.5rem}p{line-height:1.5}"
            + "a.go{display:block;margin:24px auto;padding:18px;border-radius:14px;"
            + "background:#ffcf3f;color:#10152b;font-size:1.3rem;font-weight:700;"
            + "text-decoration:none;max-width:420px}a{color:#ffcf3f}small{opacity:.8}";

    /** Only the page's own script and style run; it loads nothing and is shown in no frame. */
    static final String POLICY = "default-src 'none'; script-src " + hash(SCRIPT) + "; style-src "
            + hash(STYLE) + "; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

    private LinkPage() {}

    private static String hash(String code) {
        return "'sha256-" + Base64.getEncoder().encodeToString(
                LinkCrypto.sha256(LinkCrypto.ascii(code))) + "'";
    }

    /** A private IPv4 address of the home network (10.x, 172.16-31.x, 192.168.x). */
    static boolean isPrivateIpv4(String s) {
        int[] p = ipv4(s);
        if (p == null) return false;
        return p[0] == 10 || (p[0] == 172 && p[1] >= 16 && p[1] <= 31)
                || (p[0] == 192 && p[1] == 168);
    }

    private static int[] ipv4(String s) {
        if (s == null) return null;
        String[] parts = s.split("\\.", -1);
        if (parts.length != 4) return null;
        int[] out = new int[4];
        for (int i = 0; i < 4; i++) {
            String part = parts[i];
            if (part.isEmpty() || part.length() > 3) return null;
            for (int k = 0; k < part.length(); k++) {
                if (part.charAt(k) < '0' || part.charAt(k) > '9') return null;
            }
            out[i] = Integer.parseInt(part);
            if (out[i] > 255) return null;
        }
        return out;
    }

    static boolean validPort(int port) {
        return port > 0 && port <= 65535;
    }

    /**
     * The TV's address on the home network from {interface name, IPv4} pairs: private
     * addresses only, Wi-Fi or Ethernet first; mobile data and VPN tunnels are skipped.
     */
    static String pickAddress(List<String[]> candidates) {
        String best = null;
        int bestRank = Integer.MAX_VALUE;
        for (String[] c : candidates) {
            String name = c[0] == null ? "" : c[0].toLowerCase(Locale.ROOT);
            String ip = c[1];
            if (!isPrivateIpv4(ip)) continue;
            if (name.startsWith("rmnet") || name.startsWith("tun") || name.startsWith("ccmni")
                    || name.startsWith("dummy")) continue;
            int rank = name.startsWith("wlan") ? 0 : name.startsWith("eth") ? 1 : 2;
            if (rank < bestRank) {
                best = ip;
                bestRank = rank;
            }
        }
        return best;
    }

    /** The QR code's address: the TV's page on the home network, with the secret after the '#'. */
    static String pageUrl(String host, int port, String secret) {
        return "http://" + host + ":" + port + "/#k=" + secret;
    }

    /** Opens the app on the phone in camera mode for this TV. */
    static String appUrl(String host, int port) {
        return SCHEME + "://link?h=" + host + "&p=" + port;
    }

    /** Chrome and Samsung Internet open the app with this; without the app, the download. */
    static String intentUrl(String host, int port, App app) {
        return "intent://link?h=" + host + "&p=" + port + "#Intent;scheme=" + SCHEME
                + ";package=" + app.id
                + (app.download.isEmpty() ? ""
                        : ";S.browser_fallback_url=" + encode(app.download)) + ";end";
    }

    /** URLEncoder.encode(String, Charset) needs Android 13; this works on every version. */
    private static String encode(String s) {
        try {
            return URLEncoder.encode(s, "UTF-8");
        } catch (UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        }
    }

    static String html(String host, int port, App app, String tvName) {
        String intent = escape(intentUrl(host, port, app));
        String link = escape(appUrl(host, port));
        String name = escape(app.name);
        String tv = escape(tvName == null || tvName.isEmpty() ? "the TV" : tvName);
        String get = app.download.isEmpty()
                ? "Install it from your phone's app store"
                : "<a href=\"" + escape(app.download) + "\">Download it</a>, install it";
        return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"
                + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<title>" + name + " camera</title><style>" + STYLE + "</style></head><body>"
                + "<h1>Use this phone as the camera for " + tv + "</h1>"
                + "<a class=\"go\" data-app href=\"" + intent + "\">Open " + name + "</a>"
                + "<p>Then stand the phone sideways near the TV, front camera facing the players."
                + "</p><p><small>Nothing happens? <a data-app href=\"" + link
                + "\">Try this link</a>. No " + name + " app on this phone? " + get
                + ", then scan the code on the TV again."
                + " The phone and the TV must use the same version of the app.</small></p>"
                + "<script>" + SCRIPT + "</script></body></html>";
    }

    static String escape(String s) {
        StringBuilder sb = new StringBuilder(s.length() + 16);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '&': sb.append("&amp;"); break;
                case '<': sb.append("&lt;"); break;
                case '>': sb.append("&gt;"); break;
                case '"': sb.append("&quot;"); break;
                case '\'': sb.append("&#39;"); break;
                default: sb.append(c);
            }
        }
        return sb.toString();
    }
}
