package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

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
}
