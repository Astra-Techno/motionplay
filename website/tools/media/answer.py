"""One film out of two: what the camera sees, with the points the tracker found, and beside it the game's answer
at the same moment.

    python answer.py <folder from overlay.py> <folder of the game's film> <first picture there> <folder for the result>"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

A, G, FIRST, OUT = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4])
OUT.mkdir(parents=True, exist_ok=True)
W, H = 1920, 960
SEEN = (56, 60, 616, 840)  # x, y, width, height of the camera's picture
GAME = (728, 172, 1136, 639)  # the game's, sixteen to nine
SKY = np.array([56, 189, 248]) / 255


def plate(x, y, w, h, r=14, s=4):
    m = Image.new('L', (W * s, H * s), 0)
    ImageDraw.Draw(m).rounded_rectangle([x * s, y * s, (x + w) * s, (y + h) * s], r * s, fill=255)
    return np.asarray(m.resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255


def soft(m, k):
    return np.asarray(Image.fromarray((m[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(k))).astype(np.float32)[..., None] / 255


seen, game = plate(*SEEN), plate(*GAME)
edge = plate(SEEN[0] - 1.5, SEEN[1] - 1.5, SEEN[2] + 3, SEEN[3] + 3, 15.5) - seen
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
ground = np.array([7, 11, 20]) / 255 + np.exp(-(((x - 1290) / 760) ** 2) - ((y - 500) / 460) ** 2)[..., None] * np.array([10, 26, 58]) / 255
halo = soft(game, 46)
files = sorted(p for p in A.iterdir() if p.stem.isdigit())
played = sorted(p for p in G.iterdir() if p.stem.isdigit())
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB')
    k = im.height * SEEN[2] / SEEN[3]
    cx = im.width * 0.5
    a = np.asarray(im.resize((SEEN[2], SEEN[3]), Image.LANCZOS, (cx - k / 2, 0, cx + k / 2, im.height))).astype(np.float32) / 255
    g = np.asarray(Image.open(played[FIRST + i]).convert('RGB').resize((GAME[2], GAME[3]), Image.LANCZOS)).astype(np.float32) / 255
    v = np.zeros((H, W, 3), np.float32) + ground
    v += halo * g.mean((0, 1)) * 0.42
    for p, m, q in ((a, seen, SEEN), (g, game, GAME)):
        full = np.zeros_like(v)
        full[q[1] : q[1] + q[3], q[0] : q[0] + q[2]] = p
        v = v * (1 - m) + full * m
    v = v * (1 - edge * 0.55) + SKY * edge * 0.55
    v += np.random.default_rng(i).normal(0, 0.003, (H, W, 1))
    Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype('u1')).save(OUT / f.name, compress_level=1)
print(len(files), 'pictures')
