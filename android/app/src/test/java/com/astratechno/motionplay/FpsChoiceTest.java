package com.astratechno.motionplay;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class FpsChoiceTest {
    @Test
    public void takesTheSteadiestRateUpToThirty() {
        assertArrayEquals(new int[] {30, 30}, FpsChoice.steady(
                new int[][] {{7, 30}, {15, 15}, {15, 30}, {30, 30}, {30, 60}, {60, 60}}));
        assertArrayEquals(new int[] {24, 30}, FpsChoice.steady(new int[][] {{7, 30}, {24, 24}, {24, 30}}));
    }

    @Test
    public void leavesACameraAloneThatCannot() {
        assertNull(FpsChoice.steady(new int[][] {{7, 30}, {10, 24}}));
        assertNull(FpsChoice.steady(new int[0][]));
    }
}
