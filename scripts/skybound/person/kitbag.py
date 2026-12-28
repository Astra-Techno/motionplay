"""What the explorer carries: a canvas backpack with its straps, a belt and pouches. Sculpted as a
distance field round his clothes, like the blocks on the bridge, then thinned, unfolded and painted."""

import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from props import F, Solid, around, ball, box, dots, noise, rgb, ring, rod, smooth

CANVAS, FLAP, WEB, LEATHER, METAL, POUCH, PAD = range(7)
STEP = 0.0032
LOW, HIGH = np.array((-0.37, 0.86, -0.44)), np.array((0.37, 1.63, 0.25))


def axes(step):
    n = np.ceil((HIGH - LOW) / step).astype(int) + 1
    return [np.arange(k) * step + a for k, a in zip(n, LOW)]


def sample(grid, p, step=STEP):
    return map_coordinates(grid, ((p - LOW) / step).reshape(-1, 3).T, order=1, mode='nearest').reshape(
        p.shape[:-1]
    )


def from_clothes(p, n):
    """Distance from the shirt and trousers, on the whole grid."""
    s = 2.5 * STEP
    g = np.stack(np.meshgrid(*axes(s), indexing='ij'), -1)
    d, i = cKDTree(p).query(g.reshape(-1, 3), k=5, workers=4)
    w = 1 / (d + 0.004) ** 2
    side = (((g.reshape(-1, 3)[:, None] - p[i]) * n[i]).sum(-1) * w).sum(1) / w.sum(1)
    # Flat patches fall short on a round shoulder, the nearest point alone overshoots a little.
    near = (np.sign(side) * np.maximum(np.minimum(np.abs(side), d[:, 0]), d[:, 0] - 0.002)).reshape(
        g.shape[:-1]
    )
    fine = np.meshgrid(*[(a - lo) / s for a, lo in zip(axes(STEP), LOW)], indexing='ij')
    return (
        map_coordinates(near, np.stack([a.ravel() for a in fine]), order=1).reshape(fine[0].shape).astype(F)
    )


def curve(points, n=60):
    """A smooth line through the points."""
    p = np.array(points, float)
    q = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]])
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = q[i : i + 4]
        t = np.linspace(0, 1, n // (len(p) - 1), endpoint=False)[:, None]
        out.append(
            0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
        )
    return np.concatenate(out + [p[-1:]])


def turned(p, c, a):
    """Points in the frame of something worn at `c` that looks outwards at angle a round the waist."""
    q = p - np.asarray(c, F)
    s, k = np.sin(a), np.cos(a)
    return np.stack([q[..., 0] * k - q[..., 2] * s, q[..., 1], q[..., 0] * s + q[..., 2] * k], -1).astype(F)


def shape(p, cloth, belt):
    s = Solid(p)
    q = p.copy()
    q[..., 0] = np.abs(p[..., 0])
    x, y, z = q[..., 0], q[..., 1], q[..., 2]
    # Canvas under load: it bulges between the seams and falls in folds.
    sag = 0.007 * noise('soft', p, 0.62)
    slant = p + np.stack([0 * x, 0.35 * x, 0 * x], -1)
    fold = noise('patch', slant, (0.95, 0.3, 0.8))
    crease = 0.0045 * np.exp(-((fold / 0.33) ** 2)) - 0.0015
    rumple = np.clip(sag, -0.012, 0.014) + crease
    thin = np.clip(0.4 * sag, -0.002, 0.004) + 0.5 * crease  # flaps are only cloth
    back = -0.128  # where it rests against him
    # The bag, its lid and the pocket on it.
    fat = 0.02 * np.cos(np.clip((y - 1.27) / 0.2, -1, 1) * np.pi / 2)
    bag = box(q, (0, 1.29, back - 0.095), (0.152, 0.215, 0.092), 0.06) - fat
    s.add(bag - rumple, CANVAS)
    lid = box(q, (0, 1.505, back - 0.108), (0.17, 0.046, 0.118), 0.042)
    s.add(lid - 0.8 * rumple - 0.006 * np.cos(x * 22), FLAP, 0.006)
    s.add(box(q, (0, 1.455, back - 0.222), (0.158, 0.075, 0.018), 0.014) - thin, FLAP, 0.012)
    s.add(box(q, (0, 1.205, back - 0.225), (0.108, 0.088, 0.036), 0.026) - 0.7 * rumple, CANVAS, 0.008)
    s.add(box(q, (0, 1.268, back - 0.262), (0.115, 0.034, 0.0095), 0.008) - thin, FLAP, 0.003)
    # A pouch on either side.
    s.add(box(q, (0.196, 1.2, back - 0.09), (0.036, 0.098, 0.068), 0.03) - 0.8 * rumple, CANVAS, 0.008)
    s.add(box(q, (0.2, 1.284, back - 0.09), (0.042, 0.026, 0.075), 0.02) - thin, FLAP, 0.004)
    body = s.d.copy()
    lies = lambda lift, half: np.abs(body - lift) - half  # noqa: E731
    # Webbing over the lid and down the front, with buckles; more round the sides.
    s.add(
        np.maximum.reduce([lies(0.003, 0.0035), np.abs(x - 0.067) - 0.0125, z - back + 0.13, 1.1 - y]),
        LEATHER,
    )
    s.add(
        np.maximum.reduce([lies(0.003, 0.0035), np.abs(y - 1.385) - 0.011, 0.075 - x, back - 0.24 - z]), WEB
    )
    s.add(np.maximum.reduce([lies(0.003, 0.0035), np.abs(y - 1.112) - 0.011, back - 0.3 - z]), WEB)
    s.add(np.maximum.reduce([lies(0.003, 0.0035), np.abs(z - back + 0.09) - 0.0105, 0.15 - x]), WEB)
    for h in (1.362, 1.212):
        frame = np.maximum(
            np.abs(np.maximum(np.abs(x - 0.067), np.abs(y - h)) - 0.0165) - 0.0035, lies(0.009, 0.0035)
        )
        s.add(frame, METAL)
    # Loose ends.
    for a, b in (
        ((0.067, 1.115, back - 0.268), (0.074, 0.995, back - 0.258)),
        ((0.19, 1.12, back - 0.12), (0.2, 0.985, back - 0.13)),
    ):
        a, b = np.array(a, F), np.array(b, F)
        t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        c = q - a - t[..., None] * (b - a)
        s.add(np.maximum(np.linalg.norm(c * (1, 1, 0.3), axis=-1) - 0.0085, np.abs(c[..., 2]) - 0.0035), WEB)
    s.add(np.maximum(ring(q, (0, 1.548, back - 0.035), 0.032, 0.006, 2), 1.53 - y), WEB)
    # Shoulder straps: padded over the shoulder, webbing from the chest back to the bag.
    over = curve(
        [
            (0.082, 1.45, -0.13),
            (0.094, 1.545, -0.03),
            (0.105, 1.49, 0.09),
            (0.12, 1.37, 0.14),
            (0.14, 1.26, 0.125),
        ]
    )
    under = curve([(0.14, 1.26, 0.125), (0.17, 1.165, 0.06), (0.175, 1.115, -0.03), (0.15, 1.1, -0.13)])

    def lie(line):  # onto the shirt
        for _ in range(12):
            line = line - slope(cloth, line) * (sample(cloth, line) - 0.008)[:, None]
        return line

    over, under = lie(over), lie(under)
    way = (
        lambda line: cKDTree(line)
        .query(q.reshape(-1, 3), workers=4, distance_upper_bound=0.12)[0]
        .reshape(x.shape)
    )  # noqa: E731
    near = np.minimum(way(over), 0.12).astype(F)
    puff = 0.0025 * np.cos(np.clip(near / 0.027, 0, 1) * np.pi / 2)
    s.add(np.maximum(np.abs(cloth - 0.0095) - 0.006 - puff, (near - 0.03) * 0.8), PAD, 0.003)
    s.add(np.maximum(np.abs(cloth - 0.007) - 0.0042, (np.minimum(way(under), 0.12) - 0.0145) * 0.8), WEB)
    s.add(
        np.maximum(
            np.abs(cloth - 0.008) - 0.0038,
            np.maximum(np.abs(y - 1.345) - 0.0095, np.maximum(x - 0.125, 0.02 - z)),
        ),
        WEB,
    )
    s.add(
        np.maximum(
            np.abs(cloth - 0.012) - 0.006,
            np.maximum(np.abs(y - 1.345) - 0.016, np.maximum(p[..., 0] * 0 + x - 0.02, 0.02 - z)),
        ),
        METAL,
    )
    # Belt and what hangs on it.
    s.add(np.maximum(np.abs(cloth - 0.006) - 0.005, np.abs(y - belt.y) - 0.0215), LEATHER)
    front = turned(p, belt.at(0.0), 0.0)
    s.add(
        np.maximum(
            np.abs(np.maximum(np.abs(front[..., 0]) - 0.008, np.abs(front[..., 1])) - 0.022) - 0.004,
            np.abs(front[..., 2] - 0.016) - 0.006,
        ),
        METAL,
    )
    for angle, w, h, deep, drop in belt.bags:
        a = np.radians(angle)
        o = turned(p, belt.at(a), a)
        k = 0.45 * rumple
        s.add(box(o, (0, -drop, 0.016 + deep), (w, h, deep), min(deep, w) * 0.6) - k, POUCH, 0.004)
        s.add(
            box(o, (0, h * 0.55 - drop, 0.02 + deep), (w + 0.005, h * 0.5, deep + 0.005), min(deep, w) * 0.6)
            - k * 0.5,
            FLAP,
        )
        s.add(ball(o, (0, h * 0.18 - drop, 0.028 + 2 * deep), 0.0075), METAL)
    return s


class Belt:
    """The waist seen from above, and the bags on it: angle, half sizes, how far they hang down."""

    bags = (
        (98, 0.043, 0.056, 0.026, 0.03),
        (138, 0.034, 0.046, 0.021, 0.022),
        (-112, 0.024, 0.074, 0.02, 0.055),
        (-78, 0.036, 0.045, 0.021, 0.02),
    )

    def __init__(self, p, y):
        q = p[(np.abs(p[:, 1] - y) < 0.02) & (np.abs(p[:, 0]) < 0.22)]
        self.y, self.z = y, q[:, 2].mean()
        self.a = np.arctan2(q[:, 0], q[:, 2] - self.z)
        self.r = np.hypot(q[:, 0], q[:, 2] - self.z)

    def at(self, a):
        w = np.exp((np.cos(self.a - a) - 1) / 0.01)
        r = (self.r * w).sum() / w.sum()
        return np.sin(a) * r, self.y, self.z + np.cos(a) * r


def thinned(d, cloth, faces):
    import bpy
    from skimage.measure import marching_cubes

    v, f, _, _ = marching_cubes(gaussian_filter(d, 0.9), 0, spacing=(STEP,) * 3)
    v = v + LOW
    n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    mid = v[f].mean(1)
    if (sample(d, mid + n * 2 * STEP) < sample(d, mid - n * 2 * STEP)).mean() > 0.5:
        f = f[:, ::-1]
        n = -n
    # Nobody sees what lies against him.
    lift = sample(cloth, mid)
    inwards = sample(cloth, mid + n * 0.006) < lift - 0.003
    ok = (lift > 0.0015) & ~(inwards & (lift < 0.02))
    # Nor what lies deep in a gap: it must see some sky a hand's breadth away.
    free = np.zeros(len(f), int)
    for ray in around(40):
        q, see = mid + n * 2 * STEP, (n @ ray > 0.1) & ok
        for k in range(12):
            q = q + ray * 0.009
            see &= np.minimum(sample(d, q), sample(cloth, q)) > 0
        free += see
    f = f[ok & (free > 1)]
    _, part = connected_components(
        coo_matrix((np.ones(2 * len(f)), (f[:, [0, 1]].ravel('F'), f[:, [1, 2]].ravel('F')))), directed=False
    )
    size = np.bincount(part[f[:, 0]])
    f = f[size[part[f[:, 0]]] > 150]
    used, inv = np.unique(f, return_inverse=True)
    me = bpy.data.meshes.new('gear')
    me.from_pydata(v[used].tolist(), [], inv.reshape(-1, 3).tolist())
    o = bpy.data.objects.new('gear', me)
    bpy.context.scene.collection.objects.link(o)
    for x in bpy.context.selected_objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    m = o.modifiers.new('thin', 'DECIMATE')
    m.ratio = faces / len(f)
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='thin')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.delete_loose()
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(75), island_margin=0.002)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.002)
    bpy.ops.object.mode_set(mode='OBJECT')
    me = o.data
    me.calc_loop_triangles()
    p = np.array([x.co[:] for x in me.vertices])
    t = np.array([x.vertices[:] for x in me.loop_triangles])
    loops = np.array([x.loops[:] for x in me.loop_triangles])
    uv = np.zeros(len(me.loops) * 2, F)
    me.uv_layers[0].data.foreach_get('uv', uv)
    print('gear', len(t), 'faces')
    return o, p, t, uv.reshape(-1, 2)[loops]


def slope(grid, p, e=STEP):
    g = np.stack([sample(grid, p + e * a) - sample(grid, p - e * a) for a in np.eye(3)], -1)
    return g / (np.linalg.norm(g, axis=-1, keepdims=True) + 1e-9)


COLOURS = {
    CANVAS: '#7d6545',
    FLAP: '#72583a',
    WEB: '#4d4530',
    LEATHER: '#5a3c24',
    METAL: '#8b7a55',
    POUCH: '#6d5838',
    PAD: '#59512f',
}


def picture(p, t, uv, d, m, cloth, size):
    y, x, P = dots(p, t, uv, size)
    for _ in range(4):
        P = P - slope(d, P) * np.clip(sample(d, P), -0.01, 0.01)[:, None]
    P = P.astype(F)
    N = slope(d, P)
    i = np.clip(np.round((P - N * 0.4 * STEP - LOW) / STEP).astype(int), 0, np.array(m.shape) - 1)
    kind = m[tuple(i.T)]
    c = np.zeros_like(P)
    for k, code in COLOURS.items():
        c[kind == k] = rgb(code)
    soft, grit, patch = noise('soft', P, 0.8), noise('grit', P, 0.11), noise('patch', P, 0.62)
    weave = np.sin(P[:, 0] * 1900 + P[:, 2] * 1900) * np.sin(P[:, 1] * 1900)
    fabric = np.isin(kind, (CANVAS, FLAP, POUCH, PAD, WEB))
    c = c * (1 + 0.14 * soft + 0.07 * grit * (1 + fabric) + 0.05 * weave * fabric)[:, None]
    # Sun-bleached here, dark with sweat and mud there.
    c = c + (rgb('#94815d') - c) * (0.4 * smooth(0.3, 1.8, patch) * fabric)[:, None]
    c = c + (rgb('#3b2c1b') - c) * (0.55 * smooth(0.5, 2.0, -patch + 0.4 * grit) * fabric)[:, None]
    low = smooth(1.3, 1.02, P[:, 1]) * smooth(-0.6, 1.3, noise('rough', P, 0.5))
    c = c + (rgb('#4c3821') - c) * (0.45 * low)[:, None]
    # Worn edges, dirt in the hollows.
    e = 0.007
    bend = sum(sample(d, P + e * a) + sample(d, P - e * a) for a in np.eye(3)) / e
    out, inn = smooth(0.5, 1.6, bend), smooth(0.15, 1.3, -bend)
    c = c + (c * 1.7 + 0.02 - c) * (0.5 * out)[:, None]
    c = c * (1 - 0.6 * inn)[:, None]
    # Seams with stitches along the edges of the canvas.
    edge = sample(gaussian_filter(np.isin(m, (CANVAS,)).astype(F), 1.2), P)
    c = c * (1 - 0.25 * np.exp(-(((edge - 0.5) / 0.12) ** 2)) * fabric)[:, None]
    light = total = 0
    A = P + N * STEP * 1.5
    solid = np.minimum(d, cloth)
    for v in around(48):
        v = np.array((v[0], v[1] * 0.85 + 0.15, v[2]))
        w = np.clip(N @ v, 0, None)
        q, see, far = A.copy(), np.ones(len(A)), np.zeros(len(A))
        for _ in range(9):
            step = sample(solid, q)
            see = np.where(step < 0.4 * STEP, 0, see)
            q = q + np.maximum(step, 0.6 * STEP)[:, None] * v * see[:, None]
        light = light + w * see * (0.75 + 0.5 * v[1])
        total = total + w
    open_ = light / total
    c = c * (0.22 + 0.95 * open_)[:, None]
    image = np.zeros((size, size, 3), F)
    known = np.zeros((size, size), bool)
    ok = (x >= 0) & (y >= 0) & (x < size) & (y < size)
    image[y[ok], x[ok]] = c[ok]
    known[y[ok], x[ok]] = True
    i = distance_transform_edt(~known, return_distances=False, return_indices=True)
    return np.clip(image[tuple(i)], 0, 1)[::-1] ** (1 / 2.2)


def hung(q, cloth, p, w, belt):
    """What each point of the kit moves with: the bag, or the cloth it lies on."""
    x, y, z = q.T
    lift = sample(cloth, q)
    hip = (y < belt + 0.045) & (z > -0.235) & (lift < 0.09)
    root = q.copy()
    root[hip, 1] = belt
    near = w[cKDTree(p).query(root)[1]]
    bag = np.clip((-0.095 - z) / 0.035, 0, 1) * (np.abs(x) < 0.26) * ~hip
    bag = np.where((lift > 0.03) & ~hip, 1, bag)[:, None]
    out = np.concatenate([near * (1 - bag), bag], 1)
    loose = np.where((bag[:, 0] > 0.9) & (y < 1.085), 2.4 * smooth(1.085, 0.98, y), 0)
    return out, loose


def carry(p, n, w, belt, faces=5200, size=1024):
    """Everything he carries: the Blender object, and its picture."""
    cloth = from_clothes(p, n)
    g = np.stack(np.meshgrid(*axes(STEP), indexing='ij'), -1).astype(F)
    s = shape(g, cloth, Belt(p, belt))
    d = s.d.astype(F)
    o, q, t, uv = thinned(d, cloth, faces)
    points = np.array([v.co[:] for v in o.data.vertices])
    return o, picture(q, t, uv, d, s.m, cloth, size), *hung(points, cloth, p, w, belt)
