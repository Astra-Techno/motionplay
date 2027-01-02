package com.astratechno.motionplay;

/**
 * How far the phone's clock is from the TV's, from PING/PONG round trips: the TV sends its
 * time t0, the phone answers with its time t1, the answer arrives at TV time t2. With the
 * same delay both ways, phone - TV = t1 - (t0 + t2) / 2. The round trip with the least delay
 * of the last few is the most trustworthy one, so its offset is used.
 *
 * A pose's phone capture time then becomes TV time, and the game measures the real camera
 * to game delay, Wi-Fi included. Pure Java; one thread at a time (callers synchronize).
 */
final class ClockSync {
    static final int WINDOW = 20;
    /** A round trip slower than this says nothing useful about the clocks. */
    static final long MAX_RTT_MS = 1000;

    /** What two honest clocks may drift apart within the window. */
    private static final long DRIFT_MS = 20;

    private final long[] rtt = new long[WINDOW];
    private final long[] offset = new long[WINDOW];
    private int count;
    private int next;

    /** One round trip: t0 and t2 on the TV clock, t1 on the phone clock. */
    void add(long t0, long t1, long t2) {
        long r = t2 - t0;
        if (r < 0 || r > MAX_RTT_MS) return;
        // Rounded half: (t0 + t2) / 2 without overflow.
        long o = t1 - (t0 + r / 2);
        // A round trip is wrong by half its length at most. Two that differ by more were not
        // measured with the same clocks: one of them was set in between, so start again.
        if (known() && Math.abs(o - offsetMs()) > (r + bestRttMs()) / 2 + DRIFT_MS) reset();
        rtt[next] = r;
        offset[next] = o;
        next = (next + 1) % WINDOW;
        if (count < WINDOW) count++;
    }

    boolean known() {
        return count > 0;
    }

    void reset() {
        count = 0;
        next = 0;
    }

    /** Phone clock minus TV clock, ms (0 when not known yet). */
    long offsetMs() {
        int best = -1;
        for (int i = 0; i < count; i++) if (best < 0 || rtt[i] < rtt[best]) best = i;
        return best < 0 ? 0 : offset[best];
    }

    /** Shortest round trip in the window, ms (-1 when not known). */
    long bestRttMs() {
        long best = -1;
        for (int i = 0; i < count; i++) if (best < 0 || rtt[i] < best) best = rtt[i];
        return best;
    }

    /**
     * A phone capture time on the TV clock. Before the first round trip, or when the result
     * would lie after the pose arrived, the arrival time is the best guess.
     */
    long toLocal(long phoneMs, long arrivalMs) {
        if (!known()) return arrivalMs;
        long local = phoneMs - offsetMs();
        return Math.min(local, arrivalMs);
    }
}
