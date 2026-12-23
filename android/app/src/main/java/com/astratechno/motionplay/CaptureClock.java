package com.astratechno.motionplay;

/**
 * Turns a camera frame's timestamp into its capture time on the wall clock, so the web page
 * (which reads the same device clock) can measure camera-to-game delay.
 *
 * Camera timestamps use the boot clock (elapsedRealtime, most phones) or the monotonic clock
 * (uptime, "timestamp source unknown" devices). The one that gives a plausible age wins.
 */
public final class CaptureClock {
    /** An age outside 0..this means the timestamp is on neither clock. */
    public static final long MAX_AGE_NS = 1_000_000_000L;

    public enum Source { REALTIME, UPTIME, ARRIVAL }

    public static final class Capture {
        public final long epochMs;
        public final double ageMs;
        public final Source source;

        Capture(long epochMs, double ageMs, Source source) {
            this.epochMs = epochMs;
            this.ageMs = ageMs;
            this.source = source;
        }
    }

    private CaptureClock() {}

    /**
     * @param frameNs     the frame's timestamp (ns)
     * @param realtimeNs  SystemClock.elapsedRealtimeNanos() now
     * @param uptimeNs    System.nanoTime() now (CLOCK_MONOTONIC on Android)
     * @param nowEpochMs  System.currentTimeMillis() now
     */
    public static Capture capture(long frameNs, long realtimeNs, long uptimeNs, long nowEpochMs) {
        long realAge = realtimeNs - frameNs;
        if (realAge >= 0 && realAge <= MAX_AGE_NS) return make(nowEpochMs, realAge, Source.REALTIME);
        long upAge = uptimeNs - frameNs;
        if (upAge >= 0 && upAge <= MAX_AGE_NS) return make(nowEpochMs, upAge, Source.UPTIME);
        return new Capture(nowEpochMs, 0, Source.ARRIVAL);
    }

    private static Capture make(long nowEpochMs, long ageNs, Source source) {
        double ageMs = ageNs / 1e6;
        return new Capture(nowEpochMs - Math.round(ageMs), ageMs, source);
    }
}
