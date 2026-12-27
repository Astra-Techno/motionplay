"""Wall Volley's hall: the painted surfaces, computed with numpy. Maple strips, court paint, cloth."""

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from pathlib import Path

ART = Path(__file__).resolve().parents[2] / 'apps/web/src/games/wall-volley/art'
FONT = str(ART / 'fonts/LilitaOne-Regular.ttf')


def blur(a, r, wrap=True):
    """Gaussian blur; `r` may differ up and across."""
    ry, rx = (r, r) if np.isscalar(r) else r
    f = np.fft.rfft2(a)
    h, w = a.shape
    ky = np.fft.fftfreq(h)[:, None]
    kx = np.fft.rfftfreq(w)[None]
    return np.fft.irfft2(f * np.exp(-2 * np.pi**2 * ((ky * ry) ** 2 + (kx * rx) ** 2)), (h, w))


def noise(h, w, r, seed):
    a = blur(np.random.default_rng(seed).normal(size=(h, w)), r)
    return a / (a.std() + 1e-9)


def maple(n=1024, strips=30, tile=2.5, seed=5):
    """Colour (linear) and height of a square of maple strips running upwards; it repeats."""
    rng = np.random.default_rng(seed)
    x = np.arange(n)
    y = np.arange(n)[:, None]
    k = x * strips // n
    fx = (x * strips / n) % 1
    col = np.zeros((n, n, 3), np.float32)
    height = np.zeros((n, n), np.float32)
    fine = noise(n, n, (26, 0.7), seed + 1)  # pores along the strip
    wave = noise(n, n, (60, 3.0), seed + 2)
    broad = noise(n, n, (90, 9.0), seed + 3)
    shade = np.zeros((n, n))
    warm = np.zeros((n, n))
    gap = np.zeros((n, n))
    ring = np.zeros((n, n))
    for s in range(strips):
        cols = np.nonzero(k == s)[0]
        # one or two boards along the square, each with its own colour
        cuts = np.sort(rng.integers(0, n, 2 if rng.random() < 0.7 else 3))
        ids = np.searchsorted(cuts, np.arange(n), side='right') % len(cuts)
        tone = rng.normal(0, 1, len(cuts))
        hue = rng.normal(0, 1, len(cuts))
        shift = rng.integers(0, n, len(cuts))
        shade[:, cols] = tone[ids][:, None]
        warm[:, cols] = hue[ids][:, None]
        # each board shows another part of a tree
        ring[:, cols] = np.stack([wave[np.arange(n), (cols[0] + shift[ids] + i) % n] for i in range(len(cols))], 1)
        for c in cuts:
            d = np.abs((np.arange(n) - c + n // 2) % n - n // 2)
            gap[d < 1, cols[0] : cols[-1] + 1] = 0.8
    edge = np.minimum(fx, 1 - fx)
    gap = np.maximum(gap, np.clip(1 - edge * 34 / 1.2, 0, 1)[None] * 0.75)
    figure = np.sin(ring * 5 + broad * 2)
    base = np.array([0.60, 0.385, 0.20])
    l = 1 + 0.15 * shade + 0.07 * figure + 0.06 * fine + 0.04 * broad
    col = base * l[..., None]
    col *= 1 + warm[..., None] * np.array([0.012, -0.012, -0.05])
    # now and then a darker heart of the wood
    dark = np.clip(noise(n, n, (70, 1.6), seed + 9) - 2.1, 0, 1)[..., None]
    col *= 1 - dark * [0.25, 0.32, 0.4]
    col *= 1 - gap[..., None] * [0.45, 0.55, 0.62]
    height = -gap + 0.1 * shade
    return np.clip(col, 0.01, 1), height


def paint(wood, height, colour=(0.022, 0.105, 0.40)):
    """Court paint over the same strips: the gaps and a little of the grain still show."""
    n = len(wood)
    l = wood.mean(-1)
    l = l / l.mean()
    scuff = np.clip(noise(n, n, 40, 77) * 0.5 + 0.2, 0, 1) * np.clip(noise(n, n, (1.2, 5), 78) - 1.6, 0, 1)
    out = np.array(colour) * (0.8 + 0.2 * l**1.2)[..., None]
    out *= 1 + 0.05 * noise(n, n, 60, 79)[..., None]
    out += scuff[..., None] * 0.05
    return np.clip(out, 0.002, 1)


def words(text, size, w, h, colour, back, turn=False):
    im = Image.new('RGB', (h, w) if turn else (w, h), tuple(back))
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, size)
    b = d.textbbox((0, 0), text, font=f)
    d.text(((im.width - b[2] - b[0]) / 2, (im.height - b[3] - b[1]) / 2), text, font=f, fill=tuple(colour))
    return im.rotate(-90, expand=True) if turn else im


def banner(colour, w=240, h=1280):
    im = words('MOTIONPLAY', 168, w, h, (238, 240, 245), colour, True)
    d = ImageDraw.Draw(im)
    for x in (12, w - 19):
        d.rectangle((x, 0, x + 7, h), fill=(238, 240, 245))
    return im


def sign(w=1024, h=192):
    return words('WALL VOLLEY', 128, w, h, (255, 214, 40), (4, 5, 9))


def board(w=2048, h=112):
    """The strip along the stands."""
    im = Image.new('RGB', (w, h), (10, 13, 30))
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, 66)
    for i in range(4):
        c = (255, 106, 19) if i % 2 else (235, 240, 250)
        d.text((w * (i + 0.5) / 4, h / 2 + 2), 'MOTIONPLAY' if i % 2 == 0 else 'WALL VOLLEY', font=f, fill=c, anchor='mm')
    return im
