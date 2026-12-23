package com.astratechno.motionplay;

import java.util.Arrays;

/** Last N values (median, 95th percentile) and how many arrived in the last second. */
public final class RollingStats {
    private final double[] values;
    private int count;
    private int next;
    private final long[] stampsMs = new long[256];
    private int stampHead;
    private int stampCount;

    public RollingStats(int window) {
        values = new double[window];
    }

    public synchronized void add(double value, long nowMs) {
        values[next] = value;
        next = (next + 1) % values.length;
        if (count < values.length) count++;
        stampsMs[(stampHead + stampCount) % stampsMs.length] = nowMs;
        if (stampCount < stampsMs.length) stampCount++;
        else stampHead = (stampHead + 1) % stampsMs.length;
    }

    /** Values added in the second before nowMs. */
    public synchronized int perSecond(long nowMs) {
        while (stampCount > 0 && stampsMs[stampHead] <= nowMs - 1000) {
            stampHead = (stampHead + 1) % stampsMs.length;
            stampCount--;
        }
        return stampCount;
    }

    public synchronized double percentile(double q) {
        if (count == 0) return 0;
        double[] s = Arrays.copyOf(values, count);
        Arrays.sort(s);
        return s[Math.min(count - 1, (int) Math.floor(q * count))];
    }

    public synchronized int size() {
        return count;
    }

    public synchronized void clear() {
        count = next = stampHead = stampCount = 0;
    }
}
