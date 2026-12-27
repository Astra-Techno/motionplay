"""Repeating height fields for Skybound's textures. Plain numpy, no Blender."""
import numpy as np


def grid(h, w):
    """u to the right and v up, both 0 to 1, so that images match texture coordinates."""
    v, u = np.mgrid[0:h, 0:w]
    return (u + 0.5) / w, 1 - (v + 0.5) / h


def fbm(h, w, seed, slope=2.0, low=2.0, high=1e9, stretch=1.0):
    """Cloudy noise that repeats: white noise shaped by frequency. `stretch` > 1 makes it wider."""
    rng = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h, 1 / h)[:, None]
    fx = np.fft.rfftfreq(w, 1 / w)[None, :] * stretch
    f = np.hypot(fx, fy)
    with np.errstate(divide='ignore'):
        a = np.where((f >= low) & (f <= high), np.maximum(f, 1e-6) ** (-slope / 2 - 0.5), 0)
    n = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((h, w))) * a, (h, w))
    return n / n.std()


def cells(u, v, nx, ny, seed, jitter=0.9):
    """Repeating Voronoi cells. Returns distance to the border, cell id and offset from its middle."""
    rng = np.random.default_rng(seed)
    px = rng.random((ny, nx)) * jitter + (1 - jitter) / 2
    py = rng.random((ny, nx)) * jitter + (1 - jitter) / 2
    x, y = u * nx, v * ny
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    f1 = np.full(x.shape, 9.0)
    cid = np.zeros(x.shape, int)
    ox, oy = np.zeros(x.shape), np.zeros(x.shape)
    offs = [(i, j) for i in range(-2, 3) for j in range(-2, 3)]
    for i, j in offs:
        a, b = ix + i, iy + j
        dx = a + px[b % ny, a % nx] - x
        dy = b + py[b % ny, a % nx] - y
        d = dx * dx + dy * dy
        near = d < f1
        f1 = np.where(near, d, f1)
        cid = np.where(near, (b % ny) * nx + a % nx, cid)
        ox, oy = np.where(near, dx, ox), np.where(near, dy, oy)
    edge = np.full(x.shape, 9.0)
    for i, j in offs:
        a, b = ix + i, iy + j
        dx = a + px[b % ny, a % nx] - x
        dy = b + py[b % ny, a % nx] - y
        ex, ey = dx - ox, dy - oy
        n = np.hypot(ex, ey)
        with np.errstate(divide='ignore', invalid='ignore'):
            d = ((ox + dx) / 2 * ex + (oy + dy) / 2 * ey) / n
        edge = np.where(n > 1e-6, np.minimum(edge, np.nan_to_num(d, nan=9.0)), edge)
    return edge, cid, -ox, -oy


def blur(a, r):
    """Gaussian blur that wraps round."""
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.rfftfreq(w)[None, :]
    k = np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy))
    return np.fft.irfft2(np.fft.rfft2(a) * k, (h, w))


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def relief(height, scale, light=(0.35, 0.75, 0.75)):
    """Shading of a height field lit softly from above and in front, about 1 on flat ground."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * scale
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * scale
    n = np.stack([-dx, -dy, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=0)
    l = np.array(light) / np.linalg.norm(light)
    return np.clip(np.tensordot(l, n, 1), 0, None) / l[2], n


def cavity(height, radii, strength):
    """Darker where a spot lies lower than what surrounds it (corner shading for a texture)."""
    out = np.ones_like(height)
    for r in radii:
        out *= np.exp(-strength * np.clip(blur(height, r) - height, 0, None))
    return out


def mix(a, b, t):
    t = np.asarray(t)[..., None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t


def rgb(code):
    return np.array([int(code[i : i + 2], 16) / 255 for i in (1, 3, 5)])
