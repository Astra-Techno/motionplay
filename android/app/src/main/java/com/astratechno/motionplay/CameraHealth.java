package com.astratechno.motionplay;

import java.util.Arrays;

/**
 * Whether this device's camera is really working, for the "Camera for a TV" screen. Only a
 * tracked picture counts as "on": a camera that was opened but gives no pictures is not.
 * No Android classes, times are passed in (elapsed ms), safe to call from any thread.
 */
final class CameraHealth {
    enum State {
        /** Opening the camera and loading the model; no picture yet. */
        STARTING,
        /** Pictures arrive and at least one player is in them. */
        PLAYER,
        /** Pictures arrive with nobody in them. */
        NOBODY,
        /** The app may not use the camera. */
        DENIED,
        /** Opened, but no picture arrives (another app took it, or it stopped). */
        NO_PICTURE,
        /** The camera or the model reported an error (see message()). */
        FAILED
    }

    /** The first picture waits for the model, which can take a while on a slow phone. */
    static final long START_LIMIT_MS = 20_000;
    /** Longer than the gap when the tracker tries its second model (GPU, then CPU). */
    static final long STALL_MS = 3_000;
    /** A player missed for a moment still counts, so the sign does not flicker. */
    static final long PLAYER_HOLD_MS = 800;

    private static final long NEVER = Long.MIN_VALUE;

    private boolean denied;
    private String error = "";
    private long startedMs;
    private long lastFrameMs = NEVER;
    /** seenMs[k]: when at least k + 1 players were last in the picture. */
    private final long[] seenMs = new long[4];

    CameraHealth(long nowMs) {
        starting(nowMs);
    }

    /** The camera is being opened, or opened again. */
    synchronized void starting(long nowMs) {
        denied = false;
        error = "";
        startedMs = nowMs;
        lastFrameMs = NEVER;
        Arrays.fill(seenMs, NEVER);
    }

    synchronized void denied() {
        denied = true;
    }

    synchronized void failed(String message) {
        error = message;
    }

    /** One tracked picture. True when it changed what the screen should say. */
    synchronized boolean frame(int players, long nowMs) {
        State before = state(nowMs);
        int playersBefore = players(nowMs);
        denied = false; // a picture came: whatever was wrong is over
        error = "";
        lastFrameMs = nowMs;
        for (int k = 0; k < Math.min(players, seenMs.length); k++) seenMs[k] = nowMs;
        return state(nowMs) != before || players(nowMs) != playersBefore;
    }

    synchronized State state(long nowMs) {
        if (denied) return State.DENIED;
        if (!error.isEmpty()) return State.FAILED;
        if (lastFrameMs == NEVER) {
            return nowMs - startedMs > START_LIMIT_MS ? State.NO_PICTURE : State.STARTING;
        }
        if (nowMs - lastFrameMs > STALL_MS) return State.NO_PICTURE;
        return players(nowMs) > 0 ? State.PLAYER : State.NOBODY;
    }

    synchronized int players(long nowMs) {
        int n = 0;
        while (n < seenMs.length && seenMs[n] != NEVER && nowMs - seenMs[n] <= PLAYER_HOLD_MS) n++;
        return n;
    }

    synchronized String message() {
        return error;
    }

    static String playersSeen(int n) {
        return n == 1 ? "1 player seen" : n + " players seen";
    }
}
