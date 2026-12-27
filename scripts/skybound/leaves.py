"""Skybound's cut-out cards: twigs, ferns, ivy, palm fronds, grass and flowers, modelled leaf by leaf
and photographed once with Blender's Cycles into one picture with holes (alpha).
Run: python scripts/skybound/leaves.py (needs `pip install bpy==5.3.1 pillow`)."""
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from fields import blur, rgb

ART = Path(__file__).resolve().parents[2] / 'apps/web/src/games/skybound/art'
W, H = 2048, 1024
# name: x, y, width, height in the picture (from the top left).
CELLS = {
    'twig1': (0, 0, 512, 512),
    'twig2': (512, 0, 512, 512),
    'fern': (1024, 0, 512, 512),
    'ivy': (1536, 0, 256, 1024),
    'palm': (1792, 0, 256, 1024),
    'grass': (0, 512, 512, 512),
    'broad': (512, 512, 256, 512),
    'flower': (768, 512, 256, 512),
    'shrub': (1024, 512, 512, 512),
}


class Leaves:
    """Many leaves in one mesh. The picture plane is x (right) and z (up); y points away."""

    def __init__(self, seed):
        self.v, self.f, self.c = [], [], []
        self.r = np.random.default_rng(seed)

    def add(self, points, faces, colours):
        base = len(self.v)
        self.v += [tuple(p) for p in points]
        self.f += [tuple(base + i for i in f) for f in faces]
        self.c += [tuple(c) for c in colours]

    def leaf(self, at, along, up, length, width, colour, droop=0.25, fold=0.35, shape=0.75, n=7, veins=0):
        """A pointed leaf from `at`, folded along its rib and drooping towards the tip."""
        d = np.array(along, float)
        d /= np.linalg.norm(d)
        side = np.cross(d, up)
        side /= np.linalg.norm(side) + 1e-9
        nor = np.cross(side, d)
        pts, cols, faces = [], [], []
        colour = np.array(colour)
        for i in range(n + 1):
            t = i / n
            w = width * (math.sin(math.pi * t**shape) ** 0.8 if 0 < t < 1 else 0.0)
            mid = np.array(at) + d * length * t - nor * droop * length * t * t
            for j, s in enumerate((-1, -0.5, 0, 0.5, 1)):
                wave = 0.05 * width * math.sin(t * 19 + s * 2)
                pts.append(mid + side * s * w + nor * (abs(s) * w * fold + wave * abs(s)))
                rib = 1.35 if j == 2 else 1.0
                vein = 1 + veins * (0.5 - (i % 2)) * (1 if j != 2 else 0)
                cols.append((*(colour * rib * vein * (0.8 + 0.3 * t)), 1))
        for i in range(n):
            for j in range(4):
                a = i * 5 + j
                faces.append((a, a + 1, a + 6, a + 5))
        self.add(pts, faces, cols)

    def stem(self, pts, r0, r1, colour):
        pts = [np.array(p, float) for p in pts]
        n = len(pts)
        base = len(self.v)
        for i, p in enumerate(pts):
            r = r0 + (r1 - r0) * i / (n - 1)
            for k in range(5):
                a = k * math.tau / 5
                self.v.append((p[0] + r * math.cos(a), p[1] + r * math.sin(a), p[2]))
                self.c.append((*colour, 1))
        for i in range(n - 1):
            for k in range(5):
                q = (k + 1) % 5
                self.f.append((base + i * 5 + k, base + i * 5 + q, base + i * 5 + 5 + q, base + i * 5 + 5 + k))


GREENS = [rgb(c) for c in ('#3d5a1e', '#4d6f26', '#5f8430', '#6f9338', '#87a344')]


def green(r, lo=0, hi=5):
    return GREENS[r.integers(lo, hi)] * (0.85 + 0.3 * r.random())


def twig(seed):
    """A flat spray of leaves on forking twigs. It fills a round of radius 1."""
    m = Leaves(seed)
    r = m.r

    def grow(p, a, length, level):
        q = p + np.array([math.cos(a), 0, math.sin(a)]) * length
        q[1] += (r.random() - 0.5) * 0.25
        m.stem([p, (p + q) / 2 + [0, 0, 0.02], q], 0.018 / (level + 1), 0.011 / (level + 1), rgb('#5c4a34'))
        n = 5 if level < 3 else 4
        for i in range(n):
            t = (i + 0.7) / n
            at = p + (q - p) * t
            for s in (-1, 1):
                b = a + s * (0.75 + 0.35 * r.random())
                y = (r.random() - 0.5) * 1.3
                m.leaf(at, (math.cos(b), y, math.sin(b)), (0.2 * (r.random() - 0.5), -1, 0.65),
                       0.135 + 0.07 * r.random(), 0.036 + 0.014 * r.random(), green(r), 0.3)
        m.leaf(q, (math.cos(a), 0, math.sin(a)), (0, -1, 0.5), 0.18, 0.045, green(r, 2), 0.25)
        if level < 3:
            for s in (-1, 1):
                grow(p + (q - p) * (0.55 + 0.4 * r.random()), a + s * (0.5 + 0.4 * r.random()), length * 0.68, level + 1)

    for k in range(5):
        grow(np.array([0.0, 0.25 * (r.random() - 0.5), -0.05]), k * math.tau / 5 + 0.5 + 0.4 * r.random(), 0.42, 0)
    return m


def fern():
    m = Leaves(5)
    r = m.r
    spine = [np.array([0.05 * math.sin(3 * t), 0.35 * t * t, -0.98 + 1.93 * t]) for t in np.linspace(0, 1, 26)]
    m.stem(spine, 0.016, 0.004, rgb('#6d6a34'))
    for i in range(1, 26):
        t = i / 25
        size = 0.80 * math.sin(math.pi * min(1, 0.14 + 0.86 * t) ** 0.62) ** 0.9 + 0.03
        for s in (-1, 1):
            if t < 0.09:
                continue
            tip = np.array([s * size, 0.15 * size, 0.42 * size])
            col = green(r, 1) * (0.85 + 0.3 * t)
            k = max(4, int(size * 24))
            m.stem([spine[i], spine[i] + tip], 0.006, 0.002, col)
            for j in range(k):
                u = (j + 0.6) / k
                at = spine[i] + tip * u
                ln = 0.082 * (1 - 0.72 * u) + 0.016
                for q in (-1, 1):
                    m.leaf(at, (s * 0.45, 0.1, q), (0, -1, 0.25), ln, 0.024 * (1 - 0.55 * u) + 0.005, col, 0.25, 0.2, 0.7, 3)
    return m


def ivy():
    """Hangs from the top. 0.5 wide and 2 high like its cell."""
    m = Leaves(6)
    r = m.r
    for k in range(7):
        x0 = (r.random() - 0.5) * 0.62
        end = -0.95 + 0.95 * r.random() ** 1.4 if k > 1 else -0.96
        n = 24
        pts = [np.array([x0 * (1 - 0.35 * t) + 0.05 * math.sin(7 * t + k), 0.12 * (r.random() - 0.5), 1.0 + (end - 1.0) * t])
               for t in np.linspace(0, 1, n)]
        m.stem(pts, 0.010, 0.004, rgb('#4b3d26'))
        for i in range(n):
            t = i / n
            for _ in range(3):
                a = -math.pi / 2 + (r.random() - 0.5) * 3.0
                size = (0.135 - 0.05 * t) * (0.7 + 0.6 * r.random())
                p = pts[i] + [(r.random() - 0.5) * 0.10, 0, (r.random() - 0.5) * 0.06]
                p[0] = np.clip(p[0], -0.36, 0.36)
                m.leaf(p, (math.cos(a), -0.35, math.sin(a)), (0, -1, 0.6), size, size * 0.42, green(r), 0.35, 0.15, 0.55, 5)
    return m


def palm():
    """A frond from the bottom to the top. 0.5 wide and 2 high like its cell."""
    m = Leaves(7)
    r = m.r
    spine = [np.array([0, 0, -1 + 1.97 * t]) for t in np.linspace(0, 1, 60)]
    m.stem(spine, 0.022, 0.004, rgb('#8a8a45'))
    for i in range(5, 60):
        t = i / 59
        size = 0.50 * math.sin(math.pi * (0.08 + 0.90 * t) ** 0.62) ** 0.55
        for s in (-1, 1):
            up = 0.95 + 0.7 * t + 0.25 * (r.random() - 0.5)
            m.leaf(spine[i], (s, 0.10 * (r.random() - 0.5), up), (0, -1, 0.12 * s), size * (0.9 + 0.2 * r.random()),
                   0.022, green(r, 1) * (0.85 + 0.35 * t), 0.02, 0.35, 0.6, 5)
    return m


def grass():
    m = Leaves(8)
    r = m.r
    for i in range(190):
        x = (r.random() - 0.5) * 1.1
        lean = x * 0.55 + (r.random() - 0.5) * 0.7
        ln = (0.75 + 1.05 * r.random()) * (1 - 0.35 * abs(x))
        c = green(r, 1) * (1.0 if r.random() < 0.8 else 1.25)
        if r.random() < 0.12:
            c = rgb('#a89a56')
        m.leaf((x, (r.random() - 0.5) * 0.5, -1.02), (lean, (r.random() - 0.5) * 0.4, 1), (0, -1, 0.1), ln, 0.022 + 0.014 * r.random(), c,
               0.35 * np.sign(lean) * r.random(), 0.3, 0.45, 9)
    return m


def broad():
    """One big torn leaf, like a banana plant's. 0.5 wide and 1 high (its cell is 1 to 2)."""
    m = Leaves(9)
    r = m.r
    n = 34
    m.stem([(0, 0, -1), (0.0, 0.0, 0.9)], 0.022, 0.006, rgb('#a3ab58'))
    for i in range(n):
        t = i / n
        size = 0.44 * math.sin(math.pi * (0.03 + 0.95 * t) ** 0.8) ** 0.55
        if t < 0.10:
            continue
        for s in (-1, 1):
            if r.random() < 0.10:
                continue
            m.leaf((0, 0, -1 + 1.85 * t), (s, 0.10, 0.42), (0, -1, 0.15 + 0.2 * r.random()), size, 0.062,
                   (GREENS[2] * 0.6 + GREENS[3] * 0.4) * (0.85 + 0.25 * r.random()), 0.12, 0.06, 0.42, 6)
    return m


def flower():
    m = Leaves(10)
    r = m.r
    for k, (x, top) in enumerate([(-0.12, 0.55), (0.10, 0.92)]):
        m.stem([(x * 0.4, 0, -1), (x, 0, 0), (x * 1.3, -0.05, top)], 0.016, 0.010, rgb('#6f8434'))
        for i in range(8):
            s = 1 if i % 2 else -1
            z = top - 0.09 * i
            c = [rgb('#c8321c'), rgb('#dc5a1f'), rgb('#e88a2c')][min(2, i // 3)]
            m.leaf((x * 1.3, -0.05, z), (s, -0.1, 0.55), (0, -1, 0.3), 0.27 - 0.012 * (7 - i), 0.045, c, -0.15, 0.7, 0.6, 7)
    for i in range(9):
        a = (i - 4) * 0.30
        m.leaf((0, 0.1, -1), (math.sin(a), 0.2, math.cos(a)), (0, -1, 0.2), 0.75 + 0.4 * r.random(), 0.075, green(r), 0.25, 0.3, 0.7, 9)
    return m


def shrub():
    """A bush that stands on the ground: round top, leaves down to the soil."""
    m = Leaves(12)
    r = m.r
    for i in range(26):
        a = math.pi * (0.04 + 0.92 * r.random())
        ln = 1.25 + 0.45 * r.random()
        pts = [np.array([0.25 * math.cos(a) * t + 0.72 * math.cos(a) * t, 0.5 * (r.random() - 0.5) * t, -1 + ln * math.sin(a) ** 0.7 * t]) for t in np.linspace(0, 1, 9)]
        m.stem(pts, 0.013, 0.005, rgb('#574630'))
        for j in range(2, 9):
            for _ in range(5):
                b = a + (r.random() - 0.5) * 2.6
                m.leaf(pts[j], (math.cos(b), -0.6 * r.random(), math.sin(b)), (0, -1, 0.7), 0.17 + 0.09 * r.random(), 0.05 + 0.02 * r.random(), green(r), 0.3)
    return m


def material():
    mat = bpy.data.materials.new('leaf')
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    col = t.nodes.new('ShaderNodeVertexColor')
    col.layer_name = 'Col'
    dif = t.nodes.new('ShaderNodeBsdfPrincipled')
    dif.inputs['Roughness'].default_value = 0.42
    dif.inputs['Specular IOR Level'].default_value = 0.35
    tra = t.nodes.new('ShaderNodeBsdfTranslucent')
    mix = t.nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value = 0.38
    out = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(col.outputs['Color'], dif.inputs['Base Color'])
    t.links.new(col.outputs['Color'], tra.inputs['Color'])
    t.links.new(dif.outputs[0], mix.inputs[1])
    t.links.new(tra.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs['Surface'])
    return mat


def photograph(model, w, h):
    """Straight on, no perspective, clear background. The cell is 2 high."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 40
    s.cycles.use_denoising = False
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.view_settings.view_transform = 'Standard'
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    mesh = bpy.data.meshes.new('m')
    mesh.from_pydata(model.v, [], model.f)
    layer = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    c = np.array(model.c)
    c[:, :3] = np.clip(c[:, :3], 0, 1) ** 2.2
    layer.data.foreach_set('color', c.astype(np.float32).ravel())
    mesh.shade_smooth()
    mesh.materials.append(material())
    s.collection.objects.link(bpy.data.objects.new('m', mesh))
    cam = bpy.data.cameras.new('c')
    cam.type = 'ORTHO'
    cam.ortho_scale = 2 * max(w, h) / h
    o = bpy.data.objects.new('c', cam)
    o.location = (0, -8, 0)
    o.rotation_euler = (math.pi / 2, 0, 0)
    s.collection.objects.link(o)
    s.camera = o
    sun = bpy.data.lights.new('s', 'SUN')
    sun.energy, sun.angle = 3.0, 0.2
    so = bpy.data.objects.new('s', sun)
    so.rotation_euler = (math.radians(38), math.radians(18), 0)
    s.collection.objects.link(so)
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.78, 0.92, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    with tempfile.TemporaryDirectory() as d:
        s.render.filepath = d + '/a.png'
        bpy.ops.render.render(write_still=True)
        return np.asarray(Image.open(d + '/a.png').convert('RGBA'), float) / 255


def spread(im):
    """Leaf colour runs on under the clear part, so that no dark rim shows from far away."""
    a = im[..., 3]
    out = im[..., :3].copy()
    solid = np.where(a > 0.6, a, 0)
    for r in (2, 6, 20, 80):
        w = blur(solid, r) + 1e-5
        far = np.stack([blur(im[..., k] * solid, r) / w for k in range(3)], -1)
        if r == 2:
            fill, done = far, np.clip(w * 6, 0, 1)[..., None]
        else:
            fill = fill * done + far * (1 - done)
            done = np.maximum(done, np.clip(w * 6, 0, 1)[..., None])
    k = np.clip((a - 0.6) / 0.3, 0, 1)[..., None]
    return np.concatenate([np.clip(out * k + fill * (1 - k), 0, 1), a[..., None]], -1)


if __name__ == '__main__':
    models = {'twig1': lambda: twig(3), 'twig2': lambda: twig(4), 'fern': fern, 'ivy': ivy, 'palm': palm,
              'grass': grass, 'broad': broad, 'flower': flower, 'shrub': shrub}
    parts = Path(tempfile.gettempdir()) / 'skybound-leaves'
    parts.mkdir(exist_ok=True)
    for name in sys.argv[1:] or models:
        if name == 'pack':
            continue
        x, y, w, h = CELLS[name]
        im = photograph(models[name](), w * 2, h * 2)
        # Half size with weighted colour, a clear pixel or two all round the cell.
        im = im.reshape(h, 2, w, 2, 4)
        a = im[..., 3:]
        im = np.concatenate([(im[..., :3] * a).sum((1, 3)) / (a.sum((1, 3)) + 1e-6), a.mean((1, 3))], -1)
        im = spread(im)
        im[:2, :, 3] = im[-2:, :, 3] = 0
        im[:, :2, 3] = im[:, -2:, 3] = 0
        np.save(parts / f'{name}.npy', im)
        print(name, round(im[..., 3].mean(), 2), flush=True)
    if len(sys.argv) == 1 or 'pack' in sys.argv:
        atlas = np.zeros((H, W, 4))
        for name, (x, y, w, h) in CELLS.items():
            atlas[y : y + h, x : x + w] = np.load(parts / f'{name}.npy')
        seen = atlas[..., 3] > 0.5
        # The photographs are livelier than leaves in open shade are.
        grey = (atlas[..., :3] @ [0.3, 0.6, 0.1])[..., None]
        atlas[..., :3] = grey + (atlas[..., :3] - grey) * [0.80, 0.72, 0.72]
        atlas[..., :3] = np.clip(atlas[..., :3] * 0.43 / atlas[..., :3][seen].mean(), 0, 1)
        Image.fromarray((atlas * 255 + 0.5).astype(np.uint8)).save(ART / 'leaves.webp', quality=82, method=6, exact=True)
        print('leaves.webp', (ART / 'leaves.webp').stat().st_size // 1024, 'KB')
