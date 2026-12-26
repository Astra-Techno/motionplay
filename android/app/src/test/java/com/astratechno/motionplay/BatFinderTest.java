package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.util.Random;

/** Drawn pictures: a room with stripes and shelves, a player made of thick lines, and a bat. */
public class BatFinderTest {
    private static final int W = 640, H = 480;
    private static final int SHIRT = 0x35507a, SKIN = 0x9a6644, TROUSERS = 0x2a2c34;
    private static final float GRIP_X = 285, GRIP_Y = 262;

    private final int[] pixels = new int[W * H];
    private final Random random = new Random(3);
    private final BatFinder finder = new BatFinder();
    private long now;

    private void room(int shift, float light) {
        for (int y = 0; y < H; y++) {
            for (int x = 0; x < W; x++) {
                int c = y > 380 ? 0x6e6250 : 0xa9b4a0;
                if (x > 180 && x < 262 && y < 380) c = (x / 9 & 1) == 0 ? 0x8a4d5e : 0x6d3a48; // curtain
                if (y > 120 && y < 132) c = 0x503c2c; // a shelf
                if (x + shift > 420 && x + shift < 470 && y > 90 && y < 380) c = 0x5a5f66; // a door
                pixels[y * W + x] = dim(c, light);
            }
        }
    }

    private static int dim(int c, float k) {
        return (int) ((c >> 16 & 255) * k) << 16 | (int) ((c >> 8 & 255) * k) << 8 | (int) ((c & 255) * k);
    }

    private void thick(float x0, float y0, float x1, float y1, float half, int c) {
        for (int y = 0; y < H; y++) {
            for (int x = 0; x < W; x++) {
                float vx = x1 - x0, vy = y1 - y0, n = vx * vx + vy * vy;
                float u = Math.max(0, Math.min(1, ((x - x0) * vx + (y - y0) * vy) / n));
                float dx = x - x0 - u * vx, dy = y - y0 - u * vy;
                if (dx * dx + dy * dy < half * half) pixels[y * W + x] = c;
            }
        }
    }

    private float[] player(float light) {
        thick(320, 170, 330, 265, 24, dim(SHIRT, light));
        thick(325, 270, 318, 350, 15, dim(TROUSERS, light));
        thick(335, 270, 345, 350, 15, dim(TROUSERS, light));
        thick(318, 350, 325, 420, 11, dim(TROUSERS, light));
        thick(345, 350, 340, 420, 11, dim(TROUSERS, light));
        thick(322, 125, 322, 126, 24, dim(SKIN, light));
        thick(315, 180, 305, 225, 9, dim(SHIRT, light));
        thick(305, 225, GRIP_X + 4, GRIP_Y - 6, 7, dim(SKIN, light));
        float[] b = new float[PoseJson.POINTS * 4];
        point(b, 0, 318, 128);
        point(b, 11, 315, 178);
        point(b, 12, 328, 178);
        point(b, 13, 305, 225);
        point(b, 14, 309, 227);
        point(b, 15, GRIP_X + 4, GRIP_Y - 6);
        point(b, 16, GRIP_X + 6, GRIP_Y - 3);
        point(b, 19, GRIP_X, GRIP_Y);
        point(b, 20, GRIP_X + 1, GRIP_Y + 2);
        point(b, 23, 325, 270);
        point(b, 24, 334, 270);
        point(b, 25, 318, 350);
        point(b, 26, 345, 350);
        point(b, 27, 325, 420);
        point(b, 28, 340, 420);
        return b;
    }

    private static void point(float[] b, int i, float x, float y) {
        b[i * 4] = x / W;
        b[i * 4 + 1] = y / H;
        b[i * 4 + 3] = 0.9f;
    }

    private void bat(double degrees, float length, float half, int colour) {
        float dx = (float) Math.cos(Math.toRadians(degrees)), dy = (float) Math.sin(Math.toRadians(degrees));
        thick(GRIP_X, GRIP_Y, GRIP_X + dx * length, GRIP_Y + dy * length, half, colour);
    }

    private void look(float[][] bodies) {
        for (int i = 0; i < pixels.length; i++) {
            int n = (int) (random.nextGaussian() * 4);
            int c = pixels[i], r = 0;
            for (int s = 0; s <= 16; s += 8) r |= Math.max(0, Math.min(255, (c >> s & 255) + n)) << s;
            pixels[i] = r;
        }
        now += 100;
        finder.look(new BatFinder.Picture() {
            @Override
            public int width() {
                return W;
            }

            @Override
            public int height() {
                return H;
            }

            @Override
            public void read(int[] out) {
                System.arraycopy(pixels, 0, out, 0, out.length);
            }
        }, bodies);
    }

    private void emptyRoom(int times) {
        for (int i = 0; i < times; i++) {
            room(0, 1);
            look(new float[0][]);
        }
    }

    private float[] withBat(double degrees, int colour, float half, float light) {
        room(0, light);
        bat(degrees, 105, half, dim(colour, light));
        float[] body = player(light);
        look(new float[][] {body});
        return finder.find(body, now);
    }

    private static double angle(float[] f) {
        return Math.toDegrees(Math.atan2((f[3] - f[1]) * H, (f[2] - f[0]) * W));
    }

    private static double off(float[] f, double degrees) {
        return Math.abs(Math.IEEEremainder(angle(f) - degrees, 360));
    }

    @Test
    public void followsAPlasticBatAndAStickThroughTheirLift() {
        for (int colour : new int[] {0xf0c418, 0xd02a2a, 0x1f63d0}) {
            for (float half : new float[] {9, 3.5f}) {
                finder.reset();
                emptyRoom(8);
                int seen = 0, tries = 0;
                for (double a = 95; a <= 235; a += 10) {
                    float[] f = withBat(a, colour, half, 1);
                    tries++;
                    if (f[4] <= 0) continue;
                    seen++;
                    assertTrue(Integer.toHexString(colour) + " at " + a + ": " + angle(f), off(f, a) < 12);
                }
                assertTrue("seen " + seen + " of " + tries, seen >= tries - 4);
            }
        }
    }

    @Test
    public void emptyHandsHoldNothingInARoomFullOfLines() {
        emptyRoom(8);
        for (int i = 0; i < 12; i++) {
            room(0, 1);
            float[] body = player(1);
            look(new float[][] {body});
            assertEquals(0, finder.find(body, now)[4], 0);
        }
    }

    @Test
    public void saysWhenTheRoomIsNotKnown() {
        for (int i = 0; i < 6; i++) assertEquals(-1, withBat(100, 0xf0c418, 9, 1)[4], 0);
        // The player steps out of the picture for a moment, and comes back.
        emptyRoom(8);
        float[] f = null;
        for (int i = 0; i < 4; i++) f = withBat(100, 0xf0c418, 9, 1);
        assertTrue(f[4] > 0.3f);
    }

    @Test
    public void aCameraThatTurnsDarkerStillKnowsTheRoom() {
        emptyRoom(8);
        for (int i = 0; i < 5; i++) withBat(100, 0xf0c418, 9, 1);
        float[] f = withBat(110, 0xf0c418, 9, 0.6f);
        assertTrue(f[4] > 0.3f);
        assertTrue(off(f, 110) < 12);
    }

    @Test
    public void aPhoneThatWasMovedLearnsTheRoomAgain() {
        emptyRoom(8);
        for (int i = 0; i < 4; i++) {
            for (int k = 0; k < pixels.length; k++) pixels[k] = (k % W / 40 & 1) == 0 ? 0x404850 : 0xb0a890;
            float[] body = player(1);
            look(new float[][] {body});
            finder.find(body, now);
        }
        float[] body = player(1);
        look(new float[][] {body});
        assertEquals(-1, finder.find(body, now)[4], 0);
    }
}
