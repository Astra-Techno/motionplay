package com.astratechno.motionplay;

import java.io.IOException;
import java.net.SocketTimeoutException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Staying signed in, on the device's side (the server's side: website/server/app/V1/Sessions.php).
 * It sends the page's questions with the tokens, takes new tokens out of the answers before the page
 * sees them, and exchanges them when they get old.
 *
 * - Exchanges never run twice at once: every question waits for the one before.
 * - A new pair is on the disk before it is used. If its answer gets lost on the way, the old pair is
 *   still good for one more exchange: the server forgives that.
 * - Only the server's own "signed_out" signs out. No internet, a server in trouble or a Wi-Fi that
 *   wants a sign-in of its own never do.
 *
 * No Android in here, so it is tested on a computer. Blocking: never on the main thread, except
 * install(), signedIn() and remembers().
 */
final class AccountSession {
    /** Where the texts stay between starts. TokenVault locks them with a key of this device. */
    interface Vault {
        /** Null when there is none, or when it can't be read. */
        String read(String slot);

        /** Null takes it away. On the disk before it returns, if this device can keep it. */
        void write(String slot, String text);

        /** False when it is gone once the app is closed. */
        boolean remembers();
    }

    interface Server {
        Answer ask(Question q, AccountStop stop) throws IOException;
    }

    interface Clock {
        long now();
    }

    static final class Question {
        final String method;
        final String path;
        final String body;
        final String access;
        final String install;
        final String lang;

        Question(String method, String path, String body, String access, String install, String lang) {
            this.method = method;
            this.path = path;
            this.body = body;
            this.access = access;
            this.install = install;
            this.lang = lang;
        }
    }

    static final class Answer {
        final int status;
        final String body;

        Answer(int status, String body) {
            this.status = status;
            this.body = body;
        }
    }

    /** Something answered, but not our server as we know it. */
    static final class Strange extends IOException {
        Strange(String message) {
            super(message);
        }
    }

    static final String INSTALL = "install";
    static final String TOKENS = "tokens";
    /** A sign-out the server does not know about yet: the old refresh token. */
    static final String GOODBYE = "goodbye";
    private static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9_-]{20,200}");
    private static final long EARLY_MS = 60_000;

    private static final class Tokens {
        final String access;
        final String refresh;
        final long savedAt;
        final long endsAt;

        Tokens(String access, String refresh, long savedAt, long endsAt) {
            this.access = access;
            this.refresh = refresh;
            this.savedAt = savedAt;
            this.endsAt = endsAt;
        }

        static Tokens of(Map<String, String> m, long savedAt, long endsAt) {
            String access = JsonParts.text(m, "access");
            String refresh = JsonParts.text(m, "refresh");
            if (access == null || refresh == null || !TOKEN.matcher(access).matches()
                    || !TOKEN.matcher(refresh).matches()) return null;
            return new Tokens(access, refresh, savedAt, endsAt);
        }

        String text() {
            return "{\"access\":\"" + access + "\",\"refresh\":\"" + refresh + "\",\"saved\":" + savedAt
                    + ",\"ends\":" + endsAt + "}";
        }

        /**
         * A little early, so that it does not end on the way. A clock that went back (a TV box
         * without one starts in 1970) says nothing, so then it counts as old too.
         */
        boolean old(long now) {
            return now < savedAt || now >= endsAt - Math.min(EARLY_MS, (endsAt - savedAt) / 10);
        }
    }

    private final Server server;
    private final Vault vault;
    private final Clock clock;
    private boolean loaded;
    private Tokens tokens;
    private String goodbye;
    private boolean goodbyeTried;
    /** The last question got an answer, whatever it was. */
    private boolean reached;
    private volatile String install = "";
    private volatile boolean signedIn;

    AccountSession(Server server, Vault vault, Clock clock) {
        this.server = server;
        this.vault = vault;
        this.clock = clock;
    }

    /** Reads what was kept, once. The first time ever it makes up the installation's number. */
    synchronized void load() {
        if (loaded) return;
        loaded = true;
        String known = vault.read(INSTALL);
        if (!isUuid(known)) {
            known = UUID.randomUUID().toString();
            vault.write(INSTALL, known);
        }
        Map<String, String> m = JsonParts.of(vault.read(TOKENS));
        if (m != null) {
            tokens = Tokens.of(m, JsonParts.number(m, "saved", 0), JsonParts.number(m, "ends", 0));
        }
        goodbye = vault.read(GOODBYE);
        // The power went between the two halves of a sign-out.
        if (tokens != null && tokens.refresh.equals(goodbye)) forget();
        signedIn = tokens != null;
        install = known;
    }

    /** "" until load() is done. */
    String install() {
        return install;
    }

    boolean signedIn() {
        return signedIn;
    }

    boolean remembers() {
        return vault.remembers();
    }

    // ---------------------------------------------------------------- the page's questions

    /**
     * What the page gets, in order: maybe that it is signed out, and the answer. Nothing when the
     * question was taken back on the way.
     */
    synchronized List<String> call(AccountAsk ask, String lang, AccountStop stop) {
        load();
        if (stop.stopped()) return Collections.emptyList();
        if (!ask.allowed()) return one(AccountJson.problem(ask.id, "failed"));
        String route = AccountAsk.route(ask.path);
        if ("POST".equals(ask.method) && "/auth/logout".equals(route)) {
            return logout(ask.id, lang, stop);
        }
        List<String> out = new ArrayList<>();
        try {
            // Who signs in again needs no old session for it.
            boolean plain = route.startsWith("/auth/email/");
            Answer a = plain ? send(ask.method, ask.path, ask.body, null, lang, stop)
                    : asCustomer(ask, lang, stop, out);
            out.add(page(ask.id, a, stop, lang));
            if (a.status == 200 && endsHere(ask, route)) forget();
        } catch (Gone e) {
            return out;
        } catch (IOException e) {
            if (stop.stopped()) return out;
            out.add(AccountJson.problem(ask.id, why(e)));
        }
        return out;
    }

    /** Everything is signed out, or there is no account any more: the tokens are worth nothing. */
    private static boolean endsHere(AccountAsk ask, String route) {
        if ("DELETE".equals(ask.method)) return "/account".equals(route);
        return "POST".equals(ask.method) && "/auth/logout-all".equals(route)
                && !"true".equals(ask.body == null ? null : JsonParts.of(ask.body).get("keepThis"));
    }

    private Answer asCustomer(AccountAsk ask, String lang, AccountStop stop, List<String> out)
            throws IOException {
        boolean exchanged = false;
        // Not only after a refusal: an open page such as /entitlements answers an old token as if
        // nobody was signed in.
        if (tokens != null && tokens.old(clock.now())) {
            Answer no = exchange(lang, out);
            if (no != null) return no;
            exchanged = true;
        }
        Answer a = send(ask.method, ask.path, ask.body, tokens, lang, stop);
        if (a.status != 401 || tokens == null) return a;
        String error = JsonParts.text(JsonParts.of(a.body), "error");
        if ("signed_out".equals(error)) {
            signedOut(a, out);
        } else if ("sign_in".equals(error) && !exchanged) {
            Answer no = exchange(lang, out);
            if (no != null) return no;
            if (tokens != null) a = send(ask.method, ask.path, ask.body, tokens, lang, stop);
        }
        return a;
    }

    /**
     * The next pair for this one. Null when that is done: with a new pair, or signed out. Else the
     * server's own refusal (too many, in trouble), and the old pair stays. It is never broken off.
     */
    private Answer exchange(String lang, List<String> out) throws IOException {
        Answer a = send("POST", "/auth/refresh", refreshBody(tokens.refresh), null, lang,
                new AccountStop());
        Map<String, String> m = JsonParts.of(a.body);
        if (a.status == 200) {
            Tokens next = m == null ? null : fresh(m.get("tokens"));
            if (next == null) throw new Strange("no new tokens");
            keep(next);
            return null;
        }
        if (a.status == 401 && "signed_out".equals(JsonParts.text(m, "error"))) {
            signedOut(a, out);
            return null;
        }
        return a;
    }

    private void signedOut(Answer a, List<String> out) {
        String why = JsonParts.text(JsonParts.of(a.body), "why");
        forget();
        out.add(AccountJson.signedOut(why == null ? "gone" : why));
    }

    /**
     * Signing out always works: the tokens are gone from here first. Without internet the server
     * hears of it later.
     */
    private List<String> logout(int id, String lang, AccountStop stop) {
        if (!stop.settle()) return Collections.emptyList();
        if (tokens != null) {
            Tokens last = tokens;
            owe(last.refresh);
            forget();
            try {
                Answer a = send("POST", "/auth/logout", refreshBody(last.refresh), last, lang, stop);
                if (heard(a)) owe(null);
            } catch (IOException e) {
                // later: see settleUp()
            }
        }
        return one(AccountJson.answer(id, 200, "{\"ok\":true}"));
    }

    /**
     * After every question: tells the server of a sign-out it missed, when the internet is there
     * again. One try in each start of the app, until the server has heard it.
     */
    synchronized void settleUp(String lang) {
        if (goodbye == null || goodbyeTried || !reached) return;
        goodbyeTried = true;
        try {
            Answer a = send("POST", "/auth/logout", refreshBody(goodbye), null, lang,
                    new AccountStop());
            // A server in trouble has not heard it: then the next start of the app tells it again.
            if (heard(a)) owe(null);
        } catch (IOException e) {
            // the next start of the app
        }
    }

    private static boolean heard(Answer a) {
        return a.status < 500 && a.status != 429;
    }

    // ---------------------------------------------------------------- Google

    /** The first step: a nonce that Google writes into its answer, or what the page gets instead. */
    static final class Google {
        final String nonce;
        final List<String> instead;

        private Google(String nonce, List<String> instead) {
            this.nonce = nonce;
            this.instead = instead;
        }
    }

    synchronized Google googleStart(int id, String lang, AccountStop stop) {
        load();
        try {
            Answer a = send("POST", "/auth/google/start", "{}", null, lang, stop);
            String nonce = a.status == 200 ? JsonParts.text(JsonParts.of(a.body), "nonce") : null;
            if (nonce != null && !nonce.isEmpty()) return new Google(nonce, null);
            if (a.status == 200) throw new Strange("no nonce");
            return new Google(null, one(page(id, a, stop, lang)));
        } catch (Gone e) {
            return new Google(null, Collections.emptyList());
        } catch (IOException e) {
            if (stop.stopped()) return new Google(null, Collections.emptyList());
            return new Google(null, one(AccountJson.problem(id, why(e))));
        }
    }

    /** The second: Google's word for who it is. `device`: {"name","os"}. */
    synchronized List<String> googleFinish(int id, String idToken, String device, String lang,
            AccountStop stop) {
        StringBuilder body = new StringBuilder(idToken.length() + 128).append("{\"idToken\":");
        PoseJson.appendString(body, idToken);
        body.append(",\"device\":").append(device).append('}');
        try {
            return one(page(id, send("POST", "/auth/google", body.toString(), null, lang, stop),
                    stop, lang));
        } catch (Gone e) {
            return Collections.emptyList();
        } catch (IOException e) {
            if (stop.stopped()) return Collections.emptyList();
            return one(AccountJson.problem(id, why(e)));
        }
    }

    // ---------------------------------------------------------------- helpers

    /** The page took its question back, and has been told so. */
    private static final class Gone extends IOException {
    }

    /** The answer for the page. New tokens in it are kept here and taken out. */
    private String page(int id, Answer a, AccountStop stop, String lang) throws IOException {
        Map<String, String> m = JsonParts.of(a.body);
        if (m == null) throw new Strange("no JSON");
        boolean wanted = stop.settle();
        String raw = m.remove("tokens");
        if (raw != null && a.status < 300) {
            Tokens next = fresh(raw);
            if (next == null) throw new Strange("strange tokens");
            if (wanted) keep(next);
            else owe(next.refresh); // signed in for nobody: the server may forget it again
        }
        if (!wanted) throw new Gone();
        String body = JsonParts.join(m);
        if (tokens != null && (body.contains(tokens.access) || body.contains(tokens.refresh))) {
            throw new Strange("tokens in the wrong place");
        }
        return AccountJson.answer(id, a.status, body);
    }

    private Answer send(String method, String path, String body, Tokens with, String lang,
            AccountStop stop) throws IOException {
        if (stop.stopped()) throw new Gone();
        reached = false;
        Answer a = server.ask(new Question(method, path, body, with == null ? null : with.access,
                install, lang), stop);
        reached = true;
        return a;
    }

    private Tokens fresh(String raw) {
        Map<String, String> m = JsonParts.of(raw);
        if (m == null) return null;
        long now = clock.now();
        long seconds = Math.max(1, Math.min(JsonParts.number(m, "accessEndsIn", 60), 86_400));
        return Tokens.of(m, now, now + seconds * 1000);
    }

    private void keep(Tokens next) {
        vault.write(TOKENS, next.text());
        tokens = next;
        signedIn = true;
    }

    private void forget() {
        vault.write(TOKENS, null);
        tokens = null;
        signedIn = false;
    }

    private void owe(String refresh) {
        vault.write(GOODBYE, refresh);
        goodbye = refresh;
    }

    private static String refreshBody(String refresh) {
        return "{\"refresh\":\"" + refresh + "\"}";
    }

    private static String why(IOException e) {
        if (e instanceof SocketTimeoutException) return "timeout";
        return e instanceof Strange ? "failed" : "offline";
    }

    private static List<String> one(String message) {
        return Collections.singletonList(message);
    }

    private static boolean isUuid(String s) {
        return s != null && s.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}");
    }
}
