package com.astratechno.motionplay;

/**
 * One tracked camera frame: what the page gets as a pose message, and what a phone sends to
 * a TV (LinkProtocol). Bodies are flat x,y,z,visibility arrays of PoseJson.POINTS * 4 floats.
 */
final class PoseFrame {
    final long seq;
    /** Capture time on the wall clock of the device that reads this frame (epoch ms). */
    final long captureEpochMs;
    final double inferenceMs;
    final int width;
    final int height;
    final float[][] bodies;
    /** World points in metres, one per body, or null. */
    final float[][] world;

    PoseFrame(long seq, long captureEpochMs, double inferenceMs, int width, int height,
            float[][] bodies, float[][] world) {
        this.seq = seq;
        this.captureEpochMs = captureEpochMs;
        this.inferenceMs = inferenceMs;
        this.width = width;
        this.height = height;
        this.bodies = bodies;
        this.world = world;
    }

    /** The same frame with its capture time moved to another clock. */
    PoseFrame withCapture(long epochMs) {
        return new PoseFrame(seq, epochMs, inferenceMs, width, height, bodies, world);
    }

    String toJson() {
        return PoseJson.pose(seq, captureEpochMs, inferenceMs, width, height, bodies, world);
    }
}
