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
}
