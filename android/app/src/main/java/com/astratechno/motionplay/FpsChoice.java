package com.astratechno.motionplay;

/**
 * Which picture rate to ask the camera for. Left alone, a camera in a dim room takes long pictures,
 * down to 7 a second, and everything that moves is a smear. While a bat is followed a steady rate
 * keeps the pictures short (and a little darker); every other game only rules out fewer than 15 a
 * second. Pure Java so it runs in unit tests.
 */
final class FpsChoice {
    private static final int MOST = 30;
    private static final int LEAST = 15;

    private FpsChoice() {}

    /**
     * @param ranges the {lowest, highest} rates the camera offers
     * @return the steadiest one up to 30 a second, or null when none stays at 15 or more
     */
    static int[] steady(int[][] ranges) {
        int[] best = null;
        for (int[] r : ranges) {
            if (r[1] > MOST || r[0] < LEAST) continue;
            if (best == null || r[0] > best[0] || (r[0] == best[0] && r[1] > best[1])) best = r;
        }
        return best;
    }

    /**
     * Room to breathe, but never fewer than 15 a second.
     *
     * @return the widest range from 15 or more up to 30 a second, or null when there is none
     */
    static int[] flowing(int[][] ranges) {
        int[] best = null;
        for (int[] r : ranges) {
            if (r[1] > MOST || r[0] < LEAST) continue;
            if (best == null || r[1] > best[1] || (r[1] == best[1] && r[0] < best[0])) best = r;
        }
        return best;
    }
}
