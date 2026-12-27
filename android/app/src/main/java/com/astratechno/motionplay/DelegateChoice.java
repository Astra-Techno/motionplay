package com.astratechno.motionplay;

/**
 * Picks GPU or CPU for the pose model from measured medians, like the web app does
 * (packages/motion-core/src/tracking/delegateSelect.ts): GPU stays unless CPU is more
 * than 10 % faster, because a busy CPU also slows the game.
 */
public final class DelegateChoice {
    public static final double CPU_MARGIN = 0.9;

    private DelegateChoice() {}

    /** True when the CPU should be used. A missing (non-positive) median loses. */
    public static boolean preferCpu(double gpuMedianMs, double cpuMedianMs) {
        if (cpuMedianMs <= 0) return false;
        if (gpuMedianMs <= 0) return true;
        return cpuMedianMs < gpuMedianMs * CPU_MARGIN;
    }

    /** This many pictures on the CPU are enough when it is far slower. */
    static final int ENOUGH = 8;
    static final double FAR_SLOWER = 1.4;

    /**
     * The CPU's turn can end early: somebody is playing meanwhile, and on a phone where the CPU
     * takes 150 ms a picture the full measurement is five seconds of a game that stutters.
     */
    static boolean clearlySlower(double gpuMedianMs, double cpuMedianMs, int measured) {
        return gpuMedianMs > 0 && measured >= ENOUGH && cpuMedianMs > gpuMedianMs * FAR_SLOWER;
    }

    /**
     * What an earlier start measured, kept as "build|people|delegate", or null when it was measured
     * for another version of Android, another number of people, or never.
     */
    static String remembered(String kept, String build, int people) {
        if (kept == null) return null;
        String before = build + "|" + people + "|";
        if (!kept.startsWith(before)) return null;
        String d = kept.substring(before.length());
        return d.equals("gpu") || d.equals("cpu") ? d : null;
    }

    static String keep(String build, int people, String delegate) {
        return build + "|" + people + "|" + delegate;
    }
}
