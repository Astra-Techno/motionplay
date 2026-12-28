"""Moving people for the rendered films: poses that flow into each other, on the beat of a game."""

import math

import numpy as np
from scipy.spatial.transform import Rotation

from people import NAMES, deg, sides

I3 = np.eye(3)


def mixed(a, b, k):
    """Between two poses; k from 0 to 1."""
    if k <= 0:
        return a
    if k >= 1:
        return b
    out = {}
    for n in set(a) | set(b):
        p, q = a.get(n, I3), b.get(n, I3)
        d = Rotation.from_matrix(p.T @ q).as_rotvec()
        out[n] = p @ Rotation.from_rotvec(d * k).as_matrix()
    return out


def added(a, b):
    """Small turns `b` on top of a pose."""
    return {n: a.get(n, I3) @ b.get(n, I3) for n in set(a) | set(b)}


def ease(x):
    x = min(1, max(0, x))
    return x * x * x * (x * (6 * x - 15) + 10)


def idle(t, bend=20, tempo=1.7):
    """Light on the feet, weight going from one leg to the other."""
    w = 2 * math.pi * tempo * t
    s, b = math.sin(w / 2), 0.5 - 0.5 * math.cos(w)
    k_ = bend + 9 * b
    p = dict(
        pelvis=deg(8 + 2 * b, 5 * s, 3.0 * s), spine=deg(5, -3 * s, -2.0 * s), chest=deg(4, -5 * s, -1.5 * s),
        neck=deg(-5), head=deg(-7 + b, 1.5 * s, 0.5 * s),
    )
    for n, k in (('L', 1), ('R', -1)):
        q = k_ + 7 * s * k
        p['thigh' + n] = deg(-q * 1.25, 0, k * 11 - 3 * s)
        p['shin' + n] = deg(q * 1.75)
        p['foot' + n] = deg(-q * 0.5, 0, -k * 8 + 3 * s)
        p['arm' + n] = deg(-20 + 9 * s * k, 0, k * 22)
        p['fore' + n] = deg(-78 - 7 * s * k, k * -14)
        p['hand' + n] = deg(0, 0, 0)
    return p


def side(k):
    """A step and a lean; k = 1 to their left."""
    a = -k * 24
    lead, other = ('L', 'R') if k > 0 else ('R', 'L')
    return {
        'pelvis': deg(9, 0, a * 0.5), 'spine': deg(5, 0, a * 0.4), 'chest': deg(5, k * 6, a * 0.35), 'neck': deg(-4, 0, -a * 0.45), 'head': deg(-7, 0, -a * 0.45),
        'thigh' + lead: deg(-46, 0, k * 27 - a * 0.25), 'shin' + lead: deg(58), 'foot' + lead: deg(-14, 0, -k * 12),
        'thigh' + other: deg(-6, 0, -k * 30 - a * 0.3), 'shin' + other: deg(10), 'foot' + other: deg(-2, 0, k * 14),
        'arm' + lead: deg(-34, 0, k * 34), 'fore' + lead: deg(-70, k * -10), 'arm' + other: deg(-14, 0, -k * 50), 'fore' + other: deg(-58, 0, 0),
    }


def crouch():
    p = dict(pelvis=deg(34), spine=deg(14), chest=deg(8), neck=deg(-16), head=deg(-22))
    p.update(sides(lambda k: dict(thigh=deg(-96, 0, k * 17), shin=deg(112), foot=deg(-46, 0, -k * 13), arm=deg(-46, 0, k * 20), fore=deg(-86, k * -16))))
    return p


def dip():
    p = dict(pelvis=deg(24), spine=deg(10), chest=deg(6), neck=deg(-12), head=deg(-14))
    p.update(sides(lambda k: dict(thigh=deg(-62, 0, k * 13), shin=deg(78), foot=deg(-34, 0, -k * 10), arm=deg(34, 0, k * 18), fore=deg(-40))))
    return p


def flight():
    p = dict(pelvis=deg(8, 4), spine=deg(3), chest=deg(-3, -6), neck=deg(-4), head=deg(-4))
    p.update(
        thighL=deg(-66, 0, 10), shinL=deg(92), footL=deg(26), thighR=deg(-44, 0, -11), shinR=deg(88), footR=deg(32),
        armL=deg(-72, 0, 44), foreL=deg(-66), armR=deg(-60, 0, -52), foreR=deg(-60),
    )
    return p


def punch(k):
    a, o = ('R', 'L') if k < 0 else ('L', 'R')
    p = idle(0)
    p.update({
        'pelvis': deg(8, -k * 16), 'spine': deg(5, -k * 10), 'chest': deg(4, -k * 16), 'neck': deg(-4, k * 16), 'head': deg(-6, k * 22),
        'clavicle' + a: deg(0, -k * 12), 'arm' + a: deg(-88, -k * 6, k * 6), 'fore' + a: deg(-6), 'arm' + o: deg(-30, 0, -k * 16), 'fore' + o: deg(-118, k * 18),
    })
    return p


def hands_up():
    p = idle(0)
    p.update(chest=deg(-6), head=deg(-10))
    p.update(sides(lambda k: dict(arm=deg(-158, 0, k * 20), fore=deg(-20), clavicle=deg(0, 0, k * 18))))
    return p


# name: poses with their times from the beat (s): the beat is when the game answers
MOVES = {
    'left': [(-0.30, None), (0.02, side(1)), (0.22, side(1)), (0.62, None)],
    'right': [(-0.30, None), (0.02, side(-1)), (0.22, side(-1)), (0.62, None)],
    'slide': [(-0.30, None), (0.06, crouch()), (0.52, crouch()), (0.95, None)],
    'jump': [(-0.42, None), (-0.16, dip()), (0.10, flight()), (0.24, flight()), (0.44, dip()), (0.82, None)],
    'punch-left': [(-0.26, None), (0.0, punch(1)), (0.10, punch(1)), (0.42, None)],
    'punch-right': [(-0.26, None), (0.0, punch(-1)), (0.10, punch(-1)), (0.42, None)],
    'up': [(-0.4, None), (0.05, hands_up()), (0.6, hands_up()), (1.05, None)],
}
MOVES['dodge-left'], MOVES['dodge-right'] = MOVES['left'], MOVES['right']
STEP = {'left': 0.20, 'right': -0.20}  # metres to their left


def at(t, moves, high=0.30, tempo=1.7):
    """Pose, height of the soles and step to their left at time t. moves: [(beat, name)]"""
    base = idle(t, tempo=tempo)
    pose, up, step = base, 0.0, 0.0
    for beat, name in moves:
        keys = MOVES[name]
        d = t - beat
        if d <= keys[0][0] or d >= keys[-1][0]:
            continue
        for (t0, a), (t1, b) in zip(keys, keys[1:]):
            if t0 <= d <= t1:
                pose = mixed(a or base, b or base, ease((d - t0) / (t1 - t0)))
        if name == 'jump':
            x = (d + 0.10) / 0.46
            if 0 < x < 1:
                up = 4 * high * x * (1 - x)
        if name in STEP:
            step = STEP[name] * ease((d + 0.30) / 0.32) * (1 - ease((d - 0.22) / 0.40))
    return pose, up, step
