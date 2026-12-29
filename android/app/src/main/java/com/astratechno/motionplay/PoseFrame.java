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

    /**
     * The bat, stick or anything long each player holds: BatFinder.VALUES numbers, one per body,
     * or null when nobody asked for it. Confidence 0: nothing seen; -1: the camera has not yet
     * seen what is behind this player.
     */
    final float[][] bats;

    /**
     * Optional privacy-safe torso colour signatures (TorsoAppearance.VALUES floats per body),
     * or null when skipped on this frame.
     */
    final float[][] appearances;

    PoseFrame(long seq, long captureEpochMs, double inferenceMs, int width, int height,
            float[][] bodies, float[][] world) {
        this(seq, captureEpochMs, inferenceMs, width, height, bodies, world, null, null);
    }

    PoseFrame(long seq, long captureEpochMs, double inferenceMs, int width, int height,
            float[][] bodies, float[][] world, float[][] bats) {
        this(seq, captureEpochMs, inferenceMs, width, height, bodies, world, bats, null);
    }

    PoseFrame(long seq, long captureEpochMs, double inferenceMs, int width, int height,
            float[][] bodies, float[][] world, float[][] bats, float[][] appearances) {
        this.seq = seq;
        this.captureEpochMs = captureEpochMs;
        this.inferenceMs = inferenceMs;
        this.width = width;
        this.height = height;
        this.bodies = bodies;
        this.world = world;
        this.bats = bats;
        this.appearances = appearances;
    }

    /** The same frame with its capture time moved to another clock. */
    PoseFrame withCapture(long epochMs) {
        return new PoseFrame(seq, epochMs, inferenceMs, width, height, bodies, world,
                bats, appearances);
    }

    String toJson() {
        return PoseJson.pose(seq, captureEpochMs, inferenceMs, width, height, bodies, world, bats,
                appearances);
    }
}
