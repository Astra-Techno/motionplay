package com.astratechno.motionplay;

/**
 * Why readings are slow, for the page and the TV: how often the camera itself gives a picture, how
 * long the model takes, how bright the picture is and how hot the device is. Few readings with a
 * quick model mean the camera is slow (a dark room); with a slow model, the device is.
 *
 * No Android classes, times are passed in (elapsed ms); safe to call from any thread.
 */
final class DeviceHealth {
    /** PowerManager.THERMAL_STATUS_SEVERE: Android slows the device down from here on. */
    static final int HOT = 3;
    /** PowerManager.THERMAL_STATUS_CRITICAL. */
    static final int VERY_HOT = 4;
    /** Mean brightness (0 to 255) below which a room counts as dark, and as bright enough again. */
    static final double DARK_BELOW = 45;
    static final double BRIGHT_FROM = 60;

    /** The camera's own pictures, whether or not the model had time for them. */
    private final RollingStats camera = new RollingStats(90);
    private double brightness = -1;
    private boolean dark;
    private int thermal;
    private boolean paused;

    /** One picture from the sensor. */
    void picture(long nowMs) {
        camera.add(1, nowMs);
    }

    /** Mean brightness of a tracked picture, 0 to 255. */
    synchronized void brightness(double mean) {
        // Smoothed: a player in a white shirt walking by is no change of light.
        brightness = brightness < 0 ? mean : brightness + (mean - brightness) * 0.3;
        dark = dark ? brightness < BRIGHT_FROM : brightness < DARK_BELOW;
    }

    synchronized void thermal(int status) {
        thermal = Math.max(0, Math.min(6, status));
    }

    /** The app went to the background, so its camera is closed. */
    synchronized void paused(boolean on) {
        paused = on;
    }

    /** Another camera or a new start: what the last one saw says nothing. */
    synchronized void restart() {
        camera.clear();
        brightness = -1;
        dark = false;
    }

    /**
     * Least time between two pictures for the model, ms. A device that Android already slows down
     * keeps an even, lower rate instead of an uneven one that gets worse and worse.
     */
    synchronized long leastGapMs() {
        if (thermal >= VERY_HOT) return 66;
        if (thermal >= HOT) return 50;
        return 0;
    }

    synchronized Reading read(double modelMs, long nowMs) {
        return new Reading(camera.perSecond(nowMs), modelMs, dark, thermal, paused);
    }

    /** What is told to the page, and from a phone to its TV. */
    static final class Reading {
        final int cameraFps;
        final double modelMs;
        final boolean dark;
        final int thermal;
        final boolean paused;

        Reading(int cameraFps, double modelMs, boolean dark, int thermal, boolean paused) {
            this.cameraFps = cameraFps;
            this.modelMs = modelMs;
            this.dark = dark;
            this.thermal = thermal;
            this.paused = paused;
        }
    }
}
