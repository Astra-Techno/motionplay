"""What the players of the first screen do, second by second: pose, height, step aside, where the bat points."""

import math

import numpy as np

from configs import bat as swing_end
from motion import at, ease, idle, mixed
from people import deg, sides


def keyed(keys, t):
    """Poses at their times, one flowing into the next. keys: [(seconds, pose, more numbers)]"""
    if t <= keys[0][0]:
        return keys[0][1], np.array(keys[0][2], float)
    for (t0, a, x), (t1, b, y) in zip(keys, keys[1:]):
        if t <= t1:
            k = ease((t - t0) / (t1 - t0))
            return mixed(a, b, k), np.array(x, float) * (1 - k) + np.array(y, float) * k
    return keys[-1][1], np.array(keys[-1][2], float)


def stance(bend=1.0, twist=0.0):
    """Side-on, knees soft, both hands low on the handle."""
    p = dict(pelvis=deg(17 * bend, twist * 0.3), spine=deg(9 * bend, twist * 0.2), chest=deg(8, twist * 0.5), neck=deg(-6, -twist * 0.4 + 22), head=deg(-10, -twist * 0.6 + 34))
    p.update(clavicleL=deg(0, 0, 0), clavicleR=deg(0, 0, 0), armL=deg(-40, -30, 2), foreL=deg(-26, 0, 0), armR=deg(-34, 26, 4), foreR=deg(-40, 0, 0))
    p.update(thighL=deg(-34 * bend, 0, 14), shinL=deg(44 * bend), footL=deg(-10 * bend, 0, -12), thighR=deg(-32 * bend, 0, -14), shinR=deg(44 * bend), footR=deg(-12 * bend, 0, 12))
    return p


def lifted():
    p = stance(1.05, 26)
    p.update(armL=deg(-62, -44, -6), foreL=deg(-52), armR=deg(-46, 10, -30), foreR=deg(-98))
    return p


def struck():
    p = stance(1.1, -14)
    p.update(armL=deg(-66, -22, 6), foreL=deg(-14), armR=deg(-62, 30, 0), foreR=deg(-22))
    p.update(thighL=deg(-52, 0, 18), shinL=deg(48), footL=deg(0, 0, -14), thighR=deg(-8, 0, -20), shinR=deg(30), footR=deg(-2, 0, 12))
    return p


def cricket_move(t):
    """The ball is hit at 1.15 s, as in the game's film. The last three numbers: where the bat points."""
    down, back, hit, up = (0.10, -0.25, -1.0), (-0.75, 0.25, 0.75), (0.15, -0.75, -0.65), (0.30, 0.55, 0.80)
    keys = [
        (0.0, stance(), down), (0.30, stance(1.08), down), (0.80, lifted(), back), (0.98, lifted(), back),
        (1.15, struck(), hit), (1.36, swing_end(), up), (2.35, swing_end(), up), (3.0, stance(0.9), down),
    ]
    p, d = keyed(keys, t)
    b = math.sin(2 * math.pi * 1.1 * t) * 1.6
    p = dict(p, shinL=p['shinL'] @ deg(b), shinR=p['shinR'] @ deg(b))
    return p, 0.0, 0.0, d


def jump_hit():
    from people import spike

    dip = dict(pelvis=deg(26), spine=deg(10), chest=deg(6), neck=deg(-14), head=deg(-22))
    dip.update(sides(lambda k: dict(thigh=deg(-66, 0, k * 13), shin=deg(84), foot=deg(-36, 0, -k * 10), arm=deg(38, 0, k * 18), fore=deg(-34))))
    after = dict(idle(0), pelvis=deg(18, 14), chest=deg(16, 12), armR=deg(-30, 10, -4), foreR=deg(-16), armL=deg(8, 0, 34))
    return dip, spike('R'), after


def sport_move(t):
    dip, high, after = jump_hit()
    i = idle(t)
    keys = [(0.0, i, (0,)), (0.62, i, (0,)), (0.92, dip, (0,)), (1.14, high, (0.2,)), (1.30, high, (0.30,)), (1.46, after, (0.2,)), (1.62, after, (0,)), (1.72, mixed(after, dip, 0.45), (0,)), (2.2, i, (0,))]
    p, u = keyed(keys, t)
    return p, float(u[0]), 0.0, None


def dig_move(t):
    """Down for a low ball, up with both arms: as the game's player does from picture 474 of the Wall Volley film."""
    i = idle(t, 12)
    low = dict(pelvis=deg(34), spine=deg(8), chest=deg(4), neck=deg(-14), head=deg(-24))
    low.update(sides(lambda k: dict(thigh=deg(-92, 0, k * 24), shin=deg(104), foot=deg(-46, 0, -k * 18), arm=deg(-40, 0, k * 4), fore=deg(-22, 0, -k * 14))))
    hit = dict(low, chest=deg(-2), head=deg(-34))
    hit.update(sides(lambda k: dict(arm=deg(-112, 0, k * 2), fore=deg(-30, 0, -k * 10))))
    after = dict(i)
    after.update(sides(lambda k: dict(arm=deg(-96, 0, k * 6), fore=deg(-34, 0, -k * 8))), head=deg(-16))
    keys = [(0.0, i, (0,)), (0.24, i, (0,)), (0.62, low, (0,)), (1.10, low, (0,)), (1.34, hit, (0,)), (1.50, hit, (0,)), (1.84, after, (0,)), (2.35, i, (0,)), (3.0, i, (0,))]
    return keyed(keys, t)[0], 0.0, 0.0, None


def school_move(t):
    """A step to the answer, then the hand goes up."""
    from people import point  # noqa: F401

    p, up, step = at(t, [(0.72, 'left')], high=0.2)
    hand = dict(idle(t, 8), armR=deg(-168, 0, -8), foreR=deg(-10), clavicleR=deg(0, 0, -16), chest=deg(-3), head=deg(-12))
    k = ease((t - 1.25) / 0.35) * (1 - ease((t - 2.5) / 0.4))
    return mixed(p, hand, k), up, step + 0.30 * ease((t - 0.40) / 0.35), None


def dance_move(t):
    from player import steps

    p, up, step = steps(t)
    return p, up, step, None


def centre_move(t):
    p, up, step = at(t, [(0.95, 'jump'), (2.2, 'left')], high=0.30)
    return p, up, step, None
