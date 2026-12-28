"""Draws what the tracker found over a rendered film: the real points and lines of the games' own
model, a little smoothed as the games do, with short trails behind the hands.

    python overlay.py <folder with 0000.png ... and pose.json> <folder for the result>"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter1d

A, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
LINES = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24), (23, 25), (25, 27), (24, 26), (26, 28), (27, 31), (28, 32)]
DOTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]
SKY, WHITE = (56, 189, 248), (240, 249, 255)

d = json.loads((A / 'pose.json').read_text())['frames']
P = np.array([np.array(f['p'][0]).reshape(33, 4) if f['p'] else np.full((33, 4), np.nan) for f in d])
for j in range(33):  # a picture without a body takes its place from its neighbours
    for c in range(4):
        v = P[:, j, c]
        ok = ~np.isnan(v)
        P[:, j, c] = np.interp(np.arange(len(v)), np.nonzero(ok)[0], v[ok])
xy = gaussian_filter1d(P[..., :2], 1.1, axis=0, mode='nearest')
S = 2
files = sorted(A.glob('[0-9][0-9][0-9][0-9].png'))
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB')
    w, h = im.size
    big = (w * S, h * S)
    q = xy[i] * [w * S, h * S]
    neck = (q[11] + q[12]) / 2
    line = Image.new('L', big, 0)
    n = ImageDraw.Draw(line)
    for a, b in LINES:
        n.line([tuple(q[a]), tuple(q[b])], fill=235, width=round(3.0 * S))
    n.line([tuple(q[0]), tuple(neck)], fill=235, width=round(3.0 * S))
    trail = Image.new('L', big, 0)
    t = ImageDraw.Draw(trail)
    for j in (15, 16):
        for k in range(1, 12):
            if i - k < 0:
                break
            a, b = xy[i - k + 1, j] * [w * S, h * S], xy[i - k, j] * [w * S, h * S]
            t.line([tuple(a), tuple(b)], fill=int(150 * (1 - k / 12)), width=max(1, round(3.6 * S * (1 - k / 13))))
    ring, core = Image.new('L', big, 0), Image.new('L', big, 0)
    r, c = ImageDraw.Draw(ring), ImageDraw.Draw(core)
    for j in DOTS:
        x, y = q[j]
        k = (7.0 if j in (0, 15, 16, 27, 28) else 5.6) * S
        r.ellipse([x - k, y - k, x + k, y + k], fill=255)
        k *= 0.52
        c.ellipse([x - k, y - k, x + k, y + k], fill=255)
    small = lambda m: np.asarray(m.resize((w, h), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    glow = np.asarray(Image.fromarray((small(line)[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(9))).astype(np.float32)[..., None] / 255
    a = np.asarray(im).astype(np.float32) / 255 * 0.86  # the person steps back a little
    sky, white = np.array(SKY) / 255, np.array(WHITE) / 255
    a = a + glow * sky * 0.55
    for m, col, k in ((small(trail), sky, 0.9), (small(line), sky, 0.92), (small(ring), sky, 1), (small(core), white, 1)):
        a = a * (1 - m * k) + col * m * k
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')).save(OUT / f.name, compress_level=1)
print(len(files), 'pictures')
