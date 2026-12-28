"""His colours: skin, hair, shoes, bands and shorts in one picture, and the jersey's own picture, which
holds no colour but says where the shirt's three colours go and how light its folds are."""

import numpy as np
from PIL import Image, ImageFilter

import parts  # sets man up with this player's bones, and finds the shared modules
import man
from paint import im, lum

PLACE = {
    'shorts': (0, 0, 0.5, 0.5),
    'face': (0.5, 0, 0.25, 0.5),
    'skin': (0.75, 0, 0.25, 0.5),
    'hair': (0, 0.5, 0.5, 0.5),
    'shoes': (0.5, 0.5, 0.25, 0.25),
    'bands': (0.75, 0.5, 0.25, 0.25),
    'eyes': (0.5, 0.75, 0.125, 0.125),
    'brows': (0.5, 0.875, 0.25, 0.125),
    'lashes': (0.625, 0.75, 0.125, 0.125),
}
man.PLACE = PLACE
# Rows of the bands' part, from the top.
ROWS = {'pad': (0.02, 0.44), 'sock': (0.98, 0.52), 'wrist': (0.46, 0.5)}
SHIRT = (1024, 512)
# The jersey's four pieces of cloth: where they lie in the model's picture and in ours (from the top).
PIECES = [
    ((0.0, 0.6, 0.38, 1.0), (0.004, 0.01, 0.43, 0.98)),
    ((0.38, 0.6, 0.71, 1.0), (0.44, 0.01, 0.36, 0.98)),
    ((0.71, 0.75, 1.0, 0.95), (0.81, 0.02, 0.18, 0.44)),
    ((0.71, 0.6, 1.0, 0.75), (0.81, 0.52, 0.18, 0.44)),
]


def skin():
    a, b = im('skin_young_asian_male_bare.jpg'), im('skin_young_african_male_bare.jpg')
    c = im('skin_young_caucasian_male_bare.jpg')
    m = a * 0.45 + c * 0.55
    s = m**0.56 * b**0.44
    return np.clip(s * np.array([1.13, 1.03, 0.94]), 0, 1)


def hair(n):
    a = im(f'hair_{n}.png', 'RGBA')
    l = lum(a)
    v = a[..., 3] > 0.5
    lo, hi = np.percentile(l[v], (3, 97))
    l = np.clip((l - lo) / (hi - lo), 0, 1.3)
    c = np.array([0.045, 0.037, 0.034]) + l**1.3 * np.array([0.16, 0.128, 0.108])
    return np.concatenate([np.clip(c, 0, 1), a[..., 3:]], -1)


def eyes(a):
    """Clear whites and a glint high on the iris, where the hall's lamps would be."""
    h, w = a.shape[:2]
    l = lum(a)
    out = np.where(l > 0.45, a * 1.12, a * 1.25)
    y, x = np.mgrid[0:h, 0:w] / h
    for cx, cy in ((0.707, 0.297), (0.29, 0.71)):  # the middle of each iris
        g = np.exp(-(((x - cx - 0.034) ** 2 + (y - cy + 0.05) ** 2) / 0.02**2))
        out = out + g[..., None] * 0.95
    return np.clip(out, 0, 1)


def shoes():
    """Plain white indoor shoes with a cream sole: the model's own shoe, bleached."""
    a = im('outfit_shoes02.jpg')
    l = lum(a)
    h, w = l.shape[:2]
    y, x = np.mgrid[0:h, 0:w] / h
    soft = np.asarray(Image.fromarray((l[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(24)))
    d = l[..., 0] - soft / 255.0
    white = np.clip(0.83 + d * 0.9, 0.35, 1)[..., None] * np.array([0.96, 0.97, 1.0])
    blue = (soft / 255.0 < 0.23)[..., None]
    white = white * (1 - 0.35 * blue)
    sole = np.clip(0.74 + d * 1.1, 0.3, 1)[..., None] * np.array([0.95, 0.9, 0.82])
    return np.clip(np.where((y < 0.29)[..., None], sole, white), 0, 1)


def bands(n=512):
    """Knee pad, wristband and sock, each once around."""
    a = np.zeros((n, n, 3), np.float32)
    v, u = np.mgrid[0:n, 0:n] / n
    r = np.random.default_rng(3).normal(size=(n, n))
    fine = np.asarray(Image.fromarray(((r * 0.2 + 0.5).clip(0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(0.8))) / 255 - 0.5
    rib = np.sin(u * 2 * np.pi * 86)
    pad = np.array([0.075, 0.085, 0.115]) * (1 + 0.28 * rib + fine * 1.4)[..., None]
    d = np.maximum(np.abs(u - 0.5) / 0.19, np.abs(v - 0.23) / 0.155)
    front = np.clip((1 - d) * 14, 0, 1)[..., None]
    pad = pad * (1 - front) + front * np.array([0.13, 0.145, 0.19]) * (1 + fine * 1.6)[..., None]
    pad *= (1 - 0.6 * np.exp(-(((d - 0.95) / 0.025) ** 2)))[..., None]
    pad *= (1 - 0.35 * ((v < 0.05) | (v > 0.41)))[..., None]
    white = np.array([0.9, 0.91, 0.94])
    t = (0.98 - v) / 0.46
    sock = white * (0.93 + 0.07 * rib + fine * 0.3)[..., None]
    for at in (0.78, 0.87):
        sock = np.where((np.abs(t - at) < 0.022)[..., None], np.array([0.16, 0.2, 0.34]), sock)
    wrist = white * (0.93 + fine * 0.9)[..., None]
    a = np.where((v < 0.45)[..., None], pad, np.where((v < 0.51)[..., None], wrist, sock))
    return np.clip(a, 0, 1)


def raster(uv, tri, attr, size):
    """Paints corner values into the picture; returns the values and where there is something."""
    w, h = size
    out = np.zeros((h, w, attr.shape[1]))
    hit = np.zeros((h, w), bool)
    P = uv * [w, h] - 0.5
    for t in tri:
        a, b, c = P[t]
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int)
        x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w - 1), min(y1, h - 1)
        if x1 < x0 or y1 < y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        D = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(D) < 1e-12:
            continue
        u = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / D
        v = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / D
        m = (u >= -0.02) & (v >= -0.02) & (u + v <= 1.02)
        k = (1 - u - v)[m][:, None] * attr[t[0]] + u[m][:, None] * attr[t[1]] + v[m][:, None] * attr[t[2]]
        out[Y[m], X[m]] = k
        hit[Y[m], X[m]] = True
    return out, hit


def grow(a, hit, n=10):
    """The edge's values flow outwards, so that smaller copies keep clean edges."""
    a, hit = a.copy(), hit.copy()
    for _ in range(n):
        s = np.zeros_like(a)
        c = np.zeros(hit.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            m = np.roll(hit, (dy, dx), (0, 1))
            s += np.roll(a, (dy, dx), (0, 1)) * m[..., None]
            c += m
        new = ~hit & (c > 0)
        a[new] = s[new] / c[new][:, None]
        hit |= new
    a[~hit] = a[hit].mean(0)
    return a


def folds(o):
    """Corners of a hung cloth with how light each fold is (1 is flat), from its relief."""
    me = o.data
    me.calc_loop_triangles()
    p = np.zeros(len(me.vertices) * 3, 'f4')
    me.vertices.foreach_get('co', p)
    p = p.reshape(-1, 3).astype(float)
    li = np.zeros(len(me.loop_triangles) * 3, int)
    me.loop_triangles.foreach_get('loops', li)
    lv = np.zeros(len(me.loops), int)
    me.loops.foreach_get('vertex_index', lv)
    uv = np.zeros(len(me.loops) * 2, 'f4')
    me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2).astype(float)
    t = lv[li].reshape(-1, 3)
    fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    n = np.zeros_like(p)
    for k in range(3):
        np.add.at(n, t[:, k], fn)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    ct = np.maximum(np.bincount(e[:, 0], minlength=len(p)), 1)[:, None]

    def smooth(a, times):
        for _ in range(times):
            s = np.zeros_like(a)
            np.add.at(s, e[:, 0], a[e[:, 1]])
            a = a * 0.4 + 0.6 * s / ct
        return a

    flat = smooth(n, 26)
    flat /= np.linalg.norm(flat, axis=1, keepdims=True) + 1e-12
    q = smooth(p, 14)
    deep = ((p - q) * flat).sum(1)  # above or below the smooth shape, metres
    tilt = (n - flat) @ np.array([0.15, 0.85, 0.1])
    light = np.clip(1 + tilt * 0.75 + np.clip(deep / 0.006, -1, 1) * 0.22, 0.45, 1.4)
    corner = li.reshape(-1, 3)
    return p, n, light, t, uv, corner


def shorts(o, n=1024):
    """Dark blue shorts with a white line down each side."""
    p, nn, light, t, uv, corner = folds(o)
    c = corner.ravel()
    v = t.ravel()
    place = np.stack([uv[c][:, 0], 1 - uv[c][:, 1] / 0.6], 1)
    a, hit = raster(place, np.arange(len(c)).reshape(-1, 3), np.concatenate([p[v], nn[v], light[v][:, None]], 1), (n, n))
    a = grow(a, hit)
    x, y, z = np.abs(a[..., 0]), a[..., 1], a[..., 2]
    r = np.random.default_rng(5).normal(size=(n, n)) * 0.02
    col = np.array([0.115, 0.14, 0.25]) * (a[..., 6] + r)[..., None]
    # The line runs straight down the outside of each leg, whatever the folds do.
    outside = x > 0.13
    line = np.clip((0.0105 - np.abs(z - np.median(p[np.abs(p[:, 0]) > 0.15][:, 2]))) / 0.0015 + 0.5, 0, 1) * outside
    white = np.array([0.88, 0.9, 0.95]) * a[..., 6][..., None]
    col = col * (1 - line[..., None]) + white * line[..., None]
    low = p[:, 1].min()
    hem = np.abs(y - low - 0.022) < 0.0022
    col = np.where(hem[..., None], col * 0.6, col)
    return np.clip(col, 0, 1)


def shirt_place(uv):
    out = uv.copy()
    for (x0, y0, x1, y1), (px, py, pw, ph) in PIECES:
        m = (uv[:, 0] >= x0) & (uv[:, 0] < x1) & (uv[:, 1] >= y0) & (uv[:, 1] < y1)
        q = uv[m]
        lo, hi = PIECE_BOX[(x0, y0, x1, y1)]
        out[m] = np.stack(
            [px + (q[:, 0] - lo[0]) / (hi[0] - lo[0]) * pw, py + (hi[1] - q[:, 1]) / (hi[1] - lo[1]) * ph], 1
        )
    return out


PIECE_BOX = {}


def drape(p):
    """Longer folds than the cloth simulation leaves: they hang from the shoulders and the armpits and
    gather over the waist. Returns how much lighter or darker the hall's lamps make the cloth there."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    turn = np.arctan2(x, np.abs(z - 0.02) + 0.02)  # 0 in the middle of the back and the chest
    face = np.where(z < 0.02, 0.0, 3.7)
    low = np.clip((1.5 - y) / 0.55, 0, 1)

    def wave(a, b, seed):
        """Smooth noise, stretched along the fold."""
        r = np.random.default_rng(seed)
        out = 0
        for k in range(7):
            f, t, o = r.uniform(0.7, 1.35), r.uniform(-0.35, 0.35), r.uniform(0, 6.3)
            out = out + np.sin(a * f + b * t + o)
        return out / 2.6

    def height(turn, y):
        hang = wave((turn + face) * 6.5 + (y - 1.2) * 4, y * 9, 3) * (0.25 + 0.75 * low)
        pull = wave((np.sqrt(turn**2 + 0.12) * 0.8 - (1.42 - y) * 2.2 + face) * 9, turn * 3, 8) * np.exp(-(((y - 1.27) / 0.12) ** 2))
        waist = wave((y + 0.03 * np.sin(turn * 2.1 + 1)) * 95, turn * 3 + face, 5) * np.exp(-(((y - 1.04) / 0.06) ** 2))
        ridge = lambda v: 1 - np.abs(np.clip(v, -1.6, 1.6)) ** 1.3 * 0.7  # folds are sharp on top, wide between
        return ridge(hang) * 0.0085 + ridge(pull) * 0.0075 + ridge(waist) * 0.0014

    e = 0.004
    down = (height(turn, y + e) - height(turn, y - e)) / (2 * e)
    side = (height(turn + e / 0.15, y) - height(turn - e / 0.15, y)) / (2 * e)
    return np.clip(1 - 0.75 * down + 0.55 * side, 0.5, 1.4)


def shirt(o, path):
    """red: the deep colour's share, green: the trim's, blue: how light the cloth is (half is 1)."""
    p, nn, light, t, uv, corner = folds(o)
    for (x0, y0, x1, y1), _ in PIECES:
        m = (uv[:, 0] >= x0) & (uv[:, 0] < x1) & (uv[:, 1] >= y0) & (uv[:, 1] < y1)
        PIECE_BOX[(x0, y0, x1, y1)] = (uv[m].min(0), uv[m].max(0))
    c, v = corner.ravel(), t.ravel()
    w, h = SHIRT
    k = 2
    a, hit = raster(
        shirt_place(uv[c]), np.arange(len(c)).reshape(-1, 3), np.concatenate([p[v], nn[v], light[v][:, None]], 1), (w * k, h * k)
    )
    # Distance to the open edges: neck, sleeves, hem.
    me = o.data
    from collections import Counter

    cnt = Counter(e for g in me.polygons for e in g.edge_keys)
    open_ = np.unique([i for e, q in cnt.items() if q == 1 for i in e])
    E = p[open_]
    kind = np.where(E[:, 1] < 1.1, 2, np.where(np.abs(E[:, 0]) > 0.2, 1, 0))
    # The sleeves' own openings hang at the height of the chest.
    print('edges', [(int(z), E[kind == z].min(0).round(2).tolist(), E[kind == z].max(0).round(2).tolist()) for z in range(3)])
    P = a[..., :3].reshape(-1, 3)

    def away(z):
        q = E[kind == z]
        out = np.full(len(P), 9.0)
        for i in range(0, len(P), 40000):
            out[i : i + 40000] = np.sqrt(((P[i : i + 40000, None] - q[None]) ** 2).sum(-1)).min(1)
        return out.reshape(a.shape[:2])

    neck, sleeve, hem = away(0), away(1), away(2)
    x, y, z = np.abs(a[..., 0]), a[..., 1], a[..., 2]
    edge = lambda d, s=0.0012: np.clip(0.5 + d / s, 0, 1)
    # Raglan sleeves in the deep colour, a thin line of trim along the seam.
    raglan = (x - 0.065) * 0.85 + (y - 1.49) * 0.53
    deep = edge(raglan)
    line = edge(0.0035 - np.abs(raglan - 0.0035))
    zc = 0.02
    side = np.abs(np.degrees(np.arctan2(z - zc, x)))
    wide = 9 + np.clip((1.3 - y) / 0.4, 0, 1) * 13
    panel = edge((wide - side) * 0.0022) * (y < 1.33) * (raglan < 0)
    piping = 0
    trim = np.maximum.reduce([panel, line, edge(0.017 - neck), edge(0.014 - sleeve)])
    seam = np.exp(-(((neck - 0.017) / 0.0012) ** 2)) + np.exp(-(((sleeve - 0.014) / 0.0012) ** 2)) + np.exp(-(((hem - 0.018) / 0.0012) ** 2))
    seam += np.exp(-((raglan / 0.0014) ** 2)) * 0.8
    yy, xx = np.mgrid[0 : h * k, 0 : w * k]
    mesh = 0.018 * np.sin(xx * 2 * np.pi / 5) * np.sin(yy * 2 * np.pi / 5)
    lightness = a[..., 6] * drape(a[..., :3]) * (1 - 0.3 * np.clip(seam, 0, 1)) + mesh
    out = grow(np.stack([deep * (1 - trim), trim, np.clip(lightness * 0.5, 0, 1)], -1), hit, 14)
    pic = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype('u1')).resize((w, h), Image.BOX)
    pic.save(path, quality=90, method=6)
    # Where the number goes: a point of the picture, and how far a metre to his right and up leads.
    spots = {}
    for name, back, yc in (('back', True, 1.255), ('chest', False, 1.285)):
        m = hit & ((a[..., 5] < 0) if back else (a[..., 5] > 0))
        ys, xs = np.nonzero(m)
        Q = a[ys, xs, :3]

        def at(x0, y0):
            i = np.argmin((Q[:, 0] - x0) ** 2 + (Q[:, 1] - y0) ** 2)
            return np.array([xs[i], ys[i]]) / k

        c0, r0, u0 = at(0, yc), at(-0.08, yc) - at(0.08, yc), at(0, yc + 0.08) - at(0, yc - 0.08)
        spots[name] = dict(at=c0.round(1).tolist(), right=(r0 / 0.16).round(1).tolist(), up=(u0 / 0.16).round(1).tolist())
    print(spots)
    return spots


def fill(a):
    return man.fill(a)


def atlas(size, parts, shorts_pic, hairdo, brow='009'):
    A = np.zeros((size, size, 4), np.float32)
    rgb = lambda a: np.concatenate([a, np.ones_like(a[..., :1])], -1)
    br = im(f'eyebrows_eyebrow{brow}.png', 'RGBA')
    br[..., :3] = [0.17, 0.105, 0.075]
    br[..., 3] *= 0.78
    la = im('eyelashes_eyelashes01.png', 'RGBA')
    la[..., :3] = 0.02
    ey = im('eyes_darkbrown.png', 'RGBA')
    ey[..., 3] = 1
    ey[..., :3] = eyes(ey[..., :3])
    sk = skin()
    flat = np.median(sk[614:819, 614:819], (0, 1))
    H = 2048
    fc = sk[int(round(0.17 * H)) : int(round(0.86 * H)), int(round(0.635 * H)) :]
    src = {
        'shorts': rgb(shorts_pic),
        'skin': rgb(man.only(sk, parts['skin'], flat)),
        'face': rgb(man.only(fc, parts['face'], flat)),
        'hair': fill(hair(hairdo)),
        'shoes': rgb(shoes()),
        'bands': rgb(bands()),
        'eyes': ey,
        'brows': fill(br),
        'lashes': fill(la),
    }
    for k, a in src.items():
        x, y, w, h = [int(round(v * size)) for v in PLACE[k]]
        r = np.stack(
            [np.asarray(Image.fromarray(a[..., i].astype(np.float32)).resize((w, h), Image.LANCZOS)) for i in range(4)], -1
        )
        A[y : y + h, x : x + w] = np.clip(r, 0, 1)
    return A
