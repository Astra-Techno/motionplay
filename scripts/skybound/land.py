"""Skybound's valley: 128 m of banks, cracked cliffs, pools, falls and trees, in eight pieces that
repeat. The rock is pushed in and out by the same kind of broken-block pattern as its texture
(displacement), trees grow by splitting (fractal), and Blender's Cycles works out sun, shade and
corner darkness once for every corner of the mesh. The game only draws the result.
Run: python scripts/skybound/land.py [samples] (needs `pip install bpy==5.3.1 pillow`).
Game axes: x right, y up, z ahead. Blender gets (x, z, y)."""
import json
import math
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from fields import cells, fbm, smooth

ART = Path(__file__).resolve().parents[2] / 'apps/web/src/games/skybound/art'
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 128
LOOP, PIECES = 128.0, 8
SPAN = LOOP / PIECES
POOL, RIVER = -1.35, -12.6
TILE = LOOP / 26  # metres of rock texture
TO_SUN = np.array([0.587, 0.643, 0.492])
# What stands beside the road, piece by piece.
SIDES = {
    -1: ['grove', 'grove', 'pool', 'gorge', 'grove', 'gorge', 'pool', 'grove'],
    1: ['pool', 'grove', 'grove', 'gorge', 'grove', 'pool', 'grove', 'gorge'],
}
rng = np.random.default_rng(2027)
R = 1024
F = {
    'butt': fbm(R, R, 1, 3.0, 8, 30),
    'fine': fbm(R, R, 2, 2.6, 24, 160),
    'patch': fbm(R, R, 3, 2.4, 10),
    'tone': fbm(R, R, 4, 2.6, 5),
}


def field(name, z, y, reach=64.0):
    """A repeating field along the road (z) and up the face (y)."""
    f = F[name]
    u, v = (np.asarray(z) / LOOP) % 1 * R, (np.asarray(y) / reach) % 1 * R
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = u - i, v - j
    g = lambda p, q: f[q % R, p % R]
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b


def share(side, kind, z):
    """1 where this kind of bank is, 0 where not, smooth between."""
    z = np.asarray(z, float) % LOOP
    out = np.zeros_like(z)
    for i, k in enumerate(SIDES[side]):
        if k != kind:
            continue
        for wrap in (-LOOP, 0, LOOP):
            d = np.abs(z - i * SPAN - wrap)
            out = np.maximum(out, 1 - smooth(SPAN / 2 - 2.2, SPAN / 2 + 2.2, d))
    return out


def blocks(z, y):
    """Broken rock: tilted faces with open joints, in two sizes. In metres outwards."""
    out = 0
    for nx, ny, seed, deep in [(34, 17, 5, 1.25), (92, 52, 6, 0.42)]:
        u = z / LOOP + 0.012 * field('butt', z, y) / (nx / 34)
        v = y / 64 + 0.010 * field('butt', z + 40, y + 9) / (nx / 34)
        e, c, ox, oy = cells(u % 1, v % 1, nx, ny, seed)
        r = np.random.default_rng(seed)
        lift, tx, ty = (r.random(nx * ny)[c] - 0.5 for _ in range(3))
        out = out + deep * (0.9 * lift + 0.9 * tx * ox + 0.9 * (ty - 0.3) * oy)
        out = out - deep * 0.45 * (1 - smooth(0, 0.10, e))
    return out


def outline(side, z):
    """Corner points of the bank at each z: distance from the road's middle, and height."""
    z = np.asarray(z, float)
    pool, gorge = share(side, 'pool', z), share(side, 'gorge', z)
    wob = field('butt', z + 31 * side, 7)
    wob2 = field('butt', z + 77 * side, 23)
    foot = 10.7 + 0.8 * wob + 2.6 * gorge + 1.0 * pool
    top = 9.0 + 3.2 * wob2 + 3.0 * pool - 2.5 * gorge
    lip = -0.62 + 0.12 * wob2
    lip = lip + pool * (-0.52 - lip - 0.60) + 0
    lip = lip * (1 - gorge) + gorge * -11.8
    bed = 0.25 * (1 - pool) + pool * -2.5
    bed = bed * (1 - gorge) - 12.2 * gorge
    base = 0.45 * (1 - pool) + pool * -1.0
    base = base * (1 - gorge) - 11.2 * gorge
    pts = [
        (4.75 + 0 * z, -13.6 + 0 * z),
        (4.62 + 0 * z, -7.5 * (1 - gorge) - 12.8 * gorge),
        (4.75 + 0 * z, lip - 0.75),
        (5.05 + 0.10 * wob, lip),
        (5.75 + 0.15 * wob, lip * (1 - 0.35 * pool) + bed * 0.35 * pool + 0.10 * (1 - pool)),
        (8.0 + 0 * z, bed),
        (foot - 0.7, base),
        (foot + 0.5, base + 2.2),
        (foot + 1.7 + 0.5 * wob2, base + (top - base) * 0.62),
        (foot + 2.5 + 0.4 * wob, top - 0.5),
        (foot + 3.6, top + 0.5),
        (foot + 9.0, top + 1.6 + 1.2 * wob),
        (foot + 20.0, top + 4.0),
    ]
    return np.array(pts), pool, gorge


#        0  1  2  3  4  5  6  7  8   9   10  11
STEPS = [3, 4, 2, 2, 4, 5, 5, 11, 10, 3, 4, 3]


def surface(side, z, part, detail=1.0):
    """Points, outward direction, moss share and tint at rows `part` (0 to 12) for every z."""
    p, pool, gorge = outline(side, z)
    part = np.asarray(part, float)
    k = np.clip(np.floor(part).astype(int), 0, len(STEPS) - 1)
    f = (part - k)[:, None]
    pos = p[k] * (1 - f)[:, None] + p[k + 1] * f[:, None]
    seg = np.diff(p, axis=0)
    n = np.stack([-seg[:, 1], seg[:, 0]], 1)
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    at = np.concatenate([n[:1], (n[1:] + n[:-1]) / 2, n[-1:]])
    nor = at[k] * (1 - f)[:, None] + at[k + 1] * f[:, None]
    nor /= np.linalg.norm(nor, axis=1, keepdims=True)
    zz = np.repeat(np.asarray(z, float)[None], len(part), 0)
    x, y = pos[:, 0], pos[:, 1]
    steep = 1 - smooth(0.35, 0.8, nor[:, 1])
    seedy = y + 40 * (side > 0) + 0.35 * x
    push = steep * (blocks(zz, seedy) + 0.55 * field('butt', zz, seedy) + 0.07 * field('fine', zz, seedy) * detail)
    push += (1 - steep) * (0.16 * field('butt', zz, x * 1.3 + 11) + 0.05 * field('fine', zz, x + 3) * detail)
    # Nothing may lean over the road's edge.
    near = 1 - smooth(5.0, 7.0, x)
    push = np.where(near > 0, push * (1 - 0.72 * near), push)
    x = np.maximum(x + nor[:, 0] * push, 4.45)
    y = y + nor[:, 1] * push
    return x, y, zz, nor, pool, gorge


class Mesh:
    def __init__(self):
        self.p, self.uv, self.tint, self.w, self.n, self.i = [], [], [], [], [], []
        self.count = 0

    def add(self, p, uv, tint, w, n, tris):
        p = np.asarray(p, float).reshape(-1, 3)
        m = len(p)
        self.p.append(p)
        self.uv.append(np.asarray(uv, float).reshape(-1, 2))
        self.tint.append(np.broadcast_to(np.asarray(tint, float), (m, 3)).copy())
        self.w.append(np.broadcast_to(np.asarray(w, float), (m,)).copy())
        self.n.append(np.asarray(n, float).reshape(-1, 3))
        self.i.append(np.asarray(tris, int).reshape(-1, 3) + self.count)
        self.count += m

    def done(self):
        if not self.count:
            return None
        n = np.concatenate(self.n)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        # Every face turned the way the game's renderer calls the front.
        p, i = np.concatenate(self.p), np.concatenate(self.i)
        front = np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]])
        wrong = np.sum(front * n[i].mean(1), 1) > 0
        i[wrong] = i[wrong][:, ::-1]
        return dict(p=np.concatenate(self.p), uv=np.concatenate(self.uv), tint=np.concatenate(self.tint),
                    w=np.concatenate(self.w), n=n, i=i)


def lattice(rows, cols):
    i = np.arange(rows * cols).reshape(rows, cols)
    a, b, c, d = i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]
    return np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)])


def grid_normals(x, y, z):
    p = np.stack([x, y, z], -1)
    du = np.gradient(p, axis=1)
    dv = np.gradient(p, axis=0)
    n = np.cross(dv, du)
    return n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9)


def ground(m, side, piece, far):
    """The bank itself. `far` pieces have a quarter of the faces."""
    q = 2 if far else 1
    part = np.concatenate([np.linspace(k, k + 1, max(1, round(s / q)), endpoint=False) for k, s in enumerate(STEPS)] + [[12.0]])
    cols = round(40 / q)
    z = piece * SPAN + np.linspace(-SPAN / 2, SPAN / 2, cols + 1)
    # One more on both sides, so that light and shade carry on into the next piece.
    zz = np.concatenate([[2 * z[0] - z[1]], z, [2 * z[-1] - z[-2]]])
    x, y, wz, nor, pool, gorge = surface(side, zz, part, 0 if far else 1)
    n = grid_normals(x, y, wz) * [1, 1, 1]
    n = np.where((np.sum(n[..., :2] * np.moveaxis(nor, 1, -1), -1) < 0)[..., None], -n, n)
    x, y, wz, n = x[:, 1:-1], y[:, 1:-1], wz[:, 1:-1], n[:, 1:-1]
    pool = pool[1:-1][None]
    up = n[..., 1]
    spot = field('patch', wz, y + x + 20 * side)
    moss = smooth(0.58, 0.86, up + 0.13 * spot)
    moss = np.maximum(moss, 0.62 * smooth(0.9, 1.9, spot) * smooth(-0.05, 0.4, up))
    wet = pool * smooth(5.0, 5.3, x) * (1 - smooth(-1.15, -0.6, y)) * (x < 14)
    moss = moss * (1 - 0.9 * wet) * (1 - smooth(-9.5, -11.5, -(-y)) * 0)
    tone = field('tone', wz, y + 15 * side)
    rock = np.array([0.97, 0.95, 0.92]) * (1 + 0.10 * tone)[..., None] + np.array([0.05, 0.0, -0.05]) * field('patch', wz + 9, y)[..., None]
    rock *= (1 - 0.45 * wet)[..., None]
    deep = 1 - smooth(-12, -4, y)
    rock *= (1 - 0.25 * deep)[..., None]
    grass = np.array([0.94, 0.92, 0.82]) * (1 + 0.10 * field('tone', wz + 50, x))[..., None]
    tint = rock * (1 - moss)[..., None] + grass * moss[..., None]
    uv = np.stack([wz / TILE, (x + y) / TILE], -1)
    tris = lattice(*x.shape)
    p = np.stack([side * x, y, wz], -1)
    n = n * [side, 1, 1]
    m.add(p, uv, tint.reshape(-1, 3), moss.ravel(), n, tris if side > 0 else tris[:, ::-1])


def sphere(level):
    t = (1 + 5**0.5) / 2
    v = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    v = [np.array(a) / np.linalg.norm(a) for a in v]
    for _ in range(level):
        seen, out = {}, []

        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in seen:
                q = v[a] + v[b]
                v.append(q / np.linalg.norm(q))
                seen[k] = len(v) - 1
            return seen[k]

        for a, b, c in f:
            x, y, z = mid(a, b), mid(b, c), mid(c, a)
            out += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        f = out
    return np.array(v), np.array(f)


BALL = {k: sphere(k) for k in (0, 1, 2)}


def boulder(m, r, at, size, level, moss=0.5):
    """A stone cut by a few flat planes, so that it has faces and edges."""
    v, f = BALL[level]
    v = v.copy()
    for _ in range(9):
        a = r.normal(size=3)
        a /= np.linalg.norm(a)
        d = 0.55 + 0.35 * r.random()
        over = v @ a - d
        v -= np.where(over > 0, over, 0)[:, None] * a
    v *= np.array([1, 0.72, 1]) * (0.75 + 0.5 * r.random(3))
    a = r.random() * 6.3
    v = np.stack([v[:, 0] * math.cos(a) - v[:, 2] * math.sin(a), v[:, 1], v[:, 0] * math.sin(a) + v[:, 2] * math.cos(a)], -1)
    n = v / np.linalg.norm(v, axis=1, keepdims=True)
    p = v * size + at
    w = smooth(0.45, 0.95, n[:, 1] + 0.2 * r.normal()) * moss
    uv = np.stack([(p[:, 2] + 0.7 * p[:, 0]) / TILE, (p[:, 1] + 0.45 * p[:, 0]) / TILE], -1)
    m.add(p, uv, np.array([0.95, 0.93, 0.90]) * (0.85 + 0.3 * r.random()), w, n, f[:, ::-1])


def box(m, at, size, tint, w=0.0, cut=0.05):
    """A dressed stone with cut edges."""
    x, y, z = at
    a, b, c = np.array(size) / 2
    ring = []
    for yy, k in [(-b, 0), (b - cut, 0), (b, cut)]:
        ring.append([(-a + k, yy, -c + k), (a - k, yy, -c + k), (a - k, yy, c - k), (-a + k, yy, c - k)])
    for lo, hi in ((0, 1), (1, 2)):
        for j in range(4):
            q = [ring[lo][j], ring[lo][(j + 1) % 4], ring[hi][(j + 1) % 4], ring[hi][j]]
            p = np.array(q) + at
            n = np.cross(p[1] - p[0], p[3] - p[0])
            out = np.mean(q, 0) * [1, 0.001, 1]
            if np.dot(n, out) < 0:
                n = -n
            across = p[:, 0] + p[:, 2]
            m.add(p, np.stack([across, p[:, 1]], -1) / TILE, tint, w * (0.25 if lo == 0 else 1), np.tile(n, (4, 1)), [(0, 1, 2), (0, 2, 3)])
    p = np.array(ring[2]) + at
    m.add(p, p[:, [0, 2]] / TILE, tint, w, np.tile([0, 1, 0], (4, 1)), [(0, 1, 2), (0, 2, 3)])


def ruin(m, leaves, r, x, y, z):
    """An old gate tower of the sun people: worn blocks, a jade band and a gold sun."""
    stone, jade, gold = np.array([1.0, 0.86, 0.66]), np.array([0.20, 0.62, 0.55]), np.array([1.55, 1.05, 0.32])
    box(m, (x, y - 5.5, z), (2.9, 11.6, 2.9), stone * 0.85, 0.5)
    h = y + 0.3
    for k, (w, t, c) in enumerate([(3.1, 0.45, stone), (2.4, 1.0, stone * 0.94), (2.3, 0.9, stone), (2.42, 1.1, stone * 0.9), (2.7, 0.28, jade), (2.35, 0.7, stone), (3.0, 0.4, stone * 1.03), (2.5, 0.35, stone * 0.9)]):
        box(m, (x + 0.05 * r.normal(), h + t / 2, z + 0.05 * r.normal()), (w, t, w), c * (0.93 + 0.14 * r.random()), 0.65, 0.07)
        h += t
    cy = y + 2.35
    for ax, az in ((0, -1), (-np.sign(x), 0)):
        for rad, off, c, sides in [(0.86, 0.03, jade * 0.8, 4), (0.62, 0.06, gold, 4), (0.44, 0.09, jade * 0.55, 4), (0.24, 0.12, gold * 1.05, 8)]:
            a = np.arange(sides) * math.tau / sides
            flat, up = rad * np.sin(a) * 0.86, rad * np.cos(a) * 1.35
            d = 1.215 + off
            p = np.stack([x + ax * d + flat * abs(az), cy + up, z + az * d + flat * abs(ax)], -1)
            m.add(p, np.stack([p[:, 0] + p[:, 2], p[:, 1]], -1) / TILE, c, 0, np.tile([ax, 0.15, az], (sides, 1)), [(0, i, i + 1) for i in range(1, sides - 1)])
    for _ in range(4):
        a = r.random() * 6.3
        shrub(leaves, r, np.array([x + math.cos(a), h - 0.1, z + math.sin(a)]), 1.1 + 0.6 * r.random(), 'fern')
    for ax, az in ((0, -1), (-np.sign(x), 0), (0, 1)):
        if r.random() < 0.8:
            s = 0.7 * (r.random() - 0.5)
            card(leaves, r, (x + ax * 1.55 + s * abs(az), h - 1.5, z + az * 1.55 + s * abs(ax)), np.array([abs(az), 0, abs(ax)]) * 0.55, np.array([0, 1.35, 0]), 'ivy', n=(ax, 0.3, az), sway=(0, 0, 0.5, 0.5))


# --- leaves: cut-out cards ------------------------------------------------------------------------
ATLAS = {'twig1': (0, 0, 512, 512), 'twig2': (512, 0, 512, 512), 'fern': (1024, 0, 512, 512), 'ivy': (1536, 0, 256, 1024), 'palm': (1792, 0, 256, 1024), 'grass': (0, 512, 512, 512), 'broad': (512, 512, 256, 512), 'flower': (768, 512, 256, 512), 'shrub': (1024, 512, 512, 512)}


def cell(name, u, v):
    x, y, w, h = ATLAS[name]
    pad = 3
    return np.stack([(x + pad + np.asarray(u) * (w - 2 * pad)) / 2048, 1 - (y + h - pad - np.asarray(v) * (h - 2 * pad)) / 1024], -1)


def leaf_tint(r):
    t = r.random()
    return np.array([0.86 + 0.30 * t, 0.95 + 0.10 * r.random(), 0.72 + 0.2 * r.random()]) * (0.86 + 0.26 * r.random())


def card(m, r, at, right, up, kind, n, sway, tint=None):
    """One flat card. `at` is its middle; `sway` says how far each corner moves in the wind."""
    at, right, up = np.array(at, float), np.array(right, float), np.array(up, float)
    if r.random() < 0.5:
        right = -right
    p = [at - right - up, at + right - up, at + right + up, at - right + up]
    m.add(p, cell(kind, [0, 1, 1, 0], [0, 0, 1, 1]), leaf_tint(r) if tint is None else tint, sway, np.tile(n, (4, 1)), [(0, 1, 2), (0, 2, 3)])


def strip(m, r, at, heading, length, width, kind, rise, droop, fold=0.0, steps=3, tint=None, sway=0.6):
    """A long leaf that arches over: ferns, palm fronds, banana leaves."""
    at = np.array(at, float)
    d = np.array([math.cos(heading), 0, math.sin(heading)])
    s = np.array([-d[2], 0, d[0]])
    tint = leaf_tint(r) if tint is None else tint
    p, uv, w, n = [], [], [], []
    lanes = (-1, 0, 1) if fold else (-1, 1)
    a, q = rise, at.copy()
    for i in range(steps + 1):
        t = i / steps
        up = np.array([-d[0] * math.sin(a), math.cos(a), -d[2] * math.sin(a)])
        for k in lanes:
            p.append(q + s * k * width - up * abs(k) * width * fold)
            uv.append(cell(kind, 0.5 + 0.5 * k, t))
            w.append(sway * t * t)
            n.append(up + [0, 0.4, 0])
        q = q + (d * math.cos(a) + np.array([0, math.sin(a), 0])) * length / steps
        a -= droop / steps * (0.6 + 0.8 * t)
    c = len(lanes)
    tris = []
    for i in range(steps):
        for j in range(c - 1):
            b = i * c + j
            tris += [(b, b + 1, b + c + 1), (b, b + c + 1, b + c)]
    if kind == 'palm' and any(in_the_way(v) for v in p):
        return
    m.add(p, uv, tint, w, n, tris)


def shrub(m, r, at, size, kind):
    at = np.array(at, float)
    turn = r.random() * 3.14
    if kind == 'fern':
        k = 6 + r.integers(0, 3)
        for i in range(k):
            strip(m, r, at, turn + i * math.tau / k + 0.3 * r.normal(), size * (0.8 + 0.4 * r.random()), size * 0.30, 'fern', 0.95 + 0.25 * r.random(), 1.5, steps=3, sway=0.35)
    elif kind == 'broad':
        k = 5 + r.integers(0, 3)
        for i in range(k):
            strip(m, r, at, turn + i * 2.4, size * (0.8 + 0.5 * r.random()), size * 0.24, 'broad', 1.15 + 0.2 * r.random(), 1.3, 0.35, steps=4, sway=0.35)
    else:
        for i in range(3 if kind != 'flower' else 2):
            a = turn + i * math.pi / (3 if kind != 'flower' else 2)
            d = np.array([math.cos(a), 0, math.sin(a)])
            wide = 0.5 if kind in ('shrub', 'grass') else 0.25
            card(m, r, at + [0, size * 0.47, 0], d * size * wide * 1.05, (0, size * 0.5, 0), kind, (0, 1, -0.25), (0, 0, 0.3, 0.3), None if kind != 'flower' else np.ones(3) * 1.08)


# --- trees: every branch splits into smaller ones ---------------------------------------------------
def tube(m, pts, radii, sides, tint, wind, turns):
    pts = np.array(pts)
    d = np.gradient(pts, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    ref = np.array([0.31, 0.02, 0.95])
    ang = np.arange(sides + 1) * math.tau / sides
    p, uv, n = [], [], []
    run = 0.0
    for i, q in enumerate(pts):
        a = np.cross(d[i], ref)
        a /= np.linalg.norm(a)
        b = np.cross(d[i], a)
        if i:
            run += np.linalg.norm(q - pts[i - 1])
        ring = np.cos(ang)[:, None] * a + np.sin(ang)[:, None] * b
        p.append(q + ring * radii[i])
        n.append(ring)
        uv.append(np.stack([ang / math.tau * turns, np.full(sides + 1, run / 1.7)], -1))
    m.add(np.concatenate(p), np.concatenate(uv), tint, np.repeat(wind, sides + 1), np.concatenate(n), lattice(len(pts), sides + 1))


def in_the_way(p, room=0.0):
    """Over the road, low enough to come between the player and what lies ahead."""
    return abs(p[0]) < 5.0 + room and p[1] < 8.2 + room


def tree(wood, leaves, r, at, height, far, lean=(0, 0, 0), tufts=1.0):
    at = np.array(at, float)
    tips = []
    sides = [6, 4, 3, 3, 3] if far else [10, 7, 5, 4, 3]
    segs = [4, 2, 2, 1, 1] if far else [7, 4, 3, 2, 2]
    last = 2 if far else 4
    tint = np.array([1, 0.97, 0.92]) * (0.85 + 0.3 * r.random())

    def branch(p, d, rad, length, level, age):
        k = segs[level]
        pts, rs = [p], [rad * (1.75 if level == 0 else 1.12)]
        wob = r.normal(size=3) * 0.16
        for i in range(k):
            d = d + r.normal(size=3) * 0.11 + wob / k + np.array([0, 0.10 if level else 0.03, 0]) + np.array(lean) * (0.10 if level == 0 else 0.03)
            d /= np.linalg.norm(d)
            p = p + d * length / k
            if level and in_the_way(p):
                return
            pts.append(p)
            t = (i + 1) / k
            rs.append(rad * ((1.75 if level == 0 else 1.12) - (1.02 if level == 0 else 0.42) * min(1, t * (3 if level == 0 else 1))) if level == 0 and t < 0.34 else rad * (1 - 0.30 * t))
        if level <= last:
            sway = np.clip((np.array(pts)[:, 1] - at[1]) / height, 0, 1) ** 2 * 0.12
            tube(wood, pts, rs, sides[level], tint, sway, max(1, round(rad * 7)))
        if level == 4:
            tips.append((p, d))
            return
        # The split: two or three smaller branches, spread evenly round the old direction.
        k = 3 if (level == 0 or r.random() < 0.45) else 2
        spin = r.random() * 6.3
        a = np.cross(d, [0.3, 0.1, 0.9])
        a /= np.linalg.norm(a)
        b = np.cross(d, a)
        for i in range(k):
            open_ = (0.62 if level == 0 else 0.55) + 0.25 * r.random()
            t = spin + i * math.tau / k + 0.4 * r.normal()
            nd = d * math.cos(open_) + (a * math.cos(t) + b * math.sin(t)) * math.sin(open_)
            branch(p, nd, rs[-1] * (0.72 if k == 3 else 0.80), length * (0.62 + 0.18 * r.random()), level + 1, age + 1)
        if level >= 2:
            tips.append((p, d))

    d0 = np.array([0.10 * r.normal(), 1, 0.10 * r.normal()]) + np.array(lean) * 0.4
    branch(at - [0, 0.5, 0], d0 / np.linalg.norm(d0), height * 0.030, height * 0.42, 0, 0)
    mid = np.mean([t[0] for t in tips], 0) - [0, height * 0.10, 0]
    hue = leaf_tint(r)
    want = round((40 if far else 105) * tufts)
    size = height * (0.165 if far else 0.108)
    pick = r.permutation(len(tips))
    cards = []
    for i in range(want):
        p, d = tips[pick[i % len(tips)]]
        q = p + r.normal(size=3) * height * (0.040 if i < len(tips) else 0.055)
        out = q - mid
        out /= np.linalg.norm(out) + 1e-6
        # Cards lie across the way out of the crown, tipped at random.
        face = out + r.normal(size=3) * 0.55
        face /= np.linalg.norm(face)
        a = np.cross(face, r.normal(size=3))
        a /= np.linalg.norm(a)
        b = np.cross(face, a)
        s = size * (0.75 + 0.5 * r.random())
        if in_the_way(q, s * 0.9):
            continue
        cards.append((q, a * s, b * s, 'twig1' if r.random() < 0.5 else 'twig2', out + [0, 0.45, 0] + TO_SUN * 0.3, np.full(4, 0.22 + 0.10 * r.random()), hue * (0.88 + 0.24 * r.random())))
    # A twig away from all others would hang in the air by itself.
    for q, *rest in cards:
        if sum(np.linalg.norm(q - other[0]) < size * 1.25 for other in cards) > 3:
            card(leaves, r, q, *rest)


def palm(wood, leaves, r, at, height, lean, far):
    at = np.array(at, float)
    k = 5 if far else 9
    t = np.linspace(0, 1, k + 1)
    pts = np.stack([at[0] + lean[0] * t**2, at[1] - 0.4 + (height + 0.4) * t, at[2] + lean[1] * t**2], -1)
    rad = 0.19 - 0.07 * t + 0.12 * np.exp(-t * 14)
    tube(wood, pts, rad, 5 if far else 8, np.array([1.12, 1.05, 0.95]), t**2 * 0.2, 2)
    n = 9 if far else 15
    for i in range(n):
        a = i * 2.4 + r.random()
        rise = 1.05 - 1.25 * i / n
        ln = height * 0.20 + 1.75 + 0.5 * r.random()
        strip(leaves, r, pts[-1] + [0, 0.05, 0], a, ln, ln * 0.215, 'palm', rise, 1.35, 0.42, steps=3 if far else 5, tint=leaf_tint(r) * [0.80, 0.78, 0.80] * (0.9 + 0.2 * (n - i) / n), sway=0.55)


# --- water ----------------------------------------------------------------------------------------
def sheet(m, side, piece, far):
    """Pool and river surfaces. Colour holds the current (red across, green ahead), blue foam."""
    z0 = piece * SPAN
    if SIDES[side][piece] == 'pool':
        q = 10 if far else 20
        z = z0 + np.linspace(-SPAN / 2 - 0.0, SPAN / 2, q + 1)
        x = np.linspace(5.05, 13.0, (q * 3) // 5 + 1)
        X, Z = np.meshgrid(x, z, indexing='ij')
        rows = np.linspace(3, 7, 60)
        bx, by, bz, *_ = surface(side, z, rows)
        bed = np.stack([np.interp(x, np.maximum.accumulate(bx[:, j]), by[:, j]) for j in range(len(z))], -1)
        deep = POOL - bed
        plunge = np.array([10.6, z0])
        dx, dz = X - plunge[0], Z - plunge[1]
        away = np.hypot(dx, dz) + 1e-6
        near = np.exp(-away / 2.6)
        fx = dx / away * (0.25 + 0.9 * near) - 0.42 * np.exp(-((Z - z0) / 3.0) ** 2) * (1 - near)
        fz = dz / away * (0.25 + 0.9 * near) + 0.10 * np.sin(X * 1.3 + z0)
        rim = 1 - smooth(0.0, 0.45, deep)
        foam = np.clip(1.15 * np.exp(-((away / 2.1) ** 2)) + 0.45 * rim, 0, 1)
        col = np.stack([0.5 + 0.5 * side * fx, 0.5 + 0.5 * fz, foam], -1)
        p = np.stack([side * X, np.full_like(X, POOL), Z], -1)
        m.add(p, np.stack([side * X, Z], -1) / 4, col.reshape(-1, 3), smooth(0.0, 0.9, deep).ravel(), np.tile([0, 1, 0], (X.size, 1)), lattice(*X.shape))
    if side < 0:
        z = z0 + np.array([-SPAN / 2, SPAN / 2])
        x = np.array([-34.0, -14, -5, 0, 5, 14, 34])
        X, Z = np.meshgrid(x, z, indexing='ij')
        col = np.stack([np.full_like(X, 0.5), np.full_like(X, 0.12), np.full_like(X, 0.18)], -1)
        m.add(np.stack([X, np.full_like(X, RIVER), Z], -1), np.stack([X, Z], -1) / 4, col.reshape(-1, 3), 1, np.tile([0, 1, 0], (X.size, 1)), lattice(*X.shape))


def cascade(m, side, piece, far):
    """The falls: water leaves the edge, speeds up and tears into threads. Weight = how solid."""
    if SIDES[side][piece] != 'pool':
        return
    z0 = piece * SPAN
    p, *_ = outline(side, np.array([z0]))
    top, edge = p[9, 1, 0] + 0.35, p[9, 0, 0] - 0.5
    for width, shift, ahead, dy, seed in [(4.6, 0.0, 0.0, 0.0, 1), (2.4, 0.9, 0.42, -0.1, 2), (1.0, -3.3, 0.1, -1.3, 3)]:
        rows, cols = (9, 5) if far else (18, 10)
        t, u = np.meshgrid(np.linspace(0, 1, rows + 1), np.linspace(0, 1, cols + 1), indexing='ij')
        drop = (top + dy - POOL + 0.15) * t**1.75
        x = edge + 1.1 * (1 - t) ** 3 - 2.3 * t - ahead + 0.16 * np.sin(u * width * 2.4 + seed * 2 + t * 1.5)
        z = z0 + shift + width * (u - 0.5) * (1 + 0.16 * t)
        y = top + dy - drop
        fade = np.minimum(1, 7 * np.minimum(u, 1 - u) + 0.04) * (1 - 0.35 * t)
        lum = 0.86 + 0.14 * np.sin(u * 9 + seed) + 0.1 * t
        m.add(np.stack([side * x, y, z], -1), np.stack([u * width / 3.2 + seed * 0.37, -drop / 9.0], -1),
              np.clip(np.stack([lum * 0.94, lum, lum * 1.0], -1), 0, 1).reshape(-1, 3), fade.ravel(), np.tile([-side, 0.4, 0], (t.size, 1)), lattice(*t.shape))
    # Over the lip and down into the ravine beside the road.
    rows, cols = (4, 3) if far else (9, 6)
    t, u = np.meshgrid(np.linspace(0, 1, rows + 1), np.linspace(0, 1, cols + 1), indexing='ij')
    drop = 11.2 * t**1.7
    x = 5.35 - 0.75 * np.minimum(1, t * 3) - 0.12 * t
    z = z0 + 2.6 * (u - 0.5) + 0.05 * np.sin(8 * t)
    fade = np.minimum(1, 5 * np.minimum(u, 1 - u) + 0.05)
    m.add(np.stack([side * x, POOL + 0.03 - drop, z], -1), np.stack([u * 0.9, -drop / 9.0], -1), 0.93, fade.ravel(), np.tile([-side, 0.4, 0], (t.size, 1)), lattice(*t.shape))


# --- one piece ----------------------------------------------------------------------------------
def spot(side, z, part):
    x, y, wz, *_ = surface(side, np.array([z]), np.array([part]))
    return np.array([side * x[0, 0], y[0, 0], z])


def build(piece, far):
    r = np.random.default_rng(100 + piece)
    land, wood, leaves, water, falls = (Mesh() for _ in range(5))
    z0 = piece * SPAN
    any_z = lambda: z0 + (r.random() - 0.5) * (SPAN - 0.6)
    for side in (-1, 1):
        kind = SIDES[side][piece]
        ground(land, side, piece, far)
        sheet(water, side, piece, far)
        cascade(falls, side, piece, far)
        lod = 0 if far else 1
        if kind == 'pool':
            for i in range(9):
                z = any_z()
                boulder(land, r, spot(side, z, 3 + 0.9 * r.random()) + [0, 0.05, 0], 0.25 + 0.38 * r.random(), lod, 0.7)
            for i in range(8):
                a = (i + r.random()) / 8 * math.pi
                at = np.array([side * (11.4 - 1.1 * math.sin(a)), POOL - 0.1, z0 + 4.2 * math.cos(a)])
                boulder(land, r, at, 0.55 + 0.65 * r.random(), lod + (0 if far else 1), 0.4)
            for sgn in (-1, 1):
                q = spot(side, z0 + sgn * (6.0 + r.random()), 4.6 + 0.8 * r.random())
                if q[1] < POOL + 0.1:
                    q = spot(side, z0 + sgn * 7.0, 6.35)
                palm(wood, leaves, r, q + [0, 0.1, 0], 6.0 + 2.0 * r.random(), (-side * (0.6 + r.random()), 0.8 * r.normal()), far)
            for i in range(9):
                z = z0 + (1 if i % 2 else -1) * (4.6 + 3.0 * r.random())
                q = spot(side, z, 3.2 + 3.6 * r.random())
                if q[1] < POOL + 0.05:
                    q = spot(side, z, 6.3 + 0.4 * r.random())
                if q[1] > POOL + 0.05:
                    shrub(leaves, r, q, 0.8 + 0.8 * r.random(), ['fern', 'broad', 'grass', 'flower', 'shrub'][i % 5])
        if kind == 'grove':
            for i in range(5):
                boulder(land, r, spot(side, any_z(), 3.4 + 2.6 * r.random()), 0.3 + 0.6 * r.random(), lod, 0.95)
            for sgn, part in ((-1, 5.0), (1, 4.7)):
                at = spot(side, z0 + sgn * (4.2 + 1.2 * r.random()), part + 0.6 * r.random())
                over = side * (-0.45 if piece == 4 else 0.22)
                tree(wood, leaves, r, at, 9.0 + 2.6 * r.random(), far, (over, 0, 0))
            if piece % 2:
                palm(wood, leaves, r, spot(side, z0 + r.normal(), 4.3), 5.6 + 1.6 * r.random(), (-side * 0.4, r.normal()), far)
            kinds = ['fern', 'shrub', 'broad', 'grass', 'fern', 'flower', 'grass', 'shrub']
            for i in range(26 if not far else 15):
                k = kinds[i % 8]
                part = 3.15 + 0.8 * r.random() if i % 3 else 4 + 2.5 * r.random()
                shrub(leaves, r, spot(side, any_z(), part) - [0, 0.08, 0], (0.7 if part < 4 else 1.0) + 0.8 * r.random(), k)
        if kind == 'gorge':
            for i in range(9):
                boulder(land, r, spot(side, any_z(), 4 + 3 * r.random()), 0.7 + 1.5 * r.random(), lod, 0.4)
            for i in range(2):
                tree(wood, leaves, r, spot(side, z0 + (i - 0.5) * 9 + r.normal(), 6.1), 9 + 3 * r.random(), True, (-side * 0.2, 0, 0))
        if (piece + (side > 0)) % 4 == 1 and kind != 'gorge':
            z = z0 + (0.0 if kind == 'grove' else 7.0)
            ruin(land, leaves, r, side * 8.6, spot(side, z, 5.0)[1] + 0.1, z)
        # Ivy and small trees on the ledges, a wood along the top.
        for i in range(11 if not far else 7):
            z = any_z()
            if kind == 'pool' and abs(z - z0) < 3.6:
                continue
            part = 7.2 + 2.3 * r.random()
            q = spot(side, z, part)
            ln = 1.3 + 1.7 * r.random()
            card(leaves, r, q + [-side * 0.30, -ln * 0.75, 0], (side * 0.05, 0, ln * 0.42), (side * 0.12 * ln, ln, 0), 'ivy', (-side, 0.5, 0), (0.12, 0.12, 0, 0))
            shrub(leaves, r, q + [-side * 0.1, -0.15, 0], 1.0 + 1.0 * r.random(), ['shrub', 'fern', 'grass'][i % 3])
        for i in range(3):
            if (kind == 'pool' and i == 1) or (kind != 'pool' and i == 1 + (piece % 2)):
                continue
            tree(wood, leaves, r, spot(side, z0 + (i - 1) * 5.4 + r.normal() * 0.8, 10.2 + 0.7 * r.random()), 6.5 + 3.5 * r.random(), True, (-side * 0.2, 0, 0), 0.8)
        for i in range(4):
            z = any_z()
            if kind == 'pool' and abs(z - z0) < 3:
                continue
            shrub(leaves, r, spot(side, z, 9.7 + 0.5 * r.random()), 1.8 + 1.4 * r.random(), 'shrub')
        if kind != 'gorge' and not far:
            for i in range(5):
                q = spot(side, any_z(), 2.95)
                if kind == 'pool' and abs(q[2] - z0) < 1.8:
                    continue
                ln = 0.8 + 0.9 * r.random()
                card(leaves, r, q + [-side * 0.12, -ln * 0.85, 0], (0, 0, ln * 0.5), (0, ln, 0), 'ivy', (-side, 0.6, 0), (0.15, 0.15, 0, 0))
    return {k: v.done() for k, v in dict(land=land, wood=wood, leaves=leaves, water=water, falls=falls).items()}


# --- light ----------------------------------------------------------------------------------------
def bake(near, far):
    """Light on every corner: one tiny target per corner, which nothing else can see."""
    import bpy
    from mathutils import Vector

    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = SAMPLES
    s.cycles.max_bounces = 4
    s.cycles.transparent_max_bounces = 12

    def paint(name, colour, atlas=False):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        t = m.node_tree
        b = t.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*colour, 1)
        b.inputs['Roughness'].default_value = 1
        if atlas:
            im = t.nodes.new('ShaderNodeTexImage')
            im.image = bpy.data.images.load(str(ART / 'leaves.webp'))
            cut = t.nodes.new('ShaderNodeMath')
            cut.operation = 'GREATER_THAN'
            cut.inputs[1].default_value = 0.45
            t.links.new(im.outputs['Alpha'], cut.inputs[0])
            t.links.new(cut.outputs[0], b.inputs['Alpha'])
            b.inputs['Transmission Weight'].default_value = 0
        return m

    mats = {'land': paint('l', (0.20, 0.20, 0.14)), 'wood': paint('w', (0.16, 0.12, 0.08)), 'leaves': paint('g', (0.09, 0.14, 0.04), True), 'white': paint('t', (0.8, 0.8, 0.8))}

    def put(name, p, tris, mat, uv=None, copies=(0,)):
        me = bpy.data.meshes.new(name)
        me.from_pydata(p[:, [0, 2, 1]].tolist(), [], tris.tolist())
        if uv is not None:
            layer = me.uv_layers.new(name='uv')
            layer.data.foreach_set('uv', uv[tris.ravel()].astype(np.float32).ravel())
        me.materials.append(mats[mat])
        out = None
        for dz in copies:
            o = bpy.data.objects.new(name, me)
            o.location = (0, dz, 0)
            s.collection.objects.link(o)
            out = o
        return out

    for i, piece in enumerate(near):
        for k in ('land', 'wood', 'leaves'):
            g = piece[k]
            copies = [0] + ([LOOP] if i < 3 else []) + ([-LOOP] if i > 4 else [])
            put(k, g['p'], g['i'], k, g['uv'] if k == 'leaves' else None, copies)
    # The road above: it shades the ravine and the near bank.
    deck = Mesh()
    box(deck, (0, -0.5, LOOP / 2), (7.6, 0.9, LOOP * 2), (1, 1, 1))
    d = deck.done()
    put('deck', d['p'], d['i'], 'land')

    todo = [(piece, k) for level in (near, far) for piece in level for k in ('land', 'wood', 'leaves') if piece[k]]
    p = np.concatenate([a[k]['p'] + a[k]['n'] * (0.05 if k == 'land' else 0.03) for a, k in todo])
    n = np.concatenate([a[k]['n'] for a, k in todo])
    a = np.cross(n, [0.31, 0.2, 0.93])
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(n, a)
    e = 0.004
    tri = np.stack([p + a * e, p - a * e * 0.5 + b * e, p - a * e * 0.5 - b * e], 1).reshape(-1, 3)
    # Turned so that the front looks along the normal once y and z have changed places.
    face = np.arange(len(tri)).reshape(-1, 3)[:, ::-1]
    o = put('targets', tri, face, 'white')
    for ray in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
        setattr(o, 'visible_' + ray, False)
    check = np.array(o.data.polygons[0].normal)
    assert np.dot(check, n[0][[0, 2, 1]]) > 0.9, 'targets face the wrong way'
    light = o.data.color_attributes.new('light', 'FLOAT_COLOR', 'POINT')
    o.data.color_attributes.active_color = light

    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy, sun.angle, sun.color = 4.6, math.radians(2.5), (1, 0.90, 0.74)
    so = bpy.data.objects.new('sun', sun)
    so.rotation_mode = 'QUATERNION'
    so.rotation_quaternion = Vector(TO_SUN[[0, 2, 1]]).to_track_quat('Z', 'Y')
    s.collection.objects.link(so)
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    bg = s.world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.60, 0.79, 1.0, 1)
    bg.inputs[1].default_value = 1.7
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    s.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
    out = np.empty(len(tri) * 4, np.float32)
    o.data.color_attributes['light'].data.foreach_get('color', out)
    got = out.reshape(-1, 3, 4)[..., :3].mean(1)
    print('light', got.mean(0).round(3), np.percentile(got.mean(1), [1, 10, 50, 90, 99]).round(3), flush=True)
    at = 0
    for piece, k in todo:
        c = len(piece[k]['p'])
        piece[k]['light'] = got[at : at + c]
        at += c


def write(near, far):
    """art/land.bin: a list of parts as JSON, then the numbers. Whole numbers only, to stay small."""
    parts, blobs, at = [], [], 0
    for level, pieces in (('near', near), ('far', far)):
        for i, piece in enumerate(pieces):
            for k, g in piece.items():
                if g is None:
                    continue
                p = g['p'] - [0, 0, i * SPAN]
                c = g['tint'].copy()
                if 'light' in g:
                    # Screen numbers: the game multiplies them with the texture and by two.
                    c = c * np.clip(g['light'] / LEVEL, 0, None) ** (1 / 2.2) * 0.5
                col = np.concatenate([np.clip(c, 0, 1), np.clip(g['w'], 0, 1)[:, None]], 1)
                uv = g['uv'] - (np.floor(g['uv'].min(0)) if k in ('land', 'wood') else 0)
                data = [
                    np.round(p * 512).astype(np.int16).tobytes(),
                    np.round(uv * (16384 if k == 'leaves' else 1024)).astype(np.int16).tobytes(),
                    np.round(col * 255).astype(np.uint8).tobytes(),
                    g['i'].astype(np.uint16).tobytes(),
                ]
                assert len(p) < 65536 and np.abs(p).max() < 64 and np.abs(uv).max() * (1 if k == 'leaves' else 1024 / 16384) < 2
                parts.append(dict(level=level, piece=i, kind=k, at=at, vertices=len(p), triangles=len(g['i'])))
                for b in data:
                    b += b'\0' * (-len(b) % 4)
                    blobs.append(b)
                    at += len(b)
    head = json.dumps(dict(span=SPAN, pieces=PIECES, pool=POOL, sides={'left': SIDES[-1], 'right': SIDES[1]}, parts=parts), separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    (ART / 'land.bin').write_bytes(struct.pack('<I', len(head)) + head + b''.join(blobs))
    for level in ('near', 'far'):
        print(level, {k: sum(q['triangles'] for q in parts if q['level'] == level and q['kind'] == k) // PIECES for k in ('land', 'wood', 'leaves', 'water', 'falls')}, 'triangles a piece')
    print('land.bin', (ART / 'land.bin').stat().st_size // 1024, 'KB')


# Light on an open sunny spot, which shall show the texture as it is times two.
LEVEL = 2.2

if __name__ == '__main__':
    near = [build(i, False) for i in range(PIECES)]
    far = [build(i, True) for i in range(PIECES)]
    print('built', flush=True)
    bake(near, far)
    write(near, far)
