package com.astratechno.motionplay;

/**
 * The two clocks of the phone link. The wall clock is what capture times are in; a TV box sets it
 * from the internet some time after it started, so it can jump. Everything that waits ("nothing
 * heard for 2.5 seconds") uses the steady one, which never does. Tests pass their own.
 */
interface LinkTime {
    long wall();
    long steady();

    LinkTime REAL = new LinkTime() {
        @Override
        public long wall() {
            return System.currentTimeMillis();
        }

        @Override
        public long steady() {
            return System.nanoTime() / 1_000_000;
        }
    };
}
