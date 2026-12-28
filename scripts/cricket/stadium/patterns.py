"""Flat pictures used in the ray-traced stadium: the boards and the clay of the pitch, made from
numbers only (and the game's own font)."""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'scripts/skybound'))
from fields import blur, cells, fbm, mix, rgb, smooth  # noqa: E402

FONT = ROOT / 'apps/web/src/games/cricket/fonts/AnekTamil-ExpandedExtraBold-latin.woff2'


def board(path):
    """Four boards over each other, as lamps would show them: only MotionPlay's own name."""
    w, h = 1344, 260
    out = np.zeros((h * 4, w, 3))
    looks = [('#050d22', '#0c2a66', '#f4f8ff'), ('#031a17', '#0b5b49', '#f4fff9'), ('#07142e', '#0d2a5c', '#ffcf3a'), ('#1b0b2e', '#43208a', '#f8f4ff')]
    for k, (a, b, ink) in enumerate(looks):
        x = np.linspace(0, 1, w)[None, :, None]
        y = np.linspace(0, 1, h)[:, None, None]
        slant = smooth(0.35, 0.65, x + (y - 0.5) * 0.12)
        c = np.array(rgb(a)) * (1 - slant) + np.array(rgb(b)) * slant
        im = Image.new('L', (w, h), 0)
        d = ImageDraw.Draw(im)
        f = ImageFont.truetype(str(FONT), 168)
        d.text((w / 2, h / 2 + 4), 'MOTIONPLAY', 255, font=f, anchor='mm')
        t = np.asarray(im)[..., None] / 255
        out[k * h : (k + 1) * h] = c * (1 - t) + np.array(rgb(ink)) * t
        out[k * h : k * h + 6] *= 0.3
        out[(k + 1) * h - 6 : (k + 1) * h] *= 0.3
    # Picture rows run down, texture rows up.
    out = np.concatenate([out[k * h : (k + 1) * h] for k in (3, 2, 1, 0)])
    Image.fromarray((out * 255).astype('u1')).save(path)
    return path


def lounge(path):
    """Three rooms side by side behind the glass between the decks: ceiling lights, a back wall, and
    people as dark shapes in front of it."""
    w, h, rooms = 512, 256, 3
    r = np.random.default_rng(21)
    out = np.zeros((h, w * rooms, 3))
    for k, warm in enumerate(((1.0, 0.72, 0.42), (1.0, 0.82, 0.6), (0.62, 0.78, 1.0))):
        y = np.linspace(0, 1, h)[:, None]
        light = 0.75 - 0.55 * smooth(0.0, 0.9, y) + 0.9 * (np.abs(y - 0.09) < 0.025) * (np.abs(np.sin(np.linspace(0, 12.6, w))) > 0.35)
        im = Image.new('L', (w, h), 0)
        d = ImageDraw.Draw(im)
        for x in r.uniform(20, w - 20, 7):
            t = r.uniform(0.42, 0.55) * h
            d.ellipse([x - 13, t, x + 13, t + 32], fill=255)
            d.rounded_rectangle([x - 30, t + 34, x + 30, h + 30], 18, fill=255)
        shape = np.asarray(im.filter(ImageFilter.GaussianBlur(1.5))) / 255
        for x in (0, w // 2, w):  # window frames
            shape[:, max(0, x - 7) : x + 7] = 1
        out[:, k * w : (k + 1) * w] = (light * (1 - 0.93 * shape))[..., None] * np.array(warm)
    Image.fromarray((np.clip(out, 0, 1) * 255).astype('u1')).save(path)
    return path


def clay(folder, pitch, border=0.5, per=170):
    """The strip: rolled clay, dry and cracked, scuffed where bowlers land and batters stand."""
    x0, x1, z0, z1 = pitch
    W, H = x1 - x0 + 2 * border, z1 - z0 + 2 * border
    n = 4096  # the noise repeats after this many dots
    w, h = int(W * per), int(H * per)
    Z, X = np.mgrid[0:h, 0:w] / per
    X, Z = X + x0 - border, Z + z0 - border  # row 0 is the near end
    cut = lambda f: np.tile(f, (2, 1))[:h, :w]
    big, mid, fine = (cut(fbm(n, 1024, s, k, lo)) for s, k, lo in ((1, 2.4, 3), (2, 1.9, 10), (3, 1.2, 50)))
    long_ = cut(fbm(n, 1024, 4, 2.0, 4, 1e9, 6.0))  # brushed and rolled lengthwise
    # Cracks: hairlines in dry plates, wider in the good-length areas.
    u, v = X / 6.0, Z / 24.0
    wob = 0.004 * mid
    e1, c1, _, _ = cells((u + wob) % 1, (v + wob / 4) % 1, 17, 68, 5)
    e2, _, _, _ = cells((u + wob * 1.5) % 1, (v + wob / 3) % 1, 41, 164, 6)
    dry = smooth(-0.6, 1.3, big + 0.4 * mid)
    crack = 0.55 * (1 - smooth(0.003, 0.018, e1)) * smooth(0.45, 1.0, dry)
    crack = np.maximum(crack, 0.3 * (1 - smooth(0.0, 0.03, e2)) * smooth(0.55, 1.0, dry))
    plates = np.random.default_rng(3).random(17 * 68)[c1] - 0.5
    # Worn places: (x, z, across, along, how much).
    worn = np.zeros((h, w))
    r = np.random.default_rng(9)
    for x, z, sx, sz, k in [
        (-0.55, 0.35, 0.55, 0.5, 1.0), (0.45, 0.45, 0.5, 0.45, 0.55), (-0.5, 11.75, 0.4, 0.8, 1.0), (0.75, 11.6, 0.4, 0.9, 1.1),
        (0.7, 10.2, 0.35, 0.8, 0.7), (-0.6, 13.2, 0.4, 0.6, 0.5), (0.1, 5.2, 0.7, 1.6, 0.4), (0.2, 7.4, 0.6, 1.2, 0.3), (-0.4, -1.4, 0.5, 0.5, 0.3),
    ]:
        worn = np.maximum(worn, k * np.exp(-(((X - x) / sx) ** 2 + ((Z - z) / sz) ** 2) * 0.9))
    worn = np.clip(worn * (0.8 + 0.35 * mid + 0.2 * fine), 0, 1.2)
    scuffs = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(scuffs)
    for _ in range(330):
        c = [(-0.55, 0.35), (0.45, 0.4), (-0.5, 11.75), (0.75, 11.4), (0.7, 10.2)][r.integers(5)]
        x, z = c[0] + r.normal(0, 0.28), c[1] + r.normal(0, 0.42)
        a, l = r.normal(0, 0.5), r.uniform(0.05, 0.24)
        p, q = ((x - x0 + border) * per, (z - z0 + border) * per), (l * per * np.sin(a), l * per * np.cos(a))
        d.line([p[0], p[1], p[0] + q[0], p[1] + q[1]], fill=int(r.uniform(90, 230)), width=int(r.uniform(2, 9)))
    scuffs = np.asarray(scuffs.filter(ImageFilter.GaussianBlur(1.6))) / 255
    # Marks of the ball.
    for _ in range(46):
        x, z = r.normal(0.1, 0.5), r.normal(5.2, 1.6)
        worn = np.maximum(worn, 0.5 * np.exp(-(((X - x) / 0.05) ** 2 + ((Z - z) / 0.09) ** 2)))
    # Chalk, thinner where feet have been.
    line = np.zeros((h, w))

    def rect(x, z, lx, lz, k=1.0):
        q = np.maximum(np.abs(X - x) - lx / 2, np.abs(Z - z) - lz / 2) + 0.006 * mid
        np.maximum(line, k * (1 - smooth(-0.012, 0.012, q)), out=line)

    for z, s in ((0.62, -1), (11.7, 1)):
        rect(0, z, 3.7, 0.09)
        rect(0, z + s * 1.5, 2.7, 0.07)
        for x in (-1.35, 1.35):
            rect(x, z + s * 1.35, 0.075, 2.7)
    line *= np.clip(1.05 - 0.75 * np.clip(worn, 0, 1) * smooth(-0.8, 1.2, mid + fine * 0.6) - 0.22 * smooth(0.6, 1.9, fine), 0, 1)
    c = mix(rgb('#91815f'), rgb('#77684a'), smooth(-1.2, 1.4, big))
    c = mix(c, rgb('#a29270'), 0.6 * smooth(0.2, 1.8, long_))
    c = c * (1 + 0.05 * plates + 0.035 * fine + 0.05 * mid)[..., None]
    # A little live grass is left in it.
    c = mix(c, rgb('#7b7c4c'), 0.32 * smooth(0.3, 1.8, mid - 0.5 * big) * (1 - np.clip(worn, 0, 1)))
    c = mix(c, rgb('#7a6243'), 0.7 * np.clip(worn, 0, 1))
    c = mix(c, rgb('#c4b48f'), 0.55 * scuffs)
    c = c * (1 - 0.6 * crack)[..., None]
    c = mix(c, rgb('#eeece4'), 0.95 * line)
    high = 0.5 + 0.10 * mid + 0.03 * fine + 0.05 * long_ - 0.45 * crack - 0.12 * worn * (1 + 0.5 * mid) + 0.12 * scuffs + 0.03 * line
    a, b = folder / 'clay.png', folder / 'clay-high.png'
    up = lambda q: (np.clip(q, 0, 1) * 255 + 0.5).astype('u1')[::-1]
    Image.fromarray(up(c)).save(a)
    Image.fromarray(up(high)).save(b)
    return a, None, b
