package com.astratechno.motionplay;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class FlatCheckTest {
    /** Feeds the same reading every 100 ms and gives the last answer, or null. */
    private static Boolean hold(FlatCheck c, float z, long from, long ms) {
        Boolean said = null;
        for (long t = from; t <= from + ms; t += 100) {
            Boolean b = c.update(z, t);
            if (b != null) said = b;
        }
        return said;
    }

    @Test
    public void tellsATableFromAStand() {
        assertEquals(true, hold(new FlatCheck(), 9.8f, 1000, 1000));
        assertEquals(true, hold(new FlatCheck(), -9.8f, 1000, 1000)); // on its screen
        assertEquals(false, hold(new FlatCheck(), 5f, 1000, 1000)); // leaning at 60 degrees
        assertEquals(false, hold(new FlatCheck(), 0f, 1000, 1000));
    }

    @Test
    public void saysItOnceAndOnlyWhenItStays() {
        FlatCheck c = new FlatCheck();
        assertEquals(true, hold(c, 9.8f, 1000, 1000));
        assertNull(hold(c, 9.8f, 2100, 3000));
        assertNull(hold(c, 3f, 5200, 300)); // a bump
        assertNull(hold(c, 9.8f, 5600, 1000));
        assertNull(hold(c, 8.4f, 6700, 1000)); // hardly tilted: still flat
        assertEquals(false, hold(c, 4f, 7800, 1000));
        assertNull(hold(c, 8.4f, 8900, 1000)); // and standing stays standing there
    }

    @Test
    public void answersAgainAfterAReset() {
        FlatCheck c = new FlatCheck();
        hold(c, 9.8f, 1000, 1000);
        c.reset();
        assertEquals(true, hold(c, 9.8f, 3000, 1000));
        assertTrue(PoseJson.flat(true).equals("{\"t\":\"flat\",\"on\":true}"));
        assertEquals("{\"t\":\"view\",\"mirror\":true,\"data\":\"data:image/jpeg;base64,AA==\"}",
                PoseJson.view("data:image/jpeg;base64,AA==", true));
    }
}
