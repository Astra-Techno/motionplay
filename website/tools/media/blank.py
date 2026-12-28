"""Copies of the games' pictures without the working name on boards, banners and shirts, for filming
only: the shipped games are not changed. film.mjs hands these copies to the browser instead.

Run: python website/tools/media/blank.py /tmp/mp-blank   (needs pillow, numpy, scipy)"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, percentile_filter

GAMES = Path(__file__).resolve().parents[3] / 'apps/web/src/games'
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/mp-blank')


def dark(a, box, wide=81):
    """Lettering lighter than its board: every dot takes the board's own dark colour round it."""
    x0, y0, x1, y1 = box
    p = a[y0:y1, x0:x1].astype(float)
    q = np.stack([percentile_filter(p[..., i], 8, size=(3, wide), mode='nearest') for i in range(3)], -1)
    a[y0:y1, x0:x1, :3] = gaussian_filter(q, (0.4, 9, 0))


def across(a, box, rim=4):
    """Fills from the left edge to the right one, line by line, with the grain of the cloth."""
    x0, y0, x1, y1 = box
    left = a[y0:y1, x0 - rim : x0, :3].astype(float).mean(1)
    right = a[y0:y1, x1 : x1 + rim, :3].astype(float).mean(1)
    left, right = gaussian_filter(left, (2, 0)), gaussian_filter(right, (2, 0))
    t = np.linspace(0, 1, x1 - x0)[None, :, None]
    grain = np.random.default_rng(3).normal(0, 1.5, (y1 - y0, x1 - x0, 1))
    a[y0:y1, x0:x1, :3] = np.clip(left[:, None] * (1 - t) + right[:, None] * t + grain, 0, 255)


# Boxes as shares of the picture's width and height, so that the small copies work as well.
WORK = {
    'cricket/art/stands': [
        (dark, (0, 0.3795, 1, 0.4030)),
        (dark, (0, 0.6010, 1, 0.6125)),
        (dark, (0, 0.7980, 1, 0.8105)),
        (dark, (0, 0.9940, 1, 1)),
    ],
    'wall-volley/art/hall/walls': [
        (dark, (0.004, 0.640, 0.104, 0.694)),
        (dark, (0.220, 0.640, 0.330, 0.694)),
        (across, (0.794, 0.540, 0.848, 0.975)),
        (across, (0.896, 0.540, 0.950, 0.975)),
    ],
    'cricket/art/batter': [
        (across, (0.080, 0.072, 0.178, 0.098)),
        (across, (0.386, 0.143, 0.472, 0.164)),
        (across, (0.570, 0.342, 0.710, 0.380)),
    ],
    'cricket/art/gear': [(across, (0.328, 0.172, 0.451, 0.629))],
    'cricket/art/team': [
        (across, (0.082, 0.072, 0.176, 0.096)),
        (across, (0.386, 0.146, 0.472, 0.166)),
    ],
}

for name, jobs in WORK.items():
    for end in ('', '-small'):
        src = GAMES / f'{name}{end}.webp'
        if not src.exists():
            continue
        im = Image.open(src)
        a = np.array(im)
        h, w = a.shape[:2]
        for how, (x0, y0, x1, y1) in jobs:
            how(a, (round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h)))
        to = OUT / f'{name}{end}.webp'
        to.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(a).save(to, quality=95, exact=True)
        print(to)
