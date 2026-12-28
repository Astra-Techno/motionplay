"""Puts what hall.py worked out into the files the game loads (art/hall/). Quick: a few seconds.
Run after hall.py: python scripts/wall_volley/hall_pack.py"""

import json
import pickle
import struct
from pathlib import Path

import numpy as np
from PIL import Image

from hall_paint import ART

RAW = Path('/tmp/wall-volley-hall')
OUT = ART / 'hall'
OUT.mkdir(exist_ok=True)
SIZE = 2048
UNIT = 3000  # corners are kept in thirds of a millimetre


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def film(x, e=1.0):
    """How a camera would show this much light: soft in the brightest and darkest parts."""
    x = np.maximum(x, 0) * e
    return srgb(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14))


def vivid(x, e=1.0, keep=0.65):
    """The same, but bright lights keep their colour instead of turning white."""
    m = x.max(-1, keepdims=True) + 1e-6
    keep = keep * np.clip((m * e - 0.5) / 1.2, 0, 1)
    return film(x, e) * (1 - keep) + film(m, e) * srgb(x / m) * keep


def raw(n):
    return np.load(RAW / (n + '.npy'))


def resized(a, w, h):
    return np.stack([np.asarray(Image.fromarray(a[..., i].astype(np.float32)).resize((w, h), Image.LANCZOS)) for i in range(3)], -1)


def save(a, name, quality, small=None):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1'))
    im.save(OUT / (name + '.webp'), quality=quality, method=6)
    if small:
        im.resize((small, small * im.height // im.width), Image.LANCZOS).save(OUT / (name + '-small.webp'), quality=quality + 2, method=6)


# --- one picture with all walls ---------------------------------------------------------------------
P = {
    'wall': (0, 0, 1248, 702),
    'back': (0, 710, 1248, 593),
    'left': (1264, 0, 768, 521),
    'right': (1264, 529, 768, 521),
    'boardL': (0, 1311, 900, 49),
    'boardR': (0, 1368, 900, 49),
    'sign': (916, 1311, 640, 120),
    'roof': (0, 1425, 512, 410),
    'bannerL': (1584, 1060, 190, 974),
    'bannerR': (1794, 1060, 190, 974),
}
WHITE = (720, 1600, 64, 64)
LIGHT = {'wall': 0.95, 'back': 0.95, 'left': 0.95, 'right': 0.95, 'boardL': 1.3, 'boardR': 1.3, 'sign': 1.0, 'roof': 1.0, 'bannerL': 0.85, 'bannerR': 0.85}
A = np.zeros((SIZE, SIZE, 3))
A[:] = (0.02, 0.025, 0.05)
for k, (x, y, w, h) in P.items():
    a = np.pad(resized(vivid(raw(k), LIGHT[k]), w, h), ((8, 8), (8, 8), (0, 0)), 'edge')
    y0, x0 = max(0, y - 8), max(0, x - 8)
    A[y0 : y + h + 8, x0 : x + w + 8] = a[y0 - (y - 8) :, x0 - (x - 8) :][: SIZE - y0, : SIZE - x0]
x, y, w, h = WHITE
A[y : y + h, x : x + w] = 1
save(A, 'walls', 88, 1024)


# --- shapes ------------------------------------------------------------------------------------------
def rect(k):
    x, y, w, h = P[k]
    return x / SIZE, 1 - (y + h) / SIZE, (x + w) / SIZE, 1 - y / SIZE


parts = {}


def add(name, q, uv, col):
    """Quads with place in the picture and colour for each corner; equal corners become one."""
    p = np.round(np.asarray(q, float).reshape(-1, 3) * UNIT).astype(int)
    u = np.round(np.asarray(uv, float).reshape(-1, 2) * 65535).astype(int)
    c = np.round(np.clip(np.asarray(col, float).reshape(-1, 3), 0, 1) * 255).astype(int)
    t = np.arange(len(p)).reshape(-1, 4)[:, [0, 1, 2, 0, 2, 3]]
    o = parts.setdefault(name, dict(p=[], u=[], c=[], t=[], n=0))
    o['p'].append(p), o['u'].append(u), o['c'].append(c), o['t'].append(t + o['n'])
    o['n'] += len(p)


def flat(name, k, mid, right, up, w, h):
    mid, r, u = np.array(mid, float), np.array(right, float) * w / 2, np.array(up, float) * h / 2
    u0, v0, u1, v1 = rect(k)
    ring = [mid - r - u, mid + r - u, mid + r + u, mid - r + u]
    uv = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    seen = np.cross(np.array(right, float), np.array(up, float))  # in a left-handed room this looks away
    if np.dot(np.cross(ring[1] - ring[0], ring[2] - ring[0]), -seen) > 0:
        ring, uv = ring[::-1], uv[::-1]
    add(name, ring, uv, np.ones((4, 3)))


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
WY = 0.55 + 2.7
flat('hall', 'wall', (0, WY, 10.01), X, Y, 9.6, 5.4)
flat('hall', 'back', (0, 4.75, 10.47), X, Y, 20, 9.5)
flat('hall', 'left', (-9.87, 4.75, 3.6), Z, Y, 14, 9.5)
flat('hall', 'right', (9.87, 4.75, 3.6), (0, 0, -1), Y, 14, 9.5)
flat('hall', 'roof', (0, 9.2, 2.6), X, (0, 0, -1), 20, 16)
flat('hall', 'boardL', (-6.2, 0.25, 4.2), Z, Y, 8.4, 0.46)
flat('hall', 'boardR', (6.2, 0.25, 4.2), (0, 0, -1), Y, 8.4, 0.46)
flat('sign', 'sign', (0, 6.73, 9.95), X, Y, 4.6, 0.86)

S = pickle.load(open(RAW / 'shapes.pkl', 'rb'))
L = np.load(RAW / 'solids.npz')
wx, wy, ww, wh = WHITE
WU = ((wx + ww / 2) / SIZE, 1 - (wy + wh / 2) / SIZE)
for name, (q, _) in S['solids'].items():
    q = q[: len(L[name])]
    c = L[name].reshape(-1, 3)
    p = np.round(q.reshape(-1, 3), 4)
    n = np.repeat(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), 4, 0)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    # neighbours on the same face share their light, which also evens out its grain
    _, inv = np.unique(np.concatenate([p, np.round(n, 1)], 1), axis=0, return_inverse=True)
    inv = inv.ravel()
    s = np.stack([np.bincount(inv, c[:, i]) for i in range(3)], 1) / np.bincount(inv)[:, None]
    add('hall', q, np.tile(WU, (len(p), 1)), vivid(s[inv], 0.95))

# What shows when the sign is off.
q = [(-2.34, 6.24, 9.96), (-2.34, 7.22, 9.96), (2.34, 7.22, 9.96), (2.34, 6.24, 9.96)]
add('hall', q[::-1], np.tile(WU, (4, 1)), np.tile((0.035, 0.04, 0.07), (4, 1)))

# Banners hang in soft folds; the light in them is in the picture.
for s, k in ((-1, 'bannerL'), (1, 'bannerR')):
    flat('hall', k, (s * 5.75, 3.1, 9.6), X, Y, 1.1, 5.64)
for k, c in (('orange', (1.0, 0.50, 0.16)), ('cyan', (0.42, 0.86, 1.0))):
    q = S['strips'][k]
    add(k, q, np.tile(WU, (len(q) * 4, 1)), np.tile(c, (len(q) * 4, 1)))

head, blob = [], b''
pad = lambda b: b + b'\0' * (-len(b) % 4)
for name, o in parts.items():
    a = np.concatenate([np.concatenate(o['p']), np.concatenate(o['u']), np.concatenate(o['c'])], 1)
    uq, inv = np.unique(a, axis=0, return_inverse=True)
    t = inv.ravel()[np.concatenate(o['t']).ravel()]
    assert len(uq) < 65536
    head.append(dict(name=name, at=len(blob), vertices=len(uq), indices=len(t)))
    blob += pad(uq[:, :3].astype('<i2').tobytes())
    blob += pad(uq[:, 3:5].astype('<u2').tobytes())
    blob += np.concatenate([uq[:, 5:], np.full((len(uq), 1), 255)], 1).astype('u1').tobytes()
    blob += pad(t.astype('<u2').tobytes())
    print(name, len(uq), 'corners', len(t) // 3, 'triangles')
j = json.dumps(dict(unit=UNIT, parts=head), separators=(',', ':')).encode()
j += b' ' * (-len(j) % 4)
(OUT / 'hall.bin').write_bytes(struct.pack('<I', len(j)) + j + blob)

# --- the floor ---------------------------------------------------------------------------------------
light, shine = raw('floor DIFFUSE'), raw('floor GLOSSY')
E = 0.74
paints = np.load(RAW / 'paints.npz')
h, w = light.shape[:2]
xs = -10 + (np.arange(w) + 0.5) / w * 20
zs = 10.6 - (np.arange(h) + 0.5) / h * 16.6
court = ((np.abs(xs)[None] < 4.7) & (zs[:, None] > -4) & (zs[:, None] < 10))[..., None]
albedo = np.where(court, paints['paint'].mean((0, 1)), paints['wood'].mean((0, 1)))
knee = lambda x: np.where(x < 0.75, x, 0.75 + 0.25 * (1 - np.exp(-(x - 0.75) / 0.25)))
lit = knee(light * E)
save(srgb(lit), 'light', 90)
d = albedo * lit
save(srgb(knee(d + shine * E * 1.35)) - srgb(d), 'shine', 88)
for k, q in (('wood', 90), ('paint', 90)):
    save(srgb(paints[k]), k, q, 512)
for f in sorted(OUT.iterdir()):
    print(f.name, f.stat().st_size // 1024, 'KB')
