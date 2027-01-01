package com.astratechno.motionplay;

import java.io.IOException;
import java.util.concurrent.Executor;

/**
 * Asks the licence server for a new lease in good time: from the middle of the lease on, at most
 * every six hours. While no server is configured it does nothing. Pure Java, unit tested.
 */
final class LicenceRenewal {
    static final long EVERY_MS = 6 * 3_600_000L;

    private final LicenceStore store;
    private final LicenceServer server;
    private final LinkTime time;
    private final Executor worker;
    private long triedAt = Long.MIN_VALUE;

    /** @param server null: there is none */
    LicenceRenewal(LicenceStore store, LicenceServer server, LinkTime time, Executor worker) {
        this.store = store;
        this.server = server;
        this.time = time;
        this.worker = worker;
    }

    /** Every minute or so, always from the same thread. */
    void tick() {
        if (server == null) return;
        long now = time.steady();
        if (triedAt != Long.MIN_VALUE && now - triedAt < EVERY_MS) return;
        Licence due = store.leaseDue();
        if (due == null) return;
        triedAt = now;
        worker.execute(() -> {
            try {
                store.use(server.renew(due.text));
            } catch (IOException | RuntimeException e) {
                // no internet, or the server said no: the next try is in six hours
            }
        });
    }
}
