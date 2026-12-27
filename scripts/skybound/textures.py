"""Skybound's repeating textures: cracked rock, moss, bark, wood grain and water. All made here,
from numbers only. Run: python scripts/skybound/textures.py (needs numpy and Pillow)."""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from fields import blur, cavity, cells, fbm, grid, mix, relief, rgb, smooth

ART = Path(__file__).resolve().parents[2] / 'apps/web/src/games/skybound/art'


def save(name, image, quality=86):
    a = (np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)
    Image.fromarray(a).save(ART / name, quality=quality, method=6)
    print(name, a.shape, (ART / name).stat().st_size // 1024, 'KB')


def rock(n=1024):
    """Broken layers: big blocks with tilted faces, split again by finer cracks. 5 m across."""
    u, v = grid(n, n)
    wx, wy = fbm(n, n, 3, 2.6, 2) * 0.012, fbm(n, n, 4, 2.6, 2) * 0.012
    fx, fy = fbm(n, n, 5, 1.6, 12) * 0.0022, fbm(n, n, 6, 1.6, 12) * 0.0022
    h = np.zeros((n, n))
    crack = np.zeros((n, n))
    for nx, ny, seed, deep, tilt, width in [
        (4, 7, 11, 1.0, 0.75, 0.05),
        (9, 17, 12, 0.42, 0.5, 0.05),
        (23, 40, 13, 0.13, 0.26, 0.06),
    ]:
        e, c, ox, oy = cells((u + wx + fx) % 1, (v + wy + fy) % 1, nx, ny, seed)
        rng = np.random.default_rng(seed + 50)
        lift, tx, ty = (rng.random(nx * ny)[c] - 0.5 for _ in range(3))
        h += deep * (0.75 * lift + tilt * (tx * ox + (ty - 0.25) * oy))
        # Not every seam opens: some cracks are hairlines.
        open_ = smooth(-0.6, 1.0, fbm(n, n, seed + 90, 2.2, 3))
        line = (1 - smooth(0, width, e)) * open_
        crack = np.maximum(crack, line * deep**0.45)
        h -= line * deep * 0.55
    h += 0.05 * fbm(n, n, 21, 2.2, 8) + 0.007 * fbm(n, n, 22, 1.2, 40)
    shade, _ = relief(h, 17)
    ao = cavity(h, (3, 9, 26), 1.15)
    tone = fbm(n, n, 31, 2.4, 1.5)
    warm = fbm(n, n, 32, 2.2, 2)
    c = mix(rgb('#8d8478'), rgb('#6d6a66'), smooth(-1, 1, tone))
    c = mix(c, rgb('#a08663'), 0.55 * smooth(0.1, 1.8, warm))
    # Water marks run down the face, pale lichen sits on what sticks out.
    streak = fbm(n, n, 33, 2.0, 3, 1e9, 0.22)
    c = c * (1 - 0.32 * smooth(0.5, 1.9, streak))[..., None]
    lichen = smooth(0.95, 1.6, fbm(n, n, 34, 1.5, 9)) * smooth(-0.1, 0.35, h)
    c = mix(c, rgb('#b9b79c'), 0.5 * lichen)
    grit = 1 + 0.05 * fbm(n, n, 35, 0.9, 40)
    light = (0.30 + 0.70 * shade) * (0.32 + 0.68 * ao) * (1 - 0.72 * crack) * grit
    c = c * light[..., None]
    # Mean brightness near 0.5, so the light worked out for the mesh sets the level.
    c *= 0.50 / c.mean()
    save('rock.webp', c, 84)
    return h


def moss(n=1024):
    """Moss cushions, clover and short grass with bare earth showing through. 4 m across."""
    u, v = grid(n, n)
    wx, wy = fbm(n, n, 41, 2, 4) * 0.006, fbm(n, n, 42, 2, 4) * 0.006
    h = 0.35 * fbm(n, n, 43, 2.4, 3)
    tint = np.zeros((n, n))
    for k, seed, a in [(26, 44, 0.5), (60, 45, 0.3), (120, 46, 0.2)]:
        e, c, ox, oy = cells((u + wx) % 1, (v + wy) % 1, k, k, seed)
        r = np.random.default_rng(seed)
        size = 0.6 + 0.4 * r.random(k * k)[c]
        h += a * np.clip(1 - 1.6 * (ox * ox + oy * oy) / size, 0, None) * size
        tint += (r.random(k * k)[c] - 0.5) * a
    # Blades: fine noise drawn out in a few directions.
    blades = np.zeros((n, n))
    for i, seed in enumerate((51, 52, 53)):
        s = fbm(n, n, seed, 1.3, 30, 1e9, [0.25, 1.0, 3.6][i])
        blades = np.maximum(blades, s * 0.5)
    h += 0.05 * blades
    shade, _ = relief(h, 7)
    ao = cavity(h, (2, 6, 18), 1.1)
    c = mix(rgb('#4c5f2a'), rgb('#74873c'), smooth(-0.35, 0.4, tint + 0.25 * fbm(n, n, 47, 2, 2)))
    c = mix(c, rgb('#969552'), 0.45 * smooth(0.7, 1.9, fbm(n, n, 48, 1.4, 6)))
    earth = smooth(1.0, 1.7, fbm(n, n, 49, 1.9, 4))
    c = mix(c, rgb('#6b5a40'), 0.8 * earth)
    light = (0.35 + 0.65 * shade) * (0.25 + 0.75 * ao) * (1 + 0.10 * blades * (1 - earth))
    c = c * light[..., None]
    c *= 0.44 / c.mean()
    save('moss.webp', c, 80)


def bark(w=512, h_=1024):
    """Ridges that join and part, with moss on one side. Goes 1 round the trunk, 2 up."""
    u, v = grid(h_, w)
    wx = fbm(h_, w, 61, 2.6, 2, 1e9, 0.8) * 0.028 + fbm(h_, w, 62, 1.8, 8) * 0.006
    # Long plates: each ridge weaves, and neighbours grow together here and there.
    ridge = np.abs(np.sin(np.pi * (11 * (u + wx) + 0.45 * fbm(h_, w, 64, 2.4, 2, 1e9, 0.5))))
    e, _, _, _ = cells((u + wx) % 1, (v + 0.02 * fbm(h_, w, 63, 2.4, 2)) % 1, 11, 9, 65)
    h = 1.1 * smooth(0.0, 0.75, ridge) * (0.45 + 0.55 * smooth(0, 0.16, e))
    h += 0.13 * fbm(h_, w, 67, 1.7, 12, 1e9, 0.3) + 0.02 * fbm(h_, w, 68, 1.0, 60)
    shade, _ = relief(h, 6, (0.55, 0.35, 0.8))
    ao = cavity(h, (3, 8, 20), 1.5)
    col = mix(rgb('#7d6750'), rgb('#9b8a74'), smooth(-1, 1.4, fbm(h_, w, 69, 2, 2)))
    green = smooth(0.4, 1.6, fbm(h_, w, 70, 1.8, 2) + 0.8 * np.cos(2 * np.pi * u))
    col = mix(col, rgb('#6c7a3a'), 0.65 * green)
    c = col * ((0.35 + 0.65 * shade) * (0.3 + 0.7 * ao))[..., None]
    c *= 0.42 / c.mean()
    save('bark.webp', c, 80)


def wood(n=1024, boards=8):
    """Weathered boards side by side: rings and knots cut lengthwise. Grain runs along u; the
    whole picture is 4 m long and `boards` boards of 0.3 m high."""
    u, v = grid(n, n)
    row = np.floor(v * boards).astype(int)
    y = v * boards - row
    r = np.random.default_rng(71)
    out = np.zeros((n, n, 3))
    h = np.zeros((n, n))
    fine = fbm(n, n, 72, 0.9, 30, 1e9, 14)
    mid = fbm(n, n, 73, 1.6, 8, 1e9, 9)
    for b in range(boards):
        m = row == b
        # A board is a flat cut through a slightly bent log, so its rings make long arches.
        uu = (u + r.random()) % 1
        core = 0.5 + 0.9 * (r.random() - 0.5) + 0.06 * np.sin(2 * np.pi * (uu + r.random()))
        depth = 0.10 + 0.22 * r.random()
        bend = 0.09 * np.sin(2 * np.pi * uu) + 0.05 * np.sin(4 * np.pi * uu + 6 * r.random())
        dist = np.hypot((y - core) * 0.30, depth * 0.30 + bend * 0.22)
        for _ in range(r.integers(1, 3)):
            ku, ky, ks = r.random(), 0.2 + 0.6 * r.random(), 0.018 + 0.014 * r.random()
            du = (uu - ku + 0.5) % 1 - 0.5
            d = np.hypot(du * 4 * 0.55, (y - ky) * 0.3)
            dist = dist + 0.05 * np.exp(-((d / (ks * 2.6)) ** 2))
            knot = np.exp(-((d / ks) ** 4))
            h -= np.where(m, 0.25 * knot, 0)
            out[..., 2] = np.where(m, np.maximum(out[..., 2], knot), out[..., 2])
        ring = dist * 150 + 0.35 * mid
        saw = ring - np.floor(ring)
        late = smooth(0.55, 0.95, saw) * (1 - smooth(0.96, 1.0, saw))
        out[..., 0] = np.where(m, late, out[..., 0])
        out[..., 1] = np.where(m, r.random(), out[..., 1])
    late, tone, knot = out[..., 0], out[..., 1], out[..., 2]
    split = smooth(1.5, 2.3, fbm(n, n, 74, 1.1, 10, 1e9, 22))
    h += 0.35 * late + 0.10 * fine - 0.9 * split
    edge = smooth(0, 0.045, np.minimum(y, 1 - y))
    shade, _ = relief(h, 1.5, (0.1, 0.6, 0.9))
    c = mix(rgb('#a28b70'), rgb('#8c8175'), smooth(0.2, 0.9, tone))
    c = mix(c, rgb('#77604a'), 0.55 * late)
    c = mix(c, rgb('#4a3626'), 0.85 * knot)
    c = mix(c, rgb('#b8aa95'), 0.35 * smooth(0.3, 1.8, mid))
    c = mix(c, rgb('#6d7040'), 0.35 * smooth(1.0, 2.0, fbm(n, n, 75, 1.8, 3)) * (1 - edge * 0.6))
    c = c * (shade * (0.88 + 0.24 * tone) * (1 - 0.7 * split) * (1 + 0.05 * fine))[..., None]
    c = c * (0.45 + 0.55 * edge)[..., None]
    c *= 0.52 / c.mean()
    save('wood.webp', c, 84)


def water(n=512):
    """Ripples as slopes (red right, green up) and foam in blue. For the pools, falls and river."""
    u, v = grid(n, n)
    h = fbm(n, n, 81, 3.2, 3, 30) + 0.10 * fbm(n, n, 82, 3.0, 10, 60)
    dx = np.roll(h, -1, 1) - np.roll(h, 1, 1)
    dy = np.roll(h, 1, 0) - np.roll(h, -1, 0)
    k = 0.5 / 3.2 / dx.std()
    e, _, _, _ = cells((u + 0.012 * fbm(n, n, 83, 2, 4)) % 1, (v + 0.012 * fbm(n, n, 84, 2, 4)) % 1, 11, 11, 85)
    e2, _, _, _ = cells((u + 0.01 * fbm(n, n, 86, 2, 6)) % 1, v, 27, 27, 87)
    lace = np.maximum(1 - smooth(0.0, 0.16, e), 0.8 * (1 - smooth(0.0, 0.2, e2)))
    foam = np.clip(lace * smooth(-1.2, 1.0, fbm(n, n, 88, 1.8, 3)) + 0.05 * fbm(n, n, 89, 1.5, 30), 0, 1)
    save('water.webp', np.stack([0.5 + dx * k, 0.5 + dy * k, foam], -1), 88)


def fall(w=512, h_=1024):
    """Falling water: threads that split and join, thin at both sides (alpha)."""
    u, v = grid(h_, w)
    a = fbm(h_, w, 91, 1.9, 4, 1e9, 0.09) + 0.45 * fbm(h_, w, 92, 1.5, 14, 1e9, 0.06)
    veil = fbm(h_, w, 93, 2.0, 2, 1e9, 0.35)
    white = smooth(-1.2, 1.9, a + 0.5 * veil)
    deep = mix(rgb('#5f8790'), rgb('#f4fafa'), white)
    drop = 1 + 0.10 * fbm(h_, w, 94, 1.2, 40, 1e9, 0.3)
    alpha = np.clip(0.50 + 0.55 * white + 0.10 * a, 0, 1)
    save('fall.webp', np.concatenate([deep * drop[..., None], alpha[..., None]], -1), 82)


if __name__ == '__main__':
    todo = sys.argv[1:] or ['rock', 'moss', 'bark', 'wood', 'water', 'fall']
    for name in todo:
        globals()[name]()
