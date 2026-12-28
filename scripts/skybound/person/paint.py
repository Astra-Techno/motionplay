"""Colours of the skin, clothes and hair."""

import numpy as np
from PIL import Image, ImageFilter

from human import SRC

T_ = SRC + 'textures/'


def im(n, mode='RGB'):
    return np.asarray(Image.open(T_ + n).convert(mode)).astype(np.float32) / 255


def lum(a):
    return (a[..., :3] * [0.3, 0.59, 0.11]).sum(-1, keepdims=True)


def skin(k=0.5):
    a, b = im('skin_young_asian_male_bare.jpg'), im('skin_young_african_male_bare.jpg')
    c = im('skin_young_caucasian_male_bare.jpg')
    m = a * 0.35 + c * 0.65
    s = m ** (1 - k) * b**k
    return np.clip(s * np.array([1.12, 1.03, 0.96]), 0, 1)


def outfit(tee=(0.13, 0.33, 0.46), leg=(0.46, 0.395, 0.29), trim=(0.80, 0.42, 0.16)):
    a = im('outfit_male_casualsuit04.jpg')
    h, w, _ = a.shape
    y, x = np.mgrid[0:h, 0:w] / h
    # The front panel's badge goes: plain cloth from the back panel takes its place.
    b = a.copy()
    r = ((x - 0.555) / 0.065) ** 2 + ((y - 0.165) / 0.068) ** 2
    m = np.clip((1.25 - r) * 3, 0, 1)[..., None]
    back = np.roll(a, int(round(0.375 * w)), 1)
    b = b * (1 - m) + back * m
    orange = (b[..., 0] > b[..., 2] * 1.05) & (y < 0.39)
    o = (
        np.asarray(Image.fromarray((orange * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1)))[
            ..., None
        ]
        / 255
    )
    l = lum(b)
    shirt = l / np.median(l[(y < 0.3) & (x > 0.05) & (x < 0.28)])
    shirt = np.clip(shirt, 0.4, 1.6) ** 1.25 * np.array(tee)
    pants = l / 0.42
    pants = np.clip(pants, 0.15, 1.7) ** 0.75 * np.array(leg)
    out = np.where(
        (y < 0.41)[..., None], shirt * (1 - o) + o * np.array(trim) * np.clip(l / 0.55, 0.6, 1.2), pants
    )
    # Folds from the cloth's relief, lit from above, so that they show on every device.
    n = im('outfit_male_casualsuit04_normal.jpg') * 2 - 1
    big = (
        lambda c, r: np.asarray(
            Image.fromarray(((c + 1) * 127.5).astype('u1')).filter(ImageFilter.GaussianBlur(r))
        ).astype(np.float32)
        / 127.5
        - 1
    )
    fold = big(n[..., 1], 1.5)
    out = out * np.clip(1 + fold * np.where(y < 0.41, 0.75, 0.5), 0.55, 1.5)[..., None]
    return np.clip(out, 0, 1)


def hair(n, c=(0.075, 0.06, 0.052)):
    a = im(f'hair_{n}.png', 'RGBA')
    l = lum(a)
    v = a[..., 3] > 0.5
    l = l / np.percentile(l[v], 60)
    return np.concatenate([np.clip(l**0.8 * np.array(c), 0, 1), a[..., 3:]], -1)
