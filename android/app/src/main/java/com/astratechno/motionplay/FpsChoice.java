package com.astratechno.motionplay;

/**
 * Which picture rate to ask the camera for while a bat is followed. Left alone, a camera in a dim
 * room takes long pictures, down to 7 a second, and everything that moves is a smear. A steady
 * rate keeps the pictures short (and a little darker). Pure Java so it runs in unit tests.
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
}
