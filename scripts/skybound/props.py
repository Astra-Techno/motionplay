"""Skybound's obstacles and coins: a carved stone guardian, a fallen log, a timber gate and a gold
coin. Each is sculpted as a distance field, worn and chipped by noise, thinned to a light mesh, and
its stone, wood, paint and light are worked out once for every dot of one shared picture.
Run: python scripts/skybound/props.py [guardian log beam post]
(needs `pip install bpy==5.3.1 pillow scipy scikit-image`). About two minutes on four cores.
Game axes: x right, y up, z ahead. The player looks along +z, so -z is the front."""

import json
import struct
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

ART = Path(__file__).resolve().parents[2] / 'apps/web/src/games/skybound/art'
TO_SUN = np.array([0.587, 0.643, 0.492], np.float32)
F = np.float32


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rgb(code):
    """A colour as light, not as screen value."""
    c = np.array([int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return (c**2.2).astype(F)


# --- noise in space: repeating cubes of 96 dots ----------------------------------------------------
CUBE = 96


def cloud(seed, slope, low, high=1e9, stretch=(1, 1, 1)):
    f = np.meshgrid(*[np.fft.fftfreq(CUBE, 1 / CUBE)] * 2, np.fft.rfftfreq(CUBE, 1 / CUBE), indexing='ij')
    r = np.sqrt(sum((a * s) ** 2 for a, s in zip(f, stretch)))
    a = np.where((r >= low) & (r <= high), np.maximum(r, 1e-6) ** (-slope / 2 - 1), 0)
    n = np.fft.irfftn(np.fft.rfftn(np.random.default_rng(seed).standard_normal((CUBE,) * 3)) * a, (CUBE,) * 3)
    return (n / n.std()).astype(F)


CLOUDS = {}


def noise(name, p, size):
    """Noise at points `p`; the cube is `size` metres wide (one number, or one for each axis)."""
    if name not in CLOUDS:
        spec = {
            'soft': (1, 3.0, 2),
            'rough': (2, 1.8, 3),
            'grit': (3, 0.6, 14),
            'patch': (4, 2.6, 2),
            'crack': (5, 3.6, 2, 9),
            'grain': (6, 1.4, 3),
        }[name]
        CLOUDS[name] = cloud(*spec)
    q = (p / np.asarray(size, F) * CUBE).reshape(-1, 3).T
    return map_coordinates(CLOUDS[name], q, order=1, mode='grid-wrap').reshape(p.shape[:-1]).astype(F)


# --- shapes: distance to a surface, negative inside ------------------------------------------------
def box(p, c, h, r=0.02):
    q = np.abs(p - np.asarray(c, F)) - (np.asarray(h, F) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def ball(p, c, r):
    r = np.asarray(r, F) * np.ones(3, F)
    q = (p - np.asarray(c, F)) / r
    k = np.linalg.norm(q, axis=-1)
    return (k - 1) * r.min()


def rod(p, a, b, ra, rb=None):
    """A bar from a to b, round at the ends, thinner towards b if asked."""
    a, b = np.asarray(a, F), np.asarray(b, F)
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + ((ra if rb is None else rb) - ra) * t)


def disc(p, c, r, half, axis=2, edge=0.01):
    q = p - np.asarray(c, F)
    others = [i for i in range(3) if i != axis]
    a = np.hypot(q[..., others[0]], q[..., others[1]]) - r + edge
    b = np.abs(q[..., axis]) - half + edge
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - edge


def ring(p, c, r, thick, axis=2):
    q = p - np.asarray(c, F)
    others = [i for i in range(3) if i != axis]
    return np.hypot(np.hypot(q[..., others[0]], q[..., others[1]]) - r, q[..., axis]) - thick


def tilt(p, c, deg, axis=2):
    """Points turned about c, so that a straight shape comes out tilted."""
    a = np.radians(deg)
    i, j = [k for k in range(3) if k != axis]
    q = p - np.asarray(c, F)
    out = q.copy()
    out[..., i] = q[..., i] * np.cos(a) + q[..., j] * np.sin(a)
    out[..., j] = -q[..., i] * np.sin(a) + q[..., j] * np.cos(a)
    return out


class Solid:
    """Parts put together one by one. Remembers which material is at the surface."""

    def __init__(self, p):
        self.d = np.full(p.shape[:-1], 9, F)
        self.m = np.zeros(p.shape[:-1], np.uint8)

    def add(self, d, m, blend=0.0):
        near = d < self.d
        if blend:
            h = np.maximum(blend - np.abs(d - self.d), 0) / blend
            self.d = np.minimum(d, self.d) - h * h * blend * 0.25
        else:
            self.d = np.minimum(d, self.d)
        self.m = np.where(near, m, self.m).astype(np.uint8)

    def cut(self, d, m=None):
        if m is not None:
            self.m = np.where(-d > self.d - 0.012, m, self.m).astype(np.uint8)
        self.d = np.maximum(self.d, -d)


STONE, RED, GOLD, CREAM, DARK, TEAL, WOOD, BARK, ROPE, IRON, PLANK, CUT = range(12)


def guardian(p):
    """A watchman's head, three and a third metres of painted stone."""
    s = Solid(p)
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    x, y = q[..., 0], q[..., 1]
    # Two steps and the block he is carved from.
    s.add(box(q, (0, 0.13, 0), (1.02, 0.15, 0.8), 0.035), STONE)
    s.add(box(q, (0, 0.36, 0), (0.955, 0.1, 0.745), 0.03), GOLD)
    s.add(box(q, (0, 1.62, 0.1), (0.9, 1.22, 0.62), 0.12), RED, 0.03)
    # Jaw, cheeks and forehead swell out of it.
    s.add(box(q, (0, 0.66, -0.3), (0.78, 0.24, 0.42), 0.13), RED, 0.12)
    s.add(ball(q, (0.6, 1.56, -0.42), (0.3, 0.27, 0.33)), RED, 0.14)
    s.add(box(q, (0, 2.36, -0.3), (0.86, 0.2, 0.36), 0.1), RED, 0.12)
    # Mouth: a wide dark hall with lips round it.
    mouth = box(q, (0, 1.055, -0.62), (0.63, 0.29, 0.5), 0.17)
    s.add(np.maximum(mouth - 0.115, np.abs(q[..., 2] + 0.62) - 0.15), RED, 0.05)
    s.cut(mouth, DARK)
    # Eye hollows under heavy brows.
    s.cut(ball(q, (0.41, 2.0, -0.78), (0.285, 0.205, 0.25)), DARK)
    s.add(ball(q, (0.41, 1.995, -0.54), 0.17), DARK)
    s.add(ring(q, (0.41, 1.995, -0.665), 0.172, 0.036), GOLD, 0.01)
    s.add(rod(q, (0.13, 2.1, -0.78), (0.82, 2.38, -0.62), 0.105, 0.085), GOLD, 0.04)
    s.add(rod(q, (0.82, 2.38, -0.62), (0.94, 2.2, -0.45), 0.085, 0.05), GOLD, 0.03)
    # Lines cut above the brows, as if he frowned.
    for h in (2.38, 2.47):
        s.cut(rod(q, (0.1, h - 0.03, -0.69), (0.62, h + 0.075, -0.67), 0.018))
    # Nose.
    s.add(rod(q, (0, 2.12, -0.68), (0, 1.72, -0.82), 0.105, 0.15), GOLD, 0.05)
    s.add(ball(q, (0.135, 1.68, -0.76), (0.12, 0.095, 0.12)), GOLD, 0.05)
    s.cut(ball(q, (0.115, 1.63, -0.86), (0.045, 0.035, 0.06)))
    # Teeth: a row above, a row below, and four tusks.
    for i in range(4):
        s.add(box(q, (0.075 + i * 0.148, 1.285, -0.61 + 0.012 * i), (0.066, 0.095, 0.08), 0.035), CREAM)
        s.add(box(q, (0.075 + i * 0.148, 0.822, -0.6 + 0.012 * i), (0.066, 0.075, 0.075), 0.032), CREAM)
    s.add(rod(q, (0.5, 1.32, -0.73), (0.455, 0.93, -0.8), 0.082, 0.014), CREAM)
    s.add(rod(q, (0.3, 0.8, -0.72), (0.335, 1.1, -0.78), 0.062, 0.012), CREAM)
    # Ears with rings.
    s.add(box(q, (0.93, 1.9, -0.06), (0.085, 0.36, 0.22), 0.06), RED, 0.05)
    s.add(disc(q, (0.965, 1.36, -0.3), 0.19, 0.075, 0, 0.03), GOLD)
    s.cut(disc(q, (1.05, 1.36, -0.3), 0.11, 0.06, 0, 0.02), TEAL)
    s.add(disc(q, (0.79, 1.36, -0.62), 0.165, 0.07, 2, 0.03), GOLD, 0.02)
    s.cut(disc(q, (0.79, 1.36, -0.72), 0.095, 0.055, 2, 0.02), TEAL)
    # Headband: a dark strip with studs between two mouldings, and the great seal.
    s.add(box(q, (0, 2.72, 0.02), (0.94, 0.17, 0.72), 0.03), TEAL)
    for h in (2.565, 2.885):
        s.add(box(q, (0, h, 0.0), (0.985, 0.045, 0.765), 0.035), GOLD)
    for i in range(3):
        s.add(disc(q, (0.415 + i * 0.205, 2.725, -0.7), 0.07, 0.05, 2, 0.03), GOLD)
    for i in range(6):
        s.add(disc(q, (0.94, 2.725, -0.55 + i * 0.22), 0.07, 0.045, 0, 0.03), GOLD)
    # Crown of standing slabs, tallest in the middle.
    for i, top in enumerate((3.35, 3.28, 3.18)):
        w = 0.185
        a = q - np.asarray((0, 0, 0), F)
        a[..., 0] = np.abs(a[..., 0] - i * 0.385) if i else a[..., 0]
        lean = 0.0
        slab = box(a, (lean, (2.9 + top) / 2, 0.02), (w, (top - 2.9) / 2, 0.6 - 0.05 * i), 0.07)
        s.add(slab, RED)
        s.cut(box(a, (0, (2.94 + top) / 2, -0.6 + 0.05 * i), (w - 0.07, (top - 3.03) / 2, 0.035), 0.02), GOLD)
    s.add(disc(q, (0, 2.78, -0.72), 0.31, 0.09, 2, 0.04), GOLD)
    s.cut(disc(q, (0, 2.78, -0.83), 0.235, 0.05, 2, 0.02), RED)
    for i in range(8):
        a = i * np.pi / 4 + np.pi / 8
        c = (0.272 * np.cos(a), 2.78 + 0.272 * np.sin(a), -0.81)
        s.add(ball(p, c, 0.024), GOLD)
    gem = np.abs(p[..., 0]) + np.abs(p[..., 1] - 2.775) - 0.175
    s.add(np.maximum(gem * 0.7, np.abs(p[..., 2] + 0.76) - 0.035), GOLD)
    # Lines and rings cut into the skin, as a mason would fill a plain wall.
    for i in range(3):
        s.cut(ring(q, (0.665, 1.9, -0.68), 0.12 + 0.05 * i, 0.011) + 0.6 * np.maximum(q[..., 1] - 1.86, 0))
    for i in range(5):
        s.cut(rod(q, (0.12 + 0.13 * i, 0.5, -0.76), (0.12 + 0.13 * i, 0.62, -0.77), 0.016))
    for r in (0.2, 0.28, 0.4):
        s.cut(ring(q, (0.905, 1.0, 0.16), r, 0.017, 0))
    for i in range(8):
        a = i * np.pi / 4
        e = np.array((0, np.sin(a), np.cos(a)))
        s.cut(rod(q, (0.905, 1.0, 0.16) + e * 0.3, (0.905, 1.0, 0.16) + e * 0.385, 0.015))
    for h in (1.75, 1.95, 2.15):
        s.cut(rod(q, (0.905, h, 0.16), (0.905, h, 0.62), 0.016))
    # He is built from three courses of stone.
    for h in (0.79, 1.665, 2.5):
        seam = np.abs(y - h + 0.012 * np.sin(x * 9)) - 0.004
        s.d = np.maximum(s.d, np.minimum(0.022 - (seam + 0.02), 0.02) * 0.6 + np.minimum(s.d + 0.022, 0))
    return s


def log(p):
    """A fallen trunk lying in two stone cradles, with three painted boards lashed to it."""
    s = Solid(p)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    r = 0.325 + 0.016 * np.sin(x * 1.1 + 0.6) + 0.011 * np.sin(x * 2.9)
    bend = 0.018 * np.sin(x * 0.9)
    a = np.arctan2(z, y - 0.5 - bend)
    # Bark in long plates: ridges that run along the trunk and break here and there.
    u = np.stack([x, a * 0.34, np.zeros_like(x)], -1)
    ridge = noise('grain', u, (2.4, 0.9, 1)) * 0.6 + noise('rough', u, (1.5, 0.8, 1)) * 0.4
    trunk = np.hypot(y - 0.5 - bend, z) - r - 0.013 * np.clip(np.abs(ridge) * 1.5 - 0.6, -0.8, 1)
    s.add(np.maximum(trunk * 0.8, np.abs(x) - 3.5), BARK)
    for kx, ka, kr in ((-1.35, 0.5, 0.075), (1.72, -0.75, 0.06), (-2.86, -0.35, 0.05)):
        d = np.array((0, np.cos(ka), np.sin(ka)))
        c = np.array((kx, 0.5, 0)) + d * 0.3
        s.add(rod(p, c, c + d * 0.13 + (0.05, 0, 0), kr, kr * 0.8), BARK, 0.07)
        s.cut(rod(p, c + d * 0.24, c + d * 0.4, kr * 1.2), CUT)
    q = p.copy()
    q[..., 0] = np.abs(x)
    # Cradles.
    s.add(box(q, (3.285, 0.15, 0), (0.29, 0.17, 0.44), 0.035), STONE)
    s.add(box(q, (3.285, 0.52, 0), (0.25, 0.46, 0.39), 0.045), RED)
    s.add(box(q, (3.285, 0.9, 0), (0.285, 0.1, 0.42), 0.035), GOLD)
    s.cut(box(q, (3.285, 0.52, -0.42), (0.15, 0.2, 0.06), 0.02), DARK)
    # Lashings: four turns of rope on either side of every board.
    for c in (0.665, 1.585, 2.86):
        for i in range(4):
            twist = 0.0035 * np.sin(a * 34 + q[..., 0] * 60)
            s.add((ring(q, (c + (i - 1.5) * 0.047, 0.5, 0), 0.372, 0.0255, 0) - twist) * 0.85, ROPE)
    # Boards: three planks each in a frame.
    for c in (-2.25, 0.0, 2.25):
        for i in range(3):
            s.add(box(p, (c, 0.505 + (i - 1) * 0.305, -0.345), (0.49, 0.148, 0.04), 0.014), PLANK)
        for t in (-1, 1):
            s.add(box(p, (c + t * 0.485, 0.505, -0.36), (0.052, 0.49, 0.055), 0.018), GOLD)
            s.add(box(p, (c, 0.505 + t * 0.45, -0.365), (0.535, 0.05, 0.05), 0.018), GOLD)
            for w in (-1, 1):
                s.add(ball(p, (c + t * 0.485, 0.505 + w * 0.45, -0.415), 0.026), IRON)
    return s


CROWN = 3.6


def beam(p):
    """What hangs across the bridge: two heavy timbers with a wall of planks between them."""
    s = Solid(p)
    p = p + np.asarray((0, CROWN, 0), F)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    # Planks of uneven length and thickness.
    w = 0.2885
    k = np.floor(x / w + 0.5)
    r = np.modf(np.abs(np.sin(k * 12.9898) * 43758.5453))[0]
    q = p.copy()
    q[..., 0] = x - k * w
    wall = box(q, (0, 2.36, 0), (w / 2 - 0.004, 1.05, 1), 0.012)
    s.add(np.maximum(np.maximum(wall, np.abs(z) - 0.36 - 0.035 * r[...]), np.abs(x) - 3.46), PLANK)
    for h, half, deep, m in ((1.245, 0.165, 0.55, TEAL), (3.42, 0.18, 0.56, WOOD)):
        s.add(box(p, (0, h, 0), (3.47, half, deep), 0.035), m)
    s.add(box(p, (0, 1.455, 0), (3.47, 0.05, 0.5), 0.02), GOLD)
    s.add(box(p, (0, 3.2, 0), (3.47, 0.05, 0.5), 0.02), GOLD)
    q = p.copy()
    q[..., 0] = np.abs(x)
    # Uprights with pegs, iron straps round the lower timber.
    for c in (1.125, 3.3):
        s.add(box(q, (c, 2.33, -0.4), (0.12, 0.86, 0.13), 0.025), TEAL)
        for h in (1.72, 2.33, 2.94):
            s.add(
                np.maximum(
                    (np.abs(q[..., 0] - c) * 1.5 + np.abs(y - h) * 0.8 - 0.115) * 0.6, np.abs(z + 0.53) - 0.03
                ),
                GOLD,
            )
    for c in (0.62, 1.63, 2.87):
        s.add(box(q, (c, 1.245, 0), (0.05, 0.18, 0.568), 0.012), IRON)
        s.add(ball(q, (c, 1.245, -0.575), 0.022), IRON)
    # Shields that carry the arrows.
    for c in (-2.25, 0.0, 2.25):
        s.add(disc(p, (c, 2.33, -0.45), 0.79, 0.075, 2, 0.03), GOLD)
        s.cut(disc(p, (c, 2.33, -0.545), 0.7, 0.05, 2, 0.02), DARK)
        for i in range(12):
            a = i * np.pi / 6 + np.pi / 12
            s.add(ball(p, (c + 0.745 * np.cos(a), 2.33 + 0.745 * np.sin(a), -0.525), 0.021), IRON)
    return s


def post(p):
    """The right-hand post; the left one is its mirror picture."""
    s = Solid(p)
    s.add(box(p, (0, 1.78, 0), (0.115, 1.82, 0.48), 0.035), WOOD)
    s.add(box(p, (0, 0.17, 0), (0.15, 0.2, 0.58), 0.035), STONE)
    s.add(box(p, (0, 3.5, 0), (0.145, 0.12, 0.55), 0.03), TEAL)
    for h in (0.95, 2.45):
        s.add(box(p, (0, h, 0), (0.132, 0.1, 0.505), 0.012), TEAL)
        s.add(box(p, (0, h + 0.115, 0), (0.137, 0.025, 0.512), 0.01), GOLD)
        s.add(box(p, (0, h - 0.115, 0), (0.137, 0.025, 0.512), 0.01), GOLD)
    for i in range(5):
        c = 1.62 + i * 0.05
        twist = 0.004 * np.sin((p[..., 0] + p[..., 2]) * 60 + p[..., 1] * 90)
        s.add((box(p, (0, c, 0), (0.14, 0.026, 0.503), 0.026) - twist) * 0.85, ROPE)
    return s


#           shape     low corner            high corner          step   faces  sharpness
PROPS = {
    'guardian': (guardian, (-1.1, -0.06, -0.96), (1.1, 3.43, 0.86), 0.0105, 4400, 1.0),
    'log': (log, (-3.64, -0.06, -0.52), (3.64, 1.08, 0.52), 0.0125, 0, 0.95),
    'beam': (beam, (-3.54, -2.6, -0.7), (3.54, 0.08, 0.66), 0.0145, 0, 0.7),
    'post': (post, (-0.22, -0.06, -0.66), (0.22, 3.7, 0.66), 0.0125, 0, 0.72),
}


def slab_of(job):
    """One slice of the grid: the clean shape, its material, and how it has aged."""
    name, x0, x1 = job
    shape, lo, hi, h, _, _ = PROPS[name]
    n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1
    ax = [np.arange(x0, x1) * h + lo[0], np.arange(n[1]) * h + lo[1], np.arange(n[2]) * h + lo[2]]
    p = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(F)
    s = shape(p)
    return s.d, s.m


def aged(name, d, m, p, h):
    """Wear: rounded and broken edges, cracks, hollows."""
    soft = gaussian_filter(d, 2.2)
    edge = np.clip((soft - d) / h, 0, 1.5)  # high where two faces meet outwards
    stone = (
        np.isin(m, (STONE, RED, GOLD, CREAM, DARK, TEAL))
        if name in ('guardian',)
        else np.isin(m, (STONE, RED))
    )
    chips = smooth(0.1, 1.5, noise('rough', p, 1.3)) * edge
    line = noise('crack', p, 2.6)
    crack = np.exp(-((line / 0.022) ** 2)) * smooth(-0.2, 1.2, noise('patch', p + 3, 3.1))
    pits = np.clip(noise('grit', p, 0.75) - 1.5, 0, 1.2)
    rock = (
        0.05 * chips
        + 0.006 * noise('soft', p, 1.7)
        + 0.0035 * noise('rough', p, 0.8)
        + 0.011 * crack
        + 0.005 * pits
    )
    along = (0.16, 2.6, 0.16) if name in ('post',) else (2.6, 0.16, 0.16)
    if name == 'beam':
        flat = np.isin(m, (PLANK,))[..., None]
        grain = np.where(flat[..., 0], noise('grain', p, (0.16, 2.6, 0.16)), noise('grain', p, along))
    else:
        grain = noise('grain', p, along)
    wood = 0.016 * chips + 0.0022 * grain + 0.004 * np.clip(grain - 1.1, 0, 1.5)
    keep = np.isin(m, (ROPE, IRON, BARK))
    return d + np.where(keep, 0.001 * grain, np.where(stone, rock, wood))


# --- light meshes built by hand: flat faces, each its own piece of the picture ----------------------
class Frame:
    def __init__(self):
        self.p, self.t, self.uv = [], [], []

    def quad(self, corners):
        a = np.array(corners, float)
        k = len(self.p)
        self.p += a.tolist()
        u = np.linalg.norm(a[1] - a[0])
        v = np.linalg.norm(a[3] - a[0])
        flat = np.array([(0, 0), (u, 0), (u, v), (0, v)])
        for i in ((0, 1, 2), (0, 2, 3)):
            self.t.append([k + j for j in i])
            self.uv.append(flat[list(i)])

    def box(self, c, h, sides='front left right top'):
        (x, y, z), (a, b, d) = c, h
        at = lambda i, j, k: (x + i * a, y + j * b, z + k * d)  # noqa: E731
        corners = {
            'front': [(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1)],
            'left': [(-1, -1, 1), (-1, -1, -1), (-1, 1, -1), (-1, 1, 1)],
            'right': [(1, -1, -1), (1, -1, 1), (1, 1, 1), (1, 1, -1)],
            'top': [(-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1)],
            'bottom': [(-1, -1, 1), (1, -1, 1), (1, -1, -1), (-1, -1, -1)],
        }
        for s in sides.split():
            self.quad([at(*c) for c in corners[s]])

    def sheet(self, grid, flat):
        """A curved sheet: rows of points, with their places once rolled out."""
        grid, flat = np.array(grid, float), np.array(flat, float)
        n, m = grid.shape[:2]
        k = len(self.p)
        self.p += grid.reshape(-1, 3).tolist()
        flat = flat.reshape(-1, 2)
        for i in range(n - 1):
            for j in range(m - 1):
                a, b, c, d = i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j
                for t in ((a, c, b), (a, d, c)):
                    self.t.append([k + e for e in t])
                    self.uv.append(flat[list(t)])

    def disc(self, c, r, depth, n=20):
        k = len(self.p)
        a = np.arange(n) * 2 * np.pi / n
        flat = np.stack([np.cos(a) * r, np.sin(a) * r], 1)
        self.p += [[c[0] + x, c[1] + y, c[2] - depth] for x, y in flat]
        for i in range(1, n - 1):
            self.t.append([k, k + i, k + i + 1])
            self.uv.append(flat[[0, i, i + 1]])
        a = np.arange(n + 1) * 2 * np.pi / n
        rim = [[[c[0] + np.cos(b) * r, c[1] + np.sin(b) * r, c[2] + z] for z in (0, -depth)] for b in a]
        self.sheet(rim, [[(b * r, 0), (b * r, depth)] for b in a])

    def done(self):
        # Clockwise seen from outside, as the game wants it.
        p, t, uv = np.array(self.p), np.array(self.t)[:, ::-1], np.array(self.uv, F)[:, ::-1]
        print('  frame', len(t), 'faces')
        return p, t, uv


def tube(f, xs, radius, middle, steps=11):
    a = np.linspace(-2.45, 1.75, steps)
    grid = [[(x, 0.5 + middle(x) + radius(x) * np.cos(b), radius(x) * np.sin(b)) for b in a] for x in xs]
    f.sheet(grid, [[(x, b * radius(x)) for b in a] for x in xs])


def log_frame():
    f = Frame()
    r = lambda x: 0.334 + 0.016 * np.sin(x * 1.1 + 0.6) + 0.011 * np.sin(x * 2.9)  # noqa: E731
    tube(f, np.linspace(-3.1, 3.1, 13), r, lambda x: 0.018 * np.sin(x * 0.9))
    for t in (-1, 1):
        for c in (0.665, 1.585, 2.86):
            tube(f, np.array((-0.1, 0.1)) + t * c, lambda x: 0.395, lambda x: 0, 10)
        f.box((3.285 * t, 0.15, 0), (0.29, 0.17, 0.44))
        f.box((3.285 * t, 0.56, 0), (0.25, 0.25, 0.39), 'front left right')
        f.box((3.285 * t, 0.9, 0), (0.285, 0.1, 0.42))
    for c in (-2.25, 0.0, 2.25):
        f.box((c, 0.505, -0.36), (0.535, 0.495, 0.05), 'front left right top bottom')
    return f.done()


def beam_frame():
    f = Frame()
    y = -CROWN
    f.box((0, 2.33 + y, 0), (3.46, 0.84, 0.375), 'front')
    f.box((0, 1.245 + y, 0), (3.47, 0.165, 0.555), 'front top bottom')
    f.box((0, 3.42 + y, 0), (3.47, 0.18, 0.56), 'front top bottom')
    f.box((0, 1.455 + y, 0), (3.47, 0.05, 0.5), 'front top')
    f.box((0, 3.2 + y, 0), (3.47, 0.05, 0.5), 'front bottom')
    for c in (-3.3, -1.125, 1.125, 3.3):
        f.box((c, 2.33 + y, -0.4), (0.12, 0.83, 0.13), 'front left right')
    for c in (-2.25, 0.0, 2.25):
        f.disc((c, 2.33 + y, -0.37), 0.79, 0.15)
    return f.done()


def post_frame():
    f = Frame()
    f.box((0, 1.84, 0), (0.115, 1.6, 0.48), 'front left right')
    f.box((0, 0.17, 0), (0.15, 0.2, 0.58))
    f.box((0, 3.5, 0), (0.145, 0.12, 0.55), 'front left right top bottom')
    f.box((0, 1.72, 0), (0.14, 0.125, 0.503), 'front left right top bottom')
    for h in (0.95, 2.45):
        f.box((0, h, 0), (0.135, 0.14, 0.51), 'front left right top bottom')
    return f.done()


FRAMES = {'log': log_frame, 'beam': beam_frame, 'post': post_frame}


# --- the light mesh -------------------------------------------------------------------------------
def thinned(d, lo, h, faces, floor):
    """Surface of the grid without what the player can never see, thinned and unfolded by Blender."""
    import bpy
    from skimage.measure import marching_cubes

    v, f, n, _ = marching_cubes(gaussian_filter(d, 0.8), 0, spacing=(h,) * 3)
    v = v + np.array(lo)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    fn = np.cross(b - a, c - a)
    fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    out = gaussian_filter(d, 0.8)
    i = np.clip(np.round((v[f].mean(1) + fn * 2 * h - lo) / h).astype(int), 0, np.array(d.shape) - 1)
    if (out[tuple(i.T)] < 0).mean() > 0.5:
        f, fn = f[:, ::-1], -fn
    # Keep what faces some place where the camera can be: always on the near side, up to 3.6 m high.
    mid = v[f].mean(1)
    seen = np.zeros(len(f), bool)
    for ex in (-5.5, -2.3, 0, 2.3, 5.5):
        for ey in (0.7 + floor, 3.6 + floor):
            for ez in (-25, -5, -1.2):
                seen |= ((np.array((ex, ey, ez)) - mid) * fn).sum(1) > 0
    f = f[seen & (mid[:, 1] > lo[1] + 0.075)]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('prop')
    used, inv = np.unique(f, return_inverse=True)
    me.from_pydata(v[used].tolist(), [], inv.reshape(-1, 3).tolist())
    o = bpy.data.objects.new('prop', me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    m = o.modifiers.new('thin', 'DECIMATE')
    m.ratio = faces / len(f)
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='thin')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(70), island_margin=0.002)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data
    me.calc_loop_triangles()
    p = np.array([x.co[:] for x in me.vertices])
    t = np.array([x.vertices[:] for x in me.loop_triangles])
    loops = np.array([x.loops[:] for x in me.loop_triangles])
    uv = np.zeros(len(me.loops) * 2, F)
    me.uv_layers[0].data.foreach_get('uv', uv)
    print('  mesh', len(t), 'faces')
    return p, t, uv.reshape(-1, 2)[loops]


def islands(t, uv):
    """Faces that hang together in the unfolded picture."""
    key = {}
    parent = list(range(len(t)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i in range(len(t)):
        for k in range(3):
            c = (int(t[i, k]), *np.round(uv[i, k] * 1e5).astype(int))
            if c in key:
                parent[root(i)] = root(key[c])
            else:
                key[c] = i
    return np.array([root(i) for i in range(len(t))])


def packed(parts, size=2048, gap=5):
    """Puts every island of every prop into one square, tallest first, on shelves."""
    tiles = []
    for name, (p, t, uv) in parts.items():
        weight = PROPS[name][5]
        a, b, c = (p[t[:, i]] for i in range(3))
        n = np.cross(b - a, c - a)
        area = np.linalg.norm(n, axis=1)
        r, q = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
        flat = np.abs(r[:, 0] * q[:, 1] - r[:, 1] * q[:, 0])
        unit = np.sqrt(area.sum() / flat.sum())
        for g in np.unique(isl := islands(t, uv)):
            f = np.nonzero(isl == g)[0]
            facing = n[f].sum(0) / (area[f].sum() + 1e-12)
            # The front is looked at longest, undersides and outer sides hardly ever.
            k = (
                weight
                * unit
                * (1.0 + 0.3 * max(0, -facing[2]) - 0.35 * max(0, -facing[1]) * (name != 'beam'))
            )
            q = uv[f] * k
            lo, hi = q.reshape(-1, 2).min(0), q.reshape(-1, 2).max(0)
            turn = (hi - lo)[1] > (hi - lo)[0]
            if turn:
                q = np.stack([q[..., 1], -q[..., 0]], -1)
                lo = q.reshape(-1, 2).min(0)
                hi = q.reshape(-1, 2).max(0)
            tiles.append([hi[1] - lo[1], hi[0] - lo[0], name, f, q - lo])
    tiles.sort(key=lambda x: -x[0])

    def lay(dots):
        x = y = gap
        tall = 0
        at = []
        skyline = np.full(size // 4 + 1, gap, int)
        for hh, ww, *_ in tiles:
            w, h = int(ww * dots) + 1 + gap, int(hh * dots) + 1 + gap
            if w > size - gap:
                return None
            k = -(-w // 4)
            tops = np.lib.stride_tricks.sliding_window_view(skyline, k).max(1)
            i = int(np.argmin(tops))
            if tops[i] + h > size:
                return None
            at.append((i * 4 + gap // 2, int(tops[i])))
            skyline[i : i + k] = tops[i] + h
        return at

    lo, hi = 40.0, 600.0
    for _ in range(12):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if lay(mid) else (lo, mid)
    at = lay(lo)
    print('atlas', round(lo), 'dots a metre')
    out = {n: np.zeros_like(v[2]) for n, v in parts.items()}
    for (x, y), (_, _, name, f, q) in zip(at, tiles):
        out[name][f] = (q * lo + (x, y)) / size
    return out


# --- the picture: stone, wood, paint and light for every dot --------------------------------------
def dots(p, t, uv, size):
    """Which dots of the picture lie on the mesh, and where in space."""
    rows, cols, where = [], [], []
    for tri, q in zip(t, uv * size - 0.5):
        x0, y0 = np.floor(q.min(0)).astype(int)
        x1, y1 = np.ceil(q.max(0)).astype(int) + 1
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        (ax, ay), (bx, by), (cx, cy) = q
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9:
            continue
        u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / den
        v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / den
        w = 1 - u - v
        e = -0.02
        hit = (u >= e) & (v >= e) & (w >= e)
        rows.append(Y[hit])
        cols.append(X[hit])
        where.append(u[hit][:, None] * p[tri[0]] + v[hit][:, None] * p[tri[1]] + w[hit][:, None] * p[tri[2]])
    return np.concatenate(rows), np.concatenate(cols), np.concatenate(where).astype(F)


def around(n=72):
    """Even directions over the whole sphere."""
    i = np.arange(n) + 0.5
    y = 1 - 2 * i / n
    a = np.pi * (1 + 5**0.5) * i
    r = np.sqrt(1 - y * y)
    return np.stack([r * np.cos(a), y, r * np.sin(a)], 1).astype(F)


GRID = {}


def lit(job):
    """Colour and light for a batch of dots."""
    name, P, floor = job
    d, lo, h = GRID[name]
    shape = PROPS[name][0]

    def far(q):
        c = ((q - lo) / h).T
        return map_coordinates(d, c, order=1, mode='nearest').astype(F)

    def slope(q, e):
        g = np.stack([far(q + e * a) - far(q - e * a) for a in np.eye(3, dtype=F)], -1)
        return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)

    for _ in range(4):
        P = P - slope(P, h) * np.clip(far(P), -0.02, 0.02)[:, None]
    N = slope(P, h * 0.8)
    s = shape(P)
    # The clean shape is sharper than the grid: let its edges and carved lines show.
    e = 0.005
    clean = np.stack([shape(P + e * a).d - shape(P - e * a).d for a in np.eye(3, dtype=F)], -1)
    clean /= np.linalg.norm(clean, axis=1, keepdims=True) + 1e-9
    N = N + 0.7 * clean * (np.abs(s.d) < 0.02)[:, None]
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    groove = np.clip(-shape(P + N * 0.012).d / 0.012 + 1.0, 0, 1) * (np.abs(s.d) < 0.03)
    c, bump = paint(name, P, N, s.m, far, h)
    # Fine relief that the grid is too coarse for.
    N = N - bump + (bump * N).sum(1, keepdims=True) * N
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    A = P + N * h * 1.6

    def open_to(dirs, reach):
        """How far a ray gets: 1 for free sky. Also where it was stopped."""
        q = A.copy()
        t = np.zeros(len(A), F)
        see = np.ones(len(A), F)
        alive = np.ones(len(A), bool)
        for _ in range(11):
            i = np.nonzero(alive)[0]
            if not len(i):
                break
            step = far(q[i])
            hit = step < h * 0.35
            see[i[hit]] = 0
            step = np.maximum(step, h * 0.6)
            t[i] += step
            q[i] += step[:, None] * dirs
            alive[i] = ~hit & (t[i] < reach)
        return see

    sky_up, sky_side = rgb('#b4cbe2') * 1.75, rgb('#c9d3cd') * 0.62
    boards = rgb('#b08c5e') * 0.8
    light = np.zeros_like(P)
    total = free = 0
    for v in around():
        w = np.clip(N @ v, 0, None)
        see = open_to(v, 1.6)
        if v[1] > 0:
            glow = sky_side + (sky_up - sky_side) * v[1] ** 0.6
            glow = glow * (1 + 0.55 * max(0, v @ TO_SUN) ** 2)  # brighter where the sun stands
        else:
            # Sunny boards throw warm light back; right under the block they lie in its shade.
            t = (P[:, 1] - floor) / max(-v[1], 0.05)
            glow = boards * smooth(0.0, 1.1, t)[:, None] * (0.6 + 0.4 * (v[2] < 0))
        light += (w * see)[:, None] * glow + (w * (1 - see))[:, None] * c * 0.16
        total += w
        free += w * see
    light /= total[:, None]
    hollow = free / total
    light *= (0.25 + 0.95 * hollow**1.2)[:, None] * (1 - 0.6 * groove)[:, None]
    sun = np.clip(N @ TO_SUN, 0, None) * open_to(TO_SUN, 3.2)
    light += sun[:, None] * rgb('#ffe9c4') * 1.55
    shine = {GOLD: 0.35, IRON: 0.25, TEAL: 0.05, RED: 0.04}
    gloss = np.zeros(len(P), F)
    for k, g in shine.items():
        gloss[s.m == k] = g
    # A dull gleam from the sky in front, as the player sees it.
    half = np.array([0.1, 0.62, -0.78], F)
    gleam = np.clip(N @ (half / np.linalg.norm(half)), 0, 1) ** 9 * gloss
    return c * light + gleam[:, None] * rgb('#ffe2a0') * 0.5 * np.clip(light.mean(1, keepdims=True) * 2, 0, 1)


def paint(name, P, N, m, far, h):
    """What the surface is made of there: colour, and the slope of its finest relief."""
    curve = sum(far(P + 0.03 * a) + far(P - 0.03 * a) for a in np.eye(3, dtype=F)) / 0.03
    out = smooth(0.35, 1.8, curve)  # sticks out: worn
    inn = smooth(0.1, 1.2, -curve)  # hollow: keeps dirt and paint
    soft, rough = noise('soft', P, 1.9), noise('rough', P, 0.9)
    patch, grit = noise('patch', P, 2.3), noise('grit', P, 0.42)
    stone = rgb('#8f8573') * (1 + 0.16 * soft + 0.13 * rough + 0.1 * grit)[:, None]
    stone = stone + (rgb('#a88f68') - stone) * (0.45 * smooth(0.2, 1.6, patch))[:, None]
    along = np.array([[0.1, 1.9, 0.1] if name == 'post' else [1.9, 0.1, 0.1]], F)
    grain = noise('grain', P, along[0])
    if name == 'beam':
        up = m == PLANK
        grain = np.where(up, noise('grain', P, (0.1, 1.9, 0.1)), grain)
    fibre = noise('grit', P, along[0] * (0.5, 0.5, 0.5))
    wood = rgb('#93694a') * (1 + 0.2 * grain + 0.12 * fibre + 0.08 * soft)[:, None]
    wood = wood + (rgb('#8d8577') - wood) * (0.4 * smooth(0, 1.6, patch))[:, None]
    base = np.where(np.isin(m, (WOOD, PLANK, ROPE, BARK, CUT))[:, None], wood, stone)
    if name in ('log', 'beam', 'post'):
        base = np.where(np.isin(m, (GOLD, TEAL, DARK))[:, None], wood, base)
    c = base.copy()
    worn = (0.62 if name == 'beam' else 0.75) * out + 0.32 * rough + 0.22 * grit + 0.2 * soft - 0.25 * inn
    paints = {
        RED: ('#b8321f', 0.4),
        GOLD: ('#dd9a2e', 0.42),
        CREAM: ('#e6dab8', 0.8),
        DARK: ('#1d2b33', 0.95),
        TEAL: ('#1a7f7b', 0.45),
    }
    if name in ('beam', 'log'):
        paints[PLANK] = ('#14454a', 0.72)
    for k, (code, hold) in paints.items():
        i = m == k
        cover = 1 - smooth(hold - 0.22, hold + 0.3, worn[i])
        tint = rgb(code) * (1 + 0.1 * rough[i] + 0.12 * soft[i] + 0.05 * grit[i])[:, None]
        c[i] = base[i] + (tint - base[i]) * (cover * 0.9)[:, None]
    i = m == ROPE
    c[i] = rgb('#b99a68') * (1 + 0.15 * grit[i] + 0.1 * rough[i])[:, None]
    i = m == IRON
    c[i] = (
        rgb('#4b4640') * (1 + 0.2 * rough[i])[:, None]
        + rgb('#8a4a22') * smooth(0.3, 1.6, patch[i])[:, None] * 0.6
    )
    i = m == BARK
    deep = smooth(-0.9, 0.5, curve[i])
    c[i] = (rgb('#4a3325') + (rgb('#a07a58') - rgb('#4a3325')) * deep[:, None]) * (
        1 + 0.14 * grit[i] + 0.16 * soft[i]
    )[:, None]
    if name == 'log':
        # The trunk is painted red where the boards leave it bare, so that it stands out from the bridge.
        cover = 1 - smooth(0.25, 0.95, 0.5 * rough[i] + 0.3 * grit[i] + 0.35 * soft[i] - 0.35 * deep)
        cover = cover * smooth(-0.8, 0.1, curve[i]) * (np.abs(P[i, 0]) < 3.05)
        tint = rgb('#c2351d') * (1 + 0.12 * rough[i] + 0.1 * soft[i])[:, None]
        c[i] = c[i] + (tint - c[i]) * (cover * 0.93)[:, None]
    i = m == CUT
    c[i] = rgb('#c9a070') * (1 + 0.15 * np.sin(np.linalg.norm(P[i] - (0, 0.5, 0), axis=1) * 300))[:, None]
    # Grime in the hollows and rain marks; moss where it lies flat, and near the ground.
    grime = np.clip(0.55 * inn + 0.2 * smooth(0.3, 1.7, noise('patch', P, (0.8, 6, 0.8))), 0, 0.8)
    grime = np.where(np.isin(m, (DARK, IRON)), 0, grime)
    c = c * (1 - grime[:, None]) + c * rgb('#6b5a48') * grime[:, None]
    ground = 0.0 if name != 'beam' else -9.0
    damp = smooth(0.55, 0.05, P[:, 1] - ground) if name != 'beam' else 0
    moss = smooth(0.55, 1.0, N[:, 1] * 0.75 + 0.33 * rough + 0.22 * patch + 0.3 * damp - 0.12)
    moss = moss * np.where(np.isin(m, (CREAM, IRON, DARK)), 0.12, 0.8)
    if name == 'log':
        moss = moss * 0.75
    c = c + (rgb('#5f7a2e') * (1 + 0.3 * grit + 0.2 * rough)[:, None] - c) * np.clip(moss, 0, 1)[:, None]
    e = 0.006
    fine = lambda q: (0.0024 * noise('grit', q, 0.42) + 0.0016 * noise('rough', q, 0.35))  # noqa: E731
    lines = lambda q: 0.0026 * noise('grain', q, along[0])  # noqa: E731
    woody = np.isin(m, (WOOD, PLANK)) | ((name != 'guardian') & np.isin(m, (GOLD, TEAL)))
    bump = np.zeros_like(P)
    for a, v in enumerate(np.eye(3, dtype=F)):
        g = np.where(woody, lines(P + e * v) - lines(P - e * v), fine(P + e * v) - fine(P - e * v))
        bump[:, a] = g / (2 * e)
    return np.clip(c, 0, 1.2), np.clip(bump, -0.9, 0.9) * 0.8


def build(names, out=ART, size=2048):
    parts = {}
    with ProcessPoolExecutor(4) as pool:
        for name in names:
            _, lo, hi, h, faces, weight = PROPS[name]
            n = np.ceil((np.array(hi) - lo) / h).astype(int) + 1
            cut = np.linspace(0, n[0], 9).astype(int)
            got = list(pool.map(slab_of, [(name, a, b) for a, b in zip(cut, cut[1:])]))
            d, m = (np.concatenate([g[i] for g in got]) for i in (0, 1))
            ax = [np.arange(n[i]) * h + lo[i] for i in range(3)]
            p = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(F)
            clean = d
            d = aged(name, d, m, p, h).astype(F)
            GRID[name] = (d, np.array(lo, F), h)
            print(name, d.shape)
            parts[name] = FRAMES[name]() if name in FRAMES else thinned(clean, np.array(lo), h, faces, 0)
    uvs = packed(parts, size)
    image = np.zeros((size, size, 3), F)
    known = np.zeros((size, size), bool)
    # A new pool, so that its workers know the grids.
    with ProcessPoolExecutor(4) as pool:
        for name in names:
            p, t, _ = parts[name]
            y, x, at = dots(p, t, uvs[name], size)
            floor = -CROWN if name == 'beam' else 0.0
            jobs = [(name, q, floor) for q in np.array_split(at, max(4, len(at) // 40000))]
            c = np.concatenate(list(pool.map(lit, jobs)))
            ok = (x >= 0) & (y >= 0) & (x < size) & (y < size)
            image[y[ok], x[ok]] = c[ok]
            known[y[ok], x[ok]] = True
            print(name, len(at), 'dots, mean', c.mean(0).round(3))
        sheets = shadows(pool, out) if len(names) == len(PROPS) else {}
    i = distance_transform_edt(~known, return_distances=False, return_indices=True)
    image = image[tuple(i)]
    image = np.clip(image / (1 + 0.12 * image), 0, 1) ** (1 / 2.2)
    a = Image.fromarray((image[::-1] * 255 + 0.5).astype('u1'))
    a.save(out / 'props.webp', quality=84, method=6)
    a.resize((size // 2,) * 2, Image.BOX).save(out / 'props-small.webp', quality=82, method=6)
    glb({n: (parts[n][0], parts[n][1], uvs[n]) for n in names} | sheets, out / 'props.glb')
    coin(out)
    for f in ('props.webp', 'props-small.webp', 'props.glb'):
        print(f, (out / f).stat().st_size // 1024, 'KB')


def coin(out, size=256):
    """A thick gold piece with a sun on both sides: a picture, and the slopes of its relief."""
    n = size * 4
    v, u = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    v = -v
    r, a = np.hypot(u, v), np.arctan2(v, u)
    spoke = np.abs((a / (np.pi / 4) + 0.5) % 1 - 0.5) * (np.pi / 4)
    ray = r * np.sin(spoke) - 0.17 * np.clip(0.78 - r, 0, 1) / 0.42
    thin = np.abs((a / (np.pi / 4)) % 1 - 0.5) * (np.pi / 4)
    dart = r * np.sin(thin) - 0.055 * np.clip(0.66 - r, 0, 1) / 0.3
    h = 0.9 * smooth(0.835, 0.865, r) * (1 - 0.5 * smooth(0.94, 1.0, r))
    h = np.maximum(h, 0.8 * smooth(0.012, -0.05, np.where(r > 0.36, ray, 1)))
    h = np.maximum(h, 0.55 * smooth(0.012, -0.025, np.where(r > 0.36, dart, 1)))
    h = np.maximum(h, 0.95 * np.sqrt(np.clip(1 - (r / 0.345) ** 2, 0, 1)) ** 0.7)
    bead = np.hypot(r - 0.765, 0.765 * (((a / (np.pi / 20)) % 1) - 0.5) * (np.pi / 20))
    h = np.maximum(h, 0.5 * smooth(0.038, 0.012, bead))
    p = np.stack([u, v, np.zeros_like(u)], -1).astype(F)
    h = h - 0.05 * np.clip(noise('rough', p, 1.7), -1, 2) + 0.012 * noise('grit', p, 0.9)
    h = gaussian_filter(h, n / 400)
    dy, dx = np.gradient(h, 2 / n)
    normal = np.stack([-dx * 0.055, dy * 0.055, np.ones_like(h)], -1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    low = np.clip(gaussian_filter(h, n / 45) - h, 0, 1)
    c = rgb('#e2921f') * (1 + 0.1 * noise('soft', p, 1.9))[..., None]
    c = c * np.exp(-5.5 * low)[..., None] * (0.5 + 0.55 * h)[..., None]
    c = c + (rgb('#ffe39a') - c) * (0.4 * smooth(0.12, 0.4, h - gaussian_filter(h, n / 45)))[..., None]
    for name, x, q in (('coin', np.clip(c, 0, 1) ** (1 / 2.2), 86), ('coin-relief', normal * 0.5 + 0.5, 90)):
        a = Image.fromarray((np.clip(x, 0, 1) * 255 + 0.5).astype('u1'))
        a.resize((size, size), Image.BOX).save(out / f'{name}.webp', quality=q, method=6)
    # What polished gold mirrors, laid out by the direction it faces: sky above, forest, warm boards.
    n = 128
    v, u = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    v = -v
    up = np.clip(v / np.maximum(np.hypot(u, v), 1), -1, 1) * 1.0
    tilt_ = 2 * up * np.sqrt(np.clip(1 - up * up, 0, 1))  # where a mirror tilted this way looks
    g = (
        0.16
        + 0.95 * smooth(0.05, 0.75, tilt_)
        + 0.42 * smooth(-0.1, -0.7, tilt_)
        - 0.1 * smooth(0.18, 0.0, np.abs(tilt_))
    )
    g += 1.1 * np.exp(-(((u - 0.32) / 0.13) ** 2) - ((v - 0.52) / 0.13) ** 2)
    c = rgb('#ffbe4a') * g[..., None]
    a = Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype('u1'))
    a.save(out / 'gilt.webp', quality=90, method=6)


# --- shadows on the bridge -------------------------------------------------------------------------
#          what throws it           left    right  near   far    place in the picture: x, y, w, h
CASTS = {
    'guardian': (('guardian',), -4.6, 1.5, -3.7, 1.2, 0, 0, 0.62, 0.5),
    'log': (('log',), -3.7, 3.7, -1.5, 0.75, 0, 0.5, 1, 0.22),
    'gate': (('beam', 'post', 'mirrored post'), -3.7, 3.7, -3.5, 0.9, 0, 0.72, 1, 0.28),
}


def shaded(job):
    """Share of the sun, and of the sky, that reaches spots of the floor."""
    names, q = job
    suns = []
    side = np.cross(TO_SUN, (0, 1, 0))
    side /= np.linalg.norm(side)
    up = np.cross(side, TO_SUN)
    for i in range(12):  # the sun is a disc, and haze makes it wider
        r, a = 0.055 * np.sqrt((i + 0.5) / 12), i * 2.4
        suns.append(TO_SUN + r * np.cos(a) * side + r * np.sin(a) * up)
    skies = [v for v in around(60) if v[1] > 0.1]

    def free(v, reach):
        out = np.ones(len(q), F)
        for name in names:
            d, lo, h = GRID[name.split()[-1]]
            hi = lo + (np.array(d.shape) - 1) * h
            at, way = q.copy(), np.array(v, F)
            if name == 'beam':
                at[:, 1] -= CROWN
            if 'post' in name:
                at[:, 0] -= 3.476
            if name.startswith('mirrored'):
                at[:, 0] = -(at[:, 0] + 3.476 * 2)
                way[0] = -way[0]
            t = np.zeros(len(at), F)
            for _ in range(60):
                p = at + t[:, None] * way
                c = np.clip(p, lo, hi)
                outside = np.linalg.norm(p - c, axis=1)
                dist = map_coordinates(d, ((c - lo) / h).T, order=1).astype(F)
                dist = np.where(outside > 0.03, outside, dist)
                out[dist < 0.006] = 0
                t += np.maximum(dist, 0.015)
                if t.min() > reach:
                    break
        return out

    sun = np.mean([free(v, 6.5) for v in suns], 0)
    sky = np.sum([free(v, 1.6) * v[1] for v in skies], 0) / sum(v[1] for v in skies)
    return sun, sky


def shadows(pool, out, size=512):
    """One small picture of the shade under every obstacle, and a flat sheet for each lane."""
    image = np.zeros((size, size), F)
    sheets = {}
    for name, (what, x0, x1, z0, z1, u, v, w, h) in CASTS.items():
        i0, j0, n, m = (int(round(k * size)) for k in (u, v, w, h))
        X, Z = np.meshgrid(
            (np.arange(n) + 0.5) / n * (x1 - x0) + x0, (np.arange(m) + 0.5) / m * (z1 - z0) + z0
        )
        q = np.stack([X, np.full_like(X, 0.03), Z], -1).reshape(-1, 3).astype(F)
        got = list(pool.map(shaded, [(what, k) for k in np.array_split(q, 8)]))
        sun, sky = (np.concatenate([g[k] for g in got]).reshape(m, n) for k in (0, 1))
        dark = 1 - (0.4 + 0.6 * sun) * (0.45 + 0.55 * np.clip(sky * 1.1, 0, 1))
        fade = np.minimum.reduce([(X - x0) / 0.25, (x1 - X) / 0.25, (Z - z0) / 0.25, (z1 - Z) / 0.25])
        if name != 'guardian':
            fade = np.minimum((Z - z0) / 0.25, (z1 - Z) / 0.25)
        image[j0 : j0 + m, i0 : i0 + n] = gaussian_filter(dark, 0.7) * np.clip(fade, 0, 1)
        for lane in (-1, 0, 1) if name == 'guardian' else (0,):
            a, b = max(x0, -3.7 - 2.25 * lane), min(x1, 3.7 - 2.25 * lane)
            p = [(a, 0.024, z0), (b, 0.024, z0), (b, 0.024, z1), (a, 0.024, z1)]
            px = 0.75 / size
            uv = [(u + (c[0] - x0) / (x1 - x0) * w, v + (c[2] - z0) / (z1 - z0) * h) for c in p]
            uv = np.clip(uv, (u + px, v + px), (u + w - px, v + h - px))
            t = np.array([(0, 2, 1), (0, 3, 2)])
            sheets[f'shade {name} {lane}'] = (np.array(p), t, uv.astype(F)[t])
        print('shade', name, image[j0 : j0 + m, i0 : i0 + n].max().round(2))
    a = Image.fromarray((np.clip(image, 0, 1) ** 1.0 * 255 + 0.5).astype('u1')[::-1])
    a.save(out / 'props-shade.webp', quality=80, method=6)
    return sheets


def glb(meshes, path):
    buf, views, acc, nodes, kinds = b'', [], [], [], []

    def add(a, ty, ct, target, extent=False):
        nonlocal buf
        buf += b'\0' * (-len(buf) % 4)
        views.append(dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes, target=target))
        buf += a.tobytes()
        acc.append(dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty))
        if extent:
            acc[-1].update(min=a.min(0).tolist(), max=a.max(0).tolist())
        return len(acc) - 1

    for name, (p, t, uv) in meshes.items():
        key = np.concatenate([t.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 65536).astype(int)], 1)
        u, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        at = dict(
            POSITION=add(p[u[:, 0]].astype('<f4'), 'VEC3', 5126, 34962, True),
            TEXCOORD_0=add(uv.reshape(-1, 2)[first].astype('<f4'), 'VEC2', 5126, 34962),
        )
        i = add(back.reshape(-1).astype('<u2'), 'SCALAR', 5123, 34963)
        kinds.append(dict(name=name, primitives=[dict(attributes=at, indices=i)]))
        nodes.append(dict(name=name, mesh=len(kinds) - 1))
        print(name, len(t), 'faces', len(u), 'corners')
    g = dict(
        asset=dict(version='2.0'),
        scene=0,
        scenes=[dict(nodes=list(range(len(nodes))))],
        nodes=nodes,
        meshes=kinds,
        accessors=acc,
        bufferViews=views,
        buffers=[dict(byteLength=len(buf) + (-len(buf) % 4))],
    )
    j = json.dumps(g, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    buf += b'\0' * (-len(buf) % 4)
    size = 28 + len(j) + len(buf)
    head = b'glTF' + struct.pack('<II', 2, size) + struct.pack('<I', len(j)) + b'JSON'
    path.write_bytes(head + j + struct.pack('<I', len(buf)) + b'BIN\0' + buf)


if __name__ == '__main__':
    build([n for n in PROPS if n in sys.argv[1:]] or list(PROPS))
