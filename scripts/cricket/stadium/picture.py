"""Makes the game's pictures of the ray-traced light: exposure, the shine and haze round the lamps, a
film curve, and all four crowds in one file. Run after scene.py:
python scripts/cricket/stadium/picture.py WORK [folder for a look at the parts]"""

import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from layout import BAND, CROWD, HALF_ANGLE, ground_angle  # noqa: E402

ART = Path(__file__).resolve().parents[3] / 'apps/web/src/games/cricket/art'
STANDS = 0.48  # exposure of everything but the lamps
LAMPS = 3.2
FIELD = np.array([0.43, 0.43, 0.46])


def load(path):
    im = bpy.data.images.load(str(path))
    w, h = im.size
    a = np.empty(w * h * im.channels, np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(h, w, im.channels)[::-1, :, :3].astype(np.float64)


def spread(a, r):
    """Soft blur, any radius, in light (done small, so it is quick)."""
    k = max(1, int(r / 4))
    h, w = a.shape[:2]
    s = a[: h // k * k, : w // k * k].reshape(h // k, k, w // k, k, 3).mean((1, 3))
    s = np.pad(s, ((s.shape[0],) * 2, (s.shape[1],) * 2, (0, 0)), 'edge')
    f = [np.exp(-2 * (np.pi * r / k * np.fft.fftfreq(n)) ** 2) for n in s.shape[:2]]
    s = np.fft.ifft2(np.fft.fft2(s, axes=(0, 1)) * f[0][:, None, None] * f[1][:, None], axes=(0, 1)).real
    s = s[s.shape[0] // 3 : -(s.shape[0] // 3), s.shape[1] // 3 : -(s.shape[1] // 3)].astype(np.float32)
    return np.stack([np.asarray(Image.fromarray(s[..., i]).resize((w, h), Image.BICUBIC)) for i in range(3)], -1)


def film(c):
    """Light to picture: soft shoulder, a little contrast, colours that fade only near white."""
    a, b, d, e, f = 2.51, 0.03, 2.43, 0.59, 0.14
    c = np.clip(c, 0, None) * 0.72
    y = c @ [0.2126, 0.7152, 0.0722]
    curve = lambda x: np.clip(x * (a * x + b) / (x * (d * x + e) + f), 0, 1)
    each = curve(c)
    whole = c * (curve(y) / np.maximum(y, 1e-6))[..., None]
    m = np.clip(whole.max(-1, keepdims=True) - 0.85, 0, 1)
    out = whole * (1 - m) + each * m
    out = 0.35 * each + 0.65 * np.clip(out, 0, 1)
    return np.where(out <= 0.0031308, out * 12.92, 1.055 * np.clip(out, 0, 1) ** (1 / 2.4) - 0.055)


def stands(c):
    per = c.shape[1] / np.degrees(2 * HALF_ANGLE)
    # Shine of the lamps in the damp air.
    bright = np.clip(c - 6, 0, 60)
    lamp = c.max(-1, keepdims=True) > 6
    c = np.where(lamp, np.minimum(c, 160) / 160 * LAMPS, c * STANDS)
    for r, k in ((0.12, 0.012), (0.5, 0.022), (2.0, 0.035), (6.5, 0.06)):
        c = c + spread(bright, r * per) * k * [0.92, 0.97, 1.1]
    # Haze over the far side, thickest just over the roof.
    y = np.linspace(BAND[1], BAND[0], c.shape[0])[:, None, None]
    haze = 0.020 * np.exp(-(((y - 9) / 9) ** 2)) + 0.007
    return c * 0.985 + haze * np.array([0.62, 0.85, 1.35])


def rows(y, height):
    """Picture rows of an angle above the horizon."""
    return (BAND[1] - y) / (BAND[1] - BAND[0]) * height


def sheet(work):
    """All of the stands sitting on top, then the crowd's strip as B, cheering A and cheering B."""
    four = [film(stands(load(work / f'{w}.exr'))) for w in ('sit-a', 'sit-b', 'up-a', 'up-b')]
    h = four[0].shape[0]
    a, b = round(rows(CROWD[1], h)), round(rows(CROWD[0], h))
    return np.concatenate([four[0]] + [f[a:b] for f in four[1:]]), h, b - a


def ground(work):
    """The rows close to the horizon keep more dots, because the far grass is seen so flat."""
    c = film(load(work / 'ground.exr') * FIELD)
    h, w = c.shape[:2]
    n = w // 3
    want = (ground_angle((np.arange(n) + 0.5) / n) - 2) / 59 * h - 0.5
    size = np.gradient(want)
    out = np.empty((n, w, 3))
    for i in range(n):
        # Average over as many rows as this one stands for.
        r = max(size[i] / 2, 0.5)
        j = np.arange(int(np.floor(want[i] - r)), int(np.ceil(want[i] + r)) + 1)
        k = np.clip(r + 0.5 - np.abs(j - want[i]), 0, 1)
        out[i] = np.tensordot(k / k.sum(), c[np.clip(j, 0, h - 1)], 1)
    return out


def save(name, a, width, quality):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1'))
    if width != im.width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(ART / name, quality=quality, method=6)
    print(name, im.size, (ART / name).stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    work = Path(sys.argv[1])
    if len(sys.argv) > 2:  # only a look
        out = Path(sys.argv[2])
        out.mkdir(parents=True, exist_ok=True)
        for f in work.glob('*.exr'):
            c = load(f)
            c = film(c * FIELD if f.stem == 'ground' else stands(c))
            Image.fromarray((c * 255).astype('u1')).save(out / (f.stem + '.png'))
        sys.exit()
    ART.mkdir(exist_ok=True)
    s, band, crowd = sheet(work)
    print('rows', s.shape[0], 'band', band, 'crowd', crowd)
    w = s.shape[1]
    save('stands.webp', s, w, 76)
    save('stands-small.webp', s, round(w * 0.8), 72)
    g = ground(work)
    save('field.webp', g, w, 74)
    save('field-small.webp', g, round(w * 0.8), 70)
