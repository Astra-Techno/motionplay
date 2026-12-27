"""Wall Volley's balls as pictures for a sphere, computed here: a classic volleyball of eighteen
panels, a coconut, a balloon and a firework shell. The picture's rows run from the bottom of the
sphere to its top the way Babylon.js wraps them.
Run: python scripts/wall_volley/balls.py (needs numpy and pillow)."""

from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parents[2] / 'apps/web/src/games/wall-volley/art'
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def sphere(w, h):
    """Every pixel's direction; u runs round the ball, v from pole to pole."""
    v, u = np.meshgrid((np.arange(h) + 0.5) / h, (np.arange(w) + 0.5) / w, indexing='ij')
    a, b = u * 2 * np.pi, v * np.pi
    return np.stack([np.sin(b) * np.cos(a), np.cos(b), np.sin(b) * np.sin(a)], -1), u, v


def noise(p, seed, size, octaves=4, stretch=(1, 1, 1)):
    """Smooth noise in space, so nothing shows where the picture's sides meet."""
    r = np.random.default_rng(seed)
    out, k = 0, 1.0
    for o in range(octaves):
        g = r.random((32, 32, 32))
        q = p * np.array(stretch) * size * 2**o + r.random(3) * 32
        i = np.floor(q).astype(int)
        f = q - i
        f = f * f * (3 - 2 * f)
        s = 0
        for c in np.ndindex(2, 2, 2):
            w = np.prod([f[..., d] if c[d] else 1 - f[..., d] for d in range(3)], 0)
            s = s + w * g[tuple((i[..., d] + c[d]) % 32 for d in range(3))]
        out = out + s * k
        k /= 2
    return out / (2 - 2 ** (1 - octaves))


def save(name, a, quality):
    Image.fromarray((np.clip(a[::-1], 0, 1) * 255 + 0.5).astype('u1')).save(
        ART / f'{name}.webp', quality=quality, method=6
    )


def volleyball(w=1024, h=512):
    p, u, v = sphere(w, h)
    # The sides of a cube blown up to a ball: three strips on each, turned a quarter from side to side.
    a = np.abs(p)
    k = a.argmax(-1)
    m = np.take_along_axis(a, k[..., None], -1)[..., 0]
    s, t = np.choose(k, [p[..., 2], p[..., 0], p[..., 1]]), np.choose(k, [p[..., 1], p[..., 2], p[..., 0]])
    s, t = np.arctan(s / m) / (np.pi / 4), np.arctan(t / m) / (np.pi / 4)  # -1 .. 1, even on the ball
    strip = np.clip(np.floor((s + 1) * 1.5), 0, 2).astype(int)
    across = np.abs(((s + 1) * 1.5) % 1 - 0.5) * 2  # 1 at a seam between strips
    # Distance to the nearest seam in radians: between strips, and where two sides meet.
    d = np.minimum((1 - across) / 1.5 / 2 * (np.pi / 4), (1 - np.maximum(np.abs(s), np.abs(t))) * (np.pi / 4))
    white, blue, gold = (0.97, 0.965, 0.94), (0.05, 0.22, 0.72), (1.0, 0.74, 0.05)
    colors = np.array([[blue, white, blue], [gold, white, gold], [white, blue, white]])
    # Each pair of opposite sides has its own three colours.
    c = colors[k, strip]
    # Leather: fine dimples on a hexagonal grid, a little grain, a soft swell towards the seams.
    n = 46
    x, y = s * n / 2, t * n / 2 / 0.866
    row = np.floor(y)
    dx, dy = (x + row * 0.5) % 1 - 0.5, (y % 1 - 0.5) * 0.866
    dimple = np.exp(-(dx**2 + dy**2) / 0.05)
    grain = noise(p, 3, 26, 3) - 0.5
    shade = 1 - 0.11 * dimple + 0.06 * (dx + dy) * np.exp(-(dx**2 + dy**2) / 0.12) * 2 + 0.07 * grain
    swell = smooth(0, 0.11, d)
    shade = shade * (0.70 + 0.30 * swell)
    # Light falls from above even where the game's lamps do not show it.
    shade = shade * (0.93 + 0.07 * p[..., 1])
    seam = 1 - smooth(0.006, 0.014, d)
    out = c * shade[..., None] * (1 - seam[..., None]) + np.array([0.09, 0.10, 0.17]) * seam[..., None]
    save('ball', out, 84)


def coconut(w=512, h=256):
    p, u, v = sphere(w, h)
    # Fibres run from pole to pole and tangle a little.
    q = p + 0.10 * (noise(p, 1, 5, 2)[..., None] - 0.5)
    lon = np.arctan2(q[..., 2], q[..., 0])
    f = np.zeros((h, w))
    r = np.random.default_rng(5)
    for n, s in ((37, 1.0), (61, 0.8), (97, 0.7), (151, 0.6)):
        bend = 1.6 * noise(p, n, 3, 2)
        f += s * (0.5 + 0.5 * np.sin(lon * n + r.random() * 6 + bend * 7)) ** 2
    f /= 3.1
    patch = noise(p, 8, 3.2, 4)
    dark, mid, straw = np.array([0.15, 0.075, 0.03]), np.array([0.42, 0.25, 0.12]), np.array([0.78, 0.58, 0.34])
    t = np.clip(f * 0.8 + patch * 0.5 - 0.1, 0, 1)[..., None]
    c = np.where(t < 0.5, dark + (mid - dark) * t * 2, mid + (straw - mid) * (t * 2 - 1))
    # Three eyes, on two sides so that one set is always seen now and then.
    for z in (1, -1):
        for x, y in ((-0.24, 0.13), (0.24, 0.13), (0, -0.24)):
            e = np.array([x, y, z * np.sqrt(1 - x * x - y * y)])
            g = np.arccos(np.clip(p @ e, -1, 1)) + 0.02 * (patch - 0.5)
            hole = 1 - smooth(0.105, 0.135, g)
            rim = np.exp(-(((g - 0.16) / 0.03) ** 2))
            c = c * (1 - hole[..., None]) + np.array([0.07, 0.035, 0.015]) * hole[..., None]
            c = c + rim[..., None] * np.array([0.16, 0.11, 0.06])
    save('ball-coconut', c, 74)


def balloon(w=512, h=256):
    p, u, v = sphere(w, h)
    up = p[..., 1]
    # Rubber glows where light passes through its thin side; the knot end is darker.
    base = np.array([0.93, 0.08, 0.40]) * (0.80 + 0.28 * up)[..., None]
    base = base + np.array([0.16, 0.10, 0.14]) * np.clip(-up, 0, 1)[..., None] ** 2
    base = base * (1 - 0.35 * smooth(0.93, 1, -up))[..., None]
    lon = u * 2 * np.pi
    # Confetti printed in white and gold.
    r = np.random.default_rng(12)
    for i in range(46):
        y = 1 - 2 * (i + 0.5) / 46
        a = i * 2.39996 + r.uniform(-0.2, 0.2)
        e = np.array([np.sqrt(1 - y * y) * np.cos(a), y, np.sqrt(1 - y * y) * np.sin(a)])
        g = np.arccos(np.clip(p @ e, -1, 1))
        dot = (1 - smooth(0.062, 0.075, g))[..., None]
        base = base * (1 - dot * 0.92) + dot * 0.92 * np.array([(1, 1, 1), (1, 0.82, 0.25)][i % 3 == 0])
    # The hall's lamps mirrored in the skin: soft windows high on it, all the way round.
    for i in range(4):
        x = (((lon - i * np.pi / 2 + np.pi) % (2 * np.pi)) - np.pi) * np.sqrt(np.clip(1 - up**2, 0.01, 1))
        s = (1 - smooth(0.10, 0.16, np.abs(x))) * (1 - smooth(0.06, 0.12, np.abs(up - 0.66)))
        base = base + 0.5 * s[..., None]
    save('ball-balloon', base, 78)


def firework(w=512, h=256):
    p, u, v = sphere(w, h)
    lon, up = u * 2 * np.pi, p[..., 1]
    n = 12
    side = (lon / (2 * np.pi) * n) % n
    red, violet, gold = np.array([0.80, 0.05, 0.07]), np.array([0.22, 0.06, 0.48]), np.array([1.0, 0.72, 0.16])
    k = np.floor(side).astype(int)
    c = np.where((k % 2 == 0)[..., None], red, violet)
    e = np.abs(side % 1 - 0.5) * 2
    # Tissue paper pasted in strips: creases along them, darker where they overlap, a gold thread.
    crease = noise(p, 4, 9, 4, (1, 0.35, 1)) - 0.5
    crumple = np.abs(noise(p, 9, 6, 3) - 0.5) * 2
    shade = 1 + 0.75 * crease - 0.25 * (crumple < 0.06) - 0.25 * smooth(0.75, 1, e)
    c = c * shade[..., None]
    foil = (0.75 + 0.9 * np.abs(noise(p, 6, 16, 2) - 0.5) * 2)[..., None]
    thread = ((1 - smooth(0.02, 0.05, 1 - e)) * (np.abs(up) < 0.93))[..., None]
    c = c * (1 - thread) + thread * gold * foil
    # A gold belt with a row of stars, and gold caps.
    belt = (1 - smooth(0.155, 0.17, np.abs(up)))[..., None]
    c = c * (1 - belt) + belt * gold * foil
    lat = np.arcsin(up)
    m = 16
    x = ((lon / (2 * np.pi) * m) % 1 - 0.5) * 2 * np.pi / m
    r, a = np.hypot(x, lat), np.arctan2(lat, x) - np.pi / 2
    star = 0.112 * np.cos(np.pi / 5) / np.cos((a % (2 * np.pi / 5)) - np.pi / 5) * (0.62 + 0.38 * np.abs((a % (2 * np.pi / 5)) / (np.pi / 5) - 1))
    s = (1 - smooth(-0.004, 0.006, r - star))[..., None]
    c = c * (1 - s) + s * np.array([0.60, 0.03, 0.10])
    cap = smooth(0.915, 0.935, np.abs(up))[..., None]
    c = c * (1 - cap) + cap * gold * foil
    save('ball-firework', c, 78)


if __name__ == '__main__':
    volleyball()
    coconut()
    balloon()
    firework()
