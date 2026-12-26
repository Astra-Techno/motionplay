package com.astratechno.motionplay;

import java.util.Arrays;

/**
 * Finds the bat, stick or anything long and straight a player holds, in the same camera picture
 * the pose model just read. The model only knows the body, so this looks from the hands outwards:
 * for every direction it asks whether something of one colour, different from what is on both
 * sides of it, begins at the hands and ends somewhere (a door frame or a shelf goes on).
 *
 * One picture alone cannot tell a bat from the edge of a curtain, so the room is remembered too:
 * the phone stands still, and wherever nobody stands the picture is what is behind. Where that is
 * known, only what was not there before counts.
 *
 * No second model and no colour to set up: it takes some milliseconds. What was found again
 * and again while it moved is remembered by its colour, which then helps in a harder picture.
 * Pure Java (no Android classes) so it runs in unit tests. One thread at a time.
 */
final class BatFinder {
    /** The picture: packed ARGB pixels, row by row. */
    interface Picture {
        int width();
        int height();
        void read(int[] out);
    }

    /** Values of one found bat: handle x, y and tip x, y as shares of the picture; confidence. */
    static final int VALUES = 5;

    private static final int ANGLES = 72;
    private static final int STEPS = 34;
    /** From this far off the hands to this far, in torso lengths. */
    private static final float NEAR = 0.16f;
    private static final float FAR = 1.8f;
    private static final float STEP = (FAR - NEAR) / (STEPS - 1);
    /** Half widths of what is held, in torso lengths: a stick, a thin and a wide bat. */
    private static final float[] HALF = {0.035f, 0.07f, 0.115f};
    /** Colours this far apart (0..255) are different; a noisy picture asks for more. */
    private static final float EDGE = 13f;
    private static final float SAME = 30f;
    private static final float MIN_CONFIDENCE = 0.3f;

    private static final int L_SHOULDER = 11, R_SHOULDER = 12, L_ELBOW = 13, R_ELBOW = 14;
    private static final int L_WRIST = 15, R_WRIST = 16, L_INDEX = 19, R_INDEX = 20;
    private static final int L_HIP = 23, R_HIP = 24, L_KNEE = 25, R_KNEE = 26;
    private static final int L_ANKLE = 27, R_ANKLE = 28;
    /** Arms, legs and trunk: a limb is long and of one colour too. */
    private static final int[][] LIMBS = {
            {L_SHOULDER, L_ELBOW}, {R_SHOULDER, R_ELBOW}, {L_ELBOW, L_WRIST}, {R_ELBOW, R_WRIST},
            {L_HIP, L_KNEE}, {R_HIP, R_KNEE}, {L_KNEE, L_ANKLE}, {R_KNEE, R_ANKLE},
            {L_SHOULDER, L_HIP}, {R_SHOULDER, R_HIP},
    };
    private static final float[] LIMB_HALF =
            {0.2f, 0.2f, 0.15f, 0.15f, 0.24f, 0.24f, 0.2f, 0.2f, 0.3f, 0.3f};
    /** The head, around the nose, in torso lengths. */
    private static final float HEAD = 0.42f;

    private int[] pixels = new int[0];
    private int pictureW, pictureH;

    /** The empty room in cells of 2 x 2 pixels, and how well each cell is known (0..KNOWN). */
    private int[] room = new int[0];
    private byte[] known = new byte[0];
    /** Per cell: 0 = as in the empty room, 1 = something new there, 2 = not known. */
    private byte[] fresh = new byte[0];
    private int cellsW, cellsH;
    /** ownPlace()'s answers: the picture's number, and yes or no in the last bit. */
    private int[] asked = new int[0];
    private int picture;
    private int turn;
    private float brightness;
    private static final int KNOWN = 3;
    /** A cell this different from the room holds something new. */
    private static final float NEW = 16f;

    private final float[] limbX0 = new float[LIMBS.length], limbY0 = new float[LIMBS.length];
    private final float[] limbX1 = new float[LIMBS.length], limbY1 = new float[LIMBS.length];
    /** The player's own colours: five from every limb, twelve from the trunk, and the face. */
    private final int[] own = new int[LIMBS.length * 5 + 13];
    private int owns;
    private float headX, headY;
    private final int[] skins = new int[6];
    private int skinCount;

    private final int[] along = new int[STEPS];
    private final float[] edge = new float[STEPS];
    private final int[] sorted = new int[STEPS];

    /** The colour that was held before: packed, and how sure (0..1). */
    private int heldColour;
    private float heldSure;
    private float lastAngle;
    private int lastColour;
    private long lastMs = Long.MIN_VALUE / 2;

    // The best line so far in the current picture.
    private float bestScore, bestX, bestY, bestAngle, bestEnd;
    private int bestColour;
    private boolean bestNew, bestOwn;

    /** Another camera or another game: the room is learned again. */
    void reset() {
        heldSure = 0;
        Arrays.fill(known, (byte) 0);
        lastMs = Long.MIN_VALUE / 2;
    }

    /** Takes in the next picture, before find(). bodies: everybody in it, maybe nobody. */
    void look(Picture picture, float[][] bodies) {
        pictureW = picture.width();
        pictureH = picture.height();
        int size = pictureW * pictureH;
        if (pixels.length != size) pixels = new int[size];
        picture.read(pixels);
        learnRoom(bodies);
    }

    /**
     * In the picture look() took in.
     *
     * @param body x, y, z, visibility of the pose model's 33 points, x and y as shares
     * @return VALUES numbers; confidence 0 when nothing was found, -1 when the room behind this
     *     player is not known yet
     */
    float[] find(float[] body, long nowMs) {
        float[] seen = search(body, nowMs);
        if (seen != null) return seen;
        return new float[] {0, 0, 0, 0, knowsRoom(body) ? 0 : -1};
    }

    /** How bright the last picture was on average, 0..255. */
    float brightness() {
        return brightness;
    }

    private float[] search(float[] body, long nowMs) {
        float t = torso(body);
        if (t < 24) return null; // too far away: a bat is only a few pixels wide
        float lw = body[L_WRIST * 4 + 3], rw = body[R_WRIST * 4 + 3];
        if (Math.max(lw, rw) < 0.3f) return null;
        limbs(body);
        picture = picture + 1 & 0x3fffffff;
        if (heldSure > 0 && alike(heldColour) >= 9) heldSure *= 0.6f; // it was the shirt

        bestScore = 0;
        // The hidden hand's place is a guess: start at the one that is seen, and between both.
        float lx = hand(body, L_WRIST, L_INDEX, 0), ly = hand(body, L_WRIST, L_INDEX, 1);
        float rx = hand(body, R_WRIST, R_INDEX, 0), ry = hand(body, R_WRIST, R_INDEX, 1);
        boolean together = Math.hypot(lx - rx, ly - ry) < 0.6f * t;
        if (lw >= 0.3f) sweep(lx, ly, t, lw >= rw ? 1f : 0.9f);
        if (rw >= 0.3f) sweep(rx, ry, t, rw > lw ? 1f : 0.9f);
        if (together) sweep((lx + rx) / 2, (ly + ry) / 2, t, 1f);
        if (bestScore <= 0) {
            heldSure *= 0.97f;
            return null;
        }
        refine(t);
        float sure = Math.min(1f, bestScore / 0.62f);
        remember(sure, nowMs);
        if (sure < MIN_CONFIDENCE) return null;
        // A thing seen once may be a shadow or a sleeve; one that stays the same is held.
        sure *= 0.45f + 0.55f * Math.min(1f, heldSure / 0.5f);
        if (sure < MIN_CONFIDENCE) return null;
        float dx = (float) Math.cos(bestAngle), dy = (float) Math.sin(bestAngle);
        return new float[] {
                bestX / pictureW, bestY / pictureH,
                (bestX + dx * bestEnd * t) / pictureW, (bestY + dy * bestEnd * t) / pictureH,
                sure
        };
    }

    // ------------------------------------------------------------------ the picture

    private float torso(float[] b) {
        float sx = (b[L_SHOULDER * 4] + b[R_SHOULDER * 4]) / 2 * pictureW;
        float sy = (b[L_SHOULDER * 4 + 1] + b[R_SHOULDER * 4 + 1]) / 2 * pictureH;
        float hx = (b[L_HIP * 4] + b[R_HIP * 4]) / 2 * pictureW;
        float hy = (b[L_HIP * 4 + 1] + b[R_HIP * 4 + 1]) / 2 * pictureH;
        return (float) Math.hypot(sx - hx, sy - hy);
    }

    /** A little past the wrist, where the fingers hold. axis: 0 = x, 1 = y; in pixels. */
    private float hand(float[] b, int wrist, int index, int axis) {
        float w = b[wrist * 4 + axis], i = b[index * 4 + axis];
        return (w + (i - w) * 0.6f) * (axis == 0 ? pictureW : pictureH);
    }

    private int cell(int cx, int cy) {
        int i = cy * 2 * pictureW + cx * 2, j = i + pictureW;
        int a = pixels[i], b = pixels[i + 1], c = pixels[j], d = pixels[j + 1];
        int r = (a >> 16 & 255) + (b >> 16 & 255) + (c >> 16 & 255) + (d >> 16 & 255);
        int g = (a >> 8 & 255) + (b >> 8 & 255) + (c >> 8 & 255) + (d >> 8 & 255);
        int l = (a & 255) + (b & 255) + (c & 255) + (d & 255);
        return (r >> 2) << 16 | (g >> 2) << 8 | l >> 2;
    }

    /**
     * Compares the picture with the empty room, and learns the room where nobody can reach. The
     * camera may turn its brightness up or down; the parts without people tell by how much.
     */
    private void learnRoom(float[][] bodies) {
        int w = pictureW / 2, h = pictureH / 2;
        if (w != cellsW || h != cellsH) {
            cellsW = w;
            cellsH = h;
            room = new int[w * h];
            known = new byte[w * h];
            fresh = new byte[w * h];
            asked = new int[w * h];
        }
        float all = 0;
        int count = 0;
        for (int i = 0; i < pixels.length; i += 1511) {
            all += light(pixels[i]) / 3;
            count++;
        }
        brightness = all / Math.max(1, count);
        // Where the players are, with everything they may hold.
        int n = bodies.length;
        float[] x0 = new float[n], x1 = new float[n], y0 = new float[n], y1 = new float[n];
        for (int b = 0; b < n; b++) {
            float reach = 1.7f * Math.max(torso(bodies[b]), pictureH * 0.06f) / 2;
            x0[b] = y0[b] = Float.MAX_VALUE;
            x1[b] = y1[b] = -Float.MAX_VALUE;
            for (int i = 0; i < PoseJson.POINTS; i++) {
                float x = bodies[b][i * 4] * w, y = bodies[b][i * 4 + 1] * h;
                x0[b] = Math.min(x0[b], x - reach);
                x1[b] = Math.max(x1[b], x + reach);
                y0[b] = Math.min(y0[b], y - reach);
                y1[b] = Math.max(y1[b], y + reach);
            }
        }
        float now = 0, then = 0;
        int seen = 0, other = 0;
        for (int cy = 3; cy < h; cy += 6) {
            for (int cx = 3; cx < w; cx += 6) {
                int i = cy * w + cx;
                if (known[i] < KNOWN || near(cx, cy, x0, x1, y0, y1)) continue;
                now += light(cell(cx, cy));
                then += light(room[i]);
                seen++;
            }
        }
        float gain = seen > 40 && then > 0 ? Math.max(0.4f, Math.min(2.5f, now / then)) : 1f;
        turn ^= 1;
        for (int cy = 0; cy < h; cy++) {
            for (int cx = 0; cx < w; cx++) {
                int i = cy * w + cx;
                boolean near = n > 0 && near(cx, cy, x0, x1, y0, y1);
                // Far from everybody there is only the room to learn, half of it at a time.
                if (!near && (cy & 1) == turn) continue;
                int c = cell(cx, cy);
                boolean same = apart(c, scaled(room[i], gain)) < NEW;
                if (known[i] >= KNOWN) fresh[i] = (byte) (same ? 0 : 1);
                else fresh[i] = 2;
                if (near) continue;
                if (known[i] >= KNOWN && !same && (cx & 3) == 0 && (cy & 3) == 0) other++;
                if (known[i] == 0) {
                    room[i] = c;
                    known[i] = 1;
                } else if (same || known[i] < KNOWN) {
                    room[i] = mix(scaled(room[i], gain), c);
                    if (same) known[i] = (byte) Math.min(KNOWN, known[i] + 1);
                    else known[i] = 1;
                } else {
                    // Somebody walks past, or a chair was moved: slowly.
                    room[i] = mix(scaled(room[i], gain), c);
                }
            }
        }
        // The phone itself was moved: nothing of the old room is true any more.
        if (seen > 40 && other > seen * 36 / 32 * 0.45f) Arrays.fill(known, (byte) 0);
    }

    private static boolean near(int x, int y, float[] x0, float[] x1, float[] y0, float[] y1) {
        for (int b = 0; b < x0.length; b++) {
            if (x > x0[b] && x < x1[b] && y > y0[b] && y < y1[b]) return true;
        }
        return false;
    }

    private static float light(int c) {
        return (c >> 16 & 255) + (c >> 8 & 255) + (c & 255);
    }

    private static int scaled(int c, float k) {
        if (k == 1f) return c;
        int r = Math.min(255, (int) ((c >> 16 & 255) * k));
        int g = Math.min(255, (int) ((c >> 8 & 255) * k));
        int l = Math.min(255, (int) ((c & 255) * k));
        return r << 16 | g << 8 | l;
    }

    /** Seven parts of a and one of b. */
    private static int mix(int a, int b) {
        int r = ((a >> 16 & 255) * 7 + (b >> 16 & 255) + 4) >> 3;
        int g = ((a >> 8 & 255) * 7 + (b >> 8 & 255) + 4) >> 3;
        int l = ((a & 255) * 7 + (b & 255) + 4) >> 3;
        return r << 16 | g << 8 | l;
    }

    /** Has the camera seen what is behind this player's hands, without them in front of it? */
    boolean knowsRoom(float[] body) {
        float t = torso(body) * 1.1f;
        float x = body[L_WRIST * 4 + 3] >= body[R_WRIST * 4 + 3] ? body[L_WRIST * 4] : body[R_WRIST * 4];
        float y = body[L_WRIST * 4 + 3] >= body[R_WRIST * 4 + 3]
                ? body[L_WRIST * 4 + 1] : body[R_WRIST * 4 + 1];
        int seen = 0, all = 0;
        for (int i = -3; i <= 3; i++) {
            for (int j = -3; j <= 3; j++) {
                float px = x * pictureW + i * t / 3, py = y * pictureH + j * t / 3;
                if (px < 0 || py < 0 || px >= pictureW || py >= pictureH) continue;
                all++;
                if (freshAt(px, py) != 2) seen++;
            }
        }
        return seen * 10 >= all * 7;
    }

    /** 0 = the empty room shows there, 1 = something new, 2 = not known. */
    private int freshAt(float x, float y) {
        int cx = (int) x >> 1, cy = (int) y >> 1;
        if (cx < 0 || cy < 0 || cx >= cellsW || cy >= cellsH) return 2;
        return fresh[cy * cellsW + cx];
    }

    /** The pixel there, packed; -1 outside the picture. */
    private int at(float x, float y) {
        int i = Math.round(x), j = Math.round(y);
        if (i < 0 || j < 0 || i >= pictureW || j >= pictureH) return -1;
        return pixels[j * pictureW + i] & 0xffffff;
    }

    /** The mean of three pixels in a row across a line: less noise, and still a sharp edge. */
    private int mean(float x, float y, float nx, float ny) {
        int a = at(x, y), b = at(x + nx, y + ny), c = at(x - nx, y - ny);
        if (a < 0 || b < 0 || c < 0) return -1;
        int r = ((a >> 16) + (b >> 16) + (c >> 16)) / 3;
        int g = (((a >> 8) & 255) + ((b >> 8) & 255) + ((c >> 8) & 255)) / 3;
        int l = ((a & 255) + (b & 255) + (c & 255)) / 3;
        return r << 16 | g << 8 | l;
    }

    /** How different two colours look; the shade counts less than the colour itself. */
    static float apart(int a, int b) {
        float r = (a >> 16 & 255) - (b >> 16 & 255);
        float g = (a >> 8 & 255) - (b >> 8 & 255);
        float l = (a & 255) - (b & 255);
        float light = (r + g + l) / 3;
        float tint = (Math.abs(r - light) + Math.abs(g - light) + Math.abs(l - light)) * 0.6f;
        return Math.abs(light) * 0.75f + tint;
    }

    /** The same with the shade counting little: folds and shadows on one shirt are one colour. */
    private static float apartInTint(int a, int b) {
        float r = (a >> 16 & 255) - (b >> 16 & 255);
        float g = (a >> 8 & 255) - (b >> 8 & 255);
        float l = (a & 255) - (b & 255);
        float light = (r + g + l) / 3;
        float tint = (Math.abs(r - light) + Math.abs(g - light) + Math.abs(l - light)) * 0.6f;
        return Math.abs(light) * 0.38f + tint;
    }

    private void limbs(float[] b) {
        owns = 0;
        for (int i = 0; i < LIMBS.length; i++) {
            int p = LIMBS[i][0] * 4, q = LIMBS[i][1] * 4;
            limbX0[i] = b[p] * pictureW;
            limbY0[i] = b[p + 1] * pictureH;
            limbX1[i] = b[q] * pictureW;
            limbY1[i] = b[q + 1] * pictureH;
            for (float u : new float[] {0.2f, 0.35f, 0.5f, 0.65f, 0.8f}) {
                note(limbX0[i] + (limbX1[i] - limbX0[i]) * u, limbY0[i] + (limbY1[i] - limbY0[i]) * u);
            }
        }
        float sx = (limbX0[8] + limbX0[9]) / 2, sy = (limbY0[8] + limbY0[9]) / 2;
        float hx = (limbX1[8] + limbX1[9]) / 2, hy = (limbY1[8] + limbY1[9]) / 2;
        for (float u : new float[] {0.2f, 0.4f, 0.6f, 0.8f}) {
            for (int side = -1; side <= 1; side++) {
                float off = side * 0.13f;
                note(sx + (hx - sx) * u + (hy - sy) * off, sy + (hy - sy) * u - (hx - sx) * off);
            }
        }
        headX = b[0] * pictureW;
        headY = b[1] * pictureH;
        note(headX, headY);
        // The face, and the bare arms when they have its colour.
        float t = (float) Math.hypot(sx - hx, sy - hy);
        skinCount = 0;
        for (int side = -1; side <= 1; side++) {
            int c = mean(headX + side * 0.13f * t, headY + 0.08f * t, 2, 0);
            if (c >= 0) skins[skinCount++] = c;
        }
        int face = skinCount;
        for (int i = 2; i <= 3; i++) {
            int c = mean((limbX0[i] + limbX1[i]) / 2, (limbY0[i] + limbY1[i]) / 2, 1.5f, 0);
            boolean bare = false;
            for (int k = 0; k < face && c >= 0; k++) bare |= apartInTint(c, skins[k]) < 26f;
            if (bare) skins[skinCount++] = c;
        }
    }

    /** Unlike on its two sides, and next to the player's own clothes: the edge of those. */
    private boolean hem(float x, float y, float nx, float ny, int c, int p, int q) {
        return apart(at(x + nx, y + ny), at(x - nx, y - ny)) > 26f && !isHeld(c)
                && (alike(p) >= 3 || alike(q) >= 3);
    }

    /** The soft edge of a sleeve against the wall has a colour between both: it is no thing. */
    private static boolean between(int c, int p, int q) {
        float cr = (c >> 16 & 255) - (p >> 16 & 255), qr = (q >> 16 & 255) - (p >> 16 & 255);
        float cg = (c >> 8 & 255) - (p >> 8 & 255), qg = (q >> 8 & 255) - (p >> 8 & 255);
        float cb = (c & 255) - (p & 255), qb = (q & 255) - (p & 255);
        float n = qr * qr + qg * qg + qb * qb;
        if (n < 900) return false;
        float u = (cr * qr + cg * qg + cb * qb) / n;
        if (u < 0.08f || u > 0.92f) return false;
        float off = Math.abs(cr - u * qr) + Math.abs(cg - u * qg) + Math.abs(cb - u * qb);
        return off / 3 < 9f;
    }

    /** An arm is often not quite where the model puts it. */
    private boolean skin(int c) {
        if (heldSure >= 0.4f && isHeld(c)) return false;
        for (int i = 0; i < skinCount; i++) if (apartInTint(c, skins[i]) < 14f) return true;
        return false;
    }

    /** A bat in front of a leg covers a few places too, so a few are not enough. */
    private boolean ownColour(int c) {
        return alike(c) >= (isHeld(c) ? 9 : 5);
    }

    /** The colour of the thing held before; the light on it changes as it turns. */
    private boolean isHeld(int c) {
        return heldSure > 0.15f && apartInTint(c, heldColour) < 20f;
    }

    private void note(float x, float y) {
        int c = mean(x, y, 1.5f, 0);
        if (c >= 0) own[owns++] = c;
    }

    /** How many of the places on the body have this colour. */
    private int alike(int c) {
        int n = 0;
        for (int i = 0; i < owns; i++) if (apartInTint(c, own[i]) < 15f) n++;
        return n;
    }

    /** body() of the cell there, worked out once for every picture: many lines cross it. */
    private boolean ownPlace(float x, float y, float t) {
        int i = ((int) y >> 1) * cellsW + ((int) x >> 1);
        if (asked[i] >> 1 != picture) {
            int cx = (int) x >> 1, cy = (int) y >> 1;
            asked[i] = picture << 1 | (body(cx * 2 + 1, cy * 2 + 1, cell(cx, cy), t) ? 1 : 0);
        }
        return (asked[i] & 1) == 1;
    }

    /** Is this place on the player's own body, in one of the body's colours? */
    private boolean body(float x, float y, int colour, float t) {
        float hx = x - headX, hy = y - headY;
        if (hx * hx + hy * hy < HEAD * HEAD * t * t) {
            return heldSure < 0.4f || !isHeld(colour);
        }
        boolean on = false;
        for (int i = 0; i < LIMBS.length && !on; i++) {
            float vx = limbX1[i] - limbX0[i], vy = limbY1[i] - limbY0[i];
            float n = vx * vx + vy * vy;
            float u = n < 1 ? 0 : ((x - limbX0[i]) * vx + (y - limbY0[i]) * vy) / n;
            u = Math.max(0, Math.min(1, u));
            float dx = x - limbX0[i] - u * vx, dy = y - limbY0[i] - u * vy;
            float r = LIMB_HALF[i] * t;
            on = dx * dx + dy * dy < r * r;
        }
        if (!on) return false;
        int alike = 0, enough = isHeld(colour) ? 9 : 3;
        for (int i = 0; i < owns; i++) {
            if (apartInTint(colour, own[i]) < 17f && ++alike == enough) return true;
        }
        return false;
    }

    // ------------------------------------------------------------------ looking along lines

    private void sweep(float x, float y, float t, float trust) {
        for (int a = 0; a < ANGLES; a++) {
            float angle = (float) (a * 2 * Math.PI / ANGLES);
            if (!worthIt(x, y, angle, t)) continue;
            // The hands are only known to about a hand's width.
            for (int side = -1; side <= 1; side++) {
                float ox = x - (float) Math.sin(angle) * side * 0.09f * t;
                float oy = y + (float) Math.cos(angle) * side * 0.09f * t;
                for (float half : HALF) line(ox, oy, angle, half, t, trust);
            }
        }
    }

    /** A quick look first: most directions hold only the room, or only the player. */
    private boolean worthIt(float x, float y, float angle, float t) {
        float dx = (float) Math.cos(angle) * t, dy = (float) Math.sin(angle) * t;
        int n = 0;
        for (int i = 0; i < 14; i++) {
            float r = 0.2f + i * 0.1f;
            for (int side = -1; side <= 1; side++) {
                float px = x + dx * r - dy * side * 0.09f, py = y + dy * r + dx * side * 0.09f;
                if (freshAt(px, py) != 0 && at(px, py) >= 0 && !ownPlace(px, py, t)) {
                    if (++n == 3) return true;
                    break;
                }
            }
        }
        return false;
    }

    /** From the hand back to an elbow, and not much farther: that is the player's own arm. */
    private boolean alongArm(float x, float y, float dx, float dy, float end) {
        for (int i = 2; i <= 3; i++) {
            float ex = limbX0[i] - x, ey = limbY0[i] - y;
            float n = (float) Math.hypot(ex, ey);
            if (n > 1 && (ex * dx + ey * dy) / n > 0.9f && end < 1.25f * n) return true;
        }
        return false;
    }

    /** Smaller steps around the best line. */
    private void refine(float t) {
        float x = bestX, y = bestY, angle = bestAngle;
        for (int a = -2; a <= 2; a++) {
            for (int side = -2; side <= 2; side++) {
                float ox = x - (float) Math.sin(angle) * side * 0.035f * t;
                float oy = y + (float) Math.cos(angle) * side * 0.035f * t;
                for (float half : HALF) line(ox, oy, angle + a * 0.03f, half, t, 1f);
            }
        }
    }

    private void line(float x, float y, float angle, float half, float t, float trust) {
        float dx = (float) Math.cos(angle), dy = (float) Math.sin(angle);
        float nx = -dy, ny = dx;
        float inner = Math.max(0.5f, half * t * 0.5f);
        float outer = half * t + Math.max(1.5f, 0.045f * t);
        int n = 0, blind = 0;
        for (int i = 0; i < STEPS; i++) {
            float r = (NEAR + i * STEP) * t;
            float px = x + dx * r, py = y + dy * r;
            int state = freshAt(px, py);
            if (state == 0) { // only the room: most of what there is
                edge[i] = 0;
                if (i > 14 && n == 0) return;
                continue;
            }
            int c = mean(px, py, nx * inner, ny * inner);
            int p = at(px + nx * outer, py + ny * outer), q = at(px - nx * outer, py - ny * outer);
            along[i] = c;
            if (c < 0 || p < 0 || q < 0) {
                edge[i] = -1;
                continue;
            }
            float e;
            if (state == 1) {
                // New there. Its sides are the room, or something else in front of it.
                float a = freshAt(px + nx * outer, py + ny * outer) == 0 ? 60 : apart(c, p);
                float b = freshAt(px - nx * outer, py - ny * outer) == 0 ? 60 : apart(c, q);
                e = Math.min(a, b);
            } else {
                e = Math.min(apart(c, p), apart(c, q));
                blind++;
            }
            if (e >= EDGE && (hem(px, py, nx * inner, ny * inner, c, p, q) || between(c, p, q) || body(px, py, c, t))) e = 0;
            if (e >= EDGE && skin(c)) e *= 0.35f;
            edge[i] = e < 5 ? 0 : e;
            if (edge[i] > 0) n++;
        }
        if (n * STEP < 0.3f) return;

        // Its colour: the one most of the clear places share.
        int colour = usual();
        if (colour < 0) return;
        float score = 0, best = 0, end = 0, from = 0, began = 0, clear = 0, length = 0;
        int gap = 0;
        for (int i = 0; i < STEPS; i++) {
            boolean good = edge[i] > 0 && apart(along[i], colour) < SAME;
            if (good) {
                if (score == 0) from = NEAR + i * STEP;
                score += STEP * Math.min(1f, 0.35f + edge[i] / 60f);
                gap = 0;
                if (score > best) {
                    best = score;
                    end = NEAR + i * STEP;
                    began = from;
                    length = end - from;
                }
            } else {
                gap++;
                score -= STEP * 0.8f;
                // The handle may have another colour, and hands cover it.
                if (score < 0 || gap > 4) score = 0;
            }
        }
        if (length < 0.3f || began > (isHeld(colour) ? 0.95f : 0.62f)) return;
        // What goes on to the end of the look, or out of the hands the other way, is no bat.
        if (end > FAR - 2 * STEP) return;
        float through = 0;
        for (int i = 0; i < 6; i++) {
            float r = -(0.3f + i * 0.1f) * t;
            float px = x + dx * r, py = y + dy * r;
            int c = mean(px, py, nx * inner, ny * inner);
            int p = at(px + nx * outer, py + ny * outer), q = at(px - nx * outer, py - ny * outer);
            if (c >= 0 && p >= 0 && q >= 0 && apart(c, colour) < SAME
                    && Math.min(apart(c, p), apart(c, q)) >= EDGE) through++;
        }
        best -= 0.12f * through;
        best -= Math.max(0, began - 0.3f) * 0.6f;
        // A line in the player's own colours is a sleeve, a leg or the edge of the shirt.
        boolean theirs = ownColour(colour) || skin(colour);
        if (theirs) best *= 0.3f;
        if (alongArm(x, y, dx, dy, end * t) && !isHeld(colour)) best *= 0.3f;
        // The colour that was held before counts for more, another one for less.
        if (heldSure > 0.15f) {
            best *= isHeld(colour) ? 1 + 0.6f * heldSure : 1 - 0.8f * heldSure;
        }
        // Without knowing the room only a colour that proved itself elsewhere is believed.
        if (blind > STEPS / 3) {
            if (heldSure < 0.5f || !isHeld(colour)) return;
            best *= 0.8f;
        }
        best *= trust;
        if (best <= bestScore) return;
        bestScore = best;
        bestX = x;
        bestY = y;
        bestAngle = angle;
        bestEnd = end;
        bestColour = colour;
        bestNew = blind < STEPS / 4;
        bestOwn = theirs;
    }

    /** The colour nearest to most others among the clear places of `along`; -1 without any. */
    private int usual() {
        int n = 0;
        for (int i = 0; i < STEPS; i++) if (edge[i] > 0) sorted[n++] = along[i];
        if (n == 0) return -1;
        int best = -1, most = 0;
        for (int k = 0; k < 5; k++) {
            int c = sorted[(2 * k + 1) * n / 10];
            int same = 0;
            for (int i = 0; i < n; i++) if (apart(c, sorted[i]) < SAME * 0.8f) same++;
            if (same > most) {
                most = same;
                best = c;
            }
        }
        return best;
    }

    /** A colour that turned with the hands is the bat's: a line in the room never turns. */
    private void remember(float sure, long now) {
        if (bestNew && now - lastMs < 1500 && !bestOwn && apart(bestColour, lastColour) < SAME) {
            float turn = (float) Math.abs(Math.IEEEremainder(bestAngle - lastAngle, 2 * Math.PI));
            float moved = Math.min(1f, turn / 0.5f);
            boolean known = heldSure > 0 && apartInTint(bestColour, heldColour) < 20f;
            if (known) {
                heldColour = blend(heldColour, bestColour);
                // Held still in front of a known room it may only half prove itself.
                float quiet = bestNew && heldSure < 0.6f ? 0.09f : 0.01f;
                heldSure = Math.min(1f, heldSure + sure * (quiet + 0.2f * moved));
            } else if (bestNew && heldSure < 0.15f && sure > 0.5f) {
                heldColour = bestColour;
                heldSure = 0.1f;
            } else if (moved * sure > heldSure * 0.5f) {
                heldColour = bestColour;
                heldSure = 0.25f * sure * moved;
            }
        }
        if (heldSure > 0 && apartInTint(bestColour, heldColour) >= 20f) heldSure *= 0.96f;
        lastAngle = bestAngle;
        lastColour = bestColour;
        lastMs = now;
    }

    private static int blend(int a, int b) {
        int out = 0;
        for (int s = 0; s <= 16; s += 8) {
            int v = Math.round((a >> s & 255) * 0.9f + (b >> s & 255) * 0.1f);
            out |= v << s;
        }
        return out;
    }
}
