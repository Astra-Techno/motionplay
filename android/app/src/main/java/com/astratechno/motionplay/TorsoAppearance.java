package com.astratechno.motionplay;

/**
 * Lightweight, privacy-safe torso colour signature for crowd disambiguation, matching
 * packages/motion-core/src/body/appearance.ts exactly:
 *   [hueBins[0..7], chromaR, chromaG, chromaB, neutralShare, neutralLuma] (13 floats).
 *
 * Pure Java (no Android imports) so JUnit runs it directly on the host. Pixels are read from the
 * in-memory upright frame only and never stored or uploaded.
 */
final class TorsoAppearance {
    static final int HUE_BINS = 8;
    static final int VALUES = HUE_BINS + 5; // 8 hue bins + 3 chroma + neutralShare + neutralLuma

    private static final int GRID_X = 8;
    private static final int GRID_Y = 8;
    private static final float MIN_SATURATION = 0.2f;
    private static final float MIN_VISIBILITY = 0.4f;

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

        float lsX = body[LEFT_SHOULDER];
        float rsX = body[RIGHT_SHOULDER];
        float lhX = body[LEFT_HIP];
        float rhX = body[RIGHT_HIP];
        float lsY = body[LEFT_SHOULDER + 1];
        float rsY = body[RIGHT_SHOULDER + 1];
        float lhY = body[LEFT_HIP + 1];
        float rhY = body[RIGHT_HIP + 1];

        float minX = Math.min(Math.min(lsX, rsX), Math.min(lhX, rhX));
        float maxX = Math.max(Math.max(lsX, rsX), Math.max(lhX, rhX));
        float minY = Math.min(lsY, rsY);
        float maxY = Math.max(lhY, rhY);
        float w = maxX - minX;
        float h = maxY - minY;
        if (w < 0.02f || h < 0.02f) return null;

        int x0 = Math.max(0, (int) Math.floor((minX + w * 0.2f) * width));
        int x1 = Math.min(width - 1, (int) Math.ceil((maxX - w * 0.2f) * width));
        int y0 = Math.max(0, (int) Math.floor((minY + h * 0.15f) * height));
        int y1 = Math.min(height - 1, (int) Math.ceil((maxY - h * 0.15f) * height));
        if (x1 <= x0 || y1 <= y0) return null;

        float[] bins = new float[HUE_BINS];
        double chromaR = 0;
        double chromaG = 0;
        double chromaB = 0;
        int chromatic = 0;
        int neutral = 0;
        double neutralLumaSum = 0;
        int samples = 0;

        for (int gy = 0; gy < GRID_Y; gy++) {
            int py = Math.round(y0 + ((y1 - y0) * (gy + 0.5f)) / GRID_Y);
            for (int gx = 0; gx < GRID_X; gx++) {
                int px = Math.round(x0 + ((x1 - x0) * (gx + 0.5f)) / GRID_X);
                int argb = reader.pixelAt(px, py);
                int r = (argb >> 16) & 255;
                int g = (argb >> 8) & 255;
                int b = argb & 255;
                int sum = r + g + b;
                if (sum < 15) {
                    neutral++;
                    samples++;
                    continue;
                }
                chromaR += (double) r / sum;
                chromaG += (double) g / sum;
                chromaB += (double) b / sum;

                float rn = r / 255f;
                float gn = g / 255f;
                float bn = b / 255f;
                float max = Math.max(rn, Math.max(gn, bn));
                float min = Math.min(rn, Math.min(gn, bn));
                float delta = max - min;
                float l = (max + min) * 0.5f;
                float s = max > 0f ? delta / max : 0f;
                float hue = 0f;
                if (delta > 1e-5f) {
                    if (max == rn) {
                        hue = ((gn - bn) / delta + (gn < bn ? 6f : 0f)) / 6f;
                    } else if (max == gn) {
                        hue = ((bn - rn) / delta + 2f) / 6f;
                    } else {
                        hue = ((rn - gn) / delta + 4f) / 6f;
                    }
                }
                if (s < MIN_SATURATION) {
                    neutral++;
                    neutralLumaSum += l;
                } else {
                    chromatic++;
                    int bin = Math.min(HUE_BINS - 1, Math.max(0, (int) Math.floor(hue * HUE_BINS)));
                    bins[bin] += s;
                }
                samples++;
            }
        }
        if (samples < 8) return null;

        float binSum = 0f;
        for (float v : bins) binSum += v;
        float[] out = new float[VALUES];
        for (int i = 0; i < HUE_BINS; i++) {
            out[i] = binSum > 0f ? bins[i] / binSum : 0f;
        }
        double denom = Math.max(1, samples);
        if (chromatic > 0) {
            out[8] = (float) (chromaR / denom);
            out[9] = (float) (chromaG / denom);
            out[10] = (float) (chromaB / denom);
        } else {
            out[8] = 1f / 3f;
            out[9] = 1f / 3f;
            out[10] = 1f / 3f;
        }
        out[11] = (float) ((double) neutral / samples);
        out[12] = neutral > 0 ? (float) (neutralLumaSum / neutral) : 0f;
        return out;
    }
}
