"""Short, thick, slightly tousled hair, made strand by strand: tufts of hair that grow out of the scalp
round a whorl at the back of the crown, over a scalp painted in the colour of the hair. The painted
part fades out at the neck and temples, as after a real haircut."""

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

from human import B
from kitbag import dots, noise, smooth

TUFTS = 10  # different tufts in the picture, side by side
#         round the head: 0 in front, 90 over the ear, 180 behind; lowest hair above the middle, in degrees
EDGE = np.array([(0, 36), (20, 37), (36, 33), (50, 25), (62, 12), (69, -6), (75, -18), (82, -17), (88, -1), (100, 3), (110, -5), (118, -22), (130, -34), (145, -39), (160, -41), (180, -42)], float)  # fmt: skip


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


class Scalp:
    """The upper head as a smooth surface: where hair grows, and which way."""

    def __init__(self, p, head):
        F = B['faceVerts'].reshape(-1, 4)
        F = F[(B['regions'][F[:, 0]] != 255) & (p[F][:, :, 1].min(1) > head[1] - 0.12)]
        self.c = np.array([0, head[1] + 0.057, head[2]])
        n = np.zeros_like(p)
        a = np.cross(p[F[:, 2]] - p[F[:, 0]], p[F[:, 3]] - p[F[:, 1]])
        for k in range(4):
            np.add.at(n, F[:, k], a)
        used = np.unique(F)
        # Ears and the inside of the head are not scalp.
        r = np.linalg.norm(p[used] - self.c, axis=1)
        out = (unit(n[used]) * unit(p[used] - self.c)).sum(1) > 0.55
        ok = out & (r > 0.06) & (r < 0.17) & ~self.ear(p[used])
        self.p, self.n = p[used][ok], unit(n[used][ok])
        self.f = F
        self.tree = cKDTree(self.p)

    def ear(self, q):
        a, h = self.place(q)
        return (np.abs(a - 101) < 21) & (h > -55) & (h < 4) & (np.abs(q[:, 0]) > 0.079)

    def place(self, q):
        """Angle round the head and height above its middle, in degrees."""
        v = unit(q - self.c)
        return np.degrees(np.arctan2(np.abs(v[:, 0]), v[:, 2])), np.degrees(np.arcsin(v[:, 1]))

    def inside(self, q):
        """Degrees above the hairline; negative on bare skin."""
        a, h = self.place(q)
        return h - np.interp(a, EDGE[:, 0], EDGE[:, 1])

    def on(self, q):
        """Nearest place on the scalp, smoothed over a few neighbours, and which way is out."""
        d, i = self.tree.query(q, k=8)
        w = 1 / (d + 0.003) ** 2
        w /= w.sum(1, keepdims=True)
        n = unit((self.n[i] * w[..., None]).sum(1))
        p = (self.p[i] * w[..., None]).sum(1)
        return q + n * ((p - q) * n).sum(1, keepdims=True), n

    def flow(self, q, n):
        """Which way hair lies: away from the whorl, forward on top, down at the sides and behind."""
        whorl = self.c + unit(np.array([0.22, 0.86, -0.62])) * 0.1
        v = unit(q - whorl)
        d = np.linalg.norm(q - whorl, axis=1, keepdims=True)
        spin = np.cross(n, v) * np.exp(-d / 0.03) * 1.2  # it turns where it starts
        down = np.array([0, -1.0, 0.18])
        side = np.clip(1.15 - 1.5 * np.clip(n[:, 1:2], 0, 1), 0, 1)
        front = np.clip((q[:, 2:3] - self.c[2] - 0.03) / 0.05, 0, 1) * np.clip(n[:, 1:2] * 1.5, 0, 1)
        v = v + spin + 1.1 * side * down + front * np.array([0.75, 0.1, -0.25])
        return unit(v - n * (v * n).sum(1, keepdims=True))


def grow(p, head, count=480, seed=5):
    """Tufts as strips of four-cornered faces: a part like the others, with its own normals and shade."""
    s = Scalp(p, head)
    r = np.random.default_rng(seed)
    # Even roots: throw many, keep those that are far enough from the ones before.
    v = unit(r.normal(size=(60000, 3)))
    q, n = s.on(s.c + v * 0.1)
    ins = s.inside(q)
    ok = ins > 0.6
    q, n, ins = q[ok], n[ok], ins[ok]
    lo, hi = 0.002, 0.03
    for _ in range(12):
        gap = (lo + hi) / 2
        keep = []
        cell = {}
        for i, a in enumerate(q):
            k = tuple(np.floor(a / gap).astype(int))
            near = [j for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) for j in cell.get((k[0] + x, k[1] + y, k[2] + z), ())]  # fmt: skip
            if all(((q[j] - a) ** 2).sum() > gap * gap for j in near):
                keep.append(i)
                cell.setdefault(k, []).append(i)
        lo, hi = (gap, hi) if len(keep) > count else (lo, gap)
    q, n, ins = q[keep], n[keep], ins[keep]
    a, h = s.place(q)
    m = len(q)
    top = smooth(26, 60, h)
    fringe = np.clip((q[:, 2] - s.c[2] - 0.035) / 0.035, 0, 1) * top
    edge = smooth(1, 24, ins)
    long = (0.022 + 0.03 * top + 0.006 * fringe) * (0.62 + 0.38 * edge) * r.uniform(0.82, 1.2, m)
    lift = (0.0024 + 0.0132 * top + 0.007 * fringe) * (0.3 + 0.7 * edge) * r.uniform(0.6, 1.3, m)
    wide = (0.0105 + 0.002 * top) * (0.6 + 0.4 * edge) * r.uniform(0.85, 1.15, m)
    steps = 4
    line, out, way = [], [], []
    at, no = q.copy(), n.copy()
    turn = r.normal(0, 0.2 + 0.22 * top, m)  # tousled: no two tufts lie quite the same way
    bend = r.normal(0, 0.16 + 0.14 * top, m)
    for k in range(steps):
        t = k / (steps - 1)
        d = s.flow(at, no)
        g = (turn + bend * t)[:, None]
        d = unit(d * np.cos(g) + np.cross(no, d) * np.sin(g))
        up = lift * (np.sin(np.pi * min(0.62, 0.12 + 0.62 * t)) * 1.0) - 0.0012 * (k == 0)
        up = up + 0.0035 * top * t * r.normal(0, 1, m) * (k == steps - 1)
        line.append(at + no * up[:, None])
        out.append(no.copy())
        way.append(d)
        at, no = s.on(at + d * (long / (steps - 1))[:, None])
    line, out, way = np.stack(line, 1), np.stack(out, 1), np.stack(way, 1)
    roll = r.normal(0, 0.3, m)[:, None, None]
    across = unit(np.cross(out, way))
    across = unit(across * np.cos(roll) + out * np.sin(roll))
    taper = np.array([0.8, 1.05, 1.0, 0.72])[None, :, None] * wide[:, None, None]
    P = np.stack([line - across * taper, line + across * taper], 2)  # tuft, step, side
    kind = r.integers(0, TUFTS, m)
    f, uv, base = [], [], 0
    for i in range(m):
        for k in range(steps - 1):
            c = [(k, 0), (k, 1), (k + 1, 1), (k + 1, 0)]
            f.append([i * steps * 2 + a_ * 2 + b_ for a_, b_ in c])
            uv.append(
                [((kind[i] + 0.03 + 0.94 * b_) / TUFTS, 1 - (0.01 + 0.98 * a_ / (steps - 1))) for a_, b_ in c]
            )
    t = np.linspace(0, 1, steps)[None, :, None]
    lean = r.normal(0, 0.22, (m, 1, 3))
    N = unit(out + 0.45 * (t - 0.35) * way + lean)
    N = np.repeat(N[:, :, None], 2, 2) + 0.28 * np.stack([-across, across], 2)
    high = smooth(-0.1, 0.8, out[..., 1])
    glow = (
        (0.7 - 0.2 * top[:, None] + (0.26 + 0.24 * top[:, None]) * t[..., 0] ** 0.8)
        * (0.66 + 0.58 * high)
        * r.uniform(0.9, 1.1, (m, 1))
    )
    uv = np.array(uv).reshape(-1, 2)
    return (
        dict(
            p=P.reshape(-1, 3),
            f=f,
            fu=np.arange(len(uv)).reshape(-1, 4).tolist(),
            uv=uv,
            n=unit(N.reshape(-1, 3)),
            ao=np.repeat(glow[:, :, None], 2, 2).ravel(),
        ),
        s,
    )


def cap(s, p, lift=0.012):
    """The rough outline of the hair, for the shadow."""
    c = p[s.f].mean(1)
    f = s.f[(s.inside(c) > 0) & ~s.ear(c)]
    v = unit(p - s.c)
    up = np.clip(s.inside(p) / 25, 0, 1)[:, None]
    return dict(p=p + v * lift * up, f=f.tolist(), fu=np.zeros_like(f).tolist(), uv=np.zeros((1, 2)))


def picture(colour, size=768, seed=2):
    """The tufts, root at the top: strands that draw together towards ragged tips."""
    r = np.random.default_rng(seed)
    z = 3
    n = size * z
    w = n / TUFTS
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    base = np.array(colour)
    for k in range(TUFTS):
        locks = np.sort(r.uniform(0.1, 0.9, 7))  # the strands gather into a few points
        reach = r.uniform(0.76, 1.0, 7)
        for i in range(330):
            deep = i / 330
            x0 = r.uniform(0.05, 0.95)
            g = int(np.argmin(np.abs(locks - x0 + r.normal(0, 0.09, 7))))
            x1 = x0 + (locks[g] - x0) * r.uniform(0.35, 0.95) + r.normal(0, 0.025)
            end = np.clip(reach[g] * r.uniform(0.72, 1.0), 0, 0.995)
            bow = r.normal(0, 0.05)
            t = np.linspace(0, 1, 14)
            x = x0 + (x1 - x0) * t**1.6 + bow * np.sin(np.pi * t)
            x = np.clip(x, 0.02, 0.98)
            shade = (0.55 + 0.6 * deep) * r.uniform(0.8, 1.22)
            if r.random() < 0.08:
                shade *= 1.5
            for a in range(13):
                c = base * shade * (0.72 + 0.62 * t[a])
                c = tuple(int(v) for v in np.clip(c, 0, 1) * 255) + (255,)
                thick = max(1, int(round(w * 0.026 * (1 - 0.65 * t[a] ** 2))))
                q = [((k + x[b]) * w, t[b] * end * n) for b in (a, a + 1)]
                d.line(q, fill=c, width=thick)
    im = im.filter(ImageFilter.GaussianBlur(0.6)).resize((size, size), Image.BOX)
    return np.asarray(im).astype(np.float32) / 255


def shaved(tile, part, s, colour):
    """Paints the scalp under the tufts into a skin picture, fading out at the hairline."""
    h, w = tile.shape[:2]
    size = 1024
    f = [x[:3] for x in part['f']] + [[x[0], x[2], x[3]] for x in part['f'] if len(x) > 3]
    u = [x[:3] for x in part['fu']] + [[x[0], x[2], x[3]] for x in part['fu'] if len(x) > 3]
    near = [i for i, x in enumerate(f) if part['p'][x][:, 1].min() > s.c[1] - 0.14]
    if not near:
        return tile
    y, x, q = dots(
        part['p'], np.array([f[i] for i in near]), part['uv'][np.array([u[i] for i in near])], size
    )
    ok = (x >= 0) & (y >= 0) & (x < size) & (y < size)
    y, x, q = y[ok], x[ok], q[ok]
    ins = s.inside(q) + 2.2 * noise('rough', q, 0.05) + 1.5 * noise('grit', q, 0.03)
    a, _ = s.place(q)
    soft = np.interp(a, [0, 40, 60, 90, 130, 180], [4, 5, 7, 7, 12, 14])
    cover = smooth(-1.1 * soft, 0.25 * soft, ins) ** 1.3 * ~s.ear(q)
    mask = np.zeros((size, size), np.float32)
    mask[y, x] = cover
    grain = np.zeros((size, size), np.float32)
    grain[y, x] = noise('grain', q, (0.05, 0.4, 0.05))
    pic = lambda m: np.asarray(Image.fromarray(gaussian_filter(m[::-1], 0.8)).resize((w, h), Image.BOX))[
        ..., None
    ]  # noqa: E731
    m, g = pic(mask), pic(grain)
    out = tile.copy()
    dark = np.array(colour) * 0.55 * (1 + 0.18 * g)
    out[..., :3] = tile[..., :3] * (1 - 0.94 * m) + dark * 0.94 * m
    return out
