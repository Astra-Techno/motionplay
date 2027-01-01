package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.IOException;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Staying signed in, against a small account server in memory that exchanges tokens by the same
 * rules as website/server/app/V1/Sessions.php.
 */
public class AccountSessionTest {
    /** One session; each refresh token gives the next pair, and using one twice ends it. */
    private static final class Pretend implements AccountSession.Server {
        final List<String> asked = new ArrayList<>();
        final List<AccountSession.Question> questions = new ArrayList<>();
        final Map<String, String> parent = new HashMap<>();
        final Map<String, String> accessOf = new HashMap<>();
        final List<String> used = new ArrayList<>();
        final List<String> proved = new ArrayList<>();
        final List<String> oldAccess = new ArrayList<>();
        final AtomicInteger inside = new AtomicInteger();
        String ended;
        boolean offline;
        /** The answer to the next exchange gets lost on its way. */
        boolean loseNext;
        int refreshStatus = 200;
        int logoutStatus = 200;
        int count;
        int refreshes;
        AccountStop stopBeforeAnswer;

        String pair(String from) {
            String n = String.format("%03d", ++count);
            String access = "access-----------------" + n;
            String refresh = "refresh----------------" + n;
            parent.put(refresh, from == null ? "" : from);
            accessOf.put(access, refresh);
            return "{\"access\":\"" + access + "\",\"accessEndsIn\":900,\"refresh\":\"" + refresh
                    + "\",\"refreshEndsIn\":7776000}";
        }

        private static AccountSession.Answer say(int status, String body) {
            return new AccountSession.Answer(status, body);
        }

        @Override
        public AccountSession.Answer ask(AccountSession.Question q, AccountStop stop) throws IOException {
            assertEquals("one at a time", 1, inside.incrementAndGet());
            try {
                asked.add(q.method + " " + q.path);
                questions.add(q);
                if (offline) throw new ConnectException("no internet");
                if (stopBeforeAnswer != null) stopBeforeAnswer.stop();
                switch (q.path) {
                    case "/auth/email/verify":
                        ended = null;
                        return say(200, "{\"ok\":true,\"isNew\":false,\"tokens\":" + pair(null) + "}");
                    case "/auth/refresh":
                        return refresh(JsonParts.text(JsonParts.of(q.body), "refresh"));
                    case "/auth/logout":
                        if (logoutStatus != 200) return say(logoutStatus, "{\"ok\":false,\"error\":\"unavailable\"}");
                        ended = "out";
                        return say(200, "{\"ok\":true}");
                    case "/auth/google/start":
                        return say(200, "{\"ok\":true,\"nonce\":\"n-1\",\"expiresIn\":600}");
                    case "/auth/google":
                        return q.body.contains("\"good\"")
                                ? say(200, "{\"ok\":true,\"tokens\":" + pair(null) + "}")
                                : say(409, "{\"ok\":false,\"error\":\"prove_email\",\"email\":\"a@b.example\",\"link\":\"L\"}");
                    case "/games":
                        return say(200, "{\"ok\":true,\"who\":\"" + (good(q.access) ? "customer" : "guest") + "\"}");
                    case "/leak":
                        return say(200, "{\"ok\":true,\"deep\":{\"a\":\"" + q.access + "\"}}");
                    case "/html":
                        return say(200, "<html>Welcome to this Wi-Fi</html>");
                    default:
                        return good(q.access) ? say(200, "{\"ok\":true}")
                                : say(401, "{\"ok\":false,\"error\":\"sign_in\"}");
                }
            } finally {
                inside.decrementAndGet();
            }
        }

        private boolean good(String access) {
            String refresh = access == null ? null : accessOf.get(access);
            if (refresh == null || ended != null || oldAccess.contains(access)) return false;
            proved.add(refresh);
            return true;
        }

        private AccountSession.Answer refresh(String refresh) throws IOException {
            refreshes++;
            if (refreshStatus != 200) return say(refreshStatus, "{\"ok\":false,\"error\":\"unavailable\"}");
            if (!parent.containsKey(refresh)) return out("gone");
            if (ended != null) return out(ended);
            if (used.contains(refresh)) {
                for (Map.Entry<String, String> e : parent.entrySet()) {
                    if (e.getValue().equals(refresh)
                            && (proved.contains(e.getKey()) || used.contains(e.getKey()))) {
                        ended = "reused";
                        return out(ended);
                    }
                }
            }
            used.add(refresh);
            String next = pair(refresh);
            if (loseNext) {
                loseNext = false;
                throw new SocketTimeoutException("lost");
            }
            return say(200, "{\"ok\":true,\"tokens\":" + next + "}");
        }

        private static AccountSession.Answer out(String why) {
            return say(401, "{\"ok\":false,\"error\":\"signed_out\",\"why\":\"" + why + "\"}");
        }
    }

    private static final class Drawer implements AccountSession.Vault {
        final Map<String, String> kept = new HashMap<>();

        @Override
        public String read(String slot) {
            return kept.get(slot);
        }

        @Override
        public void write(String slot, String text) {
            if (text == null) kept.remove(slot);
            else kept.put(slot, text);
        }

        @Override
        public boolean remembers() {
            return true;
        }
    }

    private final Pretend server = new Pretend();
    private final Drawer drawer = new Drawer();
    private long now = 1_800_000_000_000L;
    private AccountSession session = start();

    /** As after a new start of the app. */
    private AccountSession start() {
        AccountSession s = new AccountSession(server, drawer, () -> now);
        s.load();
        return s;
    }

    private List<String> call(String method, String path, String body, AccountStop stop) {
        return session.call(AccountAsk.parse("{\"do\":\"call\",\"id\":7,\"method\":\"" + method
                + "\",\"path\":\"" + path + "\"" + (body == null ? "" : ",\"body\":" + body) + "}"), "en", stop);
    }

    private String one(String method, String path, String body) {
        List<String> out = call(method, path, body, new AccountStop());
        assertEquals(out.toString(), 1, out.size());
        for (String m : out) {
            assertFalse(m, m.contains("access---"));
            assertFalse(m, m.contains("refresh---"));
        }
        return out.get(0);
    }

    private static String ok(String body) {
        return "{\"t\":\"account\",\"id\":7,\"status\":200,\"body\":" + body + "}";
    }

    private void signIn() {
        assertEquals(ok("{\"ok\":true,\"isNew\":false}"),
                one("POST", "/auth/email/verify", "{\"challenge\":\"c\",\"code\":\"123456\"}"));
        assertTrue(session.signedIn());
    }

    private String access() {
        return JsonParts.text(JsonParts.of(drawer.kept.get(AccountSession.TOKENS)), "access");
    }

    @Test
    public void aGuestAsksWithoutTokens() {
        assertFalse(session.signedIn());
        assertTrue(session.install().matches("[0-9a-f-]{36}"));
        assertEquals(ok("{\"ok\":true,\"who\":\"guest\"}"), one("GET", "/games", null));
        assertNull(server.questions.get(0).access);
        assertEquals(session.install(), server.questions.get(0).install);
        assertEquals("the same number after a new start", session.install(), start().install());
        drawer.kept.put(AccountSession.INSTALL, "123");
        assertNotEquals("123", start().install());
    }

    @Test
    public void thePageNeverSeesTokensAndTheyStay() {
        signIn();
        assertEquals(ok("{\"ok\":true,\"who\":\"customer\"}"), one("GET", "/games", null));
        session = start();
        assertTrue(session.signedIn());
        assertEquals(ok("{\"ok\":true,\"who\":\"customer\"}"), one("GET", "/games", null));
        assertEquals(0, server.refreshes);
    }

    @Test
    public void tokensInTheWrongPlaceNeverReachThePage() {
        signIn();
        assertEquals(AccountJson.problem(7, "failed"), one("GET", "/leak", null));
    }

    @Test
    public void exchangesAnOldTokenBeforeAsking() {
        signIn();
        now += 850_000; // 50 s before its end
        // An open page would answer an old token as if nobody was signed in.
        assertEquals(ok("{\"ok\":true,\"who\":\"customer\"}"), one("GET", "/games", null));
        assertEquals(1, server.refreshes);
        one("GET", "/games", null);
        assertEquals("once", 1, server.refreshes);
    }

    @Test
    public void aClockThatWentBackMakesItOld() {
        signIn();
        now = 1000;
        one("GET", "/games", null);
        assertEquals(1, server.refreshes);
    }

    @Test
    public void aRefusedTokenIsExchangedOnceAndAskedAgain() {
        signIn();
        server.oldAccess.add(access());
        assertEquals(ok("{\"ok\":true}"), one("POST", "/profiles", "{\"name\":\"Anu\"}"));
        assertEquals(Arrays.asList("POST /auth/email/verify", "POST /profiles", "POST /auth/refresh",
                "POST /profiles"), server.asked);
        assertNull("the exchange goes without the old one", server.questions.get(2).access);

        // A server that always says no is not asked for ever.
        for (int i = 0; i < 50; i++) server.oldAccess.add("access-----------------" + String.format("%03d", i));
        assertTrue(one("GET", "/account", null).contains("\"status\":401"));
        assertEquals(2, server.refreshes);
        assertTrue("only the server's own word signs out", session.signedIn());
    }

    @Test
    public void theNewPairIsKeptBeforeItIsUsed() {
        signIn();
        now += 900_000;
        one("GET", "/games", null);
        String used = server.questions.get(server.questions.size() - 1).access;
        assertEquals(used, access());
    }

    @Test
    public void aLostAnswerSignsNobodyOut() {
        signIn();
        now += 900_000;
        server.loseNext = true;
        assertEquals(AccountJson.problem(7, "timeout"), one("GET", "/games", null));
        session = start(); // and the power goes, too
        assertEquals(ok("{\"ok\":true,\"who\":\"customer\"}"), one("GET", "/games", null));
        now += 900_000;
        assertEquals(ok("{\"ok\":true,\"who\":\"customer\"}"), one("GET", "/games", null));
        assertNull(server.ended);
    }

    @Test
    public void withoutInternetTheTokensStay() {
        signIn();
        now += 900_000;
        server.offline = true;
        assertEquals(AccountJson.problem(7, "offline"), one("GET", "/account", null));
        assertTrue(session.signedIn());
        server.offline = false;
        assertEquals(ok("{\"ok\":true}"), one("GET", "/account", null));
    }

    @Test
    public void aServerInTroubleSignsNobodyOut() {
        signIn();
        now += 900_000;
        server.refreshStatus = 503;
        assertEquals("{\"t\":\"account\",\"id\":7,\"status\":503,\"body\":{\"ok\":false,\"error\":\"unavailable\"}}",
                one("GET", "/games", null));
        assertTrue(session.signedIn());
        server.refreshStatus = 200;
        assertEquals(ok("{\"ok\":true,\"who\":\"customer\"}"), one("GET", "/games", null));
    }

    @Test
    public void theServersWordSignsOutAndThePageHearsWhy() {
        signIn();
        server.ended = "suspended";
        List<String> out = call("GET", "/account", null, new AccountStop());
        assertEquals(Arrays.asList(AccountJson.signedOut("suspended"),
                "{\"t\":\"account\",\"id\":7,\"status\":401,\"body\":{\"ok\":false,\"error\":\"sign_in\"}}"), out);
        assertFalse(session.signedIn());
        assertFalse(drawer.kept.containsKey(AccountSession.TOKENS));

        signIn();
        now += 900_000;
        server.ended = "all";
        assertEquals("then the question goes on as a guest's",
                Arrays.asList(AccountJson.signedOut("all"), ok("{\"ok\":true,\"who\":\"guest\"}")),
                call("GET", "/games", null, new AccountStop()));
    }

    @Test
    public void signingOut() {
        signIn();
        assertEquals(ok("{\"ok\":true}"), one("POST", "/auth/logout", null));
        assertFalse(session.signedIn());
        assertEquals("out", server.ended);
        assertEquals(Collections.singleton(AccountSession.INSTALL), drawer.kept.keySet());
        session.settleUp("en");
        assertEquals("nothing is owed", 2, server.asked.size());
        assertEquals(ok("{\"ok\":true}"), one("POST", "/auth/logout", null));
        assertEquals("a guest's is not even asked", 2, server.asked.size());
    }

    @Test
    public void signingOutWithoutInternetToldLater() {
        signIn();
        server.offline = true;
        assertEquals(ok("{\"ok\":true}"), one("POST", "/auth/logout", null));
        assertFalse(session.signedIn());
        assertNull(server.ended);
        session.settleUp("en");
        assertEquals("not tried while nothing gets through", 2, server.asked.size());

        server.offline = false;
        session = start();
        assertFalse(session.signedIn());
        one("GET", "/games", null);
        session.settleUp("en");
        assertEquals("out", server.ended);
        assertEquals(Collections.singleton(AccountSession.INSTALL), drawer.kept.keySet());
        int asked = server.asked.size();
        one("GET", "/games", null);
        session.settleUp("en");
        assertEquals("once", asked + 1, server.asked.size());
    }

    @Test
    public void aServerInTroubleHearsOfTheSignOutLater() {
        signIn();
        server.logoutStatus = 503;
        one("POST", "/auth/logout", null);
        session.settleUp("en");
        assertNull("the server does not know yet", server.ended);
        server.logoutStatus = 200;
        session = start();
        one("GET", "/games", null);
        session.settleUp("en");
        assertEquals("the next start tells it", "out", server.ended);
    }

    @Test
    public void thePowerGoesInTheMiddleOfSigningOut() {
        signIn();
        String refresh = JsonParts.text(JsonParts.of(drawer.kept.get(AccountSession.TOKENS)), "refresh");
        drawer.kept.put(AccountSession.GOODBYE, refresh);
        assertFalse(start().signedIn());
    }

    @Test
    public void everywhereAndForEver() {
        signIn();
        one("POST", "/auth/logout-all", "{\"keepThis\":true}");
        assertTrue(session.signedIn());
        one("DELETE", "/account/devices/ab-1", null);
        assertTrue(session.signedIn());
        one("POST", "/auth/logout-all", "{}");
        assertFalse(session.signedIn());
        signIn();
        one("DELETE", "/account", "{\"challenge\":\"c\",\"code\":\"1\"}");
        assertFalse(session.signedIn());
        signIn();
        server.offline = true;
        assertEquals("everywhere needs the server", AccountJson.problem(7, "offline"),
                one("POST", "/auth/logout-all", "{}"));
        assertTrue(session.signedIn());
    }

    @Test
    public void aSignInThePageTookBackLeavesNobodySignedIn() {
        AccountStop stop = new AccountStop();
        server.stopBeforeAnswer = stop;
        assertEquals(Collections.emptyList(),
                call("POST", "/auth/email/verify", "{\"code\":\"1\"}", stop));
        assertFalse(session.signedIn());
        session.settleUp("en");
        assertEquals("the server forgets it again", "out", server.ended);

        AccountStop before = new AccountStop();
        assertTrue(before.stop());
        int asked = server.asked.size();
        assertEquals(Collections.emptyList(), call("GET", "/games", null, before));
        assertEquals(asked, server.asked.size());

        AccountStop late = new AccountStop();
        assertTrue(late.settle());
        assertFalse("the answer was quicker", late.stop());
    }

    @Test
    public void whatIsNotOurServerFails() {
        assertEquals(AccountJson.problem(7, "failed"), one("GET", "/html", null));
        assertEquals(AccountJson.problem(7, "failed"), one("GET", "/auth/refresh", null));
        assertEquals("never asked", 1, server.asked.size());
    }

    @Test
    public void signingInWithGoogle() {
        AccountSession.Google g = session.googleStart(3, "en", new AccountStop());
        assertEquals("n-1", g.nonce);
        String device = AccountJson.device(null, "TV", "Android 14");
        List<String> no = session.googleFinish(3, "other", device, "en", new AccountStop());
        assertEquals(Collections.singletonList("{\"t\":\"account\",\"id\":3,\"status\":409,\"body\":{\"ok\":false,"
                + "\"error\":\"prove_email\",\"email\":\"a@b.example\",\"link\":\"L\"}}"), no);
        assertFalse(session.signedIn());
        List<String> yes = session.googleFinish(3, "good", device, "en", new AccountStop());
        assertEquals(Collections.singletonList("{\"t\":\"account\",\"id\":3,\"status\":200,\"body\":{\"ok\":true}}"), yes);
        assertTrue(session.signedIn());
        assertEquals("{\"idToken\":\"good\",\"device\":{\"name\":\"TV\",\"os\":\"Android 14\"}}",
                server.questions.get(2).body);

        server.offline = true;
        g = session.googleStart(4, "en", new AccountStop());
        assertNull(g.nonce);
        assertEquals(Collections.singletonList(AccountJson.problem(4, "offline")), g.instead);
    }

    /** Many at once, all with an old token: one exchange, and never two questions at a time. */
    @Test
    public void manyAtOnceExchangeOnce() throws Exception {
        signIn();
        now += 900_000;
        List<String> answers = Collections.synchronizedList(new ArrayList<>());
        List<Thread> threads = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            Thread t = new Thread(() -> answers.addAll(call("GET", "/games", null, new AccountStop())));
            threads.add(t);
            t.start();
        }
        for (Thread t : threads) t.join();
        assertEquals(Collections.nCopies(12, ok("{\"ok\":true,\"who\":\"customer\"}")), answers);
        assertEquals(1, server.refreshes);
    }
}
