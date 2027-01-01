package com.astratechno.motionplay;

/**
 * Lightweight, privacy-safe torso colour signature for crowd disambiguation, matching
 * packages/motion-core/src/body/appearance.ts exactly:
 *   [hueBins[0..7], chromaR, chromaG, chromaB, neutralShare, neutralLuma] (13 floats).
 * Both are checked against src/test/resources/torso-colours.txt: change the two together.
 *
 * Pure Java (no Android imports) so JUnit runs it directly on the host. Pixels are read from the
 * in-memory upright frame only and never stored or uploaded.
 */
final class TorsoAppearance {
    static final int HUE_BINS = 8;
    static final int VALUES = HUE_BINS + 5; // 8 hue bins + 3 chroma + neutralShare + neutralLuma

    private static final int GRID_X = 8;
    private static final int GRID_Y = 8;
    private static final float MIN_VISIBILITY = 0.4f;
    /** Below this saturation a pixel counts as grey, above COLOURED as coloured, between as both. */
    private static final double GREY = 0.05;
    private static final double COLOURED = 0.45;
    /** A nearly black pixel's colour is noise: it counts from DARK on, in full from BRIGHT. */
    private static final double DARK = 20;
    private static final double BRIGHT = 70;

    // MediaPipe pose landmark indices (4 floats per landmark: x, y, z, visibility).
    private static final int LEFT_SHOULDER = 11 * 4;
    private static final int RIGHT_SHOULDER = 12 * 4;
    private static final int LEFT_HIP = 23 * 4;
    private static final int RIGHT_HIP = 24 * 4;

    private TorsoAppearance() {}

    /** Pixel reader abstraction (Bitmap in Android, int[] in JUnit tests). */
    interface PixelReader {
        int width();
        int height();
        int pixelAt(int x, int y);
    }

    /**
     * Samples the inner torso inset (shoulders to hips) and returns a 13-float signature, or null
     * when torso joints are hidden, too small, or the frame has invalid dimensions.
     */
    static float[] extract(PixelReader reader, float[] body) {
        if (reader == null || body == null || body.length < PoseJson.POINTS * 4) return null;
        int width = reader.width();
        int height = reader.height();
        if (width <= 0 || height <= 0) return null;

        float lsV = body[LEFT_SHOULDER + 3];
        float rsV = body[RIGHT_SHOULDER + 3];
        float lhV = body[LEFT_HIP + 3];
        float rhV = body[RIGHT_HIP + 3];
        if (Math.min(Math.min(lsV, rsV), Math.min(lhV, rhV)) < MIN_VISIBILITY) return null;

        double lsX = body[LEFT_SHOULDER];
        double rsX = body[RIGHT_SHOULDER];
        double lhX = body[LEFT_HIP];
        double rhX = body[RIGHT_HIP];
        double lsY = body[LEFT_SHOULDER + 1];
        double rsY = body[RIGHT_SHOULDER + 1];
        double lhY = body[LEFT_HIP + 1];
        double rhY = body[RIGHT_HIP + 1];

        double minX = Math.min(Math.min(lsX, rsX), Math.min(lhX, rhX));
        double maxX = Math.max(Math.max(lsX, rsX), Math.max(lhX, rhX));
        double minY = Math.min(lsY, rsY);
        double maxY = Math.max(lhY, rhY);
        double w = maxX - minX;
        double h = maxY - minY;
        if (w < 0.02 || h < 0.02) return null;

        int x0 = Math.max(0, (int) Math.floor((minX + w * 0.2) * width));
        int x1 = Math.min(width - 1, (int) Math.ceil((maxX - w * 0.2) * width));
        int y0 = Math.max(0, (int) Math.floor((minY + h * 0.15) * height));
        int y1 = Math.min(height - 1, (int) Math.ceil((maxY - h * 0.15) * height));
        if (x1 <= x0 || y1 <= y0) return null;

        double[] bins = new double[HUE_BINS];
        double[] chroma = new double[3];
        double coloured = 0;
        double neutral = 0;
        double neutralLuma = 0;
        int samples = GRID_X * GRID_Y;

        for (int gy = 0; gy < GRID_Y; gy++) {
            int py = (int) Math.round(y0 + ((y1 - y0) * (gy + 0.5)) / GRID_Y);
            for (int gx = 0; gx < GRID_X; gx++) {
                int px = (int) Math.round(x0 + ((x1 - x0) * (gx + 0.5)) / GRID_X);
                int argb = reader.pixelAt(px, py);
                int r = (argb >> 16) & 255;
                int g = (argb >> 8) & 255;
                int b = argb & 255;
                int max = Math.max(r, Math.max(g, b));
                int min = Math.min(r, Math.min(g, b));
                double saturation = max > 0 ? (double) (max - min) / max : 0;
                // No hard line between grey and coloured: less light must not change the answer.
                double weight = clamp01((saturation - GREY) / (COLOURED - GREY))
                        * clamp01((max - DARK) / (BRIGHT - DARK));
                neutral += 1 - weight;
                neutralLuma += ((1 - weight) * (max + min)) / 510;
                if (weight <= 0) continue;
                coloured += weight;
                double sum = r + g + b;
                chroma[0] += weight * r / sum;
                chroma[1] += weight * g / sum;
                chroma[2] += weight * b / sum;
                // Shared by the three nearest hues, and the last one is next to the first.
                double at = hueOf(r, g, b, max, max - min) * HUE_BINS;
                int near = (int) Math.floor(at + 0.5);
                double d = at - near;
                bins[(near + HUE_BINS - 1) % HUE_BINS] += weight * (0.5 - d) * (0.5 - d) / 2;
                bins[near % HUE_BINS] += weight * (0.75 - d * d);
                bins[(near + 1) % HUE_BINS] += weight * (0.5 + d) * (0.5 + d) / 2;
            }
        }

        float[] out = new float[VALUES];
        for (int i = 0; i < HUE_BINS; i++) {
            out[i] = coloured > 0 ? (float) (bins[i] / coloured) : 0f;
        }
        for (int i = 0; i < 3; i++) {
            out[HUE_BINS + i] = coloured > 0 ? (float) (chroma[i] / coloured) : 1f / 3f;
        }
        out[11] = (float) (neutral / samples);
        out[12] = neutral > 0 ? (float) (neutralLuma / neutral) : 0f;
        return out;
    }

    private static double clamp01(double v) {
        return Math.min(1, Math.max(0, v));
    }

    /** Hue 0..1 of an RGB colour. */
    private static double hueOf(double r, double g, double b, double max, double delta) {
        if (delta <= 0) return 0;
        if (max == r) return ((g - b) / delta + (g < b ? 6 : 0)) / 6;
        if (max == g) return ((b - r) / delta + 2) / 6;
        return ((r - g) / delta + 4) / 6;
    }
}
