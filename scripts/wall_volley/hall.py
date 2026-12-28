"""Wall Volley's hall, modelled in code and lit by Blender's Cycles once, so that a TV only has to
show the finished light. Makes art/hall/: hall.bin (shapes with their light in the corner colours),
walls.webp (walls, rebound wall, banners, sign, ceiling), wood.webp and paint.webp (floor colours that
repeat), light.webp (light on the floor) and shine.webp (what the varnish mirrors, as the game's
camera sees it).
Run: python scripts/wall_volley/hall.py [quality 1.0] [parts] (needs `pip install bpy==5.3.1 pillow`).
Game axes: x right, y up, z ahead. Blender gets (x, z, y)."""

import json
import math
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from hall_paint import ART, banner, blur, board, maple, noise, paint, sign

OUT = ART / 'hall'
OUT.mkdir(exist_ok=True)
Q = float(sys.argv[1]) if len(sys.argv) > 1 else 1.0
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
RAW = Path('/tmp/wall-volley-hall')
RAW.mkdir(exist_ok=True)

# --- sizes shared with the game (arena.ts, rally.ts, stands.ts) ------------------------------------
WALL_Z, WALL_W, WALL_H, WALL_Y = 10.0, 9.6, 5.4, 0.55
SIDE, BACK, FRONT, TOP = 10.0, 10.6, -9.0, 10.5
FLOOR = (-10.0, 10.0, -6.0, 10.6)  # x and z of the baked floor
COURT = (-4.7, 4.7, -4.0, 10.0)
ORANGE, CYAN = (1.0, 0.18, 0.02), (0.04, 0.50, 1.0)
EYE = (0, 3.3, -7.0)

bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene
SC.render.engine = 'CYCLES'
SC.cycles.device = 'CPU'
SC.render.threads_mode = 'FIXED'
SC.render.threads = 3
SC.cycles.use_denoising = True
SC.cycles.denoiser = 'OPENIMAGEDENOISE'
SC.cycles.max_bounces = 6
SC.cycles.sample_clamp_indirect = 6
SC.cycles.caustics_reflective = False
SC.render.image_settings.file_format = 'OPEN_EXR'
SC.render.image_settings.color_depth = '32'
SC.view_settings.view_transform = 'Raw' if 'Raw' in [
    i.identifier for i in SC.view_settings.bl_rna.properties['view_transform'].enum_items
] else 'Standard'
W = bpy.data.worlds.new('w')
SC.world = W


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def lin(a):
    a = np.asarray(a, float)
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def hexc(h):
    return tuple(lin([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]))


# --- materials -------------------------------------------------------------------------------------
def image(name, arr=None, pil=None):
    """A picture for Blender: linear floats, first row at the top."""
    a = lin(np.asarray(pil.convert('RGB')) / 255.0) if pil is not None else arr
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, -1)
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1))], -1)[::-1].astype(np.float32).ravel())
    im.pack()
    return im


def material(name, colour=(0.5, 0.5, 0.5), rough=0.6, metal=0.0, glow=None, power=0.0, tex=None, bump=None, scale=None, depth=0.01, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*colour, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Specular IOR Level'].default_value = spec
    if glow:
        p.inputs['Emission Color'].default_value = (*glow, 1)
        p.inputs['Emission Strength'].default_value = power
    vec = None
    if scale:
        g = t.nodes.new('ShaderNodeNewGeometry')
        mp = t.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = scale
        t.links.new(g.outputs['Position'], mp.inputs['Vector'])
        vec = mp.outputs['Vector']

    def node(im):
        n = t.nodes.new('ShaderNodeTexImage')
        n.image = im
        if vec:
            t.links.new(vec, n.inputs['Vector'])
        return n

    if tex:
        n = node(tex)
        t.links.new(n.outputs['Color'], p.inputs['Base Color'])
        if glow:
            t.links.new(n.outputs['Color'], p.inputs['Emission Color'])
    if bump:
        b = t.nodes.new('ShaderNodeBump')
        b.inputs['Distance'].default_value = depth
        t.links.new(node(bump).outputs['Color'], b.inputs['Height'])
        t.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


# --- shapes ----------------------------------------------------------------------------------------
class Shape:
    """Four-cornered faces in the game's axes, each with its own corners."""

    def __init__(self, name, mat, seen=True, grid=0.0):
        self.name, self.mat, self.seen, self.grid = name, mat, seen, grid
        self.q, self.uv = [], []

    def quad(self, a, b, c, d, n, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
        """Corners in a ring; `n` points to where it is seen from."""
        a, b, c, d = (np.array(v, float) for v in (a, b, c, d))
        # Blender's axes swap y and z, which turns the ring round
        if np.dot(np.cross(b - a, c - a), n) > 0:
            b, d = d, b
            uv = (uv[0], uv[3], uv[2], uv[1])
        g = self.grid
        nu = max(1, math.ceil(np.linalg.norm(b - a) / g)) if g else 1
        nv = max(1, math.ceil(np.linalg.norm(d - a) / g)) if g else 1
        uv = [np.array(v, float) for v in uv]
        at = lambda p, i, j: (p[0] * (1 - i) + p[1] * i) * (1 - j) + (p[3] * (1 - i) + p[2] * i) * j
        for i in range(nu):
            for j in range(nv):
                r = [(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)]
                self.q.append([at((a, b, c, d), *k) for k in r])
                self.uv.append([at(uv, *k) for k in r])

    def box(self, lo, hi, skip=''):
        x0, y0, z0 = lo
        x1, y1, z1 = hi
        f = {
            'l': (((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)), (-1, 0, 0)),
            'r': (((x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0)), (1, 0, 0)),
            'b': (((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)), (0, -1, 0)),
            't': (((x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)), (0, 1, 0)),
            'n': (((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)), (0, 0, -1)),
            'f': (((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), (0, 0, 1)),
        }
        for k, (c, n) in f.items():
            if k not in skip:
                self.quad(*c, n)

    def tube(self, a, b, r, sides=6):
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        u = np.cross(d, (0, 1, 0) if abs(d[1]) < 0.9 else (1, 0, 0))
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        for i in range(sides):
            p, q = (u * math.cos(t) + v * math.sin(t) for t in (2 * math.pi * i / sides, 2 * math.pi * (i + 1) / sides))
            self.quad(a + p * r, a + q * r, b + q * r, b + p * r, p + q)

    def make(self):
        me = bpy.data.meshes.new(self.name)
        p = np.array(self.q).reshape(-1, 3)[:, [0, 2, 1]]
        me.from_pydata(p.tolist(), [], np.arange(len(p)).reshape(-1, 4).tolist())
        ul = me.uv_layers.new(name='uv')
        ul.data.foreach_set('uv', np.array(self.uv, np.float32).ravel())
        o = bpy.data.objects.new(self.name, me)
        me.materials.append(self.mat)
        SC.collection.objects.link(o)
        o.visible_camera = self.seen
        self.o = o
        return self


def rounded(o, r, seg=3):
    b = o.modifiers.new('round', 'BEVEL')
    b.width = r
    b.segments = seg
    w = o.modifiers.new('weld', 'WELD')
    w.merge_threshold = 1e-4
    o.modifiers.move(1, 0)
    for f in o.data.polygons:
        f.use_smooth = True


# --- the hall --------------------------------------------------------------------------------------
felt = image('felt', 0.5 + 0.16 * noise(512, 512, 1.0, 3).clip(-3, 3))
wood_c, wood_h = maple()
wood_i, wood_b = image('maple', wood_c), image('maple height', wood_h * 0.5 + 0.5)
paint_c = paint(wood_c, wood_h)
TILE = 2.5
M = dict(
    felt=material('felt', (0.050, 0.060, 0.125), 0.95, bump=felt, scale=(1.1, 1.1, 1.1), depth=0.004, spec=0.2),
    felt2=material('felt2', (0.078, 0.090, 0.170), 0.95, bump=felt, scale=(1.1, 1.1, 1.1), depth=0.004, spec=0.2),
    slat=material('slat', (0.36, 0.20, 0.095), 0.55, spec=0.4),
    dark=material('dark', (0.010, 0.012, 0.022), 0.9),
    pad=material('pad', (0.018, 0.045, 0.175), 0.42, spec=0.45),
    steel=material('steel', (0.30, 0.32, 0.36), 0.42, 0.6),
    roof=material('roof', (0.085, 0.092, 0.115), 0.8),
    yellow=material('yellow', (0.66, 0.285, 0.010), 0.38, spec=0.5),
    step=material('step', (0.105, 0.115, 0.145), 0.7),
    nose=material('nose', (0.75, 0.18, 0.02), 0.5),
    seatR=material('seatR', (0.008, 0.15, 0.20), 0.35),
    seatL=material('seatL', (0.085, 0.035, 0.26), 0.35),
    lamp=material('lamp', (0.8, 0.8, 0.8), glow=(1.0, 0.92, 0.80), power=17),
    orange=material('orange', (0.8, 0.8, 0.8), glow=ORANGE, power=26),
    cyan=material('cyan', (0.8, 0.8, 0.8), glow=CYAN, power=17),
    panel=material('panel', (0.022, 0.036, 0.165), 0.5, bump=felt, scale=(1.6, 1.6, 1.6), depth=0.0012, spec=0.35),
    panel2=material('panel2', (0.02, 0.046, 0.200), 0.5, bump=felt, scale=(1.6, 1.6, 1.6), depth=0.0012, spec=0.35),
    led=material('led', (0.8, 0.8, 0.8), glow=(0.05, 0.52, 1.0), power=6),
    bannerL=material('bannerL', tex=image('bl', pil=banner((214, 72, 10))), rough=0.85, spec=0.2),
    bannerR=material('bannerR', tex=image('br', pil=banner((20, 84, 186))), rough=0.85, spec=0.2),
    sign=material('sign', tex=image('sg', pil=sign()), rough=0.4, glow=(1, 1, 1), power=1.5),
    board=material('board', tex=image('bd', pil=board()), rough=0.4, glow=(1, 1, 1), power=0.35),
)
white = lambda k: material('white' + str(k), (0.72, 0.72, 0.70), 0.4)

# Floor: maple with the court on it (only its light and shine are kept from here).
def ground(name, x0, x1, z0, z1, y, mat, back=None):
    s = Shape(name, mat)
    s.quad((x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), (0, 1, 0))
    return s.make()

ripple = image('ripple', 0.5 + 0.12 * blur(np.repeat(np.random.default_rng(8).normal(size=(8, 60)), 128, 0).repeat(18, 1)[:, :1024], (60, 2)) * 6)
floor_m = material('floor', tex=wood_i, bump=ripple, scale=(1 / TILE, 1 / TILE, 1), rough=0.135, depth=0.0006)
court_m = material('court', (0.022, 0.105, 0.40), bump=ripple, scale=(1 / TILE, 1 / TILE, 1), rough=0.165, depth=0.0006)
# one mesh with both, so that one picture holds the whole floor
fl = Shape('floor', floor_m)
fx, fz = [FLOOR[0], COURT[0], COURT[1], FLOOR[1]], [FLOOR[2], COURT[2], COURT[3], FLOOR[3]]
on_court = []
for i in range(3):
    for j in range(3):
        a, b, c, d = fx[i], fx[i + 1], fz[j], fz[j + 1]
        u = lambda x, z: ((x - FLOOR[0]) / (FLOOR[1] - FLOOR[0]), (z - FLOOR[2]) / (FLOOR[3] - FLOOR[2]))
        fl.quad((a, 0, c), (b, 0, c), (b, 0, d), (a, 0, d), (0, 1, 0), (u(a, c), u(b, c), u(b, d), u(a, d)))
        on_court.append(i == 1 and j == 1)
fl.make()
fl.o.data.materials.append(court_m)
for p, c in zip(fl.o.data.polygons, on_court):
    p.material_index = int(c)
ground('floor behind', -SIDE, SIDE, FRONT, FLOOR[2], 0, floor_m)

# Walls: dark felt panels with slim wooden slats between, padding below, steel posts.
back = Shape('back', M['dark'])
back.quad((-SIDE, 0, BACK), (SIDE, 0, BACK), (SIDE, TOP, BACK), (-SIDE, TOP, BACK), (0, 0, -1))
back.make()
rest = Shape('front', material('front', (0.05, 0.055, 0.09), 0.9))
rest.quad((-SIDE, 0, FRONT), (SIDE, 0, FRONT), (SIDE, TOP, FRONT), (-SIDE, TOP, FRONT), (0, 0, 1))
rest.make()
WALLSETS = {'back': [], 'left': [], 'right': [], 'roof': []}


def wall_parts(key, along, face, n):
    """`along`: from, to; face: a function (u, y, out) -> corner."""
    felts = [Shape(f'{key} felt {k}', M[m]) for k, m in enumerate(('felt', 'felt2'))]
    slats, pads, posts = Shape(key + ' slats', M['slat']), Shape(key + ' pads', M['pad']), Shape(key + ' posts', M['steel'])

    def block(s, u0, u1, y0, y1, out0, out1):
        p = [face(u0, y0, out0), face(u1, y1, out1)]
        lo, hi = np.minimum(*p), np.maximum(*p)
        s.box(lo, hi)

    u, k = along[0], 0
    rng = np.random.default_rng(len(key))
    while u < along[1] - 0.01:
        w = min(1.2, along[1] - u)
        if k % 3 == 2:  # a field of slats
            m = int(w / 0.075)
            for i in range(m):
                a = u + 0.02 + i * (w - 0.04) / m
                block(slats, a, a + 0.042, 2.12, 9.6, 0.02, 0.075)
        else:
            y = 2.1
            for h in (1.5, 2.4, 1.5, 2.1):
                block(felts[int(rng.random() < 0.4)], u + 0.015, u + w - 0.015, y + 0.015, y + h - 0.015, 0, 0.07)
                y += h
        block(pads, u + 0.008, u + w - 0.008, 0.16, 1.98, 0, 0.13)
        u += w
        k += 1
    block(posts, along[0], along[1], 2.0, 2.075, 0, 0.10)
    block(posts, along[0], along[1], 0.0, 0.12, 0, 0.05)
    out = []
    for s in (*felts, slats, pads, posts):
        if s.q:
            s.make()
            out.append(s)
            if s is pads:
                rounded(s.o, 0.05, 4)
            elif s in felts:
                rounded(s.o, 0.012, 2)
    WALLSETS[key] += out


wall_parts('back', (-10, 10), lambda u, y, o: np.array([u, y, BACK - o]), (0, 0, -1))
wall_parts('left', (FRONT, BACK), lambda u, y, o: np.array([-SIDE + o, y, u]), (1, 0, 0))
wall_parts('right', (FRONT, BACK), lambda u, y, o: np.array([SIDE - o, y, u]), (-1, 0, 0))
WALLSETS['back'].append(back)
for key, x in (('left', -SIDE), ('right', SIDE)):
    s = Shape(key + ' plane', M['dark'])
    s.quad((x, 0, FRONT), (x, 0, BACK), (x, TOP, BACK), (x, TOP, FRONT), (-np.sign(x), 0, 0))
    WALLSETS[key].append(s.make())

# Light strips: orange on the left, cyan on the right, in steel channels.
STRIPS = {'orange': [], 'cyan': []}
for i, x in enumerate((-9.2, -8.4, -7.6)):
    STRIPS['orange'].append(((x - 0.035, 0.3, BACK - 0.17), (x + 0.035, 7.3 + i * 0.7, BACK - 0.13)))
for i, x in enumerate((7.6, 8.4, 9.2)):
    STRIPS['cyan'].append(((x - 0.035, 0.3, BACK - 0.17), (x + 0.035, 8.7 - i * 0.7, BACK - 0.13)))
for z in (1, 4.5, 8):
    STRIPS['orange'].append(((-SIDE + 0.13, 2.2, z - 0.035), (-SIDE + 0.17, 8.3, z + 0.035)))
    STRIPS['cyan'].append(((SIDE - 0.17, 2.2, z - 0.035), (SIDE - 0.13, 8.3, z + 0.035)))
strips = {}
for k, v in STRIPS.items():
    s = Shape('strip ' + k, M[k], seen=False)
    for lo, hi in v:
        s.box(lo, hi)
    strips[k] = s.make()

# Roof: sheet metal, trusses and light panels.
roof = Shape('roof', M['roof'])
n = 80
for i in range(n):
    z0, z1 = FRONT + (BACK - FRONT) * i / n, FRONT + (BACK - FRONT) * (i + 1) / n
    y0, y1 = (TOP, TOP + 0.07) if i % 2 else (TOP + 0.07, TOP)
    roof.quad((-SIDE, y0, z0), (SIDE, y0, z0), (SIDE, y1, z1), (-SIDE, y1, z1), (0, -1, 0))
WALLSETS['roof'].append(roof.make())
truss = Shape('truss', M['steel'])
for z in (-5.0, -1.0 + 2, 5.0, 9.0):
    for dz in (-0.18, 0.18):
        truss.tube((-SIDE, 9.2, z + dz), (SIDE, 9.2, z + dz), 0.045)
        truss.tube((-SIDE, 10.1, z + dz), (SIDE, 10.1, z + dz), 0.045)
        for i in range(20):
            a, b = -SIDE + i, -SIDE + i + 1
            truss.tube((a, 9.2 if i % 2 else 10.1, z + dz), (b, 10.1 if i % 2 else 9.2, z + dz), 0.025, 5)
WALLSETS['roof'].append(truss.make())
lamps = Shape('lamps', M['lamp'])
cases = Shape('lamp cases', M['steel'])
for z in (-5, -1, 3, 7):
    for x in (-6.6, -2.2, 2.2, 6.6):
        lamps.quad((x - 1.5, 9.12, z - 0.3), (x + 1.5, 9.12, z - 0.3), (x + 1.5, 9.12, z + 0.3), (x - 1.5, 9.12, z + 0.3), (0, -1, 0))
        cases.box((x - 1.55, 9.13, z - 0.35), (x + 1.55, 9.2, z + 0.35))
WALLSETS['roof'] += [lamps.make(), cases.make()]
rounded(cases.o, 0.01, 2)

# The rebound wall: 24 matt panels in a steel frame, thin light in the seams.
panels = [Shape(f'panel {k}', M[m]) for k, m in enumerate(('panel', 'panel2'))]
led = Shape('led', M['led'])
cw, ch = WALL_W / 6, WALL_H / 4
rng = np.random.default_rng(4)
for i in range(6):
    for j in range(4):
        x, y = -WALL_W / 2 + i * cw, WALL_Y + j * ch
        panels[int(rng.random() < 0.5)].box((x + 0.02, y + 0.02, WALL_Z + 0.0), (x + cw - 0.02, y + ch - 0.02, WALL_Z + 0.1), 'f')
led.quad((-WALL_W / 2, WALL_Y, WALL_Z + 0.03), (WALL_W / 2, WALL_Y, WALL_Z + 0.03), (WALL_W / 2, WALL_Y + WALL_H, WALL_Z + 0.03), (-WALL_W / 2, WALL_Y + WALL_H, WALL_Z + 0.03), (0, 0, -1))
shut = Shape('shut', M['dark'])
shut.quad((-WALL_W / 2, 0, WALL_Z + 0.12), (WALL_W / 2, 0, WALL_Z + 0.12), (WALL_W / 2, WALL_Y + WALL_H, WALL_Z + 0.12), (-WALL_W / 2, WALL_Y + WALL_H, WALL_Z + 0.12), (0, 0, 1))
shut.make()
WALLSETS['wall'] = [s.make() for s in (*panels, led)]
for s in panels:
    rounded(s.o, 0.012, 3)
frame = Shape('frame', M['yellow'], grid=0.25)
hw = WALL_W / 2
F0, F1 = WALL_Z - 0.06, WALL_Z + 0.16
frame.box((-hw - 0.25, WALL_Y + WALL_H, F0), (hw + 0.25, WALL_Y + WALL_H + 0.25, F1), 'f')
frame.box((-hw - 0.25, 0.0, F0), (-hw, WALL_Y + WALL_H, F1), 'fbt')
frame.box((hw, 0.0, F0), (hw + 0.25, WALL_Y + WALL_H, F1), 'fbt')
frame.make()
kick = Shape('kick', M['pad'], grid=0.25)
kick.box((-hw, 0.0, F0 + 0.02), (hw, WALL_Y - 0.03, F1), 'fblr')
kick.make()
carcass = Shape('carcass', M['steel'], grid=0.4)
carcass.box((-hw - 0.2, 0, F1), (hw + 0.2, WALL_Y + WALL_H + 0.2, BACK - 0.12), 'fnb')
carcass.make()
posts = Shape('sign posts', M['steel'], grid=0.4)
for x in (-1.9, 1.9):
    posts.box((x - 0.04, WALL_Y + WALL_H + 0.25, WALL_Z), (x + 0.04, WALL_Y + WALL_H + 0.4, WALL_Z + 0.08), 'tb')
posts.make()
sgn = Shape('sign face', M['sign'])
SY = WALL_Y + WALL_H + 0.78
sgn.quad((-2.3, SY - 0.43, WALL_Z - 0.05), (2.3, SY - 0.43, WALL_Z - 0.05), (2.3, SY + 0.43, WALL_Z - 0.05), (-2.3, SY + 0.43, WALL_Z - 0.05), (0, 0, -1))
sgn.make()
case = Shape('sign case', M['steel'], grid=0.4)
case.box((-2.36, SY - 0.49, WALL_Z - 0.04), (2.36, SY + 0.49, WALL_Z + 0.14), 'fn')
case.make()

# Banners: cloth on a rod, with folds.
BAN = {}
for s, k in ((-1, 'bannerL'), (1, 'bannerR')):
    b = Shape(k, M[k])
    x0, z0, turn = s * 5.75, WALL_Z - 0.4, s * 0.12
    nu, nv = 24, 60
    def at(u, v):
        fold = (0.075 * math.sin(u * 11 + 1.3 * math.sin(v * 3)) + 0.03 * math.sin(u * 23 + v * 2.2)) * (0.45 + 0.55 * (1 - v))
        px = (u - 0.5) * 1.05
        return (x0 + px * math.cos(turn) , 0.3 + 5.6 * v, z0 - px * math.sin(turn) + fold)
    for i in range(nu):
        for j in range(nv):
            u0, u1, v0, v1 = i / nu, (i + 1) / nu, j / nv, (j + 1) / nv
            b.quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), (0, 0, -1), ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
    b.make()
    m = b.o.modifiers.new('weld', 'WELD')
    m.merge_threshold = 1e-4
    for f in b.o.data.polygons:
        f.use_smooth = True
    BAN[k] = b
rods = Shape('rods', M['steel'], grid=0.3)
for s in (-1, 1):
    rods.tube((s * 5.75 - 0.62, 5.93, WALL_Z - 0.4 + s * 0.07), (s * 5.75 + 0.62, 5.93, WALL_Z - 0.4 - s * 0.07), 0.03)
    rods.tube((s * 5.75, 5.93, WALL_Z - 0.38), (s * 5.75, 5.93, BACK - 0.05), 0.025)
rods.make()

# Stands: three steps a side, benches with backs, a rail and a board in front.
SOLIDS = [frame, kick, carcass, posts, case, rods]
BOARDS = {}
for s, seat in ((-1, 'seatL'), (1, 'seatR')):
    st = Shape(f'steps {s}', M['step'], grid=0.42)
    be = Shape(f'bench {s}', M[seat], grid=0.42)
    no = Shape(f'nose {s}', M['nose'], grid=0.42)
    ra = Shape(f'rail {s}', M['steel'], grid=0.42)
    for r in range(3):
        x0, x1 = s * (6.225 + r * 0.95), s * (7.175 + r * 0.95)
        y = 0.5 * (r + 1)
        lo, hi = min(x0, x1), max(x0, x1)
        y0 = 0.5 * r
        # tread, riser towards the court, both ends
        st.quad((lo, y, 0), (hi, y, 0), (hi, y, 8.4), (lo, y, 8.4), (0, 1, 0))
        if r:
            st.quad((x0, y0, 0), (x0, y0, 8.4), (x0, y, 8.4), (x0, y, 0), (-s, 0, 0))
        for z, nz in ((0, -1), (8.4, 1)):
            st.quad((lo, 0, z), (hi, 0, z), (hi, y, z), (lo, y, z), (0, 0, nz))
        no.box((min(x0, x0 - s * 0.012), y - 0.05, 0), (max(x0 - s * 0.012, x0 + s * 0.05), y + 0.006, 8.4), 'b')
        # bench at the back of the step, in moulded lengths
        k = 0
        z = 0.15
        while z < 8.2:
            z1 = min(z + 0.9, 8.3)
            a, b = sorted((s * (6.225 + r * 0.95 + 0.52), s * (6.225 + r * 0.95 + 0.9)))
            be.box((a, y + 0.38, z), (b, y + 0.43, z1))
            c, d = sorted((s * (6.225 + r * 0.95 + 0.88), s * (6.225 + r * 0.95 + 0.93)))
            be.box((c, y + 0.43, z), (d, y + 0.78, z1))
            ra.box((s * (6.225 + r * 0.95 + 0.7) - 0.03, y, (z + z1) / 2 - 0.03), (s * (6.225 + r * 0.95 + 0.7) + 0.03, y + 0.38, (z + z1) / 2 + 0.03), 'tb')
            z += 0.95
    x = s * 6.16
    for z in np.arange(0.06, 8.5, 1.38):
        ra.tube((x, 0, z), (x, 0.86, z), 0.02, 5)
    ra.tube((x, 0.86, 0.0), (x, 0.86, 8.4), 0.024)
    b = Shape(f'board {s}', M['board'])
    xb = s * 6.2
    c = [(xb, 0.02, 8.4), (xb, 0.02, 0), (xb, 0.48, 0), (xb, 0.48, 8.4)] if s > 0 else [(xb, 0.02, 0), (xb, 0.02, 8.4), (xb, 0.48, 8.4), (xb, 0.48, 0)]
    b.quad(*c, (-s, 0, 0))
    BOARDS[s] = b.make()
    SOLIDS += [q.make() for q in (st, be, no, ra)]

# A little light from everywhere, as in a big bright room.
W.use_nodes = True
W.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.025, 0.04, 1)

# Lamps that wash the walls; they stand out of sight.
def washer(at, to, size, power, colour):
    from mathutils import Vector

    d = bpy.data.lights.new('washer', 'AREA')
    d.shape = 'RECTANGLE'
    d.size, d.size_y = size
    d.energy = power
    d.color = colour
    o = bpy.data.objects.new('washer', d)
    SC.collection.objects.link(o)
    o.location = (at[0], at[2], at[1])
    o.rotation_euler = Vector((to[0] - at[0], to[2] - at[2], to[1] - at[1])).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = o.visible_glossy = False


for s in (-1, 1):
    washer((s * 7.4, 9.0, 3.5), (s * 10, 4.0, 3.5), (13, 0.5), 420, (1, 0.93, 0.84))
washer((0, 9.0, 7.6), (0, 3.6, 10.6), (15, 0.5), 400, (1, 0.93, 0.84))

ALL = [o for o in SC.objects]


# --- pictures from straight ahead ------------------------------------------------------------------
def read_exr(path):
    im = bpy.data.images.load(str(path), check_existing=False)
    im.colorspace_settings.name = 'Non-Color'
    a = np.zeros(im.size[0] * im.size[1] * im.channels, np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], im.channels)[::-1, :, :3]
    bpy.data.images.remove(im)
    return a


def look(name, seen, middle, right, up, w, h, px, samples):
    """Straight picture of a w x h metre part; only `seen` shows, everything lights."""
    if ONLY and 'looks' not in ONLY and name not in ONLY:
        return
    from mathutils import Matrix, Vector

    keep = {o: o.visible_camera for o in ALL}
    names = {s.o for s in seen}
    for o in ALL:
        o.visible_camera = o in names
    b = lambda v: Vector((v[0], v[2], v[1]))
    r, u = b(right), b(up)
    back_ = r.cross(u)
    cd = bpy.data.cameras.new(name)
    cd.type = 'ORTHO'
    cd.ortho_scale = max(w, h)
    cd.clip_start = 0.01
    cam = bpy.data.objects.new(name, cd)
    SC.collection.objects.link(cam)
    cam.matrix_world = Matrix.Translation(b(middle) + back_ * 2.0) @ Matrix((r, u, back_)).transposed().to_4x4()
    SC.camera = cam
    SC.render.resolution_x, SC.render.resolution_y = px, round(px * h / w)
    SC.render.resolution_percentage = 100
    SC.cycles.samples = max(8, int(samples * Q))
    SC.render.filepath = str(RAW / (name + '.exr'))
    bpy.ops.render.render(write_still=True)
    np.save(RAW / (name + '.npy'), read_exr(SC.render.filepath))
    for o, v in keep.items():
        o.visible_camera = v
    print('look', name, flush=True)


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
SEE = {  # part, middle, right, up, width, height, width in the atlas
    'wall': (WALLSETS['wall'], (0, WALL_Y + WALL_H / 2, WALL_Z), X, Y, WALL_W, WALL_H, 1248, 200),
    'back': (WALLSETS['back'], (0, 4.75, BACK), X, Y, 20, 9.5, 1248, 160),
    'left': (WALLSETS['left'], (-SIDE, 4.75, 3.6), Z, Y, 14, 9.5, 768, 160),
    'right': (WALLSETS['right'], (SIDE, 4.75, 3.6), (0, 0, -1), Y, 14, 9.5, 768, 160),
    'roof': (WALLSETS['roof'], (0, 9.0, 2.6), X, (0, 0, -1), 20, 16, 512, 96),
    'bannerL': ([BAN['bannerL']], (-5.75, 3.1, WALL_Z - 0.4), X, Y, 1.1, 5.64, 200, 160),
    'bannerR': ([BAN['bannerR']], (5.75, 3.1, WALL_Z - 0.4), X, Y, 1.1, 5.64, 200, 160),
    'sign': ([sgn], (0, SY, WALL_Z - 0.05), X, Y, 4.6, 0.86, 640, 64),
    'boardL': ([BOARDS[-1]], (-6.2, 0.25, 4.2), Z, Y, 8.4, 0.46, 900, 64),
    'boardR': ([BOARDS[1]], (6.2, 0.25, 4.2), (0, 0, -1), Y, 8.4, 0.46, 900, 64),
}
for k, v in SEE.items():
    look(k, *v)


def pick(o):
    for q in SC.objects:
        q.select_set(q is o)
    bpy.context.view_layer.objects.active = o


def smooth_bake(im, a, path):
    """Takes the grain out of a baked picture: shows it to a camera, one dot to one, and lets the
    denoiser clean what the camera sees."""
    h, w = im.size[1], im.size[0]
    a = a.reshape(h, w, 4)
    np.save(str(path) + ' raw.npy', a[::-1, :, :3])
    sc = bpy.data.scenes.new('clean')
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 1
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.denoising_input_passes = 'RGB'
    sc.cycles.pixel_filter_type = 'BOX'
    sc.cycles.filter_width = 0.01
    sc.render.threads_mode, sc.render.threads = 'FIXED', 3
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.view_settings.view_transform = SC.view_settings.view_transform
    m = bpy.data.materials.new('clean')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    i, e, o = (t.nodes.new('ShaderNode' + k) for k in ('TexImage', 'Emission', 'OutputMaterial'))
    i.image, i.interpolation = im, 'Closest'
    t.links.new(i.outputs[0], e.inputs[0])
    t.links.new(e.outputs[0], o.inputs[0])
    me = bpy.data.meshes.new('clean')
    x, y = 0.5, 0.5 * h / w
    me.from_pydata([(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)], [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    me.materials.append(m)
    sc.collection.objects.link(bpy.data.objects.new('clean', me))
    cd = bpy.data.cameras.new('clean')
    cd.type, cd.ortho_scale = 'ORTHO', max(1.0, h / w)
    cam = bpy.data.objects.new('clean', cd)
    cam.location = (0, 0, 1)
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = str(path) + '.exr'
    bpy.ops.render.render(write_still=True, scene=sc.name)
    np.save(str(path) + '.npy', read_exr(sc.render.filepath))


# --- the floor -------------------------------------------------------------------------------------
FW = 1024
FH = round(FW * (FLOOR[3] - FLOOR[2]) / (FLOOR[1] - FLOOR[0]))
if not ONLY or 'floor' in ONLY:
    cd = bpy.data.cameras.new('eye')
    cam = bpy.data.objects.new('eye', cd)
    SC.collection.objects.link(cam)
    cam.location = (EYE[0], EYE[2], EYE[1])
    SC.camera = cam
    bpy.context.view_layer.update()
    pick(fl.o)
    SC.render.bake.view_from = 'ACTIVE_CAMERA'
    SC.render.bake.margin = 0
    for kind, passes, samples in (('DIFFUSE', {'DIRECT', 'INDIRECT'}, 300), ('GLOSSY', {'DIRECT', 'INDIRECT', 'COLOR'}, 500)):
        im = bpy.data.images.new('bake ' + kind, FW, FH, float_buffer=True)
        im.colorspace_settings.name = 'Non-Color'
        for m in (floor_m, court_m):
            t = m.node_tree
            nd = t.nodes.new('ShaderNodeTexImage')
            nd.image = im
            uvn = t.nodes.new('ShaderNodeUVMap')
            uvn.uv_map = 'uv'
            t.links.new(uvn.outputs[0], nd.inputs[0])
            t.nodes.active = nd
        SC.cycles.samples = max(16, int(samples * Q))
        SC.cycles.use_denoising = False
        bpy.ops.object.bake(type=kind, pass_filter=passes, use_clear=True)
        a = np.zeros(FW * FH * 4, np.float32)
        im.pixels.foreach_get(a)
        smooth_bake(im, a, RAW / f'floor {kind}')
        print('floor', kind, flush=True)

# --- corner colours of the solid parts --------------------------------------------------------------
if not ONLY or 'solids' in ONLY:
    SC.render.bake.view_from = 'ABOVE_SURFACE'
    SC.render.bake.target = 'VERTEX_COLORS'
    SC.cycles.samples = max(32, int(700 * Q))
    SC.cycles.use_denoising = False
    out = {}
    for s in SOLIDS:
        me = s.o.data
        c = me.color_attributes.new('light', 'FLOAT_COLOR', 'CORNER')
        me.color_attributes.active_color = c
        pick(s.o)
        bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'GLOSSY', 'EMIT'}, use_clear=True)
        a = np.zeros(len(c.data) * 4, np.float32)
        c.data.foreach_get('color', a)
        out[s.name] = a.reshape(-1, 4, 4)[..., :3]
        print('solid', s.name, len(me.polygons), flush=True)
    np.savez(RAW / 'solids.npz', **out)

# --- what the game loads --------------------------------------------------------------------------
import pickle
pickle.dump(
    dict(
        solids={s.name: (np.array(s.q), None) for s in SOLIDS},
        strips={k: np.array(s.q) for k, s in strips.items()},
        lamps=np.array(lamps.q),
    ),
    open(RAW / 'shapes.pkl', 'wb'),
)
np.savez(RAW / 'paints.npz', wood=wood_c, paint=paint_c)
