"""Pictures for the clothes, skin and gear. Each part is painted by where a point sits on the man:
a map of positions is drawn first, then stripes, panels, numbers, folds, cloth and dirt on top."""

import io
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

from human import SRC
from shapes import smooth

T_ = SRC + 'textures/'
FONT = Path(__file__).resolve().parents[3] / 'apps/web/src/games/cricket/fonts/AnekTamil-ExpandedExtraBold-latin.woff2'


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def im(n, mode='RGB'):
    return np.asarray(Image.open(T_ + n).convert(mode)).astype(np.float32) / 255


def lum(a):
    return a[..., :3] @ np.array([0.3, 0.59, 0.11], np.float32)


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def blur(a, r):
    s = (r, r) + (0,) * (a.ndim - 2)
    return ndimage.gaussian_filter(a, s, mode='nearest')


def cloud(shape, seed, *sizes):
    """Soft noise about 0, one step wide, from patches of the given sizes in pixels."""
    r = np.random.default_rng(seed)
    out = np.zeros(shape, np.float32)
    for s in sizes:
        n = ndimage.gaussian_filter(r.standard_normal(shape).astype(np.float32), s, mode='wrap')
        out += n / n.std()
    return out / len(sizes) ** 0.5


def crop(a, box, size):
    """The part `box` (u0, v0, u1, v1; v up) of a picture, at a new size."""
    h, w = a.shape[:2]
    b = (box[0] * w, (1 - box[3]) * h, box[2] * w, (1 - box[1]) * h)
    ch = [
        np.asarray(Image.fromarray(a[..., i]).resize(size, Image.LANCZOS, box=b)) for i in range(a.shape[2])
    ]
    return np.stack(ch, -1)


def raster(q, values, box, size):
    """Draws `values` (one row a corner of q['p']) into the part's own picture. Returns map and mask."""
    w, h = size
    values = np.asarray(values, np.float32)
    out = np.zeros((h, w, values.shape[1]), np.float32)
    mask = np.zeros((h, w), bool)
    uv = np.column_stack(
        [
            (q['uv'][:, 0] - box[0]) / (box[2] - box[0]) * w,
            (1 - (q['uv'][:, 1] - box[1]) / (box[3] - box[1])) * h,
        ]
    )
    for f, g in zip(q['f'], q['fu']):
        for k in range(1, len(f) - 1):
            i, t = [f[0], f[k], f[k + 1]], uv[[g[0], g[k], g[k + 1]]]
            x0, y0 = np.maximum(np.floor(t.min(0) - 1), 0).astype(int)
            x1, y1 = np.minimum(np.ceil(t.max(0) + 1), [w, h]).astype(int)
            if x1 <= x0 or y1 <= y0:
                continue
            d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
            if abs(d) < 1e-9:
                continue
            Y, X = np.mgrid[y0:y1, x0:x1] + 0.5
            b = ((X - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (Y - t[0, 1])) / d
            c = ((t[1, 0] - t[0, 0]) * (Y - t[0, 1]) - (X - t[0, 0]) * (t[1, 1] - t[0, 1])) / d
            a = 1 - b - c
            e = 0.04
            m = (a > -e) & (b > -e) & (c > -e)
            v = a[..., None] * values[i[0]] + b[..., None] * values[i[1]] + c[..., None] * values[i[2]]
            out[y0:y1, x0:x1][m] = v[m]
            mask[y0:y1, x0:x1] |= m
    return out, mask


def spread(a, mask):
    """Fills what no face uses with the nearest used colour, so that smaller copies stay clean."""
    if mask.all():
        return a
    i = ndimage.distance_transform_edt(~mask, return_distances=False, return_indices=True)
    return a[tuple(i)]


@lru_cache
def font(size):
    from fontTools.ttLib import TTFont

    f = TTFont(str(FONT))
    f.flavor = None
    b = io.BytesIO()
    f.save(b)
    b.seek(0)
    return ImageFont.truetype(b, size)


def words(text, size=400, stroke=0):
    """Letters and their outline as two masks, cut to size."""
    f = font(size)
    l, t, r, b = f.getbbox(text, stroke_width=stroke)
    a = Image.new('L', (r - l, b - t))
    ImageDraw.Draw(a).text((-l, -t), text, 255, font=f, stroke_width=stroke)
    c = Image.new('L', a.size)
    ImageDraw.Draw(c).text((-l, -t), text, 255, font=f)
    return np.asarray(c).astype(np.float32) / 255, np.asarray(a).astype(np.float32) / 255


def printed(mask, u, v):
    """Looks a word picture up at u to the right and v up, both 0 to 1; nothing outside."""
    h, w = mask.shape
    inside = (u > 0) & (u < 1) & (v > 0) & (v < 1)
    m = blur(mask, h / 570)  # letters a little soft, so that they do not flicker when small
    x, y = np.clip(u * w, 0, w - 1), np.clip((1 - v) * h, 0, h - 1)
    return ndimage.map_coordinates(m, [y, x], order=1) * inside


def weave(shape, k=0.035, seed=5):
    """Sports cloth: a fine mesh of tiny holes with uneven threads."""
    y, x = np.mgrid[0 : shape[0], 0 : shape[1]]
    a = np.sin(x * 2.2) * np.sin(y * 2.2 + (x // 3 % 2) * 1.5)
    return 1 + k * a + k * 0.7 * cloud(shape, seed, 0.6) + k * 0.6 * cloud(shape, seed + 1, 5, 22)


def folds(cloth, box, size, strength=1.0):
    """Shade from the fallen cloth: slopes lit from above, hollows dark, ridges light."""
    p, n = cloth['p'], cloth['n']
    e = np.concatenate([np.array(f)[[[0, 1], [1, 2], [2, 0]]] for f in cloth['f3']]).reshape(-1, 2)
    e = np.concatenate([e, e[:, ::-1]])
    d = p[e[:, 1]] - p[e[:, 0]]
    L = np.linalg.norm(d, axis=1) + 1e-6
    c = (d * n[e[:, 0]]).sum(1) / L / 0.01
    s, t = np.zeros(len(p)), np.zeros(len(p))
    np.add.at(s, e[:, 0], c)
    np.add.at(t, e[:, 0], 1)
    m, mask = raster(cloth, np.column_stack([n, s / np.maximum(t, 1)]), box, size)
    m = spread(m, mask)
    r = size[0] / 15
    slope = m[..., 1] - blur(m[..., 1], r)
    side = m[..., 0] - blur(m[..., 0], r)
    hollow = blur(m[..., 3], size[0] / 400)
    hollow = hollow - blur(hollow, r)
    v = 1 + strength * (0.85 * blur(slope, size[0] / 900) + 0.12 * side - 0.10 * np.clip(hollow, -1.2, 1.2))
    return np.clip(v, 0.5, 1.5), mask


def jersey(q, cloth, J, box, size, look):
    """`look`: colours, number and words of a kit."""
    from shapes import NAMES, unit

    all_ = np.column_stack([q['p'], q['w'][:, [6, 14]].sum(1)])
    used = all_[np.unique(np.concatenate(q['f']))]
    P, mask = raster(q, all_, box, size)
    P = spread(P, mask)
    x, y, z, arm = [P[..., i] for i in range(4)]
    f, _ = folds(cloth, box, size, look.get('fold', 1.0))
    base, dark, trim = rgb(look['base']), rgb(look['dark']), rgb(look['trim'])
    z0 = q['p'][:, 2].mean() - 0.01
    a = np.abs(np.arctan2(x, z - z0))
    lo = q['p'][np.unique(np.concatenate(q['f']))][:, 1].min()
    c = np.broadcast_to(base, (*x.shape, 3)).copy()
    # A pattern printed into the cloth: slanting bars that fade out towards the shoulders
    s = (y * 0.8 + abs(x) * 1.1) / 0.052
    bars = smooth(0.55, 0.60, s % 1) * (1 - smooth(0.94, 0.99, s % 1))
    c = mix(c, rgb(look['bars']), bars * 0.75 * (1 - smooth(lo + 0.10, lo + 0.42, y)))
    c = c * (1 + 0.10 * smooth(lo, lo + 0.6, y))[..., None]
    # Sides: a darker panel, narrow at the waist, with piping
    w = 0.30 + 0.16 * smooth(lo + 0.12, lo + 0.45, y)
    d = np.abs(a - 1.62) - w
    torso = arm < 0.35
    c = mix(c, dark, smooth(0.02, -0.02, d) * torso)
    c = mix(c, trim, (np.abs(d - 0.035) < 0.030) * torso * (0 if look.get('pocket') else 0.95))
    # Sleeves: dark cuff between two thin lines
    for k, s_ in enumerate('LR'):
        i, j = NAMES.index('arm' + s_), NAMES.index('fore' + s_)
        o, v = J[i], unit(J[j] - J[i])
        t = (P[..., :3] - o) @ v
        me = (x > 0) == (s_ == 'L')
        far = ((used[:, :3] - o) @ v)[((used[:, 0] > 0) == (s_ == 'L')) & (used[:, 3] > 0.4)].max()
        e = far - t
        sl = (arm > 0.35) & me
        if look.get('pocket'):
            continue
        c = mix(c, dark, sl * smooth(0.031, 0.029, e))
        c = mix(c, trim, sl * (smooth(0.041, 0.039, e) * smooth(0.029, 0.031, e) + smooth(0.0065, 0.005, e)))
    front, rear = z > z0 + 0.02, z < z0 - 0.02
    if look.get('number'):
        for on, wide, mid, side in ((rear, 0.245, look['back_y'], -1), (front, 0.115, look['front_y'], 1)):
            for text, W, yy in ((look['number'], wide, mid), ('MOTIONPLAY', wide * 0.92 if side < 0 else 0.17, mid + wide * (0.60 if side < 0 else 0.72))):
                ink, line = words(text, 400, 16 if text != 'MOTIONPLAY' else 0)
                H = W * ink.shape[0] / ink.shape[1]
                u = 0.5 + side * x / W
                v = 0.5 + (y - yy) / H
                m1, m2 = printed(ink, u, v) * on * torso, printed(line, u, v) * on * torso
                if text != 'MOTIONPLAY':
                    c = mix(c, trim if look.get('outline', 1) else dark, m2)
                c = mix(c, rgb(look['ink']), m1)
    if look.get('pocket'):
        px, py = x - 0.075, y - 1.29
        r = np.maximum(abs(px) / 0.050, abs(py) / 0.058)
        c = c * (1 - 0.16 * ((r > 0.95) & (r < 1.0)) * front)[..., None]
        c = mix(c, trim, (abs(x) < 0.0016) * front * 0.25)
    # Seams at the shoulders and down the sides
    c = c * (1 - 0.20 * np.exp(-(((arm - 0.55) / 0.05) ** 2)))[..., None]
    c = c * (f * weave(x.shape, look.get('weave', 0.035)))[..., None]
    return spread(np.clip(c, 0, 1), mask)


def trousers(q, J, box, size, look):
    from shapes import NAMES

    P, mask = raster(q, q['p'], box, size)
    P = spread(P, mask)
    x, y, z = [P[..., i] for i in range(3)]
    n = crop(im('outfit_male_casualsuit04_normal.jpg') * 2 - 1, box, size)
    r = size[0] / 30
    g = n[..., 1] - blur(n[..., 1], r)
    s = n[..., 0] - blur(n[..., 0], r)
    f = np.clip(1 + 1.5 * blur(g, 0.7) + 0.45 * blur(s, 0.7), 0.55, 1.45)
    c = np.broadcast_to(rgb(look['base']), (*x.shape, 3)).copy()
    # A stripe down the outside of each leg
    side = np.zeros_like(x)
    for s_, sg in (('L', 1), ('R', -1)):
        k, a, h = [J[NAMES.index(b + s_)] for b in ('shin', 'foot', 'thigh')]
        t = np.clip((y - k[1]) / (h[1] - k[1]), 0, 1)
        u = np.clip((y - a[1]) / (k[1] - a[1]), 0, 1)
        mx = np.where(y > k[1], k[0] + (h[0] - k[0]) * t, a[0] + (k[0] - a[0]) * u)
        mz = np.where(y > k[1], k[2] + (h[2] - k[2]) * t, a[2] + (k[2] - a[2]) * u)
        ang = np.arctan2((x - mx) * sg, z - mz) - np.pi / 2 + 0.12
        side = np.where((x * sg > 0), abs(ang), side)
    me = y < J[NAMES.index('thighL')][1] + 0.09
    c = mix(c, rgb(look['stripe']), smooth(0.24, 0.20, side) * me)
    c = mix(c, rgb(look['line']), smooth(0.29, 0.27, side) * smooth(0.20, 0.22, side) * me)
    c = c * (f * weave(x.shape, 0.03, 9))[..., None]
    # Dust from the pitch and a grass mark on the knee
    knee = np.exp(-(((y - J[NAMES.index('shinL')][1] - 0.02) / 0.09) ** 2)) * (z > 0.05)
    d = smooth(-0.6, 2.4, cloud(x.shape, 31, 2, 12, 40) + 1.5 * knee)
    low = smooth(0.45, 0.06, y)
    c = mix(c, rgb(look['dust']), look.get('dirt', 0.5) * d * (0.25 + 0.5 * low + 0.35 * knee))
    c = mix(c, rgb('#5d6b2c'), look.get('dirt', 0.5) * 0.55 * smooth(0.4, 3.0, cloud(x.shape, 33, 1.5, 6, 25) + 1.6 * knee) * (x < 0))
    return spread(np.clip(c, 0, 1), mask)


def skin_picture(deep, age=0.0):
    """`deep`: 0 light brown to 1 dark brown."""
    k = 0.42 + 0.40 * deep
    a = im('skin_young_asian_male_bare.jpg') * 0.35 + im('skin_young_caucasian_male_bare.jpg') * 0.65
    if age:
        o = im('skin_old_asian_male_bare.jpg') * 0.5 + im('skin_old_caucasian_male_bare.jpg') * 0.5
        a = a * (1 - age) + o * age
    b = im('skin_young_african_male_bare.jpg')
    s = np.maximum(a, 1e-3) ** (1 - k) * np.maximum(b, 1e-3) ** k
    return np.clip(s * np.array([1.12, 1.02, 0.93], np.float32), 0, 1)


def skin(q, picture, box, size, beard=0.0, grey=0.0):
    c = crop(picture, box, size)
    P, mask = raster(q, q['p'], box, size)
    P = spread(P, mask)
    c = c * (1 + 0.035 * cloud(c.shape[:2], 41, 1.2, 9, 30))[..., None]
    if beard:
        used = q['p'][np.unique(np.concatenate(q['f']))]
        used = used[abs(used[:, 0]) < 0.14]  # some skin of the hands lies in the same picture
        front = used[:, 2].max()
        x, y, z = [P[..., i] for i in range(3)]
        nose = used[used[:, 2] > front - 0.004][:, 1].mean()
        lip = np.exp(-(((y - nose + 0.017) / 0.006) ** 2)) * (abs(x) < 0.030) * (z > front - 0.045)
        jaw = smooth(nose - 0.030, nose - 0.045, y) * (z > front - 0.115)
        cheek = smooth(nose + 0.030, nose - 0.030, y) * smooth(0.038, 0.056, abs(x)) * (z > front - 0.105)
        under = smooth(nose - 0.115, nose - 0.085, y)
        mouth = np.exp(-(((y - nose + 0.036) / 0.008) ** 2) - (x / 0.026) ** 2)
        m = np.clip(np.maximum(np.maximum(lip * 1.2, jaw), cheek * 0.8) * under * (1 - mouth), 0, 1)
        m = blur(m, 2.0) * np.clip(0.75 + 0.30 * cloud(x.shape, 43, 0.6, 2), 0, 1.3)
        c = mix(c, rgb('#1c1512') * (1 - grey) + rgb('#8d8780') * grey, np.clip(m * beard, 0, 0.92))
    return spread(np.clip(c, 0, 1), mask)


def hair(n, tint, box, size):
    a = im(f'hair_{n}.png', 'RGBA')
    l = lum(a)
    v = a[..., 3] > 0.5
    c = np.clip((l / np.percentile(l[v], 60))[..., None] ** 0.8 * np.array(tint, np.float32), 0, 1)
    a = np.concatenate([c, a[..., 3:]], -1)
    a[..., :3] = spread(a[..., :3], v)
    return np.clip(crop(a, box, size), 0, 1)


def shoes(q, box, size, look):
    """Keeps the stitching of MakeHuman's plain shoe and gives it new colours."""
    l = lum(crop(im('outfit_shoes02.jpg'), box, size))
    P, mask = raster(q, q['p'], box, size)
    P = spread(P, mask)
    y = P[..., 1]
    d = l - blur(l, size[0] / 40)
    c = np.broadcast_to(rgb(look['base']), (*l.shape, 3)).copy()
    c = mix(c, rgb(look['sole']), smooth(0.030, 0.026, y))
    c = mix(c, rgb(look['accent']), smooth(0.034, 0.031, y) * smooth(0.024, 0.027, y))
    heel = P[..., 2]
    c = mix(c, rgb(look['accent']), (np.abs((y - 0.05) - (heel - 0.02) * 0.55) < 0.006) * (y > 0.034) * 0.9)
    c = c * np.clip(1 + 1.5 * d, 0.6, 1.25)[..., None]
    c = mix(c, rgb('#a08a63'), 0.45 * look.get('dirt', 1) * smooth(0.075, 0.0, y) * smooth(-0.8, 1.6, cloud(l.shape, 51, 2, 12)))
    return spread(np.clip(c, 0, 1), mask)


# --- gear ------------------------------------------------------------------------------------------
def places(size):
    w, h = size
    v, u = np.mgrid[0:h, 0:w]
    return (u + 0.5) / w, 1 - (v + 0.5) / h


def pads(size, look):
    u, v = places(size)
    c = np.broadcast_to(rgb(look['pad']), (*u.shape, 3)).copy()
    U = (u / 0.5) * 2 - 1
    L = 0.43
    H = -0.018 + v * (L + 0.183)
    knee = (H > L - 0.07) & (H < L + 0.07)
    outer = u < 0.5
    seam = np.abs(((U / 0.72 * 3.5 + 0.5) % 1) - 0) < 0.06
    seam |= np.abs(((U / 0.72 * 3.5 + 0.5) % 1) - 1) < 0.06
    seam &= (np.abs(U) < 0.75) & ~knee
    c = c * (1 - 0.30 * blur((seam & outer).astype(np.float32), 1.0))[..., None]
    band = knee & (np.abs(((H - (L - 0.068)) / 0.136 * 3 + 0.5) % 1 - 0.5) > 0.44)
    c = c * (1 - 0.30 * blur((band & outer & (np.abs(U) < 0.8)).astype(np.float32), 1.0))[..., None]
    c = mix(c, rgb(look['trim']), outer & (np.abs(np.abs(U) - 0.80) < 0.022))
    c = mix(c, rgb(look['trim2']), outer & (np.abs(U) > 0.955))
    ink, _ = words('MOTIONPLAY', 200)
    m = printed(ink, 0.5 + U / 1.05, 0.5 + (H - (L + 0.115)) / 0.055)
    c = mix(c, rgb(look['trim']), m * outer * 0.95)
    inside = (u > 0.51) & (u < 0.81)
    quilt = (np.abs((u * 46) % 1 - 0.5) > 0.44) | (np.abs((v * 30) % 1 - 0.5) > 0.44)
    c = np.where(inside[..., None], rgb(look['inside']) * (1 - 0.16 * quilt)[..., None], c)
    c = mix(c, rgb(look['trim2']), (u > 0.815) & (u < 0.845))
    strap = (u > 0.853) & (u < 0.925)
    s = (v * 3 % 1 - 0.02) / 0.28
    c = np.where(strap[..., None], rgb(look['strap']) * (0.93 + 0.07 * np.sin(v * 900))[..., None], c)
    c = mix(c, rgb(look['trim']), strap & (np.abs(s - 0.5) < 0.09))
    tab = u > 0.932
    c = np.where(tab[..., None], rgb(look['trim2']) * (1 + 0.10 * cloud(u.shape, 61, 0.7))[..., None], c)
    c = mix(c, rgb('#d9dce4'), tab & (np.abs(s - 0.5) < 0.12) & (u > 0.95) & (u < 0.985))
    c = c * (1 + 0.02 * cloud(u.shape, 62, 0.7, 4))[..., None]
    # Red ball marks and dust on the front, more towards the foot
    c = mix(c, rgb('#b08d5f'), 0.42 * smooth(-0.6, 2.6, cloud(u.shape, 63, 2, 9, 40) + 1.0 * smooth(0.35, 0, v)) * outer)
    c = mix(c, rgb('#8a3b30'), 0.40 * smooth(2.0, 2.8, cloud(u.shape, 64, 3, 6)) * outer)
    return np.clip(c, 0, 1)


def helmet(q, box, size, look):
    P, mask = raster(q, q['p'], box, size)
    P = spread(P, mask)
    u, v = places(size)
    x, y, z = [P[..., i] for i in range(3)]
    c = np.broadcast_to(rgb(look['shell']), (*u.shape, 3)).copy()
    shell = v > 0.35
    c = c * (1 + 0.05 * cloud(u.shape, 71, 0.8))[..., None]
    top = q['p'][:, 1].max()
    edge = np.abs(np.abs(x) - 0.0285)
    c = mix(c, rgb(look['shell2']), shell & (np.abs(x) < 0.0275))
    c = mix(c, rgb(look['trim']), smooth(0.0022, 0.0012, np.abs(np.abs(x) - 0.0315)) * shell * (y < top - 0.012))
    z0 = q['p'][:, 2].mean()
    # Air slots: three each side of the crown, two at the back
    a = np.arctan2(x, z - 0.01)
    dark = np.zeros_like(x)
    for x_, y_, ax, ay, rear in (
        (0.052, top - 0.030, 0.006, 0.022, 0),
        (0.052, top - 0.052, 0.0055, 0.017, 1),
        (0.075, top - 0.075, 0.005, 0.015, 1),
        (0.052, top - 0.100, 0.0045, 0.012, 1),
    ):
        r = (np.abs(np.abs(x) - x_) / ax) ** 4 + (np.abs(y - y_) / ay) ** 4
        dark = np.maximum(dark, smooth(1.5, 0.8, r) * ((z < z0) if rear else (z > z0)))
    c = mix(c, rgb('#04050a'), dark * shell)
    # Dial at the back of the shell
    r = np.hypot(x, y - (top - 0.150))
    c = mix(c, rgb('#0a0d18'), (r < 0.014) * shell * (z < z0))
    c = mix(c, rgb(look['trim']), (np.abs(r - 0.011) < 0.0012) * shell * (z < z0))
    c = mix(c, rgb('#0b0e1a'), (v > 0.29) & (v <= 0.35))  # rubber lip
    c = np.where(((v > 0.19) & (v <= 0.29))[..., None], rgb('#1a1d28') * (1 + 0.2 * cloud(u.shape, 72, 1))[..., None], c)
    guard = (v < 0.19) & (u > 0.51)
    c = np.where(guard[..., None], rgb(look['guard']) * (1 + 0.06 * cloud(u.shape, 73, 0.8))[..., None], c)
    c = np.where(((v < 0.014) & (u < 0.25))[..., None], rgb('#9097a4'), c)
    c = np.where(((v < 0.014) & (u > 0.27) & (u < 0.5))[..., None], rgb('#15161c'), c)
    c = mix(c, rgb('#8d8a86'), 0.18 * smooth(1.6, 2.6, cloud(u.shape, 74, 2, 10)) * (v > 0.02))
    return np.clip(c, 0, 1)


def gloves(size, look):
    u, v = places(size)
    c = np.broadcast_to(rgb(look['glove']), (*u.shape, 3)).copy()
    c = np.where((u < 0.2)[..., None], mix(rgb('#cfc6b4') + 0 * c, rgb(look['glove']), smooth(0.05, 0.13, u)), c)
    c = np.where(((u > 0.48) & (u < 0.605))[..., None], rgb(look['trim']), c)
    cuff = u > 0.61
    c = np.where(cuff[..., None], rgb(look['glove']), c)
    c = mix(c, rgb(look['trim']), cuff & (v > 0.26) & (v < 0.45))
    c = mix(c, rgb(look['trim2']), cuff & (v > 0.62) & (v < 0.70))
    c = np.where((cuff & (v > 0.78))[..., None], rgb('#b9bcc6'), c)
    c = c * (1 + 0.025 * cloud(u.shape, 81, 0.8, 5))[..., None]
    c = mix(c, rgb('#a4885f'), 0.30 * smooth(-0.4, 2.6, cloud(u.shape, 82, 2, 9)))
    return np.clip(c, 0, 1)


def cloth_band(size, base, trim):
    """Collar: rows run from the inside up and over to the outer edge (v 0 to 1)."""
    u, v = places(size)
    c = np.broadcast_to(rgb(base), (*u.shape, 3)).copy()
    c = mix(c, rgb(trim), (v > 0.76) & (v < 0.90))
    return np.clip(c * weave(u.shape, 0.04, 91)[..., None], 0, 1)


def cap_picture(size, base, line):
    u, v = places(size)
    c = np.broadcast_to(rgb(base), (*u.shape, 3)).copy()
    seam = (np.abs((u * 6) % 1 - 0.5) > 0.47) & (v > 0.4)
    c = c * (1 - 0.35 * seam)[..., None]
    c = mix(c, rgb(line), (v < 0.38) & (v > 0.18) & (v < 0.21))
    return np.clip(c * weave(u.shape, 0.05, 92)[..., None], 0, 1)


def hat_picture(size, base, band):
    u, v = places(size)
    c = np.broadcast_to(rgb(base), (*u.shape, 3)).copy()
    c = mix(c, rgb(band), (v > 0.385) & (v < 0.53))
    c = c * (1 - 0.10 * (np.abs((v * 60) % 1 - 0.5) > 0.42) * (v > 0.55))[..., None]
    c = c * (1 + 0.03 * cloud(u.shape, 93, 1, 12))[..., None]
    return np.clip(c, 0, 1)


def plain(size, colour):
    return np.broadcast_to(rgb(colour), (size[1], size[0], 3)).copy()
