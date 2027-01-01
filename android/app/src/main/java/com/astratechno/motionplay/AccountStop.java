package com.astratechno.motionplay;

import java.net.HttpURLConnection;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Lets the page take a question back, from another thread. Either the question is stopped or its
 * answer counts, never both: a sign-in that the page gave up must not leave the app signed in.
 */
final class AccountStop {
    private static final int OPEN = 0;
    private static final int STOPPED = 1;
    private static final int ANSWERED = 2;

    private final AtomicInteger state = new AtomicInteger(OPEN);
    private volatile HttpURLConnection line;

    /** True when it is stopped; false when the answer was there first and will still come. */
    boolean stop() {
        if (!state.compareAndSet(OPEN, STOPPED)) return state.get() == STOPPED;
        HttpURLConnection c = line;
        // Not here: Android allows no network on the main thread, not even hanging up.
        if (c != null) new Thread(c::disconnect).start();
        return true;
    }

    /** The answer is here (or must not be stopped any more). False when it was taken back before. */
    boolean settle() {
        return state.compareAndSet(OPEN, ANSWERED) || state.get() == ANSWERED;
    }

    boolean stopped() {
        return state.get() == STOPPED;
    }

    /** The connection to hang up on, or null. */
    void on(HttpURLConnection c) {
        line = c;
        if (c != null && stopped()) c.disconnect();
    }
}
