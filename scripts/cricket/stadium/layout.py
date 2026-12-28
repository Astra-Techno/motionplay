"""Where everything in the stadium is, in the game's own units and axes (x right, y up, z ahead; one
unit is about 0.7 m). The same numbers are in apps/web/src/games/cricket/backdrop.ts: change both."""

import numpy as np

EYE = np.array([0.0, 3.05, -5.4])  # where the pictures are taken from, and nearly where the game looks from
ROPE = dict(z=8.0, across=50.0, along=43.0)
BOARDS = 3.0  # off the rope
BOARD_TOP = 1.75
LOWER = (4.8, 1.75, 13.0, 7.7)  # off and height of the first step, off and height of the last
UPPER = (10.6, 10.1, 17.8, 15.9)
ROOF = ((18.6, 17.3), (12.4, 17.0))  # back and front edge
MASTS = [(-27.0, 76.0), (23.5, 76.0), (-60.0, 58.0), (58.0, 58.0)]
BEHIND = [(-34.0, -58.0), (36.0, -54.0)]  # not seen, but they light the ground
LAMP_HEIGHT = 22.5
STEP = 0.62  # from one row to the next, along the slope's floor
SEAT = 0.44
SCALE = 0.82  # units a metre: people in the stands are drawn smaller, so the ground looks large

HALF_ANGLE = np.radians(54.0)  # the pictures reach so far to either side
# Height angles of the pictures' rows, in degrees above the horizon.
BAND = (-3.8, 24.0)
CROWD = (-1.9, 11.0)  # the strip that also exists as B, cheering A and cheering B


def round_(a, off, y):
    """A place `off` outside the rope at angle `a` (0 right, half way straight ahead)."""
    a, off, y = np.broadcast_arrays(np.asarray(a, float), off, y)
    return np.stack(
        [np.cos(a) * (ROPE['across'] + off), y, ROPE['z'] + np.sin(a) * (ROPE['along'] + off)], -1
    )


def ground_angle(t):
    """Row `t` (0 far to 1 near) of the ground's picture -> degrees below the horizon."""
    return 2.4 + 28 * t + 30 * t**3


def blender(p):
    """The game's axes to Blender's."""
    p = np.asarray(p, float)
    return np.stack([p[..., 0], p[..., 2], p[..., 1]], -1)
