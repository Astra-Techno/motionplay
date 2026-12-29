"""Sprite atlas of the stamp brushes in Paint Your World. All artwork is procedural and our own.

    python3 scripts/paint_world/atlas.py                    writes atlas.webp and atlas-small.webp
    python3 scripts/paint_world/atlas.py --only 8,20-23 --sheet out.png     renders some cells as a proof
    python3 scripts/paint_world/atlas.py --preview out.png  also writes the tinted contact sheet

The atlas is a data texture, 8x8 cells of 256 px, row 0 at the top:
  R  shade     0.5 neutral, below towards black, above towards white
  G  tint      0 = tint A, 0.5 = tint B, 1 = tint C (accent)
  B  coverage  R and G are bled outward from the edge so that filtering shows no fringe

Flowers, leaves and cloth are small 3D surfaces with a depth buffer, a shadow map and ambient
occlusion. Crystals are ray traced with refraction. The rest are distance fields and height fields.
Light always comes softly from the top left. Everything is drawn at four times the final size.
"""

import argparse
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CELL = 256
SS = 4
N = CELL * SS
PX = 2.0 / N  # one supersampled pixel in cell units; a cell spans -1..1, y up
FINE = 2.0 / CELL  # one final pixel
LIGHT = np.array([-0.46, 0.60, 0.655])
LIGHT = LIGHT / np.linalg.norm(LIGHT)
F = np.float32
_ax = ((np.arange(N) + 0.5) / N * 2 - 1).astype(F)
X, Y = np.meshgrid(_ax, -_ax)
RAD = np.hypot(X, Y)
ANG = np.arctan2(Y, X)
TAU = 2 * np.pi


# ---------------------------------------------------------------- small helpers


def clip01(a):
    return np.clip(a, 0.0, 1.0)


def mix(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def aa(d):
    """Coverage of a signed distance (negative inside)."""
    return clip01(0.5 - d / PX)


_freq = {}


def blur(img, sigma):
    """Gaussian blur, sigma in cell units."""
    n = img.shape[0]
    if n not in _freq:
        fy = np.fft.fftfreq(n)[:, None].astype(F)
        fx = np.fft.rfftfreq(n)[None, :].astype(F)
        _freq[n] = fx * fx + fy * fy
    s = sigma * n / 2
    return np.fft.irfft2(np.fft.rfft2(img) * np.exp(-2 * np.pi**2 * s * s * _freq[n]), s=img.shape).astype(F)


def shift(img, dx, dy):
    return np.roll(img, (-int(round(dy / PX)), int(round(dx / PX))), (0, 1))


def sample(img, x, y):
    """Bilinear lookup of a cell-sized image at cell coordinates."""
    fx = np.clip((x + 1) / PX - 0.5, 0, N - 1.001)
    fy = np.clip((1 - y) / PX - 0.5, 0, N - 1.001)
    ix, iy = fx.astype(int), fy.astype(int)
    fx, fy = fx - ix, fy - iy
    a = img[iy, ix] * (1 - fx) + img[iy, ix + 1] * fx
    b = img[iy + 1, ix] * (1 - fx) + img[iy + 1, ix + 1] * fx
    return a * (1 - fy) + b * fy


# ---------------------------------------------------------------- noise


def _hash(ix, iy, seed):
    h = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + seed * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296.0


def noise(x, y, seed=0):
    """Gradient noise, about -1..1."""
    ix, iy = np.floor(x), np.floor(y)
    fx, fy = x - ix, y - iy
    ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10)
    uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    out = 0
    for ox in (0, 1):
        for oy in (0, 1):
            a = _hash(ix + ox, iy + oy, seed) * TAU
            g = np.cos(a) * (fx - ox) + np.sin(a) * (fy - oy)
            out = out + g * (ux if ox else 1 - ux) * (uy if oy else 1 - uy)
    return out * 1.5


def noise3(x, y, z, seed=0):
    """Three crossed sheets of plane noise: near enough to solid noise for stone."""
    return (noise(x + 0.31 * z, y - 0.27 * z, seed) + noise(y + 0.29 * x + 7, z - 0.33 * x, seed + 1) + noise(z + 0.23 * y + 3, x - 0.35 * y, seed + 2)) / 1.8


def fbm(x, y, seed=0, octaves=5, gain=0.5, ridged=False):
    out, amp, tot = 0, 1.0, 0
    for o in range(octaves):
        n = noise(x, y, seed + o * 17)
        out = out + amp * ((1 - 2 * np.abs(n)) if ridged else n)
        tot += amp
        x, y = 1.6 * x - 1.2 * y + 3.1, 1.2 * x + 1.6 * y - 1.7
        amp *= gain
    return out / tot


# ---------------------------------------------------------------- curves, strokes, polygons


def spline(pts, n=24, closed=False):
    """Catmull-Rom (centripetal-like tension) through points of any dimension."""
    p = np.asarray(pts, float)
    if closed:
        p = np.vstack([p[-1], p, p[0], p[1]])
    else:
        p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    if not closed:
        out.append(p[-2][None])
    return np.vstack(out)


def dist_line(pts, w0=0.0, reach=0.05, closed=False, field=None):
    """Signed distance to a polyline of varying half width w0 (scalar or per point), near it only."""
    p = np.asarray(pts, float)
    w = np.broadcast_to(np.asarray(w0, float), (len(p),))
    if closed:
        p, w = np.vstack([p, p[:1]]), np.append(w, w[0])
    d = np.full((N, N), 9.0, F) if field is None else field
    for i in range(len(p) - 1):
        a, b, wa, wb = p[i], p[i + 1], w[i], w[i + 1]
        m = max(wa, wb) + reach
        x0 = max(int((min(a[0], b[0]) - m + 1) / PX), 0)
        x1 = min(int((max(a[0], b[0]) + m + 1) / PX) + 2, N)
        y0 = max(int((1 - max(a[1], b[1]) - m) / PX), 0)
        y1 = min(int((1 - min(a[1], b[1]) + m) / PX) + 2, N)
        if x1 <= x0 or y1 <= y0:
            continue
        x, y = X[y0:y1, x0:x1] - F(a[0]), Y[y0:y1, x0:x1] - F(a[1])
        e = b - a
        t = np.clip((x * F(e[0]) + y * F(e[1])) / F(e @ e + 1e-12), 0, 1)
        dd = np.hypot(x - t * F(e[0]), y - t * F(e[1])) - (F(wa) + t * F(wb - wa))
        np.minimum(d[y0:y1, x0:x1], dd, out=d[y0:y1, x0:x1])
    return d


def poly(pts):
    """Filled polygon, anti-aliased."""
    k = 2
    im = Image.new("L", (N * k, N * k), 0)
    p = np.asarray(pts, float)
    ImageDraw.Draw(im).polygon([((x + 1) * N * k / 2, (1 - y) * N * k / 2) for x, y in p], fill=255)
    return np.asarray(im.reduce(k), F) / 255


def sdf_poly(pts, reach=0.4):
    """Signed distance to a closed outline, negative inside, limited to reach."""
    d = np.minimum(dist_line(pts, 0, reach, True), reach)
    return np.where(poly(pts) > 0.5, -d, d)


# ---------------------------------------------------------------- the cell being painted


class Cell:
    """Premultiplied shade and tint under coverage."""

    def __init__(self):
        self.a = np.zeros((N, N), F)
        self.r = np.zeros((N, N), F)
        self.g = np.zeros((N, N), F)

    def over(self, a, shade, tint):
        a = clip01(a)
        self.r = self.r * (1 - a) + a * clip01(shade)
        self.g = self.g * (1 - a) + a * clip01(tint)
        self.a = self.a * (1 - a) + a
        return self

    def shadow(self, mask, strength=0.45, soft=0.03, dx=0.018, dy=-0.022):
        self.r = self.r * (1 - strength * clip01(blur(shift(mask, dx, dy), soft)))

    def light(self, amount):
        """Adds light (0..1) to what is there: towards white."""
        self.r = np.where(self.a > 0, self.r + (self.a - self.r) * clip01(amount), 0)

    def dark(self, amount):
        self.r = self.r * (1 - clip01(amount))

    def retint(self, tint, amount):
        self.g = self.g * (1 - amount) + self.a * tint * amount


def relief(h, strength=1.0, spec=0.35, gloss=24, amb=0.42, base=0.5):
    """Shade of a height field (cell units) under the common light."""
    gy, gx = np.gradient(h, PX)
    nx, ny = -gx * strength, gy * strength
    nz = 1 / np.sqrt(1 + nx * nx + ny * ny)
    return light_normal(nx * nz, ny * nz, nz, spec, gloss, amb, base)


HALF = unit(LIGHT + np.array([0, 0, 1.0]))


def light_normal(nx, ny, nz, spec=0.35, gloss=24, amb=0.42, base=0.5):
    dif = clip01((nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) * 0.8 + 0.2)
    s = base * (amb + (1.12 - amb) * dif / 0.724)
    hl = clip01(nx * HALF[0] + ny * HALF[1] + nz * HALF[2]) ** gloss
    return s + (1 - s) * spec * hl


# ---------------------------------------------------------------- 3D surfaces


def rot_x(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_y(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rot_z(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Scene:
    """Dense point splatting of parametric surfaces with depth buffer and shadow map; z faces the viewer."""

    def __init__(self, view=None, scale=1.0, offset=(0, 0)):
        self.view = np.eye(3) if view is None else view
        self.scale, self.off = scale, offset
        n = N * N
        self.z = np.full(n, -9.0, F)
        self.nrm = np.zeros((n, 3), F)
        self.att = np.zeros((n, 4), F)  # tint, albedo, spec, translucency
        self.lz = np.full(n, -9.0, F)
        lx = unit(np.cross([0, 1, 0], LIGHT))
        self.lm = np.stack([lx, np.cross(LIGHT, lx), LIGHT])

    def surf(self, fn, tint=0.0, alb=1.0, spec=0.15, trans=0.2, back=0.9, density=1.35):
        """fn(u, v) -> x, y, z with u, v in 0..1; tint and alb may be functions of (u, v)."""
        g = np.linspace(0, 1, 40)
        p = np.stack(np.broadcast_arrays(*fn(*np.meshgrid(g, g))), -1) @ self.view.T * self.scale
        s = N / 2 * 39 * density
        nu = int(np.clip(np.linalg.norm(np.diff(p[..., :3], axis=1), axis=-1).max() * s, 8, 3400))
        nv = int(np.clip(np.linalg.norm(np.diff(p[..., :3], axis=0), axis=-1).max() * s, 8, 3400))
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv))
        p = np.stack(np.broadcast_arrays(*fn(u, v)), -1) @ self.view.T * self.scale
        nn = np.cross(np.gradient(p, axis=1), np.gradient(p, axis=0))
        nn /= np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-12
        flip = nn[..., 2] < 0
        nn[flip] *= -1
        # Which side is seen: the function's own front is where the un-flipped normal faces the viewer.
        a = np.broadcast_to(alb(u, v) if callable(alb) else alb, u.shape) * np.where(flip, back, 1.0)
        t = np.broadcast_to(tint(u, v) if callable(tint) else tint, u.shape)
        sp = np.broadcast_to(spec(u, v) if callable(spec) else spec, u.shape)
        p[..., 0] += self.off[0]
        p[..., 1] += self.off[1]
        self._put(p.reshape(-1, 3), nn.reshape(-1, 3), np.stack([t, a, sp, np.full(u.shape, trans)], -1).reshape(-1, 4))

    def _put(self, p, nn, att):
        ix = ((p[:, 0] + 1) / PX).astype(int)
        iy = ((1 - p[:, 1]) / PX).astype(int)
        ok = (ix >= 0) & (ix < N) & (iy >= 0) & (iy < N)
        idx = iy * N + ix
        ok &= p[:, 2] > self.z[np.clip(idx, 0, N * N - 1)]
        k = np.flatnonzero(ok)
        k = k[np.argsort(p[k, 2], kind="stable")]
        i = idx[k]
        self.z[i], self.nrm[i], self.att[i] = p[k, 2], nn[k], att[k]
        q = p @ self.lm.T
        ix = ((q[:, 0] + 1.5) / 3 * N).astype(int)
        iy = ((1.5 - q[:, 1]) / 3 * N).astype(int)
        ok = (ix >= 0) & (ix < N) & (iy >= 0) & (iy < N)
        np.maximum.at(self.lz, (iy * N + ix)[ok], q[ok, 2].astype(F))

    def ball(self, c, r, tint=1.0, alb=1.0, spec=0.3, squash=1.0):
        def fn(u, v):
            a, b = u * TAU, (v - 0.5) * np.pi
            return c[0] + r * np.cos(b) * np.cos(a), c[1] + r * np.cos(b) * np.sin(a), c[2] + r * squash * np.sin(b)

        self.surf(fn, tint, alb, spec, 0.1)

    def tube(self, pts, rad, tint=0.0, alb=1.0, spec=0.2):
        """Round tube along 3D points with a radius per point."""
        p = np.asarray(pts, float)
        rad = np.broadcast_to(np.asarray(rad, float), (len(p),))
        s = np.linspace(0, 1, len(p))
        tan = np.gradient(p, axis=0)
        tan /= np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9
        ref = np.array([0.13, 0.21, 0.97])
        e1 = np.cross(tan, ref)
        e1 /= np.linalg.norm(e1, axis=1, keepdims=True) + 1e-9
        e2 = np.cross(tan, e1)

        def fn(u, v):
            q = [np.interp(v, s, p[:, i]) for i in range(3)]
            r = np.interp(v, s, rad)
            c, d = np.cos(u * TAU) * r, np.sin(u * TAU) * r
            return tuple(q[i] + c * np.interp(v, s, e1[:, i]) + d * np.interp(v, s, e2[:, i]) for i in range(3))

        self.surf(fn, tint, alb, spec, 0.1)

    def shade(self, ao=1.0, ao_scale=1.0, shadow=0.55, amb=0.40, gloss=18, bias=0.02, rim=0.10, gain=1.0, lift=0.72):
        """Deferred light. Returns coverage, shade, tint, occlusion as cell images."""
        cov = (self.z > -8).astype(F).reshape(N, N)
        z = self.z.reshape(N, N)
        nx, ny, nz = (self.nrm[:, i].reshape(N, N) for i in range(3))
        tint, alb, spec, trans = (self.att[:, i].reshape(N, N) for i in range(4))
        floor = z[cov > 0].min()
        zz = np.where(cov > 0, z, floor)
        occ = np.zeros((N, N), F)
        for r, w in ((0.014, 0.30), (0.035, 0.36), (0.09, 0.34)):
            r *= ao_scale
            c = blur(cov, r) + 1e-3
            occ += w * clip01((blur(zz * cov, r) / c - z) / (r * 1.3))
        occ = clip01(1 - ao * occ * 1.25)
        # Soft shadow from the light's depth map.
        lz = self.lz.reshape(N, N)
        p = (np.stack([X, Y, z], -1).reshape(-1, 3) + self.nrm * 0.022)[cov.ravel() > 0]
        q = p @ self.lm.T
        ix = (q[:, 0] + 1.5) / 3 * N
        iy = (1.5 - q[:, 1]) / 3 * N
        lit = np.zeros(len(q), F)
        k = 24
        for i in range(k):
            a, rr = i * 2.39996, 9.0 * np.sqrt((i + 0.5) / k)
            jx = np.clip((ix + rr * np.cos(a)).astype(int), 0, N - 1)
            jy = np.clip((iy + rr * np.sin(a)).astype(int), 0, N - 1)
            lit += 1 - clip01((lz[jy, jx] - q[:, 2] - bias) / 0.05)
        sh = np.zeros(N * N, F)
        sh[cov.ravel() > 0] = lit / k
        # Faces turned away from the light are dark already; no speckled self-shadow on them.
        ndl = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]
        sh = 1 - shadow * (1 - sh.reshape(N, N)) * smooth(0.02, 0.35, ndl)
        dif = clip01((nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) * 0.78 + 0.22)
        dif = dif * sh + trans * 0.35 * (1 - dif)
        lum = alb * (amb * occ + (1.10 - amb) * dif * (0.45 + 0.55 * occ)) * 1.12 * gain
        hl = clip01(nx * HALF[0] + ny * HALF[1] + nz * HALF[2]) ** gloss
        fres = (1 - clip01(nz)) ** 3
        s = 0.5 * np.maximum(lum, 1e-4) ** lift  # lift < 1 opens the shadows: these are paintings of light
        s = s + (1 - s) * clip01((spec * hl * sh + rim * fres * (0.4 + ny * 0.6)) * occ)
        return cov, s * cov, tint * cov, occ


def petal(phi, L, W, a0, a1, roll=0.0, roll_at=0.6, r0=0.0, z0=0.0, cup=1.5, wrap=0.0, tip=2.2, base=0.35, belly=0.5,
          point=0.0, ruffle=0.0, rf=5.0, seed=0, vein=0.0, nv=9, skew=0.0, open_=1.0, lobes=0.0, tuck=0.0):
    """A petal as a surface function of u (across) and v (from base to tip), growing from the axis z.

    a0, a1: angle from the axis at the base and the tip; roll: extra curl after roll_at; cup: curvature across;
    wrap: 1 = the petal wraps round the axis; tip: roundness; point: how pointed; base: width at the base;
    open_ < 1 leaves the far end broad, and lobes then scallops it."""
    s = np.linspace(0, 1, 400)
    alpha = a0 + (a1 - a0) * s + roll * np.clip((s - roll_at) / (1 - roll_at), 0, 1) ** 2
    ds = L / 399
    rr = r0 + np.concatenate([[0], np.cumsum(np.sin(alpha[1:]) * ds)])
    zz = z0 + np.concatenate([[0], np.cumsum(np.cos(alpha[1:]) * ds)])
    rise = base + (1 - base) * np.sin(np.clip(s / (belly * 1.02), 0, 1) * np.pi / 2) ** 1.1
    k = np.clip((s - belly) / (1 - belly), 0, 1)
    fall_round = np.sqrt(np.clip(1 - (k * open_) ** tip, 0, 1))
    fall_point = 1 - k**1.55
    ww = W * rise * mix(fall_round, np.clip(fall_point, 0, 1) ** 0.92, point)
    rng = np.random.default_rng(seed + 991)
    ph = rng.uniform(0, TAU, 4)

    def fn(u, v):
        u = u * 2 - 1
        vv = v * (1 - lobes * (0.5 + 0.5 * np.cos(3 * np.pi * u + ph[2] * 0.12)) * v**3 - 0.6 * lobes * np.abs(u) ** 4)
        r, z, al, w = (np.interp(vv, s, q) for q in (rr, zz, alpha, ww))
        kap = np.maximum(mix(cup, 1 / np.maximum(r, 0.03), wrap), 1e-3)
        th = kap * w * u
        lat = np.sin(th) / kap
        up = (1 - np.cos(th)) / kap
        edge = np.clip(w / W * 1.6, 0, 1)  # nothing may tear the point where the sides meet
        up = up + edge * ruffle * v**2 * (0.35 + 0.65 * np.abs(u)) * (
            np.sin(rf * u * 2.1 + ph[0] + v * 2) + 0.6 * np.sin(rf * 1.9 * u + ph[1] - v * 3))
        up = up + edge * tuck * u * v
        if vein:
            up = up + vein * np.cos(np.pi * nv * u) * np.sin(np.pi * np.clip(v * 0.97, 0, 1)) * (0.4 + 0.6 * (1 - np.abs(u)))
        ca, sa = np.cos(al), np.sin(al)
        pr, pz = r - ca * up, z + sa * up
        f = phi + skew * v
        cf, sf = np.cos(f), np.sin(f)
        return pr * cf - lat * sf, pr * sf + lat * cf, pz

    return fn


CELLS = {}


def cell(i):
    def deco(fn):
        CELLS[i] = fn
        return fn

    return deco


def fit(c, fill=0.86):
    """Scales and centres a finished cell so that its shape spans `fill` of the half width."""
    ys, xs = np.nonzero(c.a > 0.02)
    x0, x1 = _ax[xs.min()], _ax[xs.max()]
    y1, y0 = -_ax[ys.min()], -_ax[ys.max()]
    k = max(x1 - x0, y1 - y0) / (2 * fill)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    gx, gy = X * k + cx, Y * k + cy
    c.r, c.g, c.a = (sample(q, gx, gy).astype(F) for q in (c.r, c.g, c.a))
    return c


# ---------------------------------------------------------------- 0-7 light, snow and ice


@cell(0)
def glow():
    g = np.exp(-((RAD / 0.33) ** 2)) * smooth(0.90, 0.55, RAD)
    return Cell().over(g, 0.5 + 0.42 * np.exp(-((RAD / 0.17) ** 2)), 0.5 * np.exp(-((RAD / 0.30) ** 2)))


@cell(1)
def sparkle():
    end = smooth(0.90, 0.40, RAD)

    def ray(x, y, ln, w):
        return np.exp(-np.abs(y) / (w * (1 - np.minimum(np.abs(x) / ln, 1)) ** 1.3 + 1e-4)) * clip01(1 - np.abs(x) / ln) ** 0.9

    a = np.maximum(ray(X, Y, 0.90, 0.030), ray(Y, X, 0.90, 0.030))
    p, q = (X + Y) / np.sqrt(2), (X - Y) / np.sqrt(2)
    a = np.maximum(a, 0.62 * np.maximum(ray(p, q, 0.42, 0.017), ray(q, p, 0.42, 0.017)))
    core = np.exp(-((RAD / 0.085) ** 2))
    a = clip01(a * 1.15 + core + 0.30 * np.exp(-((RAD / 0.20) ** 2))) * end
    return Cell().over(a, 0.5 + 0.48 * smooth(0.25, 0.95, a), 0.75 * smooth(0.05, 0.8, a))


@cell(2)
def glint():
    a = np.zeros_like(X)
    for k in range(6):
        b = k * np.pi / 6 + np.pi / 2
        ln, w, g = (0.88, 0.021, 1.0) if k % 2 == 0 else (0.40, 0.012, 0.55)
        x, y = X * np.cos(b) + Y * np.sin(b), -X * np.sin(b) + Y * np.cos(b)
        t = np.minimum(np.abs(x) / ln, 1)
        a = np.maximum(a, g * np.exp(-np.abs(y) / (w * (1 - t) ** 1.2 + 1e-4)) * (1 - t))
    ring = 0.16 * np.exp(-(((RAD - 0.33) / 0.016) ** 2))
    a = clip01(a * 1.1 + np.exp(-((RAD / 0.075) ** 2)) + 0.28 * np.exp(-((RAD / 0.17) ** 2)) + ring)
    return Cell().over(a, 0.5 + 0.48 * smooth(0.3, 0.95, a), 0.8 * smooth(0.05, 0.7, a))


@cell(3)
def ring():
    d = RAD - 0.76
    a = 0.92 * np.exp(-((d / 0.022) ** 2)) + 0.24 * np.exp(-((d / 0.060) ** 2))
    return Cell().over(a, 0.52 + 0.34 * np.exp(-((d / 0.014) ** 2)), 0.5 + 0.5 * np.cos(ANG - 2.3) * 0.9)


@cell(4)
def bokeh():
    d = RAD - 0.80
    disc = clip01(0.5 - d / 0.035)
    rim = np.exp(-(((d + 0.035) / 0.030) ** 2))
    a = disc * (0.36 + 0.10 * smooth(-0.8, 0.8, Y - X * 0.6)) + 0.42 * rim
    onion = 0.004 * np.cos(RAD * 60) * disc
    return Cell().over(a, 0.52 + 0.24 * rim + onion, 0.10 + 0.55 * rim + 0.25 * smooth(0.3, -0.8, Y))


class Flake:
    """Six-fold ice relief: elements are placed in one arm and folded round; roofs give the facets."""

    def __init__(self):
        a = np.mod(ANG - np.pi / 2 + np.pi / 6, np.pi / 3) - np.pi / 6
        self.u, self.v = RAD * np.cos(a), np.abs(RAD * np.sin(a))
        self.h = np.zeros_like(X)
        self.d = np.full_like(X, 9.0)
        self.line = np.zeros_like(X)
        self.cut = np.zeros_like(X)

    def rod(self, u0, v0, u1, v1, w0, w1, lift=0.0):
        e0, e1 = u1 - u0, v1 - v0
        t = np.clip(((self.u - u0) * e0 + (self.v - v0) * e1) / (e0 * e0 + e1 * e1), 0, 1)
        w = w0 + (w1 - w0) * t
        d = np.hypot(self.u - u0 - t * e0, self.v - v0 - t * e1) - w
        self.h = np.maximum(self.h, np.where(d < 0, -d + lift, 0))
        self.d = np.minimum(self.d, d)

    def branch(self, u, length, w0, w1, lift=0.0, leaves=0):
        c, s = 0.5, np.sqrt(0.75)
        self.rod(u, 0, u + length * c, length * s, w0, w1, lift)
        for k in range(leaves):
            q = (k + 1) / (leaves + 1)
            pu, pv = u + length * q * c, length * q * s
            l = length * 0.36 * (1 - q * 0.6)
            self.rod(pu, pv, pu + l, pv, w0 * 0.70, w1 * 0.8, lift)
            self.rod(pu, pv, pu - l * 0.5, pv + l * s, w0 * 0.70, w1 * 0.8, lift)

    def plate(self, cu, cv, r, bevel=0.03, lift=0.0, stretch=1.0):
        """Hexagonal plate with a bevelled rim."""
        x, y = np.abs(self.u - cu) / stretch, np.abs(self.v - cv)
        d = np.maximum(x * 1.0, x * 0.5 + y * np.sqrt(0.75)) - r
        self.h = np.maximum(self.h, np.where(d < 0, np.minimum(-d, bevel) + lift, 0))
        # Six cut facets round the middle of the plate, light and dark in turn.
        a = np.arctan2(self.v - cv, (self.u - cu) / stretch)
        fac = np.where(np.abs(a) < np.pi / 6, 0.14, np.where(np.abs(a) < np.pi / 2, 0.02, np.where(np.abs(a) < np.pi * 5 / 6, 0.10, -0.03)))
        self.cut = np.where(d < -bevel * 0.6, fac * (0.6 + 0.4 * lift / 0.03) + 0.05, self.cut)
        self.d = np.minimum(self.d, d)
        return d

    def groove(self, d, w, depth):
        g = np.exp(-((d / w) ** 2)) * (self.d < 0)
        self.h = self.h - 0.5 * depth * g
        self.line = np.maximum(self.line, 0.22 * g)

    def finish(self):
        h = blur(self.h.astype(F), 0.0022)
        # Half directional light, half a glassy glow that is the same on all six arms.
        rel = relief(h, 0.95, 0.70, 22, 0.34, 0.56)
        s = 0.62 * rel + 0.38 * (0.50 + 0.45 * smooth(0.0, 0.030, h)) + 0.05
        s = s + 0.14 * np.exp(-((self.d / 0.009) ** 2)) + self.line + self.cut + 0.03
        s = 0.36 + 1.05 * (s - 0.63) + 0.05 * smooth(0.6, 0.0, RAD)
        s = np.where(s > 0.36, s, 0.36 + 0.5 * (s - 0.36))
        # Deep ice keeps tint A; only what catches the light turns to B and C.
        t = clip01(0.90 * smooth(0.42, 0.80, s) + 0.06 * np.sin(RAD * 16))
        return fit(Cell().over(aa(self.d) * (0.86 + 0.14 * smooth(-0.022, -0.004, self.d) + 0.14 * smooth(0.022, 0.034, h)), s, t), 0.88)


@cell(5)
def snow_a():
    f = Flake()
    f.rod(0, 0, 0.86, 0, 0.030, 0.015, 0.006)
    for u, l, k in ((0.20, 0.13, 0), (0.33, 0.27, 2), (0.47, 0.32, 3), (0.60, 0.22, 2), (0.71, 0.14, 1), (0.79, 0.075, 0)):
        f.branch(u, l, 0.0185, 0.0105, 0.0, k)
    f.plate(0.86, 0, 0.034, 0.02, 0.0, 1.35)
    d = f.plate(0, 0, 0.165, 0.022, 0.004)
    f.groove(d + 0.060, 0.007, 0.010)
    f.plate(0, 0, 0.060, 0.02, 0.022)
    return f.finish()


@cell(6)
def snow_b():
    f = Flake()
    f.rod(0, 0, 0.80, 0, 0.034, 0.024, 0.004)
    # Sector plates: broad ends with ribs, joined by an inner star.
    d = f.plate(0.655, 0, 0.165, 0.020, 0.0, 1.18)
    f.groove(d + 0.045, 0.0075, 0.008)
    f.groove(d + 0.100, 0.0065, 0.006)
    for b, l in ((0.55, 0.105), (0.64, 0.085)):
        f.rod(b, 0, b + l * 0.5, l * np.sqrt(0.75), 0.010, 0.006, 0.017)
    f.rod(0.50, 0, 0.80, 0, 0.017, 0.010, 0.020)
    f.branch(0.36, 0.215, 0.021, 0.016, 0.0, 0)
    u, l = 0.36, 0.215
    f.plate(u + l * 0.5, l * np.sqrt(0.75), 0.040, 0.018, 0.004)
    f.branch(0.24, 0.10, 0.017, 0.010)
    f.rod(0.83, 0, 0.93, 0, 0.018, 0.008, 0.004)
    f.branch(0.855, 0.050, 0.010, 0.007)
    d = f.plate(0, 0, 0.215, 0.022, 0.003)
    f.groove(d + 0.055, 0.007, 0.011)
    f.groove(f.v, 0.006, 0.006)
    f.plate(0, 0, 0.095, 0.022, 0.016)
    f.plate(0, 0, 0.040, 0.02, 0.034)
    return f.finish()


@cell(7)
def frost():
    rng = np.random.default_rng(8)
    c = Cell()
    solids = []
    n = 18
    for k in range(n):  # long and short needles in turn, almost regular
        a = k / n * TAU + rng.normal(0, 0.05)
        ln = (0.90, 0.56, 0.72)[k % 3] * rng.uniform(0.94, 1.04)
        m = rot_z(a) @ rot_x((-0.10, -0.62, -0.36)[k % 3]) @ rot_y(rng.uniform(0, 3))
        l = ln * 0.52
        solids.append((quartz(l, (0.062, 0.050, 0.056)[k % 3], 0.24, rng, foot=0.05), m, m @ np.array([0, l, 0]) + np.array([0, 0, -0.10])))
    for k in range(10):
        a = k * 2.399963
        m = rot_z(a) @ rot_x(-1.0) @ rot_y(rng.uniform(0, 3))
        solids.append((quartz(0.12, 0.040, 0.10, rng, foot=0.05), m, m @ np.array([0, 0.12, 0]) + np.array([0, 0, 0.08])))
    trace_group(c, solids, 1.31, bright=1.25, line_w=0.006)
    return fit(c, 0.88)


# ---------------------------------------------------------------- 8-15 flowers


def finish(scene, c=None, **kw):
    c = c or Cell()
    cov, s, t, occ = scene.shade(**kw)
    # Shadows of pale tint B turn grey; let them glow in the deeper tint A instead.
    t = np.where(t < 0.5, t * (0.25 + 0.75 * smooth(0.25, 0.9, occ)), t)
    return c.over(cov, np.where(cov > 0, s, 0), np.where(cov > 0, t, 0)), occ


GOLD = 2.399963


@cell(8)
def rose():
    s = Scene(rot_x(-0.30) @ rot_z(0.5), 0.74)
    rng = np.random.default_rng(4)
    n = 34
    for k in range(n):
        q = k / (n - 1)  # 0 = heart of the bloom, 1 = outermost petal
        phi = k * GOLD + rng.normal(0, 0.10)
        lean = mix(-0.05, 1.18, q**1.05) + rng.normal(0, 0.03)
        L = mix(0.60, 1.02, q**0.8) * rng.uniform(0.97, 1.04)
        fn = petal(phi, L, mix(0.17, 0.56, q**0.7), lean + mix(0.10, 0.12, q), lean + mix(-0.12, 0.10, q),
                   roll=mix(0.25, 1.75, q**0.7), roll_at=mix(0.80, 0.66, q), r0=mix(0.015, 0.10, q**0.8),
                   z0=mix(0.10, -0.30, q), wrap=mix(0.95, 0.30, q**0.6), cup=1.1, tip=mix(2.6, 2.9, q),
                   base=0.55, belly=0.60, ruffle=mix(0.004, 0.016, q), rf=2.3, seed=k, skew=0.10,
                   tuck=mix(0.02, 0.05, q), point=0.10, vein=0.0012, nv=11)
        s.surf(fn, lambda u, v, q=q: clip01(0.08 + 0.5 * smooth(0.72, 1.0, v) * (0.45 + 0.55 * q)),
               lambda u, v, q=q: (0.62 + 0.46 * smooth(0.15, 0.95, v)) * mix(0.92, 1.05, q), 0.16, 0.45, back=0.98)
    c, occ = finish(s, ao=1.15, ao_scale=1.0, shadow=0.55, amb=0.42, gloss=14, gain=1.12)
    return fit(c)


@cell(9)
def gerbera():
    s = Scene(rot_x(-0.22), 0.9)
    rng = np.random.default_rng(9)
    for ring, (n, L, W, lean, z) in enumerate(((21, 0.84, 0.098, 1.50, 0.0), (21, 0.76, 0.088, 1.34, 0.03),
                                               (18, 0.50, 0.062, 1.12, 0.05), (22, 0.33, 0.034, 0.80, 0.06))):
        for k in range(n):
            phi = (k + 0.5 * (ring % 2)) / n * TAU + rng.normal(0, 0.03)
            l = L * rng.uniform(0.94, 1.05)
            fn = petal(phi, l, W * rng.uniform(0.93, 1.07), lean - 0.42, lean + 0.12 + rng.normal(0, 0.06), roll=0.35, r0=0.10,
                       z0=z, cup=4.5, tip=2.6, base=0.45, belly=0.66, vein=0.0045, nv=3, point=0.10,
                       seed=ring * 50 + k, tuck=rng.normal(0, 0.02))
            s.surf(fn, lambda u, v, r=ring: clip01(0.42 * (1 - smooth(0.05, 0.55, v)) + 0.12 * (r > 1)),
                   lambda u, v: 0.72 + 0.36 * smooth(0, 0.7, v), 0.12, 0.35)
    m = 210
    for k in range(m):  # disc florets on a sunflower spiral
        r = 0.205 * np.sqrt((k + 0.5) / m)
        a = k * GOLD
        q = r / 0.205
        s.ball((r * np.cos(a), r * np.sin(a), 0.155 - 0.05 * q**2 + 0.018 * (q > 0.62)), mix(0.0105, 0.0165, q),
               mix(0.62, 1.0, smooth(0.25, 0.8, q)), mix(0.62, 1.08, smooth(0.1, 0.8, q)), 0.3, 1.6)
    c, occ = finish(s, ao=1.0, shadow=0.55, amb=0.44, gain=1.1)
    return fit(c)


@cell(10)
def lotus():
    s = Scene(rot_x(-0.86), 0.82)
    rng = np.random.default_rng(3)
    rings = ((11, 0.98, 0.215, 1.30, 0.95, 0.10, -0.03), (10, 0.96, 0.225, 0.98, 0.50, 0.10, 0.00),
             (9, 0.88, 0.205, 0.80, 0.30, 0.10, 0.02), (8, 0.66, 0.170, 0.72, 0.16, 0.12, 0.03))
    for ring, (n, L, W, a0, a1, r0, z0) in enumerate(rings):
        for k in range(n):
            phi = (k + 0.5 * (ring % 2)) / n * TAU + 0.16 * ring + rng.normal(0, 0.035)
            fn = petal(phi, L * rng.uniform(0.96, 1.04), W * rng.uniform(0.95, 1.05), a0 + 0.25, a1 + rng.normal(0, 0.05), roll=0.45,
                       roll_at=0.75, r0=r0, z0=z0, cup=3.1, base=0.38, belly=0.56, point=0.62, tip=2.0, vein=0.0016, nv=9,
                       seed=ring * 20 + k)
            s.surf(fn, lambda u, v: clip01(0.46 - 0.46 * smooth(0.25, 0.95, v + 0.10 * np.abs(2 * u - 1))
                                           + 0.03 * np.cos((u * 2 - 1) * 28)),
                   lambda u, v: 0.80 + 0.24 * smooth(0, 0.6, v) - 0.05 * smooth(0.8, 1, np.cos((u * 2 - 1) * 28)), 0.14, 0.55, back=0.97)
    s.surf(lambda u, v: (0.17 * np.sqrt(v) * np.cos(u * TAU), 0.17 * np.sqrt(v) * np.sin(u * TAU), 0.30 - 0.02 * v), 0.80, 0.9)
    s.surf(lambda u, v: ((0.10 + 0.07 * v) * np.cos(u * TAU), (0.10 + 0.07 * v) * np.sin(u * TAU), 0.05 + 0.23 * v), 0.80, 0.8)
    for k in range(13):
        r, a = 0.145 * np.sqrt((k + 0.4) / 13), k * GOLD
        s.ball((r * np.cos(a), r * np.sin(a), 0.303), 0.016, 0.62, 0.8, 0.4)
    for k in range(64):
        a = k * GOLD
        r1 = rng.uniform(0.20, 0.27)
        z1 = rng.uniform(0.25, 0.36)
        p = [((0.13 + (r1 - 0.13) * t**0.8) * np.cos(a), (0.13 + (r1 - 0.13) * t**0.8) * np.sin(a), 0.05 + (z1 - 0.05) * t) for t in np.linspace(0, 1, 6)]
        s.tube(p, 0.0055, 1.0, 1.0)
        s.ball(p[-1], 0.014, 1.0, 1.12, 0.4, 1.5)
    c, occ = finish(s, ao=0.75, shadow=0.36, amb=0.56, gain=1.10, gloss=16)
    return fit(c)


@cell(11)
def plumeria():
    s = Scene(rot_x(-0.32) @ rot_z(0.30), 0.86)
    for k in range(5):
        phi = k / 5 * TAU + np.pi / 2
        fn = petal(phi, 0.98, 0.335, 0.62, 1.46, roll=0.35, roll_at=0.60, r0=0.012, z0=-0.06, cup=0.8, tip=2.3, base=0.12,
                   belly=0.66, vein=0.0011, nv=7, skew=0.20, tuck=0.13, seed=k, point=0.12, ruffle=0.004, rf=1.6)
        s.surf(fn, lambda u, v: clip01(1.0 - 0.55 * smooth(0.10, 0.34, v) - 0.45 * smooth(0.28, 0.66, v + 0.05 * np.cos((u * 2 - 1) * 9))),
               lambda u, v: 0.84 + 0.22 * smooth(0.05, 0.6, v), 0.20, 0.5, back=0.97)
    s.ball((0, 0, 0.0), 0.05, 1.0, 0.55, 0.1)
    c, occ = finish(s, ao=1.0, ao_scale=1.5, shadow=0.55, amb=0.46, gain=1.08, gloss=20)
    return fit(c)


@cell(12)
def marigold():
    s = Scene(rot_x(-0.30), 0.84)
    rng = np.random.default_rng(12)
    n = 132
    for k in range(n):
        q = ((k + 0.5) / n) ** 0.62
        lean = mix(0.0, 1.50, q**1.1) + rng.normal(0, 0.05)
        fn = petal(k * GOLD + rng.normal(0, 0.06), mix(0.40, 0.56, q) * rng.uniform(0.93, 1.07), mix(0.085, 0.165, q), lean * 0.75, lean,
                   roll=mix(0.3, 0.9, q), roll_at=0.6, r0=0.42 * q, z0=0.30 - 0.52 * q**2, cup=2.4, tip=5.0, base=0.35,
                   belly=0.74, ruffle=mix(0.012, 0.018, q), rf=4.2, seed=k, open_=0.86, lobes=0.055, vein=0.002, nv=5)
        s.surf(fn, lambda u, v, q=q: clip01(0.60 * (1 - smooth(0.55, 0.92, v)) + 0.25 * smooth(0.9, 1.0, v)),
               lambda u, v, q=q: 0.62 + 0.5 * smooth(0.35, 0.95, v), 0.14, 0.5)
    # The receptacle closes the gaps between the petals' feet.
    s.surf(lambda u, v: (0.44 * v * np.cos(u * TAU), 0.44 * v * np.sin(u * TAU), 0.285 - 0.52 * v**2), 0.4, 0.5, 0.0)
    c, occ = finish(s, ao=1.15, ao_scale=0.9, shadow=0.55, amb=0.42, gain=1.12, gloss=14)
    return fit(c)


@cell(13)
def jasmine():
    s = Scene(rot_x(-0.20) @ rot_z(0.12), 0.9)
    rng = np.random.default_rng(13)
    for ring, (n, L, W, lean) in enumerate(((8, 0.90, 0.170, 1.50), (6, 0.62, 0.135, 1.16))):
        for k in range(n):
            fn = petal((k + 0.5 * ring) / n * TAU + rng.normal(0, 0.03), L * rng.uniform(0.96, 1.03), W, lean - 0.62, lean + 0.08,
                       roll=0.25, r0=0.015, z0=0.02 * ring, cup=2.6, base=0.26, belly=0.56, point=0.62, tip=2.0,
                       vein=0.0016, nv=5, skew=0.10, tuck=0.05, seed=k)
            s.surf(fn, lambda u, v: clip01(0.5 * (1 - smooth(0.05, 0.6, v))), lambda u, v: 0.86 + 0.2 * smooth(0, 0.5, v), 0.18, 0.55)
    for k in range(5):
        a = k / 5 * TAU
        s.ball((0.034 * np.cos(a), 0.034 * np.sin(a), 0.27), 0.024, 1.0, 1.1, 0.4, 1.5)
    s.ball((0, 0, 0.29), 0.026, 0.9, 1.1, 0.4)
    c, occ = finish(s, ao=1.0, ao_scale=1.3, shadow=0.5, amb=0.50, gain=1.1, gloss=20)
    return fit(c)


@cell(14)
def bud():
    s = Scene(rot_y(0.12) @ rot_x(-1.36), 0.80, (0, -0.1))
    for k in range(9):
        q = k / 8
        fn = petal(k * GOLD + 0.4, mix(1.04, 0.98, q), mix(0.36, 0.44, q), 1.02, -0.60 + 0.12 * q, roll=0.5 * q, roll_at=0.8, r0=0.02,
                   z0=0.0, wrap=0.90, cup=2.2, base=0.45, belly=0.50, point=0.42, tip=2.2, vein=0.0016, nv=9, skew=0.55,
                   tuck=0.045, seed=k)
        s.surf(fn, lambda u, v: clip01(0.12 * (1 - v)), lambda u, v: 0.82 + 0.30 * smooth(0.1, 0.9, v), 0.22, 0.4)
    for k in range(5):
        fn = petal(k / 5 * TAU + 0.62, 0.66, 0.115, 1.25, 0.10, roll=1.5, roll_at=0.55, r0=0.03, z0=-0.035, wrap=0.35, cup=2.5,
                   base=0.8, belly=0.35, point=0.95, vein=0.002, nv=3, seed=k)
        s.surf(fn, 0.5, lambda u, v: 0.80 + 0.25 * v, 0.2, 0.3)
    s.ball((0, 0, -0.03), 0.10, 0.5, 0.95, 0.25, 1.5)
    st = spline([(0, 0, -0.06), (0.015, 0, -0.3), (0.05, 0, -0.55), (0.12, 0, -0.80)], 10)
    s.tube(st, np.linspace(0.042, 0.032, len(st)), 0.5, 0.9)
    c, occ = finish(s, ao=0.9, shadow=0.45, amb=0.44, gain=1.12, gloss=22)
    return fit(c)


@cell(15)
def single_petal():
    s = Scene(rot_z(0.10) @ rot_y(0.30) @ rot_x(-0.25), 0.9, (0, -0.75))
    fn = petal(np.pi / 2, 1.6, 0.52, 1.10, 1.45, roll=0.8, roll_at=0.55, cup=1.5, base=0.03, belly=0.68, tip=2.4, point=0.06, vein=0.0022,
               nv=9, ruffle=0.012, rf=2.0, seed=5, skew=0.10)
    s.surf(fn, lambda u, v: clip01(0.62 * (1 - smooth(0.02, 0.62, v))), lambda u, v: 0.80 + 0.26 * smooth(0, 0.7, v), 0.25, 0.4, density=2)
    c, occ = finish(s, ao=0.4, shadow=0.4, amb=0.46, gain=1.08, gloss=16)
    return fit(c)


# ---------------------------------------------------------------- 16-19, 38, 39, 52, 53 plants and feather


def leaf_surface(L, W, bend, fold, wave, nv, belly=0.42, serr=0.0, curl=0.5, seed=0):
    """A leaf lying in the picture plane, base at the bottom; returns surface, tint and light functions."""
    s = np.linspace(0, 1, 300)
    k = np.where(s < belly, s / belly, 1 - (s - belly) / (1 - belly))
    ww = W * np.where(s < belly, np.sin(k * np.pi / 2) ** 0.85, np.sin(k * np.pi / 2) ** 1.25)
    ang = bend * (s - 0.3) * 1.4 + 0.25 * bend * np.sin(s * np.pi * 1.6)
    cx = np.concatenate([[0], np.cumsum(np.sin(ang[1:]) * L / 299)])
    cy = np.concatenate([[0], np.cumsum(np.cos(ang[1:]) * L / 299)])

    def veins(u, v):
        a = np.abs(u * 2 - 1)
        ph = (v - 0.20 * a**0.85) * nv  # side veins run forward and curve towards the tip
        d = np.abs(ph - np.round(ph)) / nv * L
        side = np.exp(-((d / 0.0085) ** 2)) * smooth(1.0, 0.72, a) * smooth(-0.02, 0.05, v - 0.2 * a)
        mid = np.exp(-((a * np.interp(v, s, ww) / 0.012) ** 2))
        return side, mid, a, ph

    def fn(u, v):
        t = u * 2 - 1
        side, mid, a, ph = veins(u, v)
        w, th = np.interp(v, s, ww), np.interp(v, s, ang)
        w = w * (1 + serr * (np.mod(-ph * 2.0, 1.0) - 0.5) * smooth(0.72, 1.0, a))
        lat = t * w
        z = fold * np.abs(lat) - curl * lat * lat + wave * np.sin(v * 15 + seed) * a**2 - 0.016 * np.maximum(side, mid)
        z = z + 0.012 * np.abs(np.sin(np.pi * ph)) * (1 - a**4) - 0.35 * (v - 0.45) ** 2
        return np.interp(v, s, cx) + lat * np.cos(th), np.interp(v, s, cy) - lat * np.sin(th), z

    def tint(u, v):
        side, mid, a, _ = veins(u, v)
        return clip01(0.52 * np.maximum(0.8 * side, mid) + 0.22 * a**3 + 0.10 * v)

    def alb(u, v):
        side, mid, a, _ = veins(u, v)
        return 0.88 + 0.22 * np.maximum(0.7 * side, mid) + 0.08 * a**6

    return fn, tint, alb


@cell(16)
def leaf_a():
    s = Scene(rot_z(-0.10) @ rot_x(0.12), 1, (0, -0.72))
    fn, t, a = leaf_surface(1.5, 0.50, 0.30, 0.42, 0.018, 8, belly=0.38, serr=0.05, curl=0.75)
    s.surf(fn, t, a, 0.30, 0.4, density=2)
    s.tube([(-0.02, -0.18, -0.03), (-0.005, -0.08, -0.02), (0, 0.03, 0.0)], [0.02, 0.016, 0.012], 0.4)
    c, _ = finish(s, ao=0.5, shadow=0.4, amb=0.44, gain=1.08, gloss=12)
    return fit(c)


@cell(17)
def leaf_b():
    s = Scene(rot_x(0.10), 1, (0.0, -0.8))
    fn, t, a = leaf_surface(1.75, 0.20, -0.85, 0.50, 0.012, 15, belly=0.40, curl=1.6, seed=2)
    s.surf(fn, t, a, 0.35, 0.4, density=2)
    c, _ = finish(s, ao=0.5, shadow=0.4, amb=0.44, gain=1.10, gloss=12)
    return fit(c)


@cell(18)
def fern():
    s = Scene(rot_z(0.05), 1)
    stem = spline([(-0.16, -0.86, 0), (-0.09, -0.4, 0.05), (0.03, 0.12, 0.08), (0.17, 0.55, 0.05), (0.30, 0.80, 0)], 12)
    n = 13
    tt = np.linspace(0, 1, len(stem))
    s.tube(stem, np.linspace(0.016, 0.004, len(stem)), 0.45, 1.0)
    for k in range(n):
        q = 0.10 + 0.88 * (k / (n - 1)) ** 0.94
        p = np.array([np.interp(q, tt, stem[:, i]) for i in range(3)])
        p2 = np.array([np.interp(min(q + 0.03, 1), tt, stem[:, i]) for i in range(3)])
        p1 = np.array([np.interp(max(q - 0.03, 0), tt, stem[:, i]) for i in range(3)])
        dirn = np.arctan2(p2[0] - p1[0], p2[1] - p1[1])
        size = (0.62 * (1 - q) ** 0.80 + 0.03) * (0.80 + 0.20 * smooth(0, 0.22, q))
        for side in (-1, 1):
            a0 = dirn + side * mix(1.25, 0.70, q)
            m = max(int(size / 0.046), 3)
            for j in range(m + 1):  # leaflets along the frond's rib
                w = j / m
                b = a0 - side * 0.42 * w**1.5
                r = size * w
                cx, cy = p[0] + np.sin(b) * r, p[1] + np.cos(b) * r
                l = 0.092 * (1 - 0.72 * w) * (0.42 + 1.1 * size)
                for e in (-1, 1) if j < m else (0,):
                    f = b + e * 1.02
                    fn = petal(np.pi / 2 - f, l * 1.15, l * 0.30, 1.35, 1.75, roll=0.4, cup=6, base=0.6, belly=0.45, tip=2.2, point=0.25)
                    o = (cx, cy, p[2] + 0.006 * k * 0.3 - 0.05 * w)
                    s.surf(lambda u, v, fn=fn, o=o: tuple(x + d for x, d in zip(fn(u, v), o)),
                           lambda u, v, q=q: clip01(0.10 + 0.32 * np.exp(-(((u * 2 - 1) / 0.25) ** 2)) + 0.25 * q), lambda u, v, w=w: 0.85 + 0.25 * v + 0.08 * w, 0.15, 0.4)
            rib = [(p[0] + np.sin(a0 - side * 0.42 * w**1.5) * size * w, p[1] + np.cos(a0 - side * 0.42 * w**1.5) * size * w, p[2] + 0.008 - 0.05 * w) for w in np.linspace(0, 1, 9)]
            s.tube(rib, np.linspace(0.008, 0.003, 9), 0.5, 1.05)
    c, _ = finish(s, ao=0.8, ao_scale=0.7, shadow=0.4, amb=0.46, gain=1.12)
    return fit(c)


@cell(19)
def grass():
    s = Scene(None, 1, (0, -0.85))
    rng = np.random.default_rng(19)
    n = 30
    order = rng.permutation(n)
    for k in range(n):
        q = (order[k] + 0.5) / n * 2 - 1
        h = (1.62 - 0.55 * abs(q) ** 1.3) * rng.uniform(0.66, 1.04)
        lean = q * 0.70 + rng.normal(0, 0.10)
        droop = np.sign(lean) * rng.uniform(0.2, 1.0) * (0.35 + abs(q))
        w = rng.uniform(0.020, 0.034)
        t = np.linspace(0, 1, 60)
        an = lean * (0.35 + 0.65 * t) + droop * t**2.6
        cx = q * 0.13 + np.concatenate([[0], np.cumsum(np.sin(an[1:]) * h / 59)])
        cy = np.concatenate([[0], np.cumsum(np.cos(an[1:]) * h / 59)])
        z0 = k / n * 0.35

        def fn(u, v, cx=cx, cy=cy, an=an, w=w, z0=z0, t=t):
            e = (u * 2 - 1) * w * (1 - v**2.2) * (0.6 + 0.4 * smooth(0, 0.25, v))
            f = np.interp(v, t, an)
            return np.interp(v, t, cx) + e * np.cos(f), np.interp(v, t, cy) - e * np.sin(f), z0 + 0.9 * np.abs(e) + 0.05 * v

        s.surf(fn, lambda u, v, k=k: clip01(0.40 * v**1.5 + 0.12 * (k % 3) + 0.2 * np.exp(-(((u - 0.5) / 0.1) ** 2)) * v),
               lambda u, v, z0=z0: (0.50 + 0.55 * smooth(0, 0.55, v)) * (0.72 + z0), 0.2, 0.5)
    c, _ = finish(s, ao=0.7, shadow=0.35, amb=0.46, gain=1.12)
    return fit(c)


@cell(38)
def feather():
    c = Cell()
    ax = spline([(-0.30, -0.86), (-0.17, -0.50), (0.0, 0.0), (0.19, 0.50), (0.44, 0.86)], 30)
    t = np.linspace(0, 1, len(ax))
    rng = np.random.default_rng(38)
    tan = np.gradient(ax, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    field = {}
    for side in (-1, 1):
        n = 150
        gap = np.zeros(n)
        for g, wd in ((0.30, 0.06), (0.63, 0.05)) if side > 0 else ((0.45, 0.06), (0.75, 0.04)):
            gap += np.exp(-(((np.arange(n) / n - g) / wd) ** 2))
        for k in range(n):
            q = 0.17 + 0.83 * k / (n - 1)
            p = np.array([np.interp(q, t, ax[:, i]) for i in (0, 1)])
            tg = np.array([np.interp(q, t, tan[:, i]) for i in (0, 1)])
            nm = np.array([tg[1], -tg[0]]) * side
            env = np.sin(np.clip((q - 0.15) / 0.85, 0, 1) ** 0.62 * np.pi) ** 0.62
            ln = (0.36 if side > 0 else 0.27) * env * rng.uniform(0.975, 1.02) + 0.035 * (1 - q) + 0.02
            ang = mix(1.05, 0.10, q**2.2) - 0.10 * gap[k]
            pts = []
            for w in np.linspace(0, 1, 9):
                a = ang * (1 - 0.45 * w)
                pts.append(p + (nm * np.sin(a) + tg * np.cos(a)) * ln * w / max(np.sin(ang), 0.75))
            w0 = np.linspace(0.0066, 0.0030, 9)
            d = dist_line(pts, w0, 0.01)
            m = aa(d)
            along = clip01(((X - p[0]) * nm[0] + (Y - p[1]) * nm[1]) / (ln + 1e-3))
            band = 0.5 + 0.5 * np.sin(q * 34 + along * 2.4)
            ridge = clip01(1 + d / 0.0066)
            sh = 0.42 + 0.13 * (side < 0) + 0.10 * ridge - 0.10 * (k % 2) + 0.10 * along - 0.10 * smooth(0.35, 0.8, band) - 0.05 * gap[k]
            tn = 0.5 * smooth(0.25, 1.0, along) + 0.42 * smooth(0.72, 0.95, q)
            c.over(m, sh, tn)
        # Loose down at the base.
        for k in range(15):
            q = rng.uniform(0.10, 0.22)
            p = np.array([np.interp(q, t, ax[:, i]) for i in (0, 1)])
            a = rng.uniform(0.9, 1.9)
            tg = np.array([np.interp(q, t, tan[:, i]) for i in (0, 1)])
            nm = np.array([tg[1], -tg[0]]) * side
            ln = rng.uniform(0.08, 0.15)
            pts = [p + (nm * np.sin(a + b * w) + tg * np.cos(a + b * w)) * ln * w for b in [rng.normal(0, 0.6)] for w in np.linspace(0, 1, 9)]
            c.over(aa(dist_line(pts, np.linspace(0.005, 0.0025, 9), 0.01)) * 0.6, 0.62, 0.25)
    q = np.linspace(0.013, 0.003, len(ax))
    d = dist_line(ax, q, 0.02)
    c.shadow(aa(d), 0.35, 0.012, 0.01, -0.01)
    c.over(aa(d), 0.62 + 0.25 * clip01(-d / 0.008), 0.85)
    return fit(c)


@cell(39)
def maple():
    half = [(0, 0.88), (0.075, 0.70), (0.155, 0.71), (0.125, 0.50), (0.235, 0.535), (0.195, 0.33), (0.40, 0.52), (0.435, 0.44),
            (0.56, 0.485), (0.60, 0.40), (0.84, 0.42), (0.725, 0.27), (0.765, 0.19), (0.62, 0.135), (0.60, 0.05), (0.36, 0.0), (0.42, -0.09),
            (0.60, -0.17), (0.50, -0.245), (0.50, -0.33), (0.30, -0.315), (0.13, -0.305), (0.025, -0.33)]
    pts = []
    full = half + [(-x, y) for x, y in half[::-1][:-1]]
    rng = np.random.default_rng(39)
    full = [np.array(p) + rng.normal(0, 0.011, 2) for p in full]
    m = len(full)
    for i in range(m):  # edges bow inwards between the teeth
        a, b = full[i], full[(i + 1) % m]
        nrm = np.array([-(b - a)[1], (b - a)[0]])
        for t in np.linspace(0, 1, 10, endpoint=False):
            pts.append(a + (b - a) * t + nrm * -0.085 * np.sin(np.pi * t))
    mask = poly(pts)
    base = np.array([0.0, -0.30])
    d_main = np.full((N, N), 9.0, F)
    d_side = np.full((N, N), 9.0, F)
    for tip in ((0, 0.82), (0.76, 0.39), (-0.76, 0.39), (0.50, -0.22), (-0.50, -0.22)):
        tip = np.array(tip)
        ax = spline([base, base + (tip - base) * 0.5 + np.array([0, 0.035]), tip], 12)
        L = np.linalg.norm(tip - base)
        dist_line(ax, np.linspace(0.014, 0.003, len(ax)), 0.25, field=d_main)
        n = 8
        for k in range(1, n):
            q = k / n * 0.92
            j = q * (len(ax) - 1)
            p = ax[int(j)]
            dr = unit(ax[min(int(j) + 1, len(ax) - 1)] - ax[max(int(j) - 1, 0)])
            for sd in (-1, 1):
                a = np.arctan2(dr[1], dr[0]) + sd * 0.72
                l = 0.36 * L * np.sin(np.pi * (0.15 + 0.80 * q)) ** 0.8
                e = [p + l * w * np.array([np.cos(a - sd * 0.25 * w), np.sin(a - sd * 0.25 * w)]) for w in np.linspace(0, 1, 6)]
                dist_line(e, np.linspace(0.006, 0.002, 6), 0.12, field=d_side)
    d = np.minimum(d_main, d_side + 0.004)
    puff = np.minimum(clip01(d_main / 0.16), 1) ** 0.6 * 0.05 + np.minimum(clip01(d_side / 0.05), 1) ** 0.7 * 0.012
    h = puff + 0.05 * fbm(X * 2.2, Y * 2.2, 5, 3) + 0.05 * np.sin(X * 3.0 + 0.6) * Y
    h = blur(h.astype(F), 0.006)
    s = relief(h, 1.35, 0.22, 10, 0.40, 0.52)
    vein = np.maximum(aa(d_main), 0.55 * aa(d_side))
    rad = np.hypot(X, Y + 0.30)
    t = clip01(0.52 * (1 - smooth(0.05, 0.85, rad + 0.25 * fbm(X * 3, Y * 3, 8, 4))) + 0.10)
    s = s * (1 - 0.10 * smooth(0.0, 0.5, fbm(X * 7, Y * 7, 11, 4)))
    c = Cell()
    st = spline([(0.0, -0.30), (0.02, -0.5), (0.07, -0.70), (0.16, -0.86)], 10)
    ds = dist_line(st, np.linspace(0.013, 0.020, len(st)), 0.03)
    c.over(aa(ds), 0.42 + 0.22 * clip01(-ds / 0.015), 0.2)
    c.over(mask, mix(s, np.minimum(s + 0.20, 0.8), vein), mix(t, 0.78, vein * 0.8))
    return fit(c)


@cell(52)
def lily_pad():
    s = Scene(rot_x(-0.55), 0.92)
    cut = 0.11

    def f(u, v):
        a = np.pi * 1.5 + cut + 0.05 + u * (TAU - 2 * cut - 0.1)
        r = v * (0.88 + 0.012 * np.sin(a * 9) + 0.008 * np.sin(a * 17 + 1))
        nv = 21
        e = (u - 0.5) * nv
        k = np.abs(e - np.round(e)) / nv * TAU * r
        return a, r, np.exp(-((k / (0.013 - 0.007 * v)) ** 2)) * smooth(0.98, 0.72, v), np.abs(np.sin(np.pi * e))

    def fn(u, v):
        a, r, ve, puff = f(u, v)
        z = 0.10 * smooth(0.84, 1.0, v) + 0.009 * puff * smooth(0.1, 0.6, v) * (1 - v**6) - 0.007 * ve + 0.03 * v * np.sin(a * 2 + 1) + 0.02 * np.sin(a * 5) * v**4
        return r * np.cos(a), r * np.sin(a), z

    s.surf(fn, lambda u, v: clip01(0.5 * f(u, v)[2] + 0.42 * (1 - smooth(0, 0.30, v)) + 0.45 * smooth(0.90, 1.0, v) + 0.08),
           lambda u, v: 0.86 + 0.16 * f(u, v)[2] + 0.10 * v + 0.05 * noise(v * 9, u * 40, 3), 0.35, 0.3, density=2)
    c, _ = finish(s,  ao=0.5, shadow=0.4, amb=0.44, gain=1.08, gloss=14)
    # Two water beads.
    for x, y, r in ((0.26, 0.08, 0.055), (0.38, -0.02, 0.030), (-0.30, -0.18, 0.040)):
        d = np.hypot(X - x, (Y - y) * 1.15) - r
        c.shadow(aa(d), 0.5, 0.012, 0.012, -0.016)
        q = clip01(1 + d / r)
        lo = clip01(((X - x) * 0.6 - (Y - y) * 0.7) / r)
        hi = np.exp(-(((X - x + 0.35 * r) ** 2 + (Y - y - 0.4 * r) ** 2) / (0.22 * r) ** 2))
        c.over(aa(d), clip01(0.42 + 0.40 * lo + 0.10 * q + hi), 0.42)
    return fit(c)


@cell(53)
def coral():
    s = Scene(None, 0.78)
    rng = np.random.default_rng(57)

    def grow(p, a, length, w, depth, z):
        n = 7
        pts, wid = [], []
        bend = rng.normal(0, 0.30)
        x, y = p
        for k in range(n + 1):
            pts.append((x, y, z + 0.02 * k / n))
            wid.append(w * (1 - 0.17 * k / n))
            b = a + bend * k / n
            x, y = x + np.sin(b) * length / n, y + np.cos(b) * length / n
        q = np.array(spline(pts, 6))
        s.tube(q, np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, n + 1), wid), 0.10 + 0.07 * (5 - depth), 0.92 + 0.03 * (5 - depth), 0.18)
        end = q[-1]
        if depth == 0:
            s.ball(end, wid[-1] * 1.22, 0.92, 1.12, 0.3)
            return
        s.ball(end, wid[-1] * 1.02, 0.10 + 0.07 * (6 - depth), 0.95, 0.15)
        f = rng.uniform(0.36, 0.50)
        for sd in (-1, 1):
            grow(end[:2], (a + bend) * 0.86 + sd * f + rng.normal(0, 0.07), length * rng.uniform(0.70, 0.88), wid[-1] * 0.90, depth - 1, z + sd * 0.05 + rng.normal(0, 0.02))

    grow((-0.03, -0.85), -0.50, 0.40, 0.066, 4, 0.0)
    grow((0.03, -0.85), 0.55, 0.38, 0.064, 4, 0.1)
    grow((0.0, -0.85), 0.04, 0.48, 0.070, 4, 0.2)
    c, _ = finish(s, ao=0.8, shadow=0.45, amb=0.42, gain=1.10)
    grain = 0.5 + 0.5 * noise(X * 34, Y * 34, 3)
    c.dark(0.16 * smooth(0.55, 0.85, grain))
    return fit(c)


# ---------------------------------------------------------------- 20-23 butterflies


class Wing:
    """One right-hand wing: its outline, vein fields and the light on it. Drawn mirrored on both sides."""

    def __init__(self, outline, base, disc, a0, a1, n, bend=0.25, scallop=0.02, disc_w=0.085):
        self.base = np.array(base)
        self.D = np.array(disc)
        ax = np.abs(X)
        self.sd = _fold(sdf_poly(spline(outline, 22, True), 0.6))
        dx, dy = ax - self.D[0], Y - self.D[1]
        self.r = np.hypot(dx, dy)
        ang = np.arctan2(dy, dx) + bend * self.r
        self.q = (a0 - ang) / (a0 - a1) * n
        e = self.q - np.floor(self.q)
        inside = smooth(-0.25, 0.0, self.q) * smooth(n + 0.25, n, self.q)
        self.wide = smooth(-1.3, 0.1, self.q) * smooth(n + 1.3, n - 0.1, self.q)
        self.idx = np.clip(np.floor(self.q), -1, n)
        self.e = np.where((self.q > 0) & (self.q < n), e, 0.5)
        self.sec = inside
        step = abs(a0 - a1) / n
        self.span = step * self.r  # width of a cell between two veins here
        lead = np.minimum(e, 1 - e) * self.span
        self.dv = np.where((self.q > -0.4) & (self.q < n + 0.4), lead, 9.0)
        arch = 0.5 + 0.5 * np.cos(TAU * self.e)  # 1 at the veins, 0 between them
        self.arch = arch * inside
        self.sd = self.sd + scallop * arch * inside * smooth(0.10, 0.3, self.r)
        self.m = -self.sd
        self.rb = np.hypot(ax - base[0], Y - base[1])
        self.t = self.rb / (self.rb + np.maximum(self.m, 0) + 1e-4)
        # The discal cell: a long loop from the wing's root to D.
        ab = self.D - self.base
        h = np.clip(((ax - base[0]) * ab[0] + (Y - base[1]) * ab[1]) / (ab @ ab), 0, 1)
        dd = np.hypot(ax - base[0] - h * ab[0], Y - base[1] - h * ab[1])
        self.dd = dd - disc_w * np.sin(np.clip(0.10 + 0.72 * h, 0, 1) * np.pi) ** 0.7
        self.dv = np.where(self.dd < 0, 9.0, self.dv)
        self.fur = noise(np.arctan2(Y - base[1], ax - base[0]) * 34, self.rb * 5, 3)
        self.scale = noise(self.q * 9, self.r * 7, 5)
        # Light: every cell between veins is slightly domed, the whole wing arches along its leading edge.
        dome = np.minimum(np.minimum(self.dv, 0.05), np.abs(self.dd)) ** 0.7 * 0.085
        self.h = blur((dome + 0.16 * np.sin(np.clip(self.t, 0, 1) * 2.6) * 0.5 + 0.012 * self.scale * 0.3).astype(F), 0.004)
        self.vein = np.maximum(aa(self.dv - 0.0045 - 0.004 * (1 - self.t)), aa(np.abs(self.dd) - 0.0065))

    def paint(self, c, shade, tint, under=None):
        mask = aa(self.sd)
        lit = relief(self.h, 1.15, 0.14, 8, 0.46, 1.0)
        rim = np.exp(-((self.m / 0.010) ** 2)) * 0.10
        if under:
            c.shadow(mask, 0.55, 0.030, 0.010, -0.030)
        s = shade * lit
        s = np.where(shade > 0.5, shade + (s - shade) * 0.6, s)
        c.over(mask, clip01(s + rim), tint)


def _fold(img):
    """Mirrors the right half of the cell onto the left."""
    img = np.asarray(img)
    return np.concatenate([img[:, N // 2:][:, ::-1], img[:, N // 2:]], 1)


def edge_of(w, border, wave):
    """Depth of the dark border: broad on the outer margin, scalloped by the veins, narrow elsewhere."""
    return border * (0.24 + 0.76 * w.wide) * (1 + wave * w.arch)


def eye(s, t, x, y, r, ring, glow):
    """An eye spot: dark disc, a pale crescent and a shimmering heart. Returns shade and tint."""
    ax = np.abs(X)
    ang = np.arctan2(Y - y, ax - x)
    grain = 0.5 + 0.5 * np.sin(ang * 30)
    out = unit([x, 0.35 * y])
    d = np.hypot(ax - x, Y - y)
    lit = 0.5 + 0.5 * ((ax - x) * out[0] + (Y - y) * out[1]) / (d + 1e-4)  # 1 on the outer side
    a = clip01(0.5 - (d - r) / 0.010)
    s, t = mix(s, INK, a), mix(t, 0.0, a)
    a = clip01(0.5 - (np.abs(d - r * 0.83) - r * 0.075 * lit) / 0.006) * smooth(0.10, 0.5, lit)
    s, t = mix(s, 0.60, a), mix(t, ring, a)
    e = np.hypot(ax - x - out[0] * r * 0.10, Y - y - out[1] * r * 0.10) / r
    a = clip01(0.5 - (e - 0.54) * r / 0.010) * smooth(0.40, 0.75, 0.55 * lit + 0.62 * e)
    s, t = mix(s, 0.26 + 0.34 * lit + 0.10 * grain, a), mix(t, glow, a)
    return s, t


def spot(w, m0, dm, de, only=None):
    """Soft-edged oval in every cell between veins, m0 from the edge, dm deep and de of the cell wide."""
    d = np.hypot((w.m - m0) / dm, (w.e - 0.5) / de) - 1
    a = clip01(0.5 - d * dm / PX * 0.7) * (w.sec > 0.5) * (w.dd > 0)
    if only is not None:
        a = a * np.isin(w.idx, only)
    return a


def disc_at(x, y, r, sx=1.0):
    return np.hypot((np.abs(X) - x) * sx, Y - y) - r


def body(c, y0=0.30, y1=-0.40, w=0.050, tint=0.5, spread=0.30, up=0.86, stripes=9):
    yy = Y
    ax = np.abs(X)
    # Antennae first, then abdomen, thorax and head.
    for sd in (-1, 1):
        p = spline([(sd * 0.018, y0 + 0.05), (sd * spread * 0.35, y0 + 0.27), (sd * spread * 0.80, up - 0.06), (sd * spread, up)], 14)
        d = dist_line(p, np.linspace(0.0075, 0.0055, len(p)), 0.02)
        d = np.minimum(d, dist_line(p[-7:], np.linspace(0.006, 0.017, 7), 0.02))
        c.over(aa(d), 0.30 + 0.25 * clip01(-d / 0.012), tint)
    t = clip01((y0 - 0.16 - yy) / (y0 - 0.16 - y1))
    hw = w * 0.74 * np.sqrt(clip01(1 - (np.abs(t - 0.36) / 0.66) ** 2.6)) * (yy < y0 - 0.12) * (yy > y1)
    parts = []
    parts.append((ax / np.maximum(hw, 1e-3), hw > 0, 0.80 - 0.42 * smooth(0.55, 0.95, 0.5 + 0.5 * np.cos(t * stripes * TAU))))
    th = np.hypot(ax / (w * 1.12), (yy - (y0 - 0.10)) / 0.135)
    parts.append((th, th < 1, 0.85 + 0.25 * noise(X * 60, Y * 22, 2)))
    hd = np.hypot(ax / (w * 0.72), (yy - (y0 + 0.045)) / 0.040)
    parts.append((hd, hd < 1, np.full_like(X, 0.8)))
    c.shadow(((hw > ax) | (th < 1)).astype(F), 0.5, 0.022, 0.014, -0.016)
    for q, ok, alb in parts:
        q = np.where(ok, q, 9)
        nx = np.clip(np.where(q < 1, X / (w * 1.0), 0), -1, 1)
        nz = np.sqrt(clip01(1 - nx * nx))
        s = light_normal(nx, 0.25 * nz, nz * 0.97, 0.25, 14, 0.40, 0.42) * alb
        c.over(blur(clip01((1 - q) * w / PX * 0.5).astype(F), 0.002), s, tint)
    for sd in (-1, 1):
        d = np.hypot(X - sd * w * 0.55, yy - (y0 + 0.058)) - 0.013
        c.over(aa(d), 0.22 + 0.5 * np.exp(-(((X - sd * w * 0.55 + 0.004) ** 2 + (yy - y0 - 0.063) ** 2) / 0.005**2)), tint)


INK = 0.15  # the darkest wing colour: still visible on black


@cell(20)
def monarch():
    """Warm wings with dark veins, a wide dark border and two rows of pale spots."""
    c = Cell()
    hw = Wing([(0.02, 0.06), (0.24, 0.16), (0.50, 0.08), (0.68, -0.10), (0.70, -0.32), (0.57, -0.54), (0.36, -0.66), (0.18, -0.60), (0.07, -0.36)],
              (0.03, 0.02), (0.29, -0.14), 0.42, -2.0, 7, 0.10, 0.022, 0.085)
    fw = Wing([(0.02, 0.24), (0.18, 0.44), (0.46, 0.66), (0.76, 0.78), (0.89, 0.74), (0.88, 0.60), (0.78, 0.38), (0.72, 0.16), (0.58, 0.0), (0.30, 0.02), (0.06, 0.06)],
              (0.03, 0.20), (0.42, 0.42), 0.86, -1.55, 8, 0.12, 0.014, 0.075)
    for w, border, under in ((hw, 0.105, None), (fw, 0.115, True)):
        edge = w.m - edge_of(w, border, 0.28) - (0.10 * smooth(0.55, 0.85, np.abs(X)) * smooth(0.35, 0.6, Y) if under else 0)
        dark = np.maximum(clip01(0.5 - edge / 0.010), w.vein)
        dark = np.maximum(dark, clip01(0.5 - (w.m - 0.020) / 0.008) * (under is True))
        s = mix(0.60 - 0.16 * smooth(0.30, 0.0, w.rb) + 0.03 * w.scale, INK, dark)
        t = clip01(0.46 * smooth(0.95, 0.25, w.t) - 0.15 * w.arch) * (1 - dark)
        for m0, dm, de in ((border * 0.70, 0.0155, 0.20), (border * 0.28, 0.0105, 0.22)):
            a = spot(w, m0, dm, de)
            s, t = mix(s, 0.62, a), mix(t, 1.0, a)
        if under:
            for x, y, r in ((0.70, 0.60, 0.032), (0.635, 0.545, 0.026), (0.76, 0.50, 0.024), (0.60, 0.625, 0.022)):
                a = aa(disc_at(x, y, r)) * dark
                s, t = mix(s, 0.62, a), mix(t, 1.0, a)
        w.paint(c, s, t, under)
    body(c, 0.32, -0.38, 0.052, 0.6)
    return fit(c, 0.88)


@cell(21)
def swallowtail():
    """Pale wings with dark bars, a blue lunule row and long tails."""
    c = Cell()
    hw = Wing([(0.02, 0.02), (0.22, 0.08), (0.45, -0.02), (0.58, -0.20), (0.57, -0.38), (0.50, -0.50), (0.48, -0.60), (0.53, -0.76), (0.545, -0.88), (0.485, -0.905),
               (0.435, -0.78), (0.385, -0.61), (0.28, -0.60), (0.17, -0.52), (0.07, -0.26)],
              (0.03, -0.02), (0.24, -0.17), 0.60, -1.95, 7, 0.0, 0.020, 0.075)
    fw = Wing([(0.02, 0.20), (0.16, 0.42), (0.44, 0.66), (0.74, 0.83), (0.86, 0.82), (0.88, 0.70), (0.80, 0.44), (0.70, 0.18), (0.58, 0.02), (0.34, 0.0), (0.06, 0.02)],
              (0.03, 0.16), (0.42, 0.42), 0.92, -1.45, 8, 0.10, 0.012, 0.078)
    tail = smooth(-0.62, -0.68, Y) * (np.abs(X) > 0.40)
    border = 0.150
    edge = hw.m - edge_of(hw, border, 0.22)
    dark = np.maximum(np.maximum(clip01(0.5 - edge / 0.010), hw.vein), np.maximum(tail, clip01(0.5 - (np.abs(X) - 0.075 - 0.10 * smooth(-0.1, -0.5, Y)) / 0.02)))
    s, t = mix(0.62 + 0.03 * hw.scale, INK, dark), 0.5 * dark
    a = spot(hw, border * 0.64, 0.028, 0.34)  # powdery blue
    s, t = mix(s, 0.44 + 0.14 * smooth(-1, 1, hw.fur + hw.scale), a), mix(t, 0.5, a)
    a = spot(hw, border * 0.22, 0.014, 0.30) * (1 - tail)
    s, t = mix(s, 0.60, a), mix(t, 0.0, a)
    for ox, oy, r, sv, tv in ((0, 0, 0.066, INK, 0.5), (0, 0.004, 0.050, 0.50, 1.0), (0.004, 0.022, 0.024, 0.62, 0.5), (0.002, 0.030, 0.022, INK, 0.5)):
        a = aa(disc_at(0.225 + ox, -0.485 + oy, r))
        s, t = mix(s, sv, a), mix(t, tv, a)
    hw.paint(c, s, t)

    border = 0.105
    edge = fw.m - edge_of(fw, border, 0.16)
    u = (np.abs(X) - 0.03) * 0.72 + (Y - 0.18) * 0.62  # bars across the leading half
    bars = np.zeros_like(X)
    for u0, wd, ln in ((0.115, 0.022, 0.42), (0.245, 0.026, 0.36), (0.375, 0.028, 0.30), (0.500, 0.026, 0.24)):
        lead = (np.abs(X) - 0.03) * 0.60 - (Y - 0.24) * 0.76  # distance back from the leading edge
        wdt = wd * (1 - clip01(lead / ln) ** 2)
        bars = np.maximum(bars, clip01((wdt - np.abs(u - u0 + 0.10 * lead)) / 0.006) * (lead < ln))
    dark = np.maximum.reduce([clip01(0.5 - edge / 0.010), fw.vein, bars, clip01(0.5 - (fw.m - 0.022) / 0.008), clip01(0.5 - (np.abs(X) - 0.085) / 0.02)])
    s, t = mix(0.62 + 0.03 * fw.scale, INK, dark), 0.5 * dark
    a = spot(fw, border * 0.52, 0.020, 0.31)
    s, t = mix(s, 0.62, a), mix(t, 0.0, a)
    fw.paint(c, s, t, True)
    body(c, 0.28, -0.34, 0.046, 0.0, 0.26, 0.80, 7)
    return fit(c, 0.88)


@cell(22)
def morpho():
    """Broad iridescent wings: sheen instead of pattern, a dark border with small lights."""
    c = Cell()
    hw = Wing([(0.02, 0.04), (0.26, 0.14), (0.54, 0.08), (0.72, -0.10), (0.74, -0.34), (0.62, -0.56), (0.42, -0.70), (0.26, -0.72), (0.14, -0.58), (0.06, -0.30)],
              (0.03, 0.0), (0.30, -0.16), 0.55, -1.95, 7, 0.08, 0.028, 0.09)
    fw = Wing([(0.02, 0.22), (0.16, 0.46), (0.42, 0.70), (0.72, 0.82), (0.89, 0.78), (0.90, 0.62), (0.82, 0.38), (0.80, 0.16), (0.68, -0.02), (0.38, -0.02), (0.06, 0.04)],
              (0.03, 0.18), (0.44, 0.42), 0.90, -1.50, 8, 0.10, 0.014, 0.085)
    for w, border, under in ((hw, 0.085, None), (fw, 0.080, True)):
        extra = 0.13 * smooth(0.50, 0.85, np.abs(X)) * smooth(0.42, 0.75, Y) if under else 0
        g = smooth(0.0, 0.075, w.m - edge_of(w, border, 0.45) + 0.02 - extra)
        sheen = np.exp(-(((w.t - 0.56 - 0.06 * w.arch) / 0.20) ** 2))
        s = 0.44 + 0.30 * sheen + 0.05 * w.scale - 0.10 * smooth(0.30, 0.0, w.rb)
        s = mix(INK, s, g) * (1 - 0.42 * w.vein)
        s = mix(s, INK, clip01(0.5 - (w.m - 0.016) / 0.008))
        t = clip01(0.50 * sheen * g + 0.10 * (1 - g))
        a = spot(w, border * 0.50, 0.0115, 0.15)
        s, t = mix(s, 0.68, a), mix(t, 1.0, a)
        if under:
            for x, y, r in ((0.70, 0.66, 0.026), (0.765, 0.585, 0.020), (0.62, 0.70, 0.016)):
                a = aa(disc_at(x, y, r))
                s, t = mix(s, 0.68, a), mix(t, 1.0, a)
        w.paint(c, s, t, under)
    body(c, 0.30, -0.36, 0.050, 0.1)
    return fit(c, 0.88)


@cell(23)
def peacock():
    """Waved wings with a jewelled eye on each and bands between them."""
    c = Cell()
    hw = Wing([(0.02, 0.04), (0.26, 0.12), (0.52, 0.04), (0.68, -0.14), (0.69, -0.32), (0.66, -0.46), (0.55, -0.55), (0.44, -0.68), (0.32, -0.62), (0.18, -0.56), (0.07, -0.32)],
              (0.03, 0.0), (0.26, -0.13), 0.55, -1.9, 7, 0.05, 0.030, 0.08)
    fw = Wing([(0.02, 0.22), (0.18, 0.48), (0.44, 0.68), (0.72, 0.78), (0.87, 0.70), (0.80, 0.56), (0.77, 0.40), (0.79, 0.24), (0.68, 0.06), (0.44, -0.01), (0.06, 0.04)],
              (0.03, 0.18), (0.38, 0.36), 0.92, -1.45, 8, 0.12, 0.024, 0.075)
    for w, border, under, at in ((hw, 0.075, None, (0.485, -0.315, 0.125)), (fw, 0.070, True, (0.635, 0.545, 0.115))):
        line1 = clip01(0.5 - (np.abs(w.m - border * (1.55 + 0.35 * w.arch)) - 0.010 * w.sec) / 0.008)
        edge = clip01(0.5 - (w.m - edge_of(w, border, 0.30)) / 0.010)
        s = 0.56 + 0.04 * w.scale - 0.14 * smooth(0.36, 0.0, w.rb)
        t = 0.50 * smooth(0.50, 0.92, w.t)
        s = mix(s, 0.24, 0.75 * line1)
        a = np.maximum(edge, 0.62 * w.vein)
        s, t = mix(s, INK + 0.02, a), mix(t, 0.1, a)
        a = spot(w, border * 0.40, 0.012, 0.24)
        s, t = mix(s, 0.60, a), mix(t, 0.5, a)
        if under:  # dark blocks on the leading edge
            for x, y, r in ((0.30, 0.52, 0.070), (0.47, 0.62, 0.052)):
                a = clip01(0.5 - (disc_at(x, y, r, 1.25) + 0.012 * w.fur) / 0.010)
                s, t = mix(s, INK, a), mix(t, 0.0, a)
            a = clip01(0.5 - (disc_at(0.395, 0.575, 0.036, 1.6)) / 0.010)
            s, t = mix(s, 0.66, a), mix(t, 0.5, a)
        ex, ey, er = at
        s, t = eye(s, t, ex, ey, er, 0.55, 1.0)
        w.paint(c, s, t, under)
    body(c, 0.30, -0.36, 0.052, 0.35)
    return fit(c, 0.88)


# ---------------------------------------------------------------- 24-27 crystals, ray traced


def studio(d):
    """Light coming from direction d in a dark photo studio: soft box top left, strip right, pale floor."""
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    box = smooth(0.70, 0.90, x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2])
    strip = smooth(0.30, 0.12, np.abs(x - 0.80)) * smooth(-0.7, 0.0, y + 0.4)
    floor = smooth(-0.35, -0.95, y) * 0.55
    sky = 0.17 + 0.36 * smooth(-0.6, 0.9, y)
    back = smooth(-0.2, -1.0, z) * 0.16  # what stands behind the glass
    bars = 0.12 * np.sin(x * 9 + y * 5)
    return sky + back + 1.15 * box + 0.60 * strip + floor + bars


def convex(planes):
    p = np.array([[*unit(n), d] for n, d in planes], float)
    return p[:, :3], p[:, 3]


def quartz(half, w, point, rng, foot=0.18, sides=6):
    """Prism along y with uneven faces, a skewed point at the top and a broken foot."""
    pl = []
    for k in range(sides):
        a = k / sides * TAU + 0.2
        ww = w * rng.uniform(0.80, 1.12)
        pl.append(((np.cos(a), 0, np.sin(a)), ww))
        n = unit((np.cos(a), w * 1.0 / max(point, 0.05) * rng.uniform(0.85, 1.25), np.sin(a)))
        apex = np.array([w * rng.normal(0, 0.10), half, w * rng.normal(0, 0.10)])
        pl.append((n, n @ apex))
    for k in range(3):
        a = k / 3 * TAU + rng.uniform(0, 1)
        n = unit((0.7 * np.cos(a), -1, 0.7 * np.sin(a)))
        pl.append((n, n @ np.array([0, -half - foot * 0.2, 0])))
    return convex(pl)


def trace(planes, m, at, ior, bright=1.0):
    """One convex solid seen from +z. Returns hit mask, depth, luminance, tint and edge lines."""
    nrm, dist = planes
    nrm = nrm @ m.T
    dist = dist + nrm @ np.asarray(at, float)
    ox, oy = X.ravel(), Y.ravel()
    # Entry: rays travel along -z.
    nz = nrm[:, 2]
    base = dist[:, None] - nrm[:, :1] * ox - nrm[:, 1:2] * oy
    with np.errstate(all="ignore"):
        zz = base / nz[:, None]
    zin = np.where(nz[:, None] > 1e-6, zz, np.inf)
    zout = np.where(nz[:, None] < -1e-6, zz, -np.inf)
    face = zin.argmin(0)
    zi, zo = zin.min(0), zout.max(0)
    side = ((np.abs(nz)[:, None] <= 1e-6) & (base < 0)).any(0)
    k = np.flatnonzero((zi > zo) & ~side)
    if len(k) == 0:
        return None
    p = np.stack([ox[k], oy[k], zi[k]], -1).astype(float)
    n = nrm[face[k]]
    d = np.tile([0.0, 0.0, -1.0], (len(k), 1))

    def edges(p, f):
        """Distance to the nearest edge of face f at p."""
        best = np.full(len(p), 9.0)
        for j in range(len(nrm)):
            c = nrm[f] @ nrm[j]
            s = np.sqrt(np.maximum(1 - c * c, 1e-9))
            gap = (dist[j] - p @ nrm[j]) / s
            best = np.where(f == j, best, np.minimum(best, gap))
        return best

    line = edges(p, face[k])
    cosi = -(d * n).sum(1)
    r0 = ((ior - 1) / (ior + 1)) ** 2
    fr = r0 + (1 - r0) * (1 - cosi) ** 5
    lum = fr * studio(d + 2 * cosi[:, None] * n) * 1.6
    e = 1 / ior
    q = np.sqrt(1 - e * e * (1 - cosi**2))
    d = e * d + (e * cosi - q)[:, None] * n
    w = 1 - fr
    tint = np.zeros(len(k))
    inner = None
    last = face[k]
    for bounce in range(7):
        with np.errstate(all="ignore"):
            t = (dist[None, :] - p @ nrm.T) / (d @ nrm.T)
        t[(d @ nrm.T) <= 1e-7] = np.inf
        t[np.arange(len(k)), last] = np.inf
        f = t.argmin(1)
        tt = np.maximum(t[np.arange(len(k)), f], 0)
        tt = np.where(np.isfinite(tt), tt, 0)
        p = p + d * tt[:, None]
        n = nrm[f]
        last = f
        if bounce < 2:
            g = np.exp(-((edges(p, f) / 0.007) ** 2))
            inner = g if inner is None else np.maximum(inner, 0.55 * g)
        c = (d * n).sum(1)
        s2 = ior * ior * (1 - c * c)
        tir = s2 >= 1
        ct = np.sqrt(np.maximum(1 - s2, 0))
        f1 = np.where(tir, 1.0, r0 + (1 - r0) * (1 - ct) ** 5)
        out = ior * d + (ct - ior * c)[:, None] * n
        out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9
        got = w * (1 - f1)
        lum += got * studio(out)
        tint += got * (0.5 + 0.5 * np.sin(out[:, 0] * 2.6 + out[:, 1] * 2.1 + bounce * 1.3 + 0.7))
        w = w * f1 * 0.93
        d = d - 2 * c[:, None] * n
    lum += w * 0.35
    tint += w * 0.5
    return k, zi[k], lum * bright, tint, line, inner, nrm[face[k]]


def trace_group(c, solids, ior, bright=1.0, cover=0.97, line_w=0.0075):
    """Paints several solids, nearest in front."""
    z = np.full(N * N, -9.0)
    s, t = np.zeros(N * N), np.zeros(N * N)
    for planes, m, at in solids:
        r = trace(planes, m, at, ior, bright)
        if r is None:
            continue
        k, zi, lum, tn, line, inner, n = r
        near = zi > z[k]
        k = k[near]
        lum, tn, line, inner, zi, n = (q[near] for q in (lum, tn, line, inner, zi, n))
        dif = 0.72 + 0.42 * clip01(n @ LIGHT)
        v = 0.5 * np.maximum(lum * dif * 1.45, 0) ** 1.05
        v = np.where(v > 0.5, 0.5 + 0.5 * (1 - np.exp(-(v - 0.5) * 2.0)), v)
        v = 0.17 + 0.83 * v
        lit = 0.35 + 0.65 * clip01(0.5 + n @ LIGHT * 0.6)
        v = v + (1 - v) * (0.72 * np.exp(-((line / line_w) ** 2)) * lit + 0.26 * inner)
        z[k], s[k] = zi, v
        t[k] = clip01(tn * 0.95 - 0.08 + 0.35 * np.exp(-((line / line_w) ** 2)))
    a = (z > -8).astype(F).reshape(N, N)
    return c.over(a * cover, s.reshape(N, N).astype(F), t.reshape(N, N).astype(F))


@cell(24)
def quartz_point():
    rng = np.random.default_rng(31)
    c = Cell()
    m = rot_z(-0.16) @ rot_x(0.20) @ rot_y(0.35)
    trace_group(c, [(quartz(0.88, 0.27, 0.36, rng, foot=0.5), m, (0, 0, 0))], 1.54, 1.12)
    return fit(c, 0.88)


@cell(25)
def gem():
    """Brilliant cut, seen from above and a little from the front."""
    pl = [((0, 0, 1), 0.285)]
    for k in range(8):
        a = (k + 0.5) / 8 * TAU
        b = k / 8 * TAU
        pl.append(((np.cos(a) * 0.61, np.sin(a) * 0.61, 0.79), 0.625))  # kites
        pl.append(((np.cos(b) * 0.40, np.sin(b) * 0.40, 0.916), 0.505))  # stars
        pl.append(((np.cos(a) * 0.665, np.sin(a) * 0.665, -0.747), 0.600))  # pavilion mains
        for e in (-1, 1):
            g = a + e * TAU / 32
            pl.append(((np.cos(g) * 0.74, np.sin(g) * 0.74, 0.672), 0.705))  # upper halves
    for k in range(16):
        a = (k + 0.5) / 16 * TAU
        pl.append(((np.cos(a), np.sin(a), 0), 0.90))
    c = Cell()
    m = rot_x(-0.42) @ rot_z(0.22)
    trace_group(c, [(convex(pl), m, (0, 0, 0))], 2.05, 1.25, line_w=0.0065)
    return fit(c, 0.88)


@cell(26)
def quartz_cluster():
    rng = np.random.default_rng(26)
    c = Cell()
    solids = []
    for a, ln, w, lean, z in ((0.02, 0.80, 0.150, 0.10, 0.10), (0.44, 0.62, 0.120, 0.05, 0.16), (-0.42, 0.66, 0.125, 0.0, 0.08), (0.86, 0.46, 0.100, 0.15, 0.05),
                              (-0.84, 0.48, 0.105, 0.10, 0.12), (0.20, 0.44, 0.095, 0.55, 0.34), (-0.22, 0.38, 0.090, 0.60, 0.36), (1.22, 0.32, 0.075, 0.2, 0.2),
                              (-1.20, 0.34, 0.078, 0.2, 0.2), (0.62, 0.30, 0.075, 0.70, 0.40), (-0.60, 0.29, 0.072, 0.70, 0.42)):
        m = rot_z(-a) @ rot_x(lean) @ rot_y(rng.uniform(0, 3))
        solids.append((quartz(ln, w, w * 1.5, rng, 0.2), m, m @ np.array([0, ln, 0]) + np.array([a * 0.10, -0.75, z])))
    trace_group(c, solids, 1.54, 1.12, line_w=0.0065)
    return fit(c, 0.88)


@cell(27)
def shard():
    rng = np.random.default_rng(83)
    pl = []
    for k in range(11):
        a = k / 11 * TAU + rng.normal(0, 0.16)
        w = 0.20 * rng.uniform(0.75, 1.15)
        slope = rng.choice([-1, 1]) * rng.uniform(0.14, 0.42)
        n = unit((np.cos(a), slope, np.sin(a)))
        pl.append((n, w + 0.13 * abs(slope)))
    for k in range(4):
        a = rng.uniform(0, TAU)
        for s, y in ((1, 0.90), (-1, -0.86)):
            n = unit((np.cos(a) * 1.0, s * rng.uniform(0.22, 0.5), np.sin(a)))
            pl.append((n, n @ np.array([rng.normal(0, 0.05), y, 0])))
    c = Cell()
    trace_group(c, [(convex(pl), rot_z(-0.30) @ rot_y(0.5), (0, 0, 0))], 1.62, 1.15)
    return fit(c, 0.88)


# ---------------------------------------------------------------- 28-31, 51 water


@cell(28)
def droplet():
    # Teardrop: a circle drawn out to a point at the top.
    cy, R = -0.28, 0.50
    yy = (Y - cy) / R
    top = 2.25
    prof = np.where(yy < 0.35, np.sqrt(clip01(1 - yy**2)), 0)
    y0 = 0.35
    w0, slope = np.sqrt(1 - y0**2), -y0 / np.sqrt(1 - y0**2)
    t = np.clip((yy - y0) / (top - y0), 0, 1)
    ln = top - y0
    h = (2 * t**3 - 3 * t**2 + 1) * w0 + (t**3 - 2 * t**2 + t) * ln * slope + (t**3 - t**2) * ln * -0.16
    prof = np.where(yy >= 0.35, np.maximum(h, 0) * (yy < top), prof) * R
    q = np.abs(X) / np.maximum(prof, 1e-4)
    d = np.where(prof > 0, (np.abs(X) - prof) * 0.93, 9)
    nx = np.clip(X / np.maximum(prof, 1e-4), -1, 1)
    nz = np.sqrt(clip01(1 - nx**2))
    dpr = np.gradient(blur(prof.astype(F), 0.004), -PX, axis=0)
    ny = np.clip(-dpr, -1.6, 1.6)
    k = 1 / np.sqrt(1 + ny**2)
    n = np.stack([nx * k, ny * k, nz * k], -1)
    e = 1 / 1.33
    c1 = n[..., 2]
    r = np.stack([n[..., 0] * (e * c1 - np.sqrt(1 - e * e * (1 - c1**2))), n[..., 1] * (e * c1 - np.sqrt(1 - e * e * (1 - c1**2))), -np.ones_like(X) * e], -1)
    sx, sy = -r[..., 0] * 2.4, -r[..., 1] * 2.4  # where the bent ray looks: the picture behind is upside down
    lum = 0.46 + 0.30 * smooth(0.35, -0.75, Y + 0.30 * -X + 0.25 * sy) - 0.20 * smooth(0.55, 0.98, q) * smooth(-0.6, 0.6, Y - X * 0.5)
    ca = np.exp(-(((X - 0.13) / 0.24) ** 2 + ((Y + 0.52) / 0.13) ** 2))
    lum = lum + 0.42 * ca + 0.08 * np.sin(sx * 3 + sy * 5)
    lum = lum + 0.26 * smooth(0.90, 1.0, q) * smooth(0.3, -0.7, Y - 0.4 * X)
    win = smooth(0.012, -0.012, np.hypot((X + 0.19 + 0.10 * (Y + 0.05)) / 0.42, (Y + 0.09) / 0.95) * 0.23 - 0.045)
    win = win * smooth(0.02, 0.10, np.hypot(X - 0.02, Y + 0.24) - 0.12)
    spark = np.exp(-(((X + 0.055) / 0.020) ** 2 + ((Y - 0.42) / 0.12) ** 2))
    lum = lum + (1 - lum) * clip01(0.92 * win + 0.6 * spark)
    a = aa(d) * (0.80 + 0.20 * smooth(0.6, 0.98, q) + 0.2 * win)
    return fit(Cell().over(a, lum, clip01(0.12 + 0.40 * ca + 0.28 * smooth(0.2, -0.7, Y) + 0.8 * win)))


@cell(29)
def ripples():
    y = Y / 0.52
    r = np.hypot(X, y) + 0.010 * noise(X * 3, y * 3, 4)
    ph = 26 * r**0.86
    env = smooth(0.92, 0.45, r) * smooth(0.02, 0.10, r)
    wave = np.cos(ph)
    ux, uy = X / (r + 1e-3), y / (r + 1e-3)
    lit = -np.sin(ph) * (ux * -0.45 + uy * 0.85)
    crest = smooth(0.15, 1.0, wave)
    a = env * clip01(0.10 + 0.80 * crest * (0.65 + 0.35 * lit) + 0.30 * clip01(lit) ** 2)
    s = 0.50 + 0.36 * clip01(lit) * crest + 0.10 * lit
    core = np.exp(-((r / 0.055) ** 2))
    return fit(Cell().over(np.maximum(a, 0.8 * core), np.maximum(s, 0.85 * core), clip01(0.25 + 0.45 * lit + 0.2 * crest)), 0.88)


@cell(30)
def bubble():
    R = 0.84
    q = RAD / R
    d = RAD - R
    film = fbm(X * 1.6 + 0.6 * noise(X * 1.2, Y * 1.2, 9), Y * 2.6, 21, 4)
    band = 0.5 + 0.5 * np.sin(q**5 * 9 + film * 5 + Y * 3.2 - X)
    fres = q**7
    rim = np.exp(-(((q - 0.972) / 0.018) ** 2))
    a = 0.07 + 0.13 * band * q**2 + 0.55 * fres + 0.35 * rim
    s = 0.56 + 0.18 * band * q + 0.22 * rim

    def window(cx, cy, rot, w, h, bend):
        x = (X - cx) * np.cos(rot) + (Y - cy) * np.sin(rot)
        y = -(X - cx) * np.sin(rot) + (Y - cy) * np.cos(rot) + bend * x * x
        e = np.maximum(np.abs(x) - w, np.abs(y) - h)
        return smooth(0.02, -0.03, e) * (0.55 + 0.45 * smooth(-h, h, y))

    hi = window(-0.42, 0.44, 0.76, 0.19, 0.080, 1.0) * smooth(0.004, 0.022, np.abs((X + 0.42) * np.cos(0.76) + (Y - 0.44) * np.sin(0.76)))
    lo = window(0.45, -0.47, 0.76, 0.16, 0.030, -0.9) * 0.6
    dot = np.exp(-(((X + 0.60) ** 2 + (Y - 0.13) ** 2) / 0.035**2)) * 0.8
    g = np.maximum.reduce([hi, lo, dot])
    a = np.maximum(a, 0.95 * g) * aa(d)
    s = mix(s, 0.98, g)
    t = 0.5 + 0.5 * np.sin(q**4 * 7 + film * 4 + ANG * 1.0 + 1)
    return Cell().over(a, s, clip01(t))


def crown(tilt, n, R, H, seed, drops, scale=0.9):
    """The crown a drop throws up: a thin wall drawn out into fingers and beads."""
    s = Scene(rot_x(tilt), scale, (0, -0.42))
    rng = np.random.default_rng(seed)
    pk = rng.uniform(0.70, 1.20, n)
    off = rng.normal(0, 0.10, n)

    def height(a):
        x = a / TAU * n
        i = np.floor(x).astype(int) % n
        f = x - np.floor(x)
        p = np.abs(np.sin(np.pi * f)) ** 2.2
        return 0.50 + 0.12 * np.sin(a * 2 + seed) + 0.62 * pk[i] * p

    def wall(u, v):
        a = u * TAU
        h = height(a) * H * v
        r = R * (0.92 + 0.10 * v + 0.26 * v**2.2) + 0.012 * np.sin(a * n) * v
        return r * np.cos(a), r * np.sin(a), h

    s.surf(wall, lambda u, v: clip01(0.15 + 0.45 * v), lambda u, v: 0.80 + 0.35 * v, 0.85, 0.5, density=1.8)
    s.surf(lambda u, v: (R * (0.92 + 0.028 * np.cos(v * TAU)) * np.cos(u * TAU), R * (0.92 + 0.028 * np.cos(v * TAU)) * np.sin(u * TAU), 0.03 * np.sin(v * TAU)), 0.3, 1.0, 0.8)
    for k in range(n):
        a = (k + 0.5) / n * TAU
        h = height(np.array([a]))[0] * H
        r = R * 1.28
        tilt_out = 0.35 + off[k]
        s.ball((r * np.cos(a), r * np.sin(a), h), 0.034, 0.6, 1.05, 0.9)
        if k % 2 == 0 or drops > 1:
            q = rng.uniform(0.10, 0.30)
            s.ball(((r + q * tilt_out) * np.cos(a), (r + q * tilt_out) * np.sin(a), h + q), rng.uniform(0.018, 0.034), 0.8, 1.1, 0.9)
    for rr, w in ((1.32, 0.024), (1.62, 0.018), (1.90, 0.012)):
        s.surf(lambda u, v, rr=rr, w=w: ((R * rr + w * (v * 2 - 1) * 2.2) * np.cos(u * TAU), (R * rr + w * (v * 2 - 1) * 2.2) * np.sin(u * TAU), w * np.cos((v - 0.5) * np.pi)), 0.2, 0.95, 0.7)
    s.surf(lambda u, v: (R * 0.93 * v * np.cos(u * TAU), R * 0.93 * v * np.sin(u * TAU), 0.03 + 0.012 * np.cos(v * 20)), 0.05, 0.72, 0.6)
    return s


@cell(31)
def crown_splash():
    s = crown(-1.02, 13, 0.44, 0.62, 5, 1)
    c, occ = finish(s, ao=0.5, shadow=0.25, amb=0.50, gain=1.05, gloss=34, rim=0.55)
    c.a, c.r, c.g = c.a * 0.93, c.r * 0.93, c.g * 0.93
    return fit(c, 0.88)


@cell(51)
def rain_splash():
    # The jet that springs back after a drop: a column with a bead, a low torn rim and rings.
    s = Scene(rot_x(-1.14), 0.86, (0, -0.50))
    rng = np.random.default_rng(14)
    prof = np.array(spline([(0.40, 0.0), (0.26, 0.035), (0.13, 0.13), (0.075, 0.32), (0.058, 0.55), (0.066, 0.74), (0.045, 0.88), (0.036, 0.94), (0.075, 1.00), (0.108, 1.09), (0.085, 1.18), (0.0, 1.215)], 16))
    tt = np.linspace(0, 1, len(prof))

    def jet(u, v):
        r, z = np.interp(v, tt, prof[:, 0]), np.interp(v, tt, prof[:, 1])
        return r * np.cos(u * TAU) + 0.03 * np.sin(z * 3.2), r * np.sin(u * TAU), z

    s.surf(jet, lambda u, v: clip01(0.10 + 0.55 * v), lambda u, v: 0.86 + 0.28 * v, 0.9, 0.5)

    def rim_(u, v):
        a = u * TAU
        h = 0.10 + 0.10 * np.abs(np.sin(a * 5.5 + 0.4 * np.sin(a * 3))) ** 1.6
        r = 0.52 + 0.16 * v**1.6
        return r * np.cos(a), r * np.sin(a), h * np.sin(v * np.pi * 0.62)

    s.surf(rim_, lambda u, v: 0.15 + 0.4 * v, lambda u, v: 0.86 + 0.25 * v, 0.85, 0.5)
    for rr, w in ((0.84, 0.020), (1.02, 0.013)):
        s.surf(lambda u, v, rr=rr, w=w: ((rr + w * (v * 2 - 1) * 2.2) * np.cos(u * TAU), (rr + w * (v * 2 - 1) * 2.2) * np.sin(u * TAU), w * np.cos((v - 0.5) * np.pi)), 0.2, 0.95, 0.7)
    s.surf(lambda u, v: (0.53 * v * np.cos(u * TAU), 0.53 * v * np.sin(u * TAU), 0.01 + 0.010 * np.cos(v * 24)), 0.05, 0.80, 0.6)
    s.ball((0.05, 0, 1.40), 0.048, 0.7, 1.1, 0.9)
    s.ball((0.02, 0, 1.55), 0.026, 0.8, 1.1, 0.9)
    for k in range(13):
        a, r = k * GOLD, rng.uniform(0.55, 0.80)
        s.ball((r * np.cos(a), r * np.sin(a), rng.uniform(0.20, 0.62)), rng.uniform(0.013, 0.030), 0.6, 1.08, 0.9)
    c, occ = finish(s, ao=0.5, shadow=0.25, amb=0.52, gain=1.08, gloss=34, rim=0.55)
    c.a, c.r, c.g = c.a * 0.93, c.r * 0.93, c.g * 0.93
    return fit(c, 0.88)


# ---------------------------------------------------------------- 32-37 festive things


@cell(32)
def confetti():
    s = Scene(rot_z(0.42) @ rot_x(0.35) @ rot_y(0.30), 1)

    def fn(u, v):
        x, y = (u - 0.5) * 0.92, (v - 0.5) * 1.50
        f = y - 0.10 - 0.18 * x
        z = 0.42 * (np.sqrt(f * f + 0.0022)) - 0.35 * x * x + 0.05 * np.sin(y * 3)
        return x, y, z

    s.surf(fn, lambda u, v: 0.10 * smooth(0.2, 1.0, v), 1.0, 0.45, 0.3, back=0.95, density=2)
    c, _ = finish(s, ao=0.4, shadow=0.3, amb=0.36, gain=1.12, gloss=10)
    return fit(c, 0.82)


@cell(33)
def streamer():
    s = Scene(rot_z(-0.34) @ rot_x(0.42), 1)

    def fn(u, v):
        a = v * TAU * 3.6 + 0.6
        r = 0.20 + 0.10 * np.sin(v * np.pi) + 0.03 * np.sin(v * 9)
        y = (v - 0.5) * 1.62
        w = 0.092
        return r * np.cos(a) + 0.07 * np.sin(v * 5), y + (u - 0.5) * 2 * w + 0.03 * np.sin(a), r * np.sin(a) + 0.012 * np.cos((u - 0.5) * np.pi)

    s.surf(fn, lambda u, v: 0.42 * smooth(0.06, 0.02, np.minimum(u, 1 - u) - 0.06) + 0.14 * v, 1.0, 0.35, 0.35, back=0.72, density=2)
    c, _ = finish(s, ao=0.6, shadow=0.45, amb=0.36, gain=1.14, gloss=16)
    return fit(c, 0.88)


def inflate(d, R):
    """Pillow height from a signed distance."""
    q = clip01(-d / R)
    return blur((R * np.sqrt(clip01(1 - (1 - q) ** 2))).astype(F), 0.018)


@cell(34)
def heart():
    t = np.linspace(0, TAU, 220, endpoint=False)
    x = np.sin(t) ** 3 * 0.86
    y = (13 * np.cos(t) - 5.2 * np.cos(2 * t) - 1.7 * np.cos(3 * t) - 0.7 * np.cos(4 * t)) / 17.5 * 0.94 + 0.02
    pts = np.stack([x, y], -1)
    d = sdf_poly(pts, 0.7)
    h = inflate(d, 0.50)
    h = blur(h, 0.035) * 0.6 + h * 0.4
    s = relief(h, 0.85, 0.0, 10, 0.46, 0.50)
    ed = smooth(0.0, 0.10, -d)
    s = s * (0.80 + 0.20 * ed)
    # Glossy window on the left lobe and a low glow opposite the light.
    p = spline([(-0.60, 0.20), (-0.585, 0.38), (-0.49, 0.52), (-0.35, 0.565)], 14)
    k = dist_line(p, 0.055 * np.sin(np.linspace(0.12, 1, len(p)) * np.pi * 0.92) ** 0.7, 0.1)
    s = s + (1 - s) * 0.80 * smooth(0.020, -0.026, k)
    k = np.hypot((X + 0.655) / 0.030, (Y - 0.10) / 0.042)
    s = s + (1 - s) * 0.65 * smooth(1.2, 0.5, k)
    glow_ = smooth(0.24, 0.03, -d) * smooth(-0.02, 0.09, -d) * clip01((X * 0.62 - Y * 0.78) * 1.5)
    s = s + 0.22 * glow_
    t = clip01(0.55 * glow_ + 0.20 * smooth(-0.6, 0.6, Y))
    return fit(Cell().over(poly(pts), s, t), 0.85)


@cell(35)
def balloon():
    s = Scene(rot_z(-0.05), 1, (0, 0.0))

    def fn(u, v):
        a = u * TAU
        q = v * np.pi
        y = np.cos(q)
        r = np.sin(q) * (1 + 0.10 * y) * 0.98
        yy = np.where(y > 0, y * 0.60, y * 0.74) + 0.26
        return r * 0.555 * np.cos(a), yy, r * 0.555 * np.sin(a)

    s.surf(fn, 0.0, 1.0, 0.0, 0.2, density=1.6)
    s.surf(lambda u, v: ((0.022 + 0.034 * v**2) * np.cos(u * TAU), -0.470 - 0.065 * v, (0.022 + 0.034 * v**2) * np.sin(u * TAU)), 0.05, 0.85, 0.2)
    c = Cell()
    st = spline([(0.0, -0.50), (0.035, -0.60), (-0.03, -0.72), (0.02, -0.82), (0.0, -0.90)], 12)
    c.over(aa(dist_line(st, 0.0055, 0.02)), 0.55, 0.5)
    c, _ = finish(s, c, ao=0.0, shadow=0.0, amb=0.34, gain=1.05, rim=0.0)
    x, y = X, Y - 0.24
    body_ = np.hypot(x / 0.555, y / np.where(y > 0, 0.62, 0.74))
    lo = smooth(0.62, 0.90, body_) * smooth(1.02, 0.94, body_) * clip01(x * 1.0 - y * 1.1)
    c.light(0.42 * lo)
    c.retint(0.5, clip01(0.8 * lo))
    p = spline([(-0.375, 0.22), (-0.37, 0.42), (-0.28, 0.58), (-0.15, 0.68)], 14)
    k = dist_line(p, 0.042 * np.sin(np.linspace(0.10, 1, len(p)) * np.pi * 0.92) ** 0.7, 0.1)
    c.light(0.82 * smooth(0.020, -0.022, k))
    c.light(0.6 * smooth(1.2, 0.5, np.hypot((X + 0.36) / 0.026, (Y - 0.09) / 0.04)))
    return fit(c, 0.88)


def flame_field(cx, cy, w, h, lean=0.12, curl=0.8, seed=0):
    """Teardrop flame standing on (cx, cy). Returns a field: 0 at the edge, 1 on the axis, and the height 0..1."""
    t = (Y - cy) / h
    tt = clip01(t)
    mid = cx + lean * h * np.sin(tt * np.pi * curl) * tt
    prof = w * np.sin(np.pi * clip01(tt * 0.985 + 0.015) ** 0.62) ** 0.9 * (1 - 0.38 * tt)
    round_ = np.sqrt(clip01(1 - ((t - 0.10) / 0.14) ** 2))
    prof = np.where(t < 0.10, np.minimum(prof, prof * round_), prof)
    f = 1 - np.abs(X - mid) / np.maximum(prof, 1e-4)
    return np.where((t > -0.04) & (t < 1), f, -9), tt


def paint_flame(c, f, t, power=1.0, base_fade=0.0, tint0=0.10):
    a = smooth(0.0, 0.16, f) * power
    if base_fade:
        a = a * (1 - base_fade * smooth(0.16, 0.0, t))
    core = smooth(0.10, 0.80, f - 0.45 * t + 0.10)
    c.over(a, 0.46 + 0.44 * core, clip01(tint0 + (1.05 - tint0) * core))


@cell(36)
def sky_lantern():
    s = Scene(rot_x(0.34) @ rot_y(0.3), 0.9, (0, -0.05))
    prof = np.array(spline([(0.40, -0.80), (0.44, -0.62), (0.52, -0.25), (0.585, 0.15), (0.57, 0.48), (0.44, 0.72), (0.22, 0.84), (0.0, 0.875)], 20))
    tt = np.linspace(0, 1, len(prof))

    def fn(u, v):
        a = u * TAU
        r, y = np.interp(v, tt, prof[:, 0]), np.interp(v, tt, prof[:, 1])
        r = r * (1 + 0.012 * np.cos(a * 8) - 0.03 * np.abs(np.cos(a * 2)) ** 12 * np.sin(v * np.pi)) + 0.007 * noise(a * 5, v * 9, 3) * smooth(0, 0.2, v)
        return r * np.cos(a), y, r * np.sin(a)

    s.surf(fn, lambda u, v: v, 1.0, 0.0, 0.5, density=1.6)
    cov, sh, tn, occ = s.shade(ao=0.2, shadow=0.0, amb=0.72, rim=0.0)
    v = tn  # height along the paper, base to top
    c = Cell()
    x = X / 0.52
    heat = np.exp(-((v / 0.42) ** 2)) * (1 - 0.35 * x * x)
    grain = 0.03 * fbm(X * 6, Y * 9, 3, 4)
    lum = sh * (0.62 + 0.30 * (1 - v)) + 0.38 * heat + grain * cov
    seam = np.exp(-((np.minimum(np.abs(x - 0.33 * np.sqrt(clip01(1 - (v - 0.45) ** 2))), np.abs(x + 0.52 * np.sqrt(clip01(1 - (v - 0.45) ** 2)))) / 0.014) ** 2))
    lum = lum * (1 - 0.14 * seam * cov)
    c.over(cov, np.where(cov > 0, lum, 0), clip01(0.06 + 0.85 * heat + 0.10 * (1 - v)))
    # The open mouth with the burner's light.
    my = -0.05 + 0.9 * (-0.80 * np.cos(0.34))
    e = np.hypot(X / (0.40 * 0.9), (Y - my) / (0.40 * 0.9 * np.sin(0.34)))
    c.over(clip01((1 - e) * 60), 0.62 + 0.36 * np.exp(-((e / 0.55) ** 2)), clip01(0.55 + 0.45 * np.exp(-((e / 0.6) ** 2))))
    ring_ = np.exp(-(((e - 1.0) / 0.055) ** 2))
    c.over(ring_ * 0.9, 0.30, 0.0)
    return fit(c, 0.86)


@cell(37)
def diya():
    s = Scene(rot_x(-1.08), 0.92, (0, -0.52))

    def lip(a):  # pinched spout towards the viewer
        d = np.abs(np.arctan2(np.sin(a + np.pi / 2), np.cos(a + np.pi / 2)))
        return 1 + 0.26 * np.exp(-((d / 0.30) ** 2)) - 0.07 * np.exp(-(((d - 0.72) / 0.28) ** 2))

    prof = np.array(spline([(0.26, 0.0), (0.40, 0.06), (0.58, 0.20), (0.70, 0.38), (0.735, 0.46), (0.70, 0.475), (0.655, 0.43), (0.55, 0.30), (0.30, 0.20), (0.0, 0.18)], 16))
    tt = np.linspace(0, 1, len(prof))

    def fn(u, v):
        a = u * TAU
        r, z = np.interp(v, tt, prof[:, 0]), np.interp(v, tt, prof[:, 1])
        k = 1 + (lip(a) - 1) * smooth(0.1, 0.42, z)
        return r * k * np.cos(a), r * k * np.sin(a), z

    def orn(u, v):
        q = np.interp(v, tt, prof[:, 1])
        out = v < 0.47
        dots = smooth(0.35, 0.10, np.hypot((u * 44) % 1 - 0.5, (q - 0.285) * 14))
        line = np.maximum(smooth(0.010, 0.004, np.abs(q - 0.225)), smooth(0.010, 0.004, np.abs(q - 0.345)))
        return out * np.maximum(dots, line)

    s.surf(fn, lambda u, v: 0.62 * orn(u, v) + 0.35 * smooth(0.52, 0.8, v), lambda u, v: 0.86 + 0.35 * orn(u, v), 0.30, 0.1, density=1.6)
    s.surf(lambda u, v: (0.60 * v * np.cos(u * TAU), 0.60 * v * np.sin(u * TAU), 0.345), 0.42, 1.0, 0.6)
    c, _ = finish(s, ao=0.8, shadow=0.45, amb=0.42, gain=1.08, gloss=16)
    # Wick and flame at the spout, with its light on the clay.
    c.light(0.40 * np.exp(-((X / 0.40) ** 2 + ((Y + 0.42) / 0.20) ** 2)))
    c.over(aa(dist_line([(0.0, -0.40), (0.0, -0.52), (-0.01, -0.60)], 0.020, 0.03)), 0.62, 0.7)
    halo = 0.30 * np.exp(-((X / 0.26) ** 2 + ((Y - 0.10) / 0.42) ** 2)) * smooth(-0.62, -0.30, Y)
    keep = c.a.copy()
    c.over(halo * (1 - keep), 0.55, 0.5)
    f, t = flame_field(0, -0.50, 0.165, 1.10, 0.07, 1.0)
    paint_flame(c, f, t, 0.97, 0.0, 0.42)
    return fit(c, 0.88)


# ---------------------------------------------------------------- 40-47, 62, 63 sky, space and fire


@cell(40)
def cloud():
    """Painted like a studio cloud: many soft lit puffs, the small ones last."""
    rng = np.random.default_rng(41)
    w = 0.050
    x = X + w * fbm(X * 3.4, Y * 3.4, 1, 6, 0.6)
    y = Y + w * fbm(X * 3.4 + 9, Y * 3.4, 2, 6, 0.6)
    c = Cell()
    masses = ((-0.02, 0.08, 0.36), (-0.38, -0.06, 0.25), (0.36, -0.05, 0.26), (0.14, 0.26, 0.24), (-0.22, 0.20, 0.22), (-0.62, -0.17, 0.14), (0.63, -0.16, 0.15), (0.0, -0.10, 0.30))
    puffs = []
    for bx, by, br in masses:
        puffs.append((bx, by, br * 1.05, 0))
        for _ in range(16):
            a, q = rng.uniform(0, TAU), np.sqrt(rng.uniform(0.15, 1))
            r = br * rng.uniform(0.28, 0.62)
            puffs.append((bx + (br - r * 0.55) * q * np.cos(a), by + (br - r * 0.55) * q * np.sin(a), r, 1))
    puffs.sort(key=lambda p: -p[2])
    for px, py, r, small in puffs:
        dx, dy = (x - px) / r, (y - py) / r
        d = np.hypot(dx, dy)
        a = smooth(1.05, 0.35 if small else 0.55, d) * (0.62 if small else 0.95)
        lit = dx * -0.52 + dy * 0.72
        s = 0.53 + 0.17 * lit + 0.17 * smooth(-0.30, 0.45, y)
        c.over(a, s, clip01(0.15 + 0.35 * smooth(0.45, 0.62, s) + 0.45 * smooth(0.60, 0.78, s)))
    flat = smooth(-0.40, -0.20, Y + 0.05 * fbm(X * 3, Y * 3, 12, 4))
    c.a, c.r, c.g = c.a * flat, c.r * flat, c.g * flat
    return fit(c, 0.88)


@cell(41)
def comet():
    hx, hy = 0.0, 0.46
    t = (hy - Y) / 1.30  # 0 at the head, 1 at the tail's end
    x = X - hx
    x = x + 0.035 * fbm(X * 2.0, Y * 1.1, 4, 3) * clip01(t)
    w = 0.115 + 0.26 * clip01(t) ** 0.85
    q = x / w
    st = 0.62 + 0.38 * noise(q * 5.5, Y * 0.8, 8) + 0.22 * noise(q * 13, Y * 0.6, 9)
    tail = np.exp(-(q**2) * 2.2) * smooth(-0.05, 0.10, t) * (1 - clip01(t)) ** 1.05 * 1.35 * mix(1, st, smooth(0.05, 0.4, t))
    r = np.hypot(X - hx, Y - hy)
    coma = np.exp(-((r / 0.20) ** 2)) * 0.85 + 0.28 * np.exp(-((r / 0.36) ** 2)) * smooth(0.46, 0.30, r)
    core = np.exp(-((r / 0.085) ** 2))
    axis = np.exp(-((x / (0.030 + 0.03 * clip01(t))) ** 2)) * smooth(0, 0.1, t) * (1 - clip01(t)) ** 2.2
    a = clip01(1 - (1 - 0.92 * clip01(tail)) * (1 - clip01(coma)) * (1 - core) * (1 - 0.5 * axis))
    s = 0.48 + 0.48 * np.maximum(core, 0.55 * axis) + 0.12 * coma
    return fit(Cell().over(a, s, clip01(0.10 + 0.50 * smooth(0.1, 0.8, a) + 0.5 * core + 0.25 * axis)), 0.88)


@cell(42)
def asteroid():
    s = Scene(rot_z(0.5), 0.80)
    rng = np.random.default_rng(44)
    cr = []
    for k in range(26):
        d = unit(rng.normal(0, 1, 3) + (0, 0, 0.9))
        cr.append((d, rng.uniform(0.07, 0.17) if k > 4 else rng.uniform(0.22, 0.36)))

    def fn(u, v):
        a, b = u * TAU, (v - 0.5) * np.pi
        d = np.stack([np.cos(b) * np.cos(a), np.sin(b), np.cos(b) * np.sin(a)], -1)
        x, y, z = d[..., 0], d[..., 1], d[..., 2]
        r = 1 + 0.17 * noise3(x * 1.1, y * 1.1, z * 1.1, 3) + 0.10 * noise3(x * 2.3, y * 2.3, z * 2.3, 14)
        r = r + 0.040 * noise3(x * 5.5, y * 5.5, z * 5.5, 25) + 0.016 * noise3(x * 13, y * 13, z * 13, 36)
        for c, w in cr:
            t = np.arccos(np.clip(d @ c, -1, 1)) / w
            r = r + w * (0.30 * (np.clip(t, 0, 1) ** 2 - 1) * (t < 1) + 0.10 * np.exp(-(((t - 1.05) / 0.22) ** 2)))
        return r * x * 1.0, r * y * 0.82, r * z * 0.85

    s.surf(fn, lambda u, v: clip01(0.25 + 0.30 * noise(u * 14, v * 9, 7)), lambda u, v: 0.92 + 0.16 * noise(u * 30, v * 18, 9), 0.10, 0.05, density=1.8)
    c, _ = finish(s, ao=0.7, ao_scale=0.7, shadow=0.55, amb=0.28, gain=1.10, gloss=8, lift=0.85, rim=0.22)
    return fit(c, 0.86)


def nebula(seed, shape):
    """Glowing gas: structure lives in the coverage, so it stays luminous whatever the tints."""
    qx = fbm(X * 1.3, Y * 1.3, seed, 5)
    qy = fbm(X * 1.3 + 5.2, Y * 1.3 + 1.3, seed + 3, 5)
    x, y = X * 1.7 + 0.75 * qx, Y * 1.7 + 0.75 * qy
    dense = clip01(0.52 + 1.05 * fbm(x, y, seed + 11, 7, 0.56))
    fine = clip01(0.5 + 0.9 * fbm(x * 2.6 + qx, y * 2.6 + qy, seed + 31, 5, 0.6))
    fil = clip01(fbm(x * 1.25, y * 1.25, seed + 13, 6, 0.52, True) * 1.25) ** 2.6
    fil2 = clip01(fbm(x * 2.4 + 4, y * 2.4, seed + 17, 5, 0.5, True) * 1.2) ** 3
    env = clip01(shape(X + 0.20 * qx, Y + 0.20 * qy)) * smooth(0.90, 0.50, RAD)
    lane = smooth(0.16, 0.0, np.abs(fbm(x * 0.8 + 3, y * 0.8, seed + 21, 6)))
    a = env * (0.10 + 0.62 * dense**1.5 + 0.20 * fine * dense + 0.62 * fil * (0.35 + 0.65 * env) + 0.30 * fil2 * env)
    a = a * (1 - 0.60 * lane * (1 - 0.6 * fil))
    hot = env**2 * dense
    lum = 0.47 + 0.14 * fil + 0.30 * smooth(0.25, 0.8, hot * (0.4 + fil + 0.5 * fil2)) + 0.05 * (fine - 0.5)
    t = clip01(0.22 + 0.75 * qx + 0.42 * smooth(0.15, 0.75, hot) + 0.20 * fil)
    rng = np.random.default_rng(seed)
    c = Cell().over(clip01(1 - np.exp(-1.7 * a)), lum, t)
    for k in range(10):  # young stars
        p = rng.uniform(-0.45, 0.45, 2) * (0.5 + 0.5 * rng.uniform())
        r = np.hypot(X - p[0], Y - p[1])
        g = np.exp(-((r / rng.uniform(0.007, 0.013)) ** 2)) + 0.20 * np.exp(-((r / 0.032) ** 2))
        c.over(g * 0.95, 0.97, 1.0)
    return c


@cell(43)
def nebula_a():
    return nebula(3, lambda x, y: np.exp(-(((x * 0.86 + y * 0.5) / 0.62) ** 2 + ((y * 0.86 - x * 0.5) / 0.36) ** 2)) * 1.25)


@cell(44)
def nebula_b():
    return nebula(58, lambda x, y: 1.15 * np.exp(-(((np.hypot(x, y * 1.1) - 0.40) / 0.21) ** 2)) + 0.35 * np.exp(-((x * x + y * y) / 0.10)))


@cell(45)
def nebula_c():
    a = lambda x, y: np.arctan2(y, x) - 5.2 * np.hypot(x, y)  # noqa: E731
    return nebula(117, lambda x, y: 1.25 * np.exp(-((np.hypot(x, y) / 0.52) ** 2)) * (0.50 + 0.60 * np.cos(2 * a(x, y)) + 0.7 * np.exp(-((np.hypot(x, y) / 0.18) ** 2))))


def fire(parts, seed):
    """Tongues that share one body: their fields melt together before the colours are laid on."""
    y = Y + 0.030 * noise(X * 3.5, Y * 2.2, seed + 5)
    x = X + 0.030 * noise(X * 2.8, Y * 2.4, seed) * smooth(-0.8, 0.2, Y)
    acc = np.zeros_like(X)
    for cx, y0, w, h, sway, phase, tip in parts:
        t = clip01((y - y0) / h)
        mid = cx + sway * (np.sin(phase + t * 3.8) - np.sin(phase)) * t**0.6 + tip * t**2.6
        prof = w * np.sin(np.pi * t**0.56) ** 0.92 * (1 - 0.20 * t)
        q = np.abs(x - mid) / np.maximum(prof, 1e-4)
        f = np.where((y > y0) & (y < y0 + h), 1 - q, 0) * (1 - 0.55 * t**1.5)
        acc = acc + np.maximum(f, 0) ** 5
    f = acc ** 0.2
    low = clip01((Y + 0.85) / 1.7)
    lick = 0.10 * noise(x * 4 + 1.5 * np.sin(Y * 3 + seed), Y * 1.7, seed + 9) * smooth(0.05, 0.4, f)
    heat = np.maximum(f + lick, 0) * (1.30 - 0.60 * low)
    a = smooth(0.0, 0.085, f) * mix(0.98, 0.84, low)
    halo = blur(smooth(0, 0.3, f).astype(F), 0.050) * smooth(0.92, 0.75, np.abs(Y))
    c = Cell().over(0.40 * halo, 0.46, 0.06)
    body_, core = smooth(0.10, 0.62, heat), smooth(0.55, 1.12, heat) * smooth(-0.90, -0.60, Y + 0.02)
    rim = np.exp(-(((f - 0.07) / 0.045) ** 2))
    c.over(a, 0.42 + 0.10 * body_ + 0.38 * core + 0.12 * rim, clip01(0.04 + 0.48 * body_ + 0.50 * core + 0.22 * rim))
    return fit(c, 0.88)


@cell(46)
def flame_a():
    return fire([(0.0, -0.86, 0.36, 1.70, 0.12, 2.2, 0.14), (0.13, -0.82, 0.24, 1.12, -0.05, 0.6, 0.26)], 3)


@cell(47)
def flame_b():
    return fire([(-0.02, -0.84, 0.31, 1.64, 0.13, 0.4, 0.02), (0.12, -0.84, 0.27, 1.26, -0.09, 0.4, 0.36), (-0.13, -0.84, 0.27, 1.00, 0.08, 1.2, -0.34)], 21)


@cell(62)
def mist():
    wx = 0.35 * fbm(X * 1.1, Y * 2.0, 5, 4)
    wy = 0.22 * fbm(X * 1.3 + 4, Y * 2.0, 6, 4)
    x, y = X + wx, Y + wy + 0.20 * np.sin(X * 3.0 + 0.4)
    strands = clip01(0.5 + 0.8 * fbm(x * 1.0, y * 5.2, 7, 5))
    fil = clip01(fbm(x * 0.9, y * 4.2, 9, 5, 0.5, True)) ** 1.5
    env = np.exp(-((y / (0.10 + 0.10 * smooth(-0.8, 0.5, X))) ** 2)) * smooth(0.90, 0.15, np.abs(X)) * smooth(0.90, 0.5, np.abs(Y))
    a = blur((env * clip01(0.25 + 0.75 * strands + 0.5 * fil)).astype(F), 0.006)
    return Cell().over(clip01(a * 1.05) * 0.92, 0.50 + 0.22 * fil * env + 0.08 * strands, clip01(0.2 + 0.6 * strands * env + 0.3 * smooth(-0.6, 0.8, X)))


@cell(63)
def ember():
    rng = np.random.default_rng(63)
    r = np.hypot(X, Y)
    q = r * (1 + 0.07 * noise(np.cos(ANG) * 1.3 + 3, np.sin(ANG) * 1.3, 5))
    core = np.exp(-((q / 0.120) ** 2))
    body_ = np.exp(-((q / 0.200) ** 4))
    halo = 0.62 * np.exp(-((r / 0.30) ** 2)) + 0.22 * np.exp(-((r / 0.50) ** 2)) * smooth(0.88, 0.5, r)
    c = Cell().over(np.maximum(halo, body_), 0.47 + 0.10 * body_ + 0.40 * core, clip01(0.06 * halo + 0.52 * body_ + 0.45 * core))
    for k in range(20):  # sparks flung straight out: short bright strokes and motes
        a = k * 2.399963 + rng.normal(0, 0.15)
        r0 = 0.30 + 0.50 * ((k * 0.618) % 1)
        ln = rng.uniform(0.05, 0.13) if k % 3 else 0.004
        u = np.array([np.cos(a), np.sin(a)])
        p = [u * (r0 + ln * t) for t in np.linspace(0, 1, 5)]
        w = mix(0.0095, 0.0050, (r0 - 0.3) / 0.5)
        d = dist_line(p, np.linspace(w * 0.25, w, 5), 0.09)
        c.over(np.maximum(aa(d), 0.42 * np.exp(-((np.maximum(d, 0) / 0.020) ** 2)) * (d < 0.085)), 0.55 + 0.38 * aa(d + 0.002), 0.35 + 0.55 * aa(d + 0.001))
    return c


# ---------------------------------------------------------------- 48-50, 54, 55 living light


def along(pts):
    """Curve coordinates: position 0..1 along the line, signed distance across it (right side positive)."""
    p = np.asarray(pts, float)
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(seg)]) / seg.sum()
    k = 2
    x, y = X[::k, ::k] + PX / 2, Y[::k, ::k] - PX / 2
    best = np.full(x.shape, 9.0, F)
    s, side = np.zeros_like(best), np.zeros_like(best)
    for i in range(len(seg)):
        e = p[i + 1] - p[i]
        dx, dy = x - p[i][0], y - p[i][1]
        t = np.clip((dx * e[0] + dy * e[1]) / (e @ e), 0, 1)
        d = np.hypot(dx - t * e[0], dy - t * e[1])
        m = d < best
        best = np.where(m, d, best)
        s = np.where(m, cum[i] + t * (cum[i + 1] - cum[i]), s)
        side = np.where(m, np.sign(dx * e[1] - dy * e[0]), side)
    up = lambda q: np.asarray(Image.fromarray(q.astype(F)).resize((N, N), Image.BICUBIC))  # noqa: E731
    return up(s), up(best * side)


def fin(c, root, ang, spread, length, rays, tint, bend=0.0, shade=0.62, alpha=0.72, frill=0.10, seed=0, width=0.03, dark=0.0):
    """Translucent fan of rays from a root point; ang is its direction, bend curls it."""
    dx, dy = X - root[0], Y - root[1]
    r = np.hypot(dx, dy)
    a = np.arctan2(dy, dx) - ang - bend * r / length
    a = np.arctan2(np.sin(a), np.cos(a))
    wide = spread * (0.55 + 0.45 * smooth(0, 0.8, r / length)) + width / np.maximum(r, 0.02)
    u = a / wide
    ln = length * (1 - 0.26 * u**2) * (1 + frill * np.sin(u * rays * 0.55 + seed) * 0.7 + frill * 0.6 * np.sin(u * rays * 1.3 + seed * 2))
    e = np.maximum((np.abs(u) - 1) * wide * np.maximum(r, 0.03), r - ln)
    m = clip01(0.5 - e / 0.008)
    ray = 0.5 + 0.5 * np.cos(u * rays * np.pi)
    q = clip01(r / ln)
    s = shade + 0.12 * ray - 0.10 * (1 - q) + 0.14 * smooth(0.90, 1.0, q) - dark * smooth(0.55, 0.95, q)
    c.over(m * alpha * (1 - 0.50 * smooth(0.25, 1.0, q) * (1 - 0.55 * ray)), s, tint + 0.10 * ray)


def koi(line, seed, plain=0.0):
    c = Cell()
    ax = spline(np.array(line) * 0.86 + (0, 0.13), 14)
    s, d = along(ax)
    n = len(ax)

    def at(q):
        i = q * (n - 1)
        k = int(min(i, n - 2))
        e = unit(ax[k + 1] - ax[k])
        return ax[k] + (ax[k + 1] - ax[k]) * (i - k), e

    sp = np.linspace(0, 1, 11)
    body_w = np.interp(np.linspace(0, 1, 200), sp, [0.0, 0.092, 0.126, 0.140, 0.136, 0.122, 0.102, 0.079, 0.055, 0.036, 0.024])
    body_w = np.convolve(np.pad(body_w, 8, "edge"), np.ones(17) / 17, "valid")
    body_w[:14] = 0.115 * np.sqrt(np.linspace(0, 1, 14)) + 0.0
    body_w[8:40] = np.convolve(np.pad(body_w, 4, "edge"), np.ones(9) / 9, "valid")[8:40]
    w = np.interp(s, np.linspace(0, 1, 200), body_w)
    # Flowing tail and paired fins under the body.
    p, e = at(0.93)
    a = np.arctan2(e[1], e[0])
    for da, ln, b in ((0.42, 0.52, 0.55), (-0.42, 0.52, -0.55), (0.0, 0.40, 0.0)):
        fin(c, p, a + da, 0.34, ln, 9, 0.02 + 0.30 * plain, b, 0.62, 0.66, 0.10, seed)
    for q, sd, ln, da, spr in ((0.27, 1, 0.36, 0.95, 0.52), (0.27, -1, 0.36, 0.95, 0.52), (0.60, 1, 0.20, 0.75, 0.42), (0.60, -1, 0.20, 0.75, 0.42)):
        p, e = at(q)
        nm = np.array([e[1], -e[0]]) * sd
        r = p + nm * np.interp(q, np.linspace(0, 1, 200), body_w) * 0.80
        a = np.arctan2(e[1], e[0]) - sd * da
        fin(c, r, a, spr, ln, 8, 0.04 + 0.25 * plain, sd * 0.55, 0.62, 0.72, 0.06, seed + 1)
    m = aa(np.where((s > 0.0005) & (s < 0.985), np.abs(d) - w, 9))
    c.shadow(m, 0.45, 0.030, 0.012, -0.03)
    u = np.clip(d / np.maximum(w, 1e-3), -1, 1)
    h = w * np.sqrt(clip01(1 - u * u)) * 0.95
    sh = relief(blur(h.astype(F), 0.010), 0.95, 0.30, 20, 0.44, 0.56)
    # Scales: overlapping arcs in curve coordinates.
    k = 46.0
    row = s * k
    col = np.arcsin(u) * 4.2
    odd = np.mod(np.floor(row), 2) * 0.5
    fx, fy = np.mod(col + odd, 1) - 0.5, np.mod(row, 1)
    arc = np.abs(np.hypot(fx * 1.25, fy - 0.10) - 0.62)
    scale = smooth(0.20, 0.02, arc) * smooth(0.17, 0.26, s) * smooth(0.95, 0.80, s) * smooth(1.0, 0.75, np.abs(u))
    sh = sh * (1 - 0.13 * scale)
    # Colour patches with soft ragged edges.
    f = fbm(s * 5.2 + seed, u * 1.0 + 0.25 * noise(s * 16, u * 4, seed), seed + 5, 3) + 0.10 * noise(s * 40, u * 7, seed + 2)
    patch = smooth(-0.02, 0.05, f + 0.10 - 0.42 * smooth(0.55, 1.0, np.abs(u)) + 0.30 * np.exp(-(((s - 0.13) / 0.07) ** 2)))
    t = 0.5 * patch
    ink = smooth(0.20, 0.25, fbm(s * 7 + 3 * seed, u * 1.6, seed + 40, 3) - 0.4 * smooth(0.5, 1, np.abs(u))) * smooth(0.16, 0.24, s)
    sh = mix(sh, 0.18, 0.88 * ink * (1 - plain))
    t = np.where(plain > 0, 0.5 * (1 - patch), t)
    c.over(m, sh, t)
    # Dorsal fin along the back, eyes and barbels.
    q = np.linspace(0.33, 0.62, 24)
    dl = [at(v)[0] + np.array([at(v)[1][1], -at(v)[1][0]]) * 0.020 * np.sin(v * 12 + seed) for v in q]
    dd = dist_line(dl, 0.022 * np.sin(np.linspace(0.12, 0.97, 24) * np.pi) ** 0.6, 0.03)
    c.over(aa(dd) * 0.85, 0.66 + 0.18 * np.cos(s * 260) * 0.5, 0.05 + 0.2 * plain)
    for sd in (-1, 1):
        p, e = at(0.085)
        nm = np.array([e[1], -e[0]]) * sd
        o = p + nm * 0.082
        r = np.hypot(X - o[0], Y - o[1])
        c.over(aa(r - 0.017), 0.16 + 0.7 * np.exp(-(((X - o[0] + 0.005) ** 2 + (Y - o[1] - 0.006) ** 2) / 0.005**2)), 0.5)
        p, e = at(0.012)
        b = [p + nm * 0.045, p + nm * 0.085 - e * 0.045, p + nm * 0.125 - e * 0.050]
        c.over(aa(dist_line(spline(b, 8), np.linspace(0.006, 0.002, 17), 0.02)), 0.60, 0.05)
    return fit(c, 0.88)


@cell(48)
def koi_a():
    return koi([(0.13, 0.80), (0.10, 0.55), (-0.04, 0.22), (-0.13, -0.08), (-0.06, -0.36), (0.07, -0.56)], 2)


@cell(49)
def koi_b():
    return koi([(-0.20, 0.78), (-0.10, 0.54), (0.09, 0.24), (0.13, -0.08), (0.00, -0.36), (-0.14, -0.54)], 9, 1.0)


@cell(50)
def firefly():
    c = Cell()
    gy = -0.30
    r = np.hypot(X, Y - gy)
    halo = 0.66 * np.exp(-((r / 0.24) ** 2)) + 0.26 * np.exp(-((r / 0.44) ** 2)) * smooth(0.60, 0.30, r)
    c.over(halo, 0.52 + 0.20 * np.exp(-((r / 0.16) ** 2)), clip01(0.75 + 0.25 * np.exp(-((r / 0.3) ** 2))))
    for sd in (-1, 1):  # hind wings, glassy
        for a, ln, wd, al in ((0.34, 0.74, 0.17, 0.50), (-0.18, 0.60, 0.15, 0.42)):
            u = (X * sd - 0.03) * np.cos(a) + (Y - 0.20) * np.sin(a)
            v = -(X * sd - 0.03) * np.sin(a) + (Y - 0.20) * np.cos(a)
            q = clip01(u / ln)
            pr = wd * np.sin(np.pi * q**0.75) ** 0.75 * (0.45 + 0.75 * q)
            e = np.where((u > 0) & (u < ln), np.abs(v + 0.05 * q * q) - pr, 9)
            m = clip01(0.5 - e / 0.008)
            vein = np.zeros_like(X)
            for z in (-0.55, -0.15, 0.25, 0.65):
                vein = np.maximum(vein, np.exp(-(((v + 0.05 * q * q - z * pr) / 0.0045) ** 2)))
            edge = np.exp(-((e / 0.010) ** 2)) * (e < 0.02)
            c.over(np.maximum(m * (al * (0.65 + 0.35 * q) + 0.30 * vein), 0.85 * edge), 0.62 + 0.16 * np.maximum(edge, vein) + 0.10 * q, 0.50)
    # Antennae, legs, body.
    for sd in (-1, 1):
        p = spline([(sd * 0.022, 0.44), (sd * 0.07, 0.56), (sd * 0.17, 0.68), (sd * 0.20, 0.80)], 10)
        c.over(aa(dist_line(p, np.linspace(0.0085, 0.0045, len(p)), 0.02)), 0.42, 0.1)
    for sd in (-1, 1):  # wing cases, half open
        a = -1.30
        u = (X * sd - 0.028) * np.cos(a) + (Y - 0.26) * np.sin(a)
        v = -(X * sd - 0.028) * np.sin(a) + (Y - 0.26) * np.cos(a)
        q = clip01(u / 0.50)
        pr = 0.076 * np.sin(np.pi * clip01(0.10 + 0.88 * q) ** 0.9) ** 0.6
        e = np.where((u > -0.03) & (u < 0.50), np.abs(v) - pr, 9)
        s = relief(blur((np.sqrt(clip01(1 - (v / np.maximum(pr, 1e-3)) ** 2)) * pr).astype(F), 0.006), 1.0, 0.45, 18, 0.45, 0.46)
        c.shadow(aa(e), 0.4, 0.015, 0.0, -0.01)
        c.over(aa(e), s + 0.14 * np.exp(-((e / 0.008) ** 2)), 0.08)
    for cy, rx, ry, al in ((0.30, 0.092, 0.090, 0.55), (0.415, 0.060, 0.045, 0.45)):
        q = np.hypot(X / rx, (Y - cy) / ry)
        s = relief(blur((np.sqrt(clip01(1 - q * q)) * rx).astype(F), 0.005), 0.9, 0.35, 18, 0.45, al)
        c.over(aa((q - 1) * ry), s, 0.12 + 0.35 * np.exp(-((X / 0.03) ** 2)) * (cy < 0.35))
    q = np.hypot(X / 0.070, (Y - gy - 0.02) / 0.150)  # the lantern at the tail
    band = 0.10 * smooth(0.3, 1.0, np.cos((Y - gy) * 95))
    c.over(smooth(1.06, 0.88, q), 0.80 + 0.18 * np.exp(-((q / 0.6) ** 2)) - band, 1.0)
    return fit(c, 0.88)


@cell(54)
def reef_fish():
    c = Cell()
    x = X + 0.05
    # Outline of an angelfish-like body, nose at the right.
    top = spline([(0.66, 0.02), (0.56, 0.15), (0.34, 0.33), (0.02, 0.40), (-0.28, 0.27), (-0.46, 0.09)], 14)
    bot = spline([(-0.46, -0.07), (-0.28, -0.25), (0.02, -0.37), (0.34, -0.29), (0.55, -0.12), (0.66, -0.02)], 14)
    out = np.vstack([top, bot])
    d = sdf_poly(out - (0.05, 0), 0.5)

    def sail(pts, tip_t, rays, focus, dark=0.0):  # fins drawn as sails with rays from a focus
        p = spline(pts, 14, True) - (0.05, 0)
        dd = sdf_poly(p, 0.3)
        a = np.arctan2(Y - focus[1], x - focus[0])
        ray = 0.5 + 0.5 * np.cos(a * rays)
        s = 0.52 + 0.13 * ray + 0.16 * np.exp(-(((dd + 0.014) / 0.012) ** 2)) - dark
        c.over(aa(dd) * (0.90 - 0.18 * (1 - ray)), s, tip_t + 0.08 * ray)

    sail([(0.34, 0.24), (0.16, 0.50), (-0.10, 0.70), (-0.44, 0.84), (-0.60, 0.82), (-0.46, 0.60), (-0.38, 0.34), (-0.34, 0.12), (0.0, 0.20)], 0.12, 84, (0.55, -0.35))
    sail([(0.24, -0.24), (0.06, -0.46), (-0.16, -0.62), (-0.44, -0.74), (-0.56, -0.70), (-0.46, -0.50), (-0.38, -0.30), (-0.34, -0.12), (0.0, -0.2)], 0.12, 84, (0.55, 0.35))
    sail([(-0.42, 0.05), (-0.58, 0.16), (-0.78, 0.33), (-0.90, 0.34), (-0.82, 0.14), (-0.79, 0.0), (-0.82, -0.14), (-0.90, -0.32), (-0.78, -0.31), (-0.58, -0.14), (-0.42, -0.05)], 0.38, 52, (-0.30, 0))
    m = aa(d)
    c.shadow(m, 0.35, 0.03, -0.01, -0.02)
    h = inflate(d, 0.34)
    s = relief(h, 0.95, 0.30, 16, 0.44, 0.54)
    bow = x + 0.55 * Y * Y  # bands follow the roundness of the body
    t = np.zeros_like(X)
    for x0, w in ((0.385, 0.048), (0.075, 0.075), (-0.235, 0.058)):
        e = np.abs(bow - x0 + 0.02 * noise(Y * 5, X * 2, 4)) - w
        a = clip01(0.5 - e / 0.010)
        t = mix(t, 0.5, a)
        s = mix(s, s * 0.92, a)
        r = np.exp(-(((e - 0.013) / 0.010) ** 2))
        t, s = mix(t, 1.0, r * 0.9), mix(s, 0.60, r * 0.8)
    gx, gy = x * 21, Y * 21
    odd = np.mod(np.floor(gx), 2) * 0.5
    arc = np.abs(np.hypot((np.mod(gy + odd, 1) - 0.5) * 1.2, 1 - np.mod(gx, 1) - 0.1) - 0.60)
    s = s * (1 - 0.12 * smooth(0.18, 0.02, arc) * smooth(0.36, 0.26, x) * smooth(0.0, 0.06, -d))
    c.over(m, s + 0.12 * np.exp(-((d / 0.010) ** 2)), t)
    g = np.abs(np.hypot((x - 0.44) / 0.17, Y / 0.23) - 1) * 0.17 - 0.004
    c.dark(0.25 * smooth(0.012, 0, g) * (x < 0.42) * m)
    # Mouth, eye, side fin.
    c.dark(0.45 * aa(dist_line(np.array([(0.655, -0.015), (0.62, -0.022), (0.59, -0.040)]) - (0.05, 0), 0.0055, 0.02)))
    o = (0.470 - 0.05, 0.065)
    r = np.hypot(X - o[0], Y - o[1])
    c.over(aa(r - 0.044), 0.20, 0.5)
    c.over(np.exp(-(((r - 0.034) / 0.0050) ** 2)), 0.62, 0.0)
    c.over(aa(np.hypot(X - o[0] + 0.011, Y - o[1] - 0.013) - 0.009), 0.90, 1.0)
    fin(c, (0.20, -0.09), np.pi + 0.42, 0.42, 0.29, 7, 0.10, 0.3, 0.64, 0.88, 0.04, 2)
    return fit(c, 0.88)


@cell(55)
def jellyfish():
    c = Cell()
    rng = np.random.default_rng(55)
    cy = 0.30
    for k in range(15):  # long tentacles
        q = (k + 0.5) / 15 * 2 - 1
        ln = rng.uniform(0.72, 1.10) * (1 - 0.22 * q * q)
        t = np.linspace(0, 1, 40)
        ph, am = rng.uniform(0, TAU), rng.uniform(0.025, 0.055)
        px = q * 0.47 * (1 - 0.32 * t) + am * np.sin(ph + t * 7.5) * (0.25 + t)
        py = cy - 0.06 - ln * t
        d = dist_line(np.stack([px, py], -1), 0.0085 * (1 - 0.70 * t), 0.045)
        fade = smooth(cy - 0.06 - ln, cy - 0.1 - ln * 0.35, Y)
        c.over(fade * np.maximum(0.80 * aa(d), 0.22 * np.exp(-((np.maximum(d, 0) / 0.016) ** 2)) * (d < 0.04)), 0.62 + 0.10 * (k % 2), 0.20 + 0.5 * ((k * 0.618) % 1))
    for k in range(5):  # frilled mouth arms
        q = (k - 2) / 2
        t = np.linspace(0, 1, 60)
        px = q * 0.13 * (1 + 0.4 * t) + 0.05 * np.sin(t * 6 + k * 1.7)
        py = cy - 0.02 - (0.62 + 0.08 * np.cos(k * 2)) * t
        w = 0.052 * (1 - t) ** 0.7 * (1 + 0.42 * np.sin(t * 44 + k)) + 0.002
        d = dist_line(np.stack([px, py], -1), w, 0.02)
        c.over(aa(d) * smooth(cy - 0.75, cy - 0.35, Y) * 0.72, 0.60 + 0.24 * np.exp(-((d / 0.010) ** 2)) + 0.05 * (k % 2), 0.55)
    # Bell: dome with a scalloped hem, radial canals and an inner glow.
    R = 0.58
    hem = cy - 0.10 + 0.030 * np.cos(X / R * 25) * np.sqrt(clip01(1 - (X / R) ** 2)) - 0.055 * np.sqrt(clip01(1 - (X / R) ** 2)) + 0.03
    yy = (Y - (cy - 0.07)) / 0.60
    q = np.hypot(X / R, np.maximum(yy, 0) * 1.0)
    e = np.maximum((q - 1) * 0.55, hem - Y)
    m = clip01(0.5 - e / 0.010)
    dome = np.sqrt(clip01(1 - q * q))
    lon = X / np.maximum(R * np.sqrt(clip01(1 - np.maximum(yy, 0) ** 2)), 1e-3)
    canal = np.exp(-((np.abs(np.mod(np.arcsin(np.clip(lon, -1, 1)) * 5.1 + 0.5, 1) - 0.5) / 0.075) ** 2)) * smooth(1.0, 0.45, yy)
    inner = np.exp(-(((X / 0.30) ** 2 + ((Y - cy - 0.10) / 0.17) ** 2) ** 1.5))
    lob = np.exp(-(((np.abs(X) - 0.115) / 0.075) ** 2 + ((Y - cy - 0.13) / 0.085) ** 2) ** 2)
    rim = np.exp(-((e / 0.026) ** 2))
    a = m * clip01(0.42 + 0.42 * (1 - dome) + 0.40 * rim + 0.22 * canal + 0.38 * inner)
    s = 0.50 + 0.10 * canal + 0.24 * rim + 0.18 * inner + 0.10 * smooth(0.0, 0.5, yy) * dome
    hl = np.exp(-((((X + 0.25) * 0.8 + (Y - 0.64) * 0.6) / 0.15) ** 2 + ((-(X + 0.25) * 0.6 + (Y - 0.64) * 0.8) / 0.045) ** 2))
    s = s + (1 - s) * 0.75 * hl
    c.over(clip01(a + 0.5 * hl * m), s, clip01(0.06 + 0.42 * inner + 0.30 * rim + 0.45 * lob + 0.14 * canal))
    return fit(c, 0.88)


# ---------------------------------------------------------------- 56-61 ornament and gold


def stroke(c, d, shade=0.62, tint=0.0, w=0.012, alpha=1.0):
    """Lays a line given by its signed distance, rounded like a bead of paint."""
    c.over(aa(d) * alpha, shade + 0.20 * clip01(-d / w) ** 1.2, tint)


@cell(56)
def kolam():
    """One closed line: eight pointed petals interlaced with an inner round, about a grid of dots."""
    c = Cell()
    t = np.linspace(0, 1, 1601)[:-1]
    # 8 petals drawn in one go: the line passes three turns before it closes.
    a = t * 3 * TAU
    ph = a * 8 / 3
    p = (ph / TAU) % 1
    lobe = np.where(p < 0.5, p * 2, 2 - p * 2)  # triangle wave, 1 at the petal tips
    r = 0.225 + 0.53 * (0.5 - 0.5 * np.cos(np.pi * lobe)) ** 0.85
    r = r + 0.13 * np.exp(-(1 - lobe) / 0.085)  # drawn out to a point like a lotus petal
    pts = np.stack([r * np.sin(a), r * np.cos(a)], -1)
    d = dist_line(pts, 0.0135, 0.05, True)
    glow_ = np.exp(-((np.maximum(d, 0) / 0.022) ** 2)) * (d < 0.045)
    c.over(0.30 * glow_, 0.55, 0.3)
    tint = 0.5 * smooth(0.25, 0.80, RAD)
    stroke(c, d, 0.60, tint, 0.0135)
    for n, rr, w, tn, off in ((8, 0.700, 0.026, 1.0, np.pi / 8), (8, 0.785, 0.015, 0.8, 0.0), (8, 0.490, 0.020, 0.8, 0.0), (1, 0.0, 0.032, 1.0, 0)):
        b = off + np.arange(n) / n * TAU
        dd = np.min([np.hypot(X - rr * np.sin(q), Y - rr * np.cos(q)) for q in b], axis=0) - w
        stroke(c, dd, 0.60, tn, w)
    b = np.arange(8) / 8 * TAU
    dd = np.min([np.hypot(X - 0.092 * np.sin(q), Y - 0.092 * np.cos(q)) for q in b], axis=0) - 0.0125
    stroke(c, dd, 0.62, 0.5, 0.0125)
    return fit(c, 0.88)


def paisley_outline(k=1.0, o=(0.0, 0.0)):
    p = [(0.36, 0.80), (0.16, 0.74), (-0.10, 0.54), (-0.36, 0.24), (-0.50, -0.12), (-0.46, -0.48), (-0.22, -0.74), (0.12, -0.80), (0.42, -0.62), (0.55, -0.30), (0.48, 0.02),
         (0.28, 0.24), (0.13, 0.42), (0.17, 0.57), (0.32, 0.62), (0.43, 0.70)]
    return (spline(p, 20, True) - (0, -0.25)) * k + (0, -0.25) + np.array(o)


@cell(57)
def paisley():
    c = Cell()
    d = sdf_poly(paisley_outline(), 0.6)
    ctr = np.array([0.015, -0.31])
    # Beaded and scalloped rim.
    out = paisley_outline()
    seg = np.linalg.norm(np.diff(np.vstack([out, out[:1]]), axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(seg)])
    n = 46
    q = np.linspace(0, cum[-1], n, endpoint=False)
    px, py = np.interp(q, cum, np.append(out[:, 0], out[0, 0])), np.interp(q, cum, np.append(out[:, 1], out[0, 1]))
    c.over(aa(d - 0.004), 0.34 + 0.06 * noise(X * 3, Y * 3, 2), 0.0)
    band = lambda a, b: aa(np.maximum(a - (-d), (-d) - b))  # noqa: E731
    c.over(band(-0.006, 0.020), 0.66, 0.5)
    c.over(band(0.066, 0.078), 0.66, 0.5)
    # Beads between the two lines.
    inn = np.stack([px, py], -1)
    tan = np.roll(inn, -1, 0) - np.roll(inn, 1, 0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    sign = 1 if np.sum(out[:, 0] * np.roll(out[:, 1], -1) - np.roll(out[:, 0], -1) * out[:, 1]) > 0 else -1
    nm = np.stack([-tan[:, 1], tan[:, 0]], -1) * sign
    for i in range(n):
        o = inn[i] + nm[i] * 0.043
        if sample(-d, np.array([o[0]]), np.array([o[1]]))[0] < 0.036:
            continue
        r = np.hypot(X - o[0], Y - o[1])
        stroke(c, r - 0.0145, 0.60, 1.0 if i % 2 else 0.5, 0.0145)
    c.over(aa(-(-d - 0.096)), 0.50 + 0.10 * smooth(0.1, 0.35, -d), 0.0)
    c.over(band(0.112, 0.121), 0.66, 0.5)
    gx, gy = np.mod(X / 0.085 + np.floor(Y / 0.0736) % 2 * 0.5, 1) - 0.5, np.mod(Y / 0.0736, 1) - 0.5
    c.over(aa(np.hypot(gx * 0.085, gy * 0.0736) - 0.0072) * smooth(0.135, 0.150, -d), 0.62, 0.5)
    # Leaf scrolls climbing into the tip.
    vine = spline([(0.01, -0.06), (-0.09, 0.09), (-0.10, 0.26), (0.0, 0.42), (0.10, 0.545)], 14)
    stroke(c, dist_line(vine, np.linspace(0.013, 0.006, len(vine)), 0.02), 0.60, 0.5)
    for k, q in enumerate((0.20, 0.36, 0.52, 0.67, 0.81)):
        i = int(q * (len(vine) - 1))
        e = unit(vine[i + 1] - vine[i])
        for sd in (-1, 1):
            a = np.arctan2(e[1], e[0]) + sd * 0.85
            L = 0.165 * (1 - 0.62 * q)
            u, v = (X - vine[i, 0]) * np.cos(a) + (Y - vine[i, 1]) * np.sin(a), -(X - vine[i, 0]) * np.sin(a) + (Y - vine[i, 1]) * np.cos(a)
            w = clip01(u / L)
            m = aa(np.where((u > 0) & (u < L), np.abs(v) - 0.30 * L * np.sin(np.pi * w**0.8), 9))
            c.over(m, 0.60 + 0.15 * (v * sd > 0), 1.0 if k % 2 == 0 else 0.5)
    # A flower in the round part.
    x, y = X - ctr[0], Y - ctr[1] + 0.05
    r, a = np.hypot(x, y), np.arctan2(y, x)
    for n, R0, wd, tn, off, base in ((12, 0.300, 0.86, 0.5, 0, 0.54), (12, 0.225, 0.78, 1.0, np.pi / 12, 0.54), (8, 0.135, 0.78, 0.5, 0, 0.66)):
        s = np.mod(a + off + np.pi / n, TAU / n) - np.pi / n
        u = r / R0
        half = np.pi / n * wd * np.sin(np.pi * clip01(u * 0.93 + 0.05) ** 1.15) ** 0.65
        e = np.where(u < 1, (np.abs(s) - half) * r, 9)
        c.over(aa(e + 0.004), base + 0.16 * smooth(0.2, 1, u) - 0.22 * np.exp(-((s * r / 0.005) ** 2)) * smooth(0.85, 0.5, u), tn)
    stroke(c, r - 0.034, 0.58, 0.0, 0.034)
    for k in range(6):
        stroke(c, np.hypot(x - 0.019 * np.cos(k * TAU / 6), y - 0.019 * np.sin(k * TAU / 6)) - 0.0065, 0.66, 0.5, 0.0065)
    return fit(c, 0.88)


@cell(58)
def rangoli_petal():
    c = Cell()
    pts = spline([(0, 0.88), (0.10, 0.70), (0.35, 0.46), (0.50, 0.14), (0.47, -0.18), (0.30, -0.50), (0.11, -0.76), (0, -0.88)], 18)
    out = np.vstack([pts, (pts * [-1, 1])[::-1][1:-1]])
    d = sdf_poly(out, 0.5)
    powder = 0.028 * noise(X * 70, Y * 70, 3) + 0.022 * noise(X * 33, Y * 33, 4)  # grains of coloured powder
    e = -d + 0.0035 * noise(X * 40, Y * 40, 6)
    top = smooth(-0.8, 0.8, Y)
    c.over(aa(d), 0.70 + powder, 1.0)
    for a0, a1, t0, t1, s0 in ((0.026, 0.110, 0.0, 0.16, 0.44), (0.130, 0.205, 0.36, 0.60, 0.50), (0.225, 0.60, 0.05, 0.42, 0.48)):
        m = clip01((np.minimum(e - a0, a1 - e)) / 0.006 + 0.5)
        q = clip01((e - a0) / (a1 - a0))
        c.over(m, s0 + 0.12 * q + 0.06 * top + powder, mix(t0, t1, q))
    # Veins sweep up from a middle line of dots, like a peepal leaf.
    inside = smooth(0.232, 0.246, e)
    ax = np.abs(X)
    for k in range(6):
        y0 = -0.46 + 0.135 * k
        c.over(aa(np.where(ax > 0.045, np.abs(Y - y0 - 0.62 * ax**0.85) * 0.80, 9) - 0.0085) * inside, 0.72, 1.0)
    for k in range(7):
        w = 0.024 - 0.0022 * abs(k - 2.4)
        stroke(c, np.where(e > 0.225 + w * 0.5, np.hypot(X, Y + 0.44 - 0.125 * k) - w, 9), 0.64, 1.0 if k % 2 else 0.5, w)
    for i, o in enumerate(sdf_line_points(out, 0.068, 44)):
        if sample(-d, o[:1], o[1:])[0] > 0.052:
            stroke(c, np.hypot(X - o[0], Y - o[1]) - (0.0145 if i % 2 else 0.0095), 0.68, 1.0, 0.0145)
    return fit(c, 0.88)


def sdf_line_points(outline, inset, n):
    """n points evenly spaced along an outline, moved inwards."""
    o = np.asarray(outline)
    cl = np.vstack([o, o[:1]])
    cum = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(cl, axis=0), axis=1))])
    q = (np.arange(n) + 0.5) / n * cum[-1]
    p = np.stack([np.interp(q, cum, cl[:, i]) for i in (0, 1)], -1)
    tan = np.stack([np.interp(q + 0.01, cum, cl[:, i], period=cum[-1]) - np.interp(q - 0.01, cum, cl[:, i], period=cum[-1]) for i in (0, 1)], -1)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    area = np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1])
    return p + np.stack([-tan[:, 1], tan[:, 0]], -1) * inset * np.sign(area)


@cell(59)
def mandala():
    c = Cell()
    r, a = RAD, np.arctan2(X, Y)

    def fold(n, off=0.0):
        return np.mod(a + off + np.pi / n, TAU / n) - np.pi / n

    def petals(n, r0, r1, wide, off, shade, tint, line=0.62, power=1.0, line_t=0.0):
        """A ring of pointed petals: filled, outlined, with a middle vein."""
        s = fold(n, off)
        u = clip01((r - r0) / (r1 - r0))
        half = np.pi / n * wide * np.sin(np.pi * clip01(u) ** power) ** 0.72 * (r0 + r1) / 2
        e = np.where((r > r0) & (r < r1), np.abs(s) * r - half, 9)
        c.over(aa(e), shade + 0.14 * u - 0.10 * (1 - u), tint)
        c.over(np.exp(-(((e + 0.004) / 0.0062) ** 2)) * (e < 0.02), 0.74, line_t)
        c.over(np.exp(-((s * r / 0.0046) ** 2)) * smooth(0.10, 0.25, u) * smooth(0.85, 0.65, u) * 0.85, 0.72, line_t)

    def ring_(rr, w, shade=0.70, tint=0.0):
        c.over(aa(np.abs(r - rr) - w), shade, tint)

    def beads(n, rr, w, tint, off=0.0, shade=0.60):
        s = fold(n, off)
        stroke(c, np.hypot(rr * np.sin(s) * r / rr, r * np.cos(s) - rr) - w, shade, tint, w)

    petals(16, 0.50, 0.90, 0.98, np.pi / 16, 0.42, 0.0, power=0.85)
    petals(16, 0.50, 0.82, 0.86, 0, 0.50, 0.5, power=0.90)
    beads(16, 0.835, 0.0165, 1.0, 0)
    c.over(aa(r - 0.565), 0.34, 0.0)
    ring_(0.565, 0.0065)
    beads(48, 0.535, 0.0105, 0.0, 0, 0.66)
    ring_(0.505, 0.0050)
    petals(16, 0.26, 0.500, 0.94, 0, 0.46, 1.0, power=0.95)
    petals(16, 0.26, 0.425, 0.80, np.pi / 16, 0.50, 0.5, power=0.95)
    beads(16, 0.470, 0.0120, 0.5, np.pi / 16)
    c.over(aa(r - 0.292), 0.34, 0.0)
    ring_(0.292, 0.0060)
    beads(32, 0.264, 0.0095, 0.0, 0, 0.68)
    ring_(0.236, 0.0045)
    petals(8, 0.045, 0.228, 0.92, 0, 0.50, 0.5, power=0.95)
    petals(8, 0.045, 0.165, 0.80, np.pi / 8, 0.52, 1.0, power=0.95)
    stroke(c, r - 0.048, 0.56, 0.0, 0.048)
    beads(8, 0.030, 0.0075, 1.0, 0, 0.7)
    c.light(0.10 * smooth(-0.9, 0.9, Y - X))
    return fit(c, 0.89)


def foil(seed, stretch, rot):
    """Crumpled leaf of gold: flat facets of a random crease pattern, each mirroring a different light."""
    rng = np.random.default_rng(seed)
    x = X * np.cos(rot) + Y * np.sin(rot)
    y = (-X * np.sin(rot) + Y * np.cos(rot)) * stretch
    wx, wy = x + 0.03 * noise(x * 5, y * 5, seed), y + 0.03 * noise(x * 5 + 7, y * 5, seed)
    ang = np.arctan2(y, x)
    edge = 0.70 + 0.16 * noise(np.cos(ang) * 1.3 + 4, np.sin(ang) * 1.3, seed) + 0.10 * noise(np.cos(ang) * 3.4, np.sin(ang) * 3.4 + 2, seed + 1)
    edge = edge + 0.035 * noise(x * 11, y * 11, seed + 2) + 0.018 * noise(x * 26, y * 26, seed + 3)
    d = np.hypot(x, y) - edge
    nx, ny = np.zeros_like(X), np.zeros_like(X)
    crease = np.zeros_like(X)
    for m, amp, wd in ((12, 0.42, 0.010), (60, 0.40, 0.007), (220, 0.30, 0.005)):
        p = rng.uniform(-0.95, 0.95, (m, 2))
        g = rng.normal(0, amp, (m, 2))
        d1, d2 = np.full_like(X, 9.0), np.full_like(X, 9.0)
        gx, gy = np.zeros_like(X), np.zeros_like(X)
        for (px, py), (qx, qy) in zip(p, g):
            q = np.hypot(wx - px, wy - py)
            near = q < d1
            d2 = np.where(near, d1, np.minimum(d2, q))
            # Every facet is bent a little away from its middle.
            gx = np.where(near, qx + 0.9 * amp * (wx - px), gx)
            gy = np.where(near, qy + 0.9 * amp * (wy - py), gy)
            d1 = np.where(near, q, d1)
        nx, ny = nx + gx, ny + gy
        crease = np.maximum(crease, amp / 0.60 * np.exp(-(((d2 - d1) / wd) ** 2)) * rng.choice([0.7, 1.0]))
    nz = 1 / np.sqrt(1 + nx * nx + ny * ny)
    nx, ny = blur((nx * nz).astype(F), 0.004), blur((ny * nz).astype(F), 0.004)
    ref = nx * LIGHT[0] + ny * LIGHT[1]
    lum = 0.49 + 0.24 * np.sin(ref * 3.4) + 0.10 * np.sin(nx * 7 - ny * 5)
    spec = smooth(0.42, 0.70, ref) * 0.75
    s = lum + (1 - lum) * spec + 0.20 * crease * (ref > -0.2) - 0.10 * crease * (ref <= -0.2)
    s = np.maximum(s, 0.24) + 0.18 * np.exp(-((d / 0.010) ** 2))
    return fit(Cell().over(aa(d), s, clip01(0.50 * smooth(-0.3, 0.45, ref) + 0.5 * spec)), 0.87)


@cell(60)
def foil_a():
    return foil(6, 1.12, 0.4)


@cell(61)
def foil_b():
    return foil(61, 1.75, -0.6)


# ---------------------------------------------------------------- output


def reduce_cell(c, k=SS):
    """Box filter to the final size, then un-premultiply and bleed shade and tint outward."""
    q = [v.reshape(N // k, k, N // k, k).mean((1, 3)) for v in (c.r, c.g, c.a)]
    n = N // k
    ax = (np.arange(n) + 0.5) / n
    e = np.minimum(np.minimum(ax, 1 - ax)[None], np.minimum(ax, 1 - ax)[:, None]) * CELL
    fade = smooth(10, 14, e)  # the empty margin is guaranteed
    r, g, a = (v * fade for v in q)
    out_r, out_g, w = r.copy(), g.copy(), a.copy()
    fill = np.where(w > 0.02, 1.0, 0.0)
    R = np.where(w > 0.02, r / np.maximum(w, 1e-4), 0)
    G = np.where(w > 0.02, g / np.maximum(w, 1e-4), 0)
    for s in (0.8, 1.6, 3.2, 6.4, 13, 26, 60, 150):
        cs = s * 2 / n
        ba, br, bg = blur(a.astype(F), cs), blur(r.astype(F), cs), blur(g.astype(F), cs)
        ok = (fill == 0) & (ba > 0.004)
        R[ok], G[ok], fill[ok] = (br / np.maximum(ba, 1e-6))[ok], (bg / np.maximum(ba, 1e-6))[ok], 1
    R[fill == 0], G[fill == 0] = 0.5, 0.0
    return np.stack([clip01(R), clip01(G), clip01(a)], -1).astype(F)


def render(i):
    np.seterr(all="ignore")
    c = CELLS[i]()
    return i, reduce_cell(c), reduce_cell(c, SS * 2)


PALETTES = {
    0: ("#ff8fc8", "#ffd1a0", "#fff2c0"), 1: ("#8fd0ff", "#d8c0ff", "#fff0c8"), 5: ("#9fdcff", "#d9f0ff", "#ffffff"),
    8: ("#e8264f", "#ff7f8a", "#ffd27a"), 9: ("#ff8a3c", "#ff4f6e", "#ffc93c"), 10: ("#ff7fb4", "#ffd8e6", "#ffc94a"),
    11: ("#fff1e2", "#ffb84a", "#ff7a2e"), 12: ("#ff9d0a", "#ff5f0a", "#ffd84a"), 13: ("#eef4ff", "#cfe0ff", "#ffe08a"),
    14: ("#ff5f9e", "#4fae5a", "#ffd0e0"), 15: ("#ff7fa8", "#ffc7d8", "#ffe6c0"), 16: ("#2fae62", "#9fe06a", "#eaffb0"),
    20: ("#ff8a1e", "#ffc23c", "#fff3d6"), 21: ("#ffd84a", "#3f9cff", "#ff5a3c"), 22: ("#1f8fff", "#38e0ff", "#e8fbff"),
    23: ("#d8437a", "#ff9a4a", "#7fe8ff"), 24: ("#6fd0ff", "#b48cff", "#fff0fb"), 28: ("#5fc8ff", "#bfeaff", "#ffffff"),
    32: ("#ff4f7a", "#ffa040", "#ffe070"), 34: ("#ff2f55", "#ff7f8f", "#ffd0c0"), 36: ("#ff8a2e", "#ffc05a", "#fff0b0"),
    37: ("#b5562a", "#ffb03c", "#fff3b8"), 38: ("#48b8d8", "#6f7fe8", "#ffd890"), 39: ("#e8501e", "#ffa52e", "#ffe08a"),
    40: ("#cfdcf2", "#f4f8ff", "#ffe2d0"), 41: ("#5fb8ff", "#c8e8ff", "#ffffff"), 42: ("#8a7f78", "#b89f86", "#ffcf90"),
    43: ("#7a3cff", "#ff4fa8", "#ffd8a0"), 44: ("#1f7fff", "#36e0d0", "#f0fff0"), 45: ("#ff5a3c", "#c040ff", "#ffe0b0"),
    46: ("#ff4a10", "#ffa51e", "#fff2b0"), 48: ("#fff3ea", "#ff5a24", "#ffc04a"), 49: ("#ffb030", "#f4f0ea", "#ff6a2a"),
    50: ("#4a5a50", "#cfe8d8", "#e8ff5a"), 51: ("#5fc8ff", "#bfeaff", "#ffffff"), 52: ("#2f9a5a", "#8fd46a", "#ff9ac0"), 53: ("#ff5f5a", "#ff9f7a", "#ffe0c8"),
    54: ("#ffc21e", "#2f6fff", "#ffffff"), 55: ("#a06cff", "#ff8fd8", "#ffe8ff"), 56: ("#fff4e0", "#ffd890", "#ff8fb0"),
    57: ("#e8306a", "#ffb03c", "#4fe0d0"), 58: ("#ff3f8f", "#ff9a2e", "#fff0a0"), 59: ("#ffb84a", "#ff5f8f", "#7fe0ff"),
    60: ("#e8a52a", "#ffd76a", "#fff4c8"), 62: ("#cfe0f4", "#ffffff", "#ffe8d8"), 63: ("#ff5a14", "#ffb03c", "#fff6d0"),
}


def palette(i):
    k = max(q for q in PALETTES if q <= i)
    return [np.array([int(h[j:j + 2], 16) for j in (1, 3, 5)]) / 255 for h in PALETTES[k]]


def tinted(d, i, ground):
    a, b, c = palette(i)
    t, s = d[..., 1:2] * 2, d[..., :1] * 2
    base = np.where(t < 1, a + (b - a) * t, b + (c - b) * (t - 1))
    col = np.where(s < 1, base * s, base + (1 - base) * (s - 1))
    return col * d[..., 2:] + ground * (1 - d[..., 2:])


def sheet(cells, cols, path, zoom=1):
    """The cells in colour on near-black and on white, side by side."""
    rows = -(-len(cells) // cols)
    im = np.zeros((rows * CELL, cols * CELL * 2, 3))
    for half, ground in ((0, np.array([0.02, 0.022, 0.035])), (1, np.array([1.0, 1.0, 1.0]))):
        im[:, half * cols * CELL:(half + 1) * cols * CELL] = ground
        for k, (i, d) in enumerate(cells):
            y, x = k // cols * CELL, (k % cols + half * cols) * CELL
            im[y:y + CELL, x:x + CELL] = tinted(d, i, ground)
    out = Image.fromarray((clip01(im) * 255 + 0.5).astype(np.uint8))
    if zoom != 1:
        out = out.resize((int(out.width * zoom), int(out.height * zoom)), Image.LANCZOS)
    out.save(path)


def parse_only(text):
    out = []
    for part in text.split(","):
        a, _, b = part.partition("-")
        out += range(int(a), int(b or a) + 1)
    return [i for i in out if i in CELLS]


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    ap.add_argument("--sheet")
    ap.add_argument("--cols", type=int, default=4)
    ap.add_argument("--zoom", type=float, default=1)
    ap.add_argument("--preview")
    ap.add_argument("--out", default=os.path.join(here, "../../apps/web/src/games/paint-your-world/art"))
    o = ap.parse_args()
    ids = parse_only(o.only) if o.only else sorted(CELLS)
    with Pool(min(4, os.cpu_count() or 1)) as pool:
        done = {}
        for i, big, small in pool.imap_unordered(render, ids):
            done[i] = (big, small)
    if o.sheet:
        sheet([(i, done[i][0]) for i in ids], o.cols, o.sheet, o.zoom)
    if o.only:
        return
    for k, name in ((0, "atlas.webp"), (1, "atlas-small.webp")):
        size = CELL if k == 0 else CELL // 2
        im = np.zeros((size * 8, size * 8, 3), F)
        for i, d in done.items():
            im[i // 8 * size:(i // 8 + 1) * size, i % 8 * size:(i % 8 + 1) * size] = d[k]
        path = os.path.join(o.out, name)
        save_webp(np.round(im * 255).astype(np.uint8), path)
        print(name, os.path.getsize(path) // 1024, "kB")
    if o.preview:
        # From the finished file, so that the preview shows what the game will load.
        im = np.asarray(Image.open(os.path.join(o.out, "atlas.webp")).convert("RGB"), F) / 255
        sheet([(i, im[i // 8 * CELL:(i // 8 + 1) * CELL, i % 8 * CELL:(i % 8 + 1) * CELL]) for i in range(64)], 8, o.preview)


def save_webp(px, path):
    """Lossless on purpose: lossy WebP halves the colour resolution, which would smear the coverage in blue
    into the empty margins. Rounding shade and tint to what the eye can tell apart keeps the file small."""
    a = px.astype(float)
    cover = a[..., 2]
    near = np.asarray(Image.fromarray((cover > 0).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9))) > 0
    for c, step in ((0, 2), (1, 4)):
        s = np.where(near, step, 16)  # far from a shape only mipmaps ever see the colour
        a[..., c] = np.round(a[..., c] / s) * s
    a[..., 2] = np.where(cover >= 253, 255, np.where(cover <= 1, 0, cover))
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(path, "WEBP", lossless=True, quality=100, method=6)


if __name__ == "__main__":
    sys.exit(main())
