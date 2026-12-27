package com.astratechno.motionplay;

/**
 * Does the phone lie flat? Then its camera sees the ceiling, or whoever bends over it. Fed with the
 * accelerometer's z axis, the one through the screen: all of gravity when the phone lies on a
 * table, about half of it or less when it leans against something. Pure Java.
 */
final class FlatCheck {
    /** Less than about 25 degrees from lying. */
    private static final float FLAT = 8.9f;
    /** More than about 35 degrees: standing up again. */
    private static final float UP = 8f;
    /** It must stay so this long: picking the phone up passes through flat. */
    static final long HOLD_MS = 600;

    private Boolean flat;
    private boolean candidate;
    private long since;

    /** @return the new answer when it changed (also the first one), else null */
    Boolean update(float z, long nowMs) {
        float a = Math.abs(z);
        boolean now = flat != null && flat ? a > UP : a > FLAT;
        if (since == 0 || now != candidate) {
            candidate = now;
            since = Math.max(1, nowMs);
        }
        if (flat != null && flat == now) return null;
        if (nowMs - since < HOLD_MS) return null;
        flat = now;
        return flat;
    }

    /** The next answer is sent again, whatever it is. */
    void reset() {
        flat = null;
        since = 0;
    }
}
