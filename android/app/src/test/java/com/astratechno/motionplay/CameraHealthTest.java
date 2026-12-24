package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import com.astratechno.motionplay.CameraHealth.State;

import org.junit.Test;

public class CameraHealthTest {
    private static final long T0 = 1_000_000;

    @Test
    public void onlyAPictureCountsAsOn() {
        CameraHealth c = new CameraHealth(T0);
        assertEquals(State.STARTING, c.state(T0 + 5_000));
        assertTrue(c.frame(0, T0 + 6_000));
        assertEquals(State.NOBODY, c.state(T0 + 6_000));
        assertTrue(c.frame(1, T0 + 6_050));
        assertEquals(State.PLAYER, c.state(T0 + 6_050));
        assertFalse("nothing new to show", c.frame(1, T0 + 6_100));
    }

    @Test
    public void aCameraThatNeverStartsOrStopsIsNotOn() {
        CameraHealth c = new CameraHealth(T0);
        assertEquals(State.NO_PICTURE, c.state(T0 + CameraHealth.START_LIMIT_MS + 1));
        long t = T0 + 30_000;
        c.frame(1, t);
        assertEquals(State.NOBODY, c.state(t + CameraHealth.STALL_MS));
        assertEquals(State.NO_PICTURE, c.state(t + CameraHealth.STALL_MS + 1));
        assertTrue("it came back", c.frame(1, t + 9_000));
        assertEquals(State.PLAYER, c.state(t + 9_000));
    }

    @Test
    public void playersMissedForAMomentDoNotFlicker() {
        CameraHealth c = new CameraHealth(T0);
        c.frame(2, T0);
        assertEquals(2, c.players(T0));
        assertFalse(c.frame(0, T0 + 100));
        assertEquals(State.PLAYER, c.state(T0 + 100));
        c.frame(1, T0 + 700);
        assertEquals(2, c.players(T0 + 800));
        assertEquals(1, c.players(T0 + 801));
        c.frame(0, T0 + 1_501);
        assertEquals(State.NOBODY, c.state(T0 + 1_501));
    }

    @Test
    public void refusedAndFailedUntilOpenedAgain() {
        CameraHealth c = new CameraHealth(T0);
        c.denied();
        assertEquals(State.DENIED, c.state(T0 + 60_000));
        c.starting(T0 + 60_000);
        assertEquals(State.STARTING, c.state(T0 + 60_000));
        c.failed("The camera could not be opened.");
        assertEquals(State.FAILED, c.state(T0 + 60_100));
        assertEquals("The camera could not be opened.", c.message());
        c.frame(0, T0 + 61_000);
        assertEquals(State.NOBODY, c.state(T0 + 61_000));
        assertEquals("", c.message());
    }

    @Test
    public void onePlayerIsNotOnePlayers() {
        assertEquals("1 player seen", CameraHealth.playersSeen(1));
        assertEquals("2 players seen", CameraHealth.playersSeen(2));
    }
}
