package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

import org.junit.Test;

public class TorsoAppearanceTest {
    private static float[] body(float visibility) {
        float[] pts = new float[PoseJson.POINTS * 4];
        set(pts, 11, 0.42f, 0.35f, visibility); // left shoulder
        set(pts, 12, 0.58f, 0.35f, visibility); // right shoulder
        set(pts, 23, 0.44f, 0.55f, visibility); // left hip
        set(pts, 24, 0.56f, 0.55f, visibility); // right hip
        return pts;
    }

    private static void set(float[] pts, int index, float x, float y, float vis) {
        pts[index * 4] = x;
        pts[index * 4 + 1] = y;
        pts[index * 4 + 2] = 0f;
        pts[index * 4 + 3] = vis;
    }

    private static TorsoAppearance.PixelReader solid(int argb) {
        return new TorsoAppearance.PixelReader() {
            @Override
            public int width() {
                return 160;
            }

            @Override
            public int height() {
                return 90;
            }

            @Override
            public int pixelAt(int x, int y) {
                return argb;
            }
        };
    }

    @Test
    public void separatesRedBlueAndNeutralShirts() {
        float[] b = body(0.95f);
        float[] red = TorsoAppearance.extract(solid(0xFFDC1E1E), b);
        float[] blue = TorsoAppearance.extract(solid(0xFF193CDC), b);
        float[] black = TorsoAppearance.extract(solid(0xFF0A0A0A), b);
        float[] white = TorsoAppearance.extract(solid(0xFFF0F0F0), b);

        assertNotNull(red);
        assertNotNull(blue);
        assertNotNull(black);
        assertNotNull(white);
        assertEquals(TorsoAppearance.VALUES, red.length);

        assertTrue("red should populate red hue bin", red[0] > 0.7f);
        assertTrue("blue should populate blue hue bin", blue[5] > 0.7f);
        assertTrue("black should be neutral and dark", black[11] > 0.9f && black[12] < 0.1f);
        assertTrue("white should be neutral and bright", white[11] > 0.9f && white[12] > 0.85f);
    }

    @Test
    public void returnsNullWhenTorsoHidden() {
        assertNull(TorsoAppearance.extract(solid(0xFFDC1E1E), body(0.1f)));
    }

    @Test
    public void poseJsonIncludesOptionalAppearanceField() {
        float[] b = body(0.95f);
        float[] ap = TorsoAppearance.extract(solid(0xFFDC1E1E), b);
        String json = PoseJson.pose(1, 1000, 18.2, 480, 640, new float[][] {b}, null, null,
                new float[][] {ap});
        assertTrue(json.contains("\"ap\":[["));
        String without = PoseJson.pose(1, 1000, 18.2, 480, 640, new float[][] {b}, null, null);
        assertTrue(!without.contains("\"ap\":"));
    }

    /** The browser's sums give the same numbers: packages/motion-core/test/appearance.test.ts. */
    @Test
    public void givesTheSameNumbersAsTheBrowser() throws Exception {
        InputStream file = getClass().getResourceAsStream("/torso-colours.txt");
        assertNotNull(file);
        int checked = 0;
        try (BufferedReader in = new BufferedReader(
                new InputStreamReader(file, StandardCharsets.UTF_8))) {
            for (String line = in.readLine(); line != null; line = in.readLine()) {
                if (line.isEmpty() || line.startsWith("#")) continue;
                String[] parts = line.split("\\|");
                int[] n = ints(parts[1]); // width height, colour A, colour B, noise
                int[] p = ints(parts[2]); // shoulders and hips, in 128ths of the picture
                float[] pts = new float[PoseJson.POINTS * 4];
                int[] joints = {11, 12, 23, 24};
                for (int i = 0; i < joints.length; i++) {
                    set(pts, joints[i], p[i * 2] / 128f, p[i * 2 + 1] / 128f, 1f);
                }
                float[] got = TorsoAppearance.extract(striped(n), pts);
                String[] want = parts[3].trim().split("\\s+");
                assertEquals(TorsoAppearance.VALUES, want.length);
                for (int i = 0; i < want.length; i++) {
                    assertEquals(parts[0] + "value " + i, Float.parseFloat(want[i]), got[i], 2e-6f);
                }
                checked++;
            }
        }
        assertTrue(checked >= 10);
    }

    private static int[] ints(String text) {
        String[] words = text.trim().split("\\s+");
        int[] out = new int[words.length];
        for (int i = 0; i < words.length; i++) out[i] = Integer.parseInt(words[i]);
        return out;
    }

    /** Bands of four rows in two colours, with a little noise (see torso-colours.txt). */
    private static TorsoAppearance.PixelReader striped(int[] n) {
        return new TorsoAppearance.PixelReader() {
            @Override
            public int width() {
                return n[0];
            }

            @Override
            public int height() {
                return n[1];
            }

            @Override
            public int pixelAt(int x, int y) {
                int from = (y / 4) % 2 == 0 ? 2 : 5;
                int noise = (x * 31 + y * 17) % (2 * n[8] + 1) - n[8];
                int argb = 0xFF;
                for (int c = 0; c < 3; c++) {
                    argb = argb << 8 | Math.min(255, Math.max(0, n[from + c] + noise));
                }
                return argb;
            }
        };
    }
}
