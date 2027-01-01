package com.astratechno.motionplay;

/**
 * What to do when Android stopped the part that draws the games (out of memory, or a crash in the
 * graphics driver): once, show the same page again. If that soon ends the same way, the page is
 * the trouble, so go to the start page; after that, wait for a person instead of going round and
 * round. Pure Java (unit tested).
 */
final class RestartGuard {
    enum Next { SAME_PAGE, START_PAGE, WAIT }

    /** Ends this far apart have nothing to do with each other. */
    static final long APART_MS = 120_000;

    private int inARow;
    private long lastMs = Long.MIN_VALUE / 2;
    private int total;

    Next ended(long nowMs) {
        inARow = nowMs - lastMs > APART_MS ? 1 : inARow + 1;
        lastMs = nowMs;
        total++;
        return inARow == 1 ? Next.SAME_PAGE : inARow == 2 ? Next.START_PAGE : Next.WAIT;
    }

    /** A person pressed "Start again". */
    void again() {
        inARow = 0;
    }

    /** How often it happened since the app started, for the page's own notes. */
    int total() {
        return total;
    }
}
