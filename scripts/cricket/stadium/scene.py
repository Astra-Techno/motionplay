"""The stadium at night, ray traced with Blender's Cycles from the place where the game's camera stands.
Writes raw light (OpenEXR) to a work folder; picture.py makes the game's pictures of it.
Run: MAKEHUMAN=path/to/ara3d-data/package python scripts/cricket/stadium/scene.py WORK [width] [samples] [what...]
`what`: ground, sit-a, sit-b, up-a, up-b (all by default). `THREADS` limits the processor's cores.
Needs `pip install bpy==5.3.1 pillow` and the free MakeHuman data (see scripts/skybound/person/build.py)."""

import math
import os
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from layout import (  # noqa: E402
    BAND, BEHIND, BOARD_TOP, BOARDS, EYE, HALF_ANGLE, LAMP_HEIGHT, LOWER, MASTS, ROOF, ROPE, SCALE, SEAT, STEP, UPPER,
    blender, round_,
)
from patterns import board, clay, lounge  # noqa: E402

FROM, TO = -0.36, math.pi + 0.36
rng = np.random.default_rng(12)


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.world = bpy.data.worlds.new('Night')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.012, 0.02, 0.045, 1)
    return s


def material(name, colour=(0.5, 0.5, 0.5), rough=0.7, glow=None, power=1.0, seat_colour=None, picture=None, shine=0.3):
    """`seat_colour`: 'shirt', 'trousers', 'skin' or 'hair' take each person's own colour from the object."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = shine
    if glow is not None:
        b.inputs['Emission Color'].default_value = (*glow, 1)
        b.inputs['Emission Strength'].default_value = power
    if picture is not None:
        n = t.nodes.new('ShaderNodeTexImage')
        n.image = picture
        for i in ('Base Color', 'Emission Color')[(glow is not None) :]:
            t.links.new(n.outputs['Color'], b.inputs[i])
    if seat_colour:
        o = t.nodes.new('ShaderNodeObjectInfo')
        if seat_colour == 'shirt':
            t.links.new(o.outputs['Color'], b.inputs['Base Color'])
        else:
            r = t.nodes.new('ShaderNodeValToRGB')
            r.color_ramp.interpolation = 'CONSTANT' if seat_colour != 'skin' else 'LINEAR'
            stops = {
                'trousers': ['#14161f', '#1d2a4a', '#2b3a5c', '#4a4438', '#6d6350', '#1a1a1c', '#33456e', '#8a8478'],
                'skin': ['#5a3520', '#7d4c2d', '#96603a', '#b07848', '#8a5533', '#c08a5a'],
                'hair': ['#0b0908', '#0b0908', '#120e0b', '#0a0a0c', '#1c1512', '#4a4744'],
            }[seat_colour]
            e = r.color_ramp.elements
            for i, h in enumerate(stops):
                x = e[i] if i < 2 else e.new(i / len(stops))
                x.position = i / len(stops)
                x.color = (*linear(h), 1)
            t.links.new(o.outputs['Alpha'], r.inputs['Fac'])
            t.links.new(r.outputs['Color'], b.inputs['Base Color'])
    return m


def linear(h):
    c = np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4))


class Shape:
    """Quads gathered into one mesh, in the game's axes."""

    def __init__(self):
        self.p, self.f, self.uv, self.n = [], [], [], 0

    def quads(self, a, b, c, d, uv=None):
        a, b, c, d = np.broadcast_arrays(*(np.atleast_2d(q) for q in (a, b, c, d)))
        k = len(a)
        self.p.append(np.stack([a, b, c, d], 1).reshape(-1, 3))
        self.f.append(np.arange(k * 4).reshape(-1, 4) + self.n)
        self.uv.append(np.zeros((k * 4, 2)) if uv is None else np.asarray(uv, float).reshape(-1, 2))
        self.n += k * 4
        return self

    def ring(self, a, near, far, uv=None):
        """From one (off, height) to another, all the way along the angles `a`."""
        return self.quads(round_(a[:-1], *near), round_(a[1:], *near), round_(a[1:], *far), round_(a[:-1], *far), uv)

    def add(self, name, m):
        p = blender(np.concatenate(self.p))
        me = bpy.data.meshes.new(name)
        me.from_pydata(p.tolist(), [], np.concatenate(self.f).tolist())
        me.uv_layers.new().data.foreach_set('uv', np.concatenate(self.uv).ravel())
        me.materials.append(m)
        me.update()
        return link(name, me)


def link(name, data):
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    return o


def rods(a, b, thick):
    """Round-looking thin rods (three-sided), one object's worth."""
    s = Shape()
    a, b = np.atleast_2d(a).astype(float), np.atleast_2d(b).astype(float)
    d = b - a
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    up = np.where(np.abs(d[:, 1:2]) < 0.9, [[0, 1.0, 0]], [[1.0, 0, 0]])
    s1 = np.cross(d, up)
    s1 /= np.linalg.norm(s1, axis=1, keepdims=True)
    s2 = np.cross(s1, d)
    c = [thick / 2 * (math.cos(t) * s1 + math.sin(t) * s2) for t in (0, 2.094, 4.189)]
    for i in range(3):
        j = (i + 1) % 3
        s.quads(a + c[i], b + c[i], b + c[j], a + c[j])
    return s


def steps_along(off, step):
    """Angles that are `step` apart on the ground, `off` outside the rope."""
    a = np.linspace(FROM, TO, 6000)
    p = round_(a, off, 0)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    n = int(s[-1] / step)
    return np.interp((np.arange(n) + 0.5) * step, s, a)


# --- the stands -----------------------------------------------------------------------------------
AISLE = 11.0  # from one stair to the next


def rows(deck):
    off0, y0, off1, y1 = deck
    n = int((off1 - off0) / STEP)
    return [(off0 + i * STEP, y0 + (y1 - y0) * i / n) for i in range(n + 1)]


def aisle(a, off):
    """How far (units along the row) a place is from the nearest stair."""
    k = np.interp(a, *AISLE_AT)
    return np.abs(k - np.round(k)) * AISLE * (1 + off / 50)


a_ = np.linspace(FROM, TO, 4000)
s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(round_(a_, 0, 0), axis=0), axis=1))])
AISLE_AT = (a_, (s_ - np.interp(math.pi / 2, a_, s_)) / AISLE + 0.5)


def stands():
    concrete = material('Concrete', (0.23, 0.235, 0.25), 0.85)
    dark = material('Dark steel', (0.035, 0.045, 0.07), 0.5)
    steel = material('Steel', (0.45, 0.48, 0.52), 0.35)
    a = np.linspace(FROM, TO, 260)
    deck = Shape()
    for d in (LOWER, UPPER):
        r = rows(d)
        for i, (off, y) in enumerate(r):
            deck.ring(a, (off, y), (off + STEP, y))
            if i + 1 < len(r):
                deck.ring(a, (off + STEP, y), (off + STEP, r[i + 1][1]))
    # Front walls, the wall behind the lower deck and the slab that carries the upper one.
    deck.ring(a, (LOWER[0], 0), (LOWER[0], LOWER[1]))
    deck.ring(a, (UPPER[0] - 0.4, UPPER[1] - 0.95), (UPPER[0] + 4, UPPER[1] - 0.95))
    deck.add('Decks', concrete)
    # Yellow edges of the stairs and small lights in them.
    stairs, edges = Shape(), Shape()
    k = np.arange(math.ceil(AISLE_AT[1][0]), AISLE_AT[1][-1])
    at = np.interp(k, AISLE_AT[1], AISLE_AT[0])
    for d in (LOWER, UPPER):
        r = rows(d)
        for (off, y), (_, y1) in zip(r, r[1:]):
            w = 0.5 / (50 + off)
            for h in (0, (y1 - y) / 2):
                o = off + (STEP / 2 if h else 0)
                stairs.quads(round_(at - w, o, y + h), round_(at + w, o, y + h), round_(at + w, o + STEP / 2, y + h), round_(at - w, o + STEP / 2, y + h))
                edges.quads(round_(at - w, o, y + h + 0.012), round_(at + w, o, y + h + 0.012), round_(at + w, o + 0.07, y + h + 0.012), round_(at - w, o + 0.07, y + h + 0.012))
    stairs.add('Stairs', material('Stair concrete', (0.36, 0.36, 0.37), 0.8))
    edges.add('Stair edges', material('Stair paint', (0.7, 0.5, 0.05), 0.6))
    # Ways out: dark doorways with warm light behind them, under every third stair of the lower deck.
    door, inside = Shape(), Shape()
    r = rows(LOWER)
    off, y = r[6]
    for c in at[::3]:
        w = 1.1 / (50 + off)
        door.quads(round_(c - w * 1.25, off - 0.1, y - 0.1), round_(c + w * 1.25, off - 0.1, y - 0.1), round_(c + w * 1.25, off - 0.1, y + 2.0), round_(c - w * 1.25, off - 0.1, y + 2.0))
        door.quads(round_(c - w * 1.25, off - 0.1, y + 2.0), round_(c + w * 1.25, off - 0.1, y + 2.0), round_(c + w * 1.25, off + 2.4, y + 2.05), round_(c - w * 1.25, off + 2.4, y + 2.05))
        inside.quads(round_(c - w, off - 0.13, y), round_(c + w, off - 0.13, y), round_(c + w, off - 0.13, y + 1.75), round_(c - w, off - 0.13, y + 1.75))
    door.add('Doors', material('Door wall', (0.3, 0.31, 0.33), 0.8))
    inside.add('Doorways', material('Doorway', (0.02, 0.02, 0.025), 0.9, (1.0, 0.72, 0.4), 0.1))
    # The boxes between the decks: glass with warm rooms behind it.
    back = LOWER[2] + STEP + 0.05
    b = steps_along(back, 2.4)
    w = 1.05 / (50 + back)
    wall = Shape().ring(a, (back + 0.1, LOWER[3] - 0.3), (back + 0.1, UPPER[1] - 0.9))
    wall.add('Box wall', dark)
    g = Shape()
    k = rng.integers(0, 3, len(b))[:, None, None] / 3
    uv = np.array([[1 / 3, 0], [0, 0], [0, 1], [1 / 3, 1]])[None] + k * [1, 0]
    foot, head = LOWER[3] + 0.2, UPPER[1] - 1.0
    g.quads(round_(b - w, back, foot), round_(b + w, back, foot), round_(b + w, back, head), round_(b - w, back, head), uv)
    g.add('Rooms', material('Rooms', (0.02, 0.02, 0.02), 0.2, (1, 1, 1), 1.5, picture=bpy.data.images.load(str(lounge(Path(bpy.app.tempdir) / 'lounge.png')))))
    # The front of the upper deck: a ribbon of light.
    f = UPPER[0] - 0.4
    face = Shape().ring(a, (f, UPPER[1] - 0.95), (f, UPPER[1] + 0.1)).add('Front', dark)
    face.data.materials[0] = material('Front steel', (0.06, 0.08, 0.13), 0.4)
    Shape().ring(a, (f - 0.03, UPPER[1] - 0.6), (f - 0.03, UPPER[1] - 0.25)).add('Ribbon', material('Ribbon', (0, 0, 0), 0.5, (0.01, 0.36, 0.42), 1.6))
    # Rails.
    fine = steps_along(LOWER[0], 1.6)
    for off, y in ((LOWER[0] - 0.05, LOWER[1]), (f + 0.05, UPPER[1] + 0.1)):
        for h in (0.42, 0.62, 0.8):
            rods(round_(fine[:-1], off, y + h), round_(fine[1:], off, y + h), 0.045).add('Rail', steel)
        rods(round_(fine, off, y), round_(fine, off, y + 0.8), 0.06).add('Posts', steel)
    # The roof over the upper deck: white cloth in bays between steel beams.
    (o0, y0), (o1, y1) = ROOF
    beams = steps_along(o0, 7.2)
    roof, trim = Shape(), Shape()
    n, m = 8, 6
    for c0, c1 in zip(beams, beams[1:]):
        for i in range(n):
            for j in range(m):
                def spot(u, v):
                    lift = 0.6 * math.sin(math.pi * u) * (0.35 + 0.65 * v)
                    sag = -0.35 * math.sin(math.pi * v)
                    return round_(c0 + (c1 - c0) * u, o0 + (o1 - o0) * v, y0 + (y1 - y0) * v + lift + sag)
                roof.quads(spot(i / n, j / m), spot((i + 1) / n, j / m), spot((i + 1) / n, (j + 1) / m), spot(i / n, (j + 1) / m))
            trim.quads(spot(i / n, 1) , spot((i + 1) / n, 1), spot((i + 1) / n, 1) + [0, 0.16, 0], spot(i / n, 1) + [0, 0.16, 0])
    cloth = material('Roof cloth', (0.72, 0.75, 0.8), 0.6)
    roof.add('Roof', cloth)
    trim.add('Roof light', material('Roof light', (0, 0, 0), 0.5, (1.0, 0.8, 0.45), 3.0))
    house = material('Column', (0.12, 0.13, 0.15), 0.5)
    tip, foot = round_(beams, o1, y1), round_(beams, o0, y0)
    rods(foot, tip, 0.22).add('Beams', steel)
    rods(round_(beams, o0, UPPER[3] - 6), round_(beams, o0, y0 + 1.5), 0.26).add('Columns', house)
    rods(round_(beams, o0, y0 + 1.5), (tip + foot) / 2 + [0, 0.1, 0], 0.09).add('Stays', steel)
    rods(round_(beams, o0, y0 + 1.5), tip + [0, 0.05, 0], 0.09).add('Stays 2', steel)
    Shape().ring(a, (o0 + 0.3, UPPER[3] - 0.6), (o0 + 0.3, UPPER[3] + 0.65)).add('Back wall', dark)


SHIRTS = [
    ('#22407f', 9), ('#3a62a8', 6), ('#16264d', 6), ('#6f93bd', 3), ('#d6d3ca', 9), ('#d9ac28', 6), ('#c9742a', 4), ('#a03034', 5),
    ('#5f2233', 4), ('#24573f', 4), ('#3b7f68', 2), ('#1c1c22', 9), ('#77777a', 5), ('#b0607c', 3), ('#5d3f77', 2), ('#a89070', 4), ('#5c9a98', 2),
]


def crowd(which):
    """Somebody on nearly every seat; `which` of their four pictures shows. Returns a changer."""
    from people import crowd_meshes

    mats = [
        material('Shirts', rough=0.85, seat_colour='shirt'),
        material('Trousers', rough=0.85, seat_colour='trousers'),
        material('Shoes', (0.08, 0.08, 0.08), 0.6),
        material('Skin', rough=0.55, seat_colour='skin'),
        material('Hair', rough=0.45, seat_colour='hair'),
    ]
    four = crowd_meshes(mats)
    seat = Shape()
    seat.quads([[-0.19, 0.3, 0]], [[0.19, 0.3, 0]], [[0.19, 0.31, 0.33]], [[-0.19, 0.31, 0.33]])
    seat.quads([[-0.19, 0.31, 0.33]], [[0.19, 0.31, 0.33]], [[0.18, 0.62, 0.4]], [[-0.18, 0.62, 0.4]])
    chair = seat.add('Seat', material('Seats', (0.02, 0.09, 0.3), 0.4))
    colours, share = zip(*SHIRTS)
    share = np.array(share, float) / sum(share)
    flags = [material(f'Flag {i}', linear(h), 0.8) for i, h in enumerate(('#128a6d', '#c98f14', '#b9b7b0', '#234a9c', '#b8461f'))]
    n, m = 9, 6
    u, v = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, m + 1))
    cloth = []
    for t in range(6):
        w = np.stack([u * 1.15, v * 0.75 - 0.12 * u + 0.07 * u * np.sin(8 * u + t), 0.3 * u * np.sin(9 * u + 2.2 * v + t)], -1)
        f = Shape().quads(w[:-1, :-1].reshape(-1, 3), w[:-1, 1:].reshape(-1, 3), w[1:, 1:].reshape(-1, 3), w[1:, :-1].reshape(-1, 3))
        f.quads([[-0.03, -0.95, 0]], [[0, -0.95, 0]], [[0, 0.78, 0]], [[-0.03, 0.78, 0]])
        o = f.add(f'Cloth {t}', flags[0])
        o.hide_render = True
        cloth.append(o.data)
    fans = []
    for d in (LOWER, UPPER):
        for i, (off, y) in enumerate(rows(d)[:-1] if d is LOWER else rows(d)):
            a = steps_along(off, SEAT)
            a = a + rng.normal(0, 0.0004, len(a))
            a = a[aisle(a, off) > 0.62]
            if d is LOWER and 6 <= i <= 10:  # nobody sits on the ways out
                k = np.interp(a, *AISLE_AT)
                first = math.ceil(AISLE_AT[1][0])
                a = a[~((np.round(k - first) % 3 == 0) & (aisle(a, off) < 1.7))]
            p = blender(round_(a, off + 0.3, y))
            for j in range(len(a)):
                face = math.atan2(p[j][0] - 0, p[j][1] - 8)  # towards the pitch
                if rng.random() < 0.045:
                    o = link('seat', chair.data)
                    o.location = blender(round_(a[j], off + 0.1, y))
                    o.rotation_euler = (0, 0, -face)
                    continue
                o = link('fan', four[0][0])
                o.location = p[j]
                o.rotation_euler = (0, 0, -face + rng.normal(0, 0.1))
                k = SCALE * rng.uniform(0.92, 1.05)
                o.scale = (k, k, k)
                o.color = (*linear(colours[rng.choice(len(colours), p=share)]), rng.random())
                fans.append((o, rng.integers(len(four)), rng.random(), p[j]))
                if rng.random() < 0.0035:
                    f = link('flag', cloth[rng.integers(6)].copy())
                    f.data.materials[0] = flags[rng.integers(len(flags))]
                    k = rng.uniform(0.7, 1.15) * rng.choice([-1, 1])
                    # The same in all four pictures: a flag is larger than a seat, and would change in pieces.
                    f.location = p[j] + [0.1, 0, 1.6]
                    f.rotation_euler = (0, rng.uniform(-0.4, 0.4), -face)
                    f.scale = (k, abs(k), abs(k))
    chair.hide_render = True

    def show(which):
        w = ('sit-a', 'sit-b', 'up-a', 'up-b').index(which)
        for o, k, stay, p in fans:
            up = w >= 2 and stay > 0.07  # some never get up
            o.data = four[k][w if up else w % 2]
            o.location = p + [0, 0, 0.0 if up else 0.32]

    show(which)
    print(len(fans), 'people')
    return show


def boards():
    # Lit panels round the rope, and the cushions on it.
    length = 8.4
    a = steps_along(BOARDS, length)
    fine = 6
    s = Shape()
    p = board(Path(bpy.app.tempdir) / 'board.png')
    kinds = 4
    for i, (c0, c1) in enumerate(zip(a, a[1:])):
        g = np.linspace(c0, c1, fine + 1)
        k = i % kinds
        uv = [
            [[1 - (j + 0) / fine, (k + 0) / kinds], [1 - (j + 1) / fine, (k + 0) / kinds], [1 - (j + 1) / fine, (k + 1) / kinds], [1 - (j + 0) / fine, (k + 1) / kinds]]
            for j in range(fine)
        ]
        s.ring(g, (BOARDS, 0.12), (BOARDS, BOARD_TOP), uv)
    s.add('Boards', material('Boards', (0.01, 0.01, 0.01), 0.9, (1, 1, 1), 1.9, shine=0.05, picture=bpy.data.images.load(str(p))))
    b = np.linspace(FROM, TO, 260)
    Shape().ring(b, (BOARDS + 0.02, BOARD_TOP), (BOARDS + 0.5, BOARD_TOP)).ring(b, (BOARDS + 0.03, 0), (BOARDS + 0.03, BOARD_TOP)).add('Board frame', material('Frame', (0.03, 0.03, 0.035), 0.5))
    # Foam wedges on the rope.
    c = steps_along(0, 1.25)
    w = 0.6 / 50
    for i, hue in enumerate(('#f2f2ee', '#f2f2ee', '#0f8f73')):
        s = Shape()
        q = c[i::3]
        A, B = round_(q - w, -0.24, 0), round_(q + w, -0.24, 0)
        T, U = round_(q - w, 0.02, 0.44), round_(q + w, 0.02, 0.44)
        C, D = round_(q - w, 0.26, 0), round_(q + w, 0.26, 0)
        s.quads(A, B, U, T).quads(C, D, U, T).quads(A, T, C, C).quads(B, U, D, D)
        s.add('Foam', material(f'Foam {i}', linear(hue), 0.6))


def lamps(power=1.0):
    steel = material('Mast', (0.32, 0.35, 0.4), 0.45)
    house = material('Lamp house', (0.05, 0.055, 0.07), 0.5)
    glass = material('Lamp', (0, 0, 0), 0.4, (1.0, 0.98, 0.93), 160)
    for n, (x, z) in enumerate(MASTS + BEHIND):
        d = math.hypot(x, z - 6)
        f = np.array([-x / d, 0, -(z - 6) / d])  # towards the pitch
        r = np.array([-f[2], 0, f[0]])
        mid = np.array([x, LAMP_HEIGHT, z])
        if n < len(MASTS):
            up = np.array([0, 1.0, 0]) + 0.28 * -f
            up /= np.linalg.norm(up)
            at = lambda h, v, o=0.0: mid + r * h + up * v + f * o
            Shape().quads(at(-3.9, -2.5), at(3.9, -2.5), at(3.9, 2.5), at(-3.9, 2.5)).add('Panel', house)
            lights, rim = Shape(), Shape()
            for i in range(7):
                for j in range(4):
                    h, v = (i - 3) * 1.08, (j - 1.5) * 1.16
                    t = np.linspace(0, 2 * math.pi, 17)
                    for q, (k0, k1, o) in ((lights, (0, 0.4, 0.3)), (rim, (0.4, 0.52, 0.24))):
                        for t0, t1 in zip(t, t[1:]):
                            q.quads(*(at(h + k * math.cos(g), v + k * math.sin(g), o) for k, g in ((k0, t0), (k1, t0), (k1, t1), (k0, t1))))
            lights.add('Lamps', glass)
            rim.add('Lamp rims', steel)
            legs = [(-1, 0), (1, 0), (0, 1.2)]
            foot = [np.array([x, 0, z]) + r * a * 1.5 - f * b * 1.6 for a, b in legs]
            top = [at(a * 0.8, -1.8, -0.2 - b * 0.7) for a, b in legs]
            for i in range(3):
                rods([foot[i]], [top[i]], 0.3).add('Leg', steel)
                k = np.linspace(0, 1, 15)[:, None]
                p, q = foot[i] * (1 - k) + top[i] * k, foot[(i + 1) % 3] * (1 - k) + top[(i + 1) % 3] * k
                rods(p[:-1], q[1:], 0.1).add('Brace', steel)
                rods(p[1:], q[1:], 0.08).add('Brace 2', steel)
        l = bpy.data.lights.new('Flood', 'AREA')
        l.shape, l.size, l.size_y = 'RECTANGLE', 7, 4.6
        l.energy = power * [60000, 60000, 46000, 46000, 78000, 78000][n]
        l.color = (1.0, 0.985, 0.95)
        l.spread = math.radians(100)
        o = link('Flood', l)
        o.location = blender(mid + f * 0.6)
        aim = blender(np.array([x * 0.12, 0, 10.0])) - np.array(o.location)
        o.rotation_euler = __import__('mathutils').Vector(aim).to_track_quat('-Z', 'Y').to_euler()
        o.visible_camera = False


# --- the ground -----------------------------------------------------------------------------------
SQUARE = 4.6  # mown squares
PITCH = (-1.85, 1.85, -3.6, 15.0)
LEANS = (0.62, 0.3, -0.3, -0.62)


def mown(x, z):
    """Which way the grass leans here."""
    band = 1 if math.floor(x / SQUARE + 0.5) % 2 else -1
    return LEANS[(0 if band > 0 else 2) + (math.floor(z / SQUARE) % 2)]


def grass(blades=True):
    """Every blade is there: small squares of turf, laid side by side. The mower leaves every second
    band leaning away and the others towards us, which is what makes them light and dark; across the
    field it has gone too, a little."""
    from mathutils import Matrix

    earth = Shape()
    e = 130
    earth.quads([[-e, -0.012, -40]], [[e, -0.012, -40]], [[e, -0.012, 100]], [[-e, -0.012, 100]])
    earth.add('Earth', material('Turf floor', (0.028, 0.06, 0.014), 0.95))
    strip = Shape()
    x0, x1, z0, z1 = PITCH
    strip.quads([[x0 - 0.5, 0.0, z0 - 0.5]], [[x1 + 0.5, 0, z0 - 0.5]], [[x1 + 0.5, 0, z1 + 0.5]], [[x0 - 0.5, 0, z1 + 0.5]], [[0, 0], [1, 0], [1, 1], [0, 1]])
    col, rough, bump = clay(Path(bpy.app.tempdir), PITCH)
    m = material('Clay', rough=0.9, picture=bpy.data.images.load(str(col)))
    t = m.node_tree
    n = t.nodes.new('ShaderNodeTexImage')
    n.image = bpy.data.images.load(str(bump))
    n.image.colorspace_settings.name = 'Non-Color'
    b = t.nodes.new('ShaderNodeBump')
    b.inputs['Distance'].default_value = 0.035
    b.inputs['Strength'].default_value = 0.9
    t.links.new(n.outputs['Color'], b.inputs['Height'])
    t.links.new(b.outputs['Normal'], t.nodes['Principled BSDF'].inputs['Normal'])
    strip.add('Clay', m)

    greens = []
    for i, (h, k) in enumerate((('#4f7430', 0.92), ('#41692c', 0.9), ('#667f3c', 0.92), ('#94895a', 0.85))):
        g = material(f'Blade {i}', rough=0.5)
        t = g.node_tree
        place, cloud, tint, ramp = (t.nodes.new('ShaderNode' + n) for n in ('NewGeometry', 'TexNoise', 'Mix', 'MapRange'))
        cloud.inputs['Scale'].default_value = 0.16
        cloud.inputs['Detail'].default_value = 5
        ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = 0.35, 0.7
        tint.data_type = 'RGBA'
        c = np.array(linear(h)) * k
        tint.inputs['A'].default_value = (*c, 1)
        tint.inputs['B'].default_value = (*(c * [1.5, 1.12, 1.15]), 1)
        t.links.new(place.outputs['Position'], cloud.inputs['Vector'])
        t.links.new(cloud.outputs[0], ramp.inputs['Value'])
        t.links.new(ramp.outputs['Result'], tint.inputs['Factor'])
        t.links.new(tint.outputs['Result'], t.nodes['Principled BSDF'].inputs['Base Color'])
        g.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.35
        g.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = 0.0
        greens.append(g)

    def turf(name, x, z, lean, size=0.62, tall=0.024):
        k = len(x)
        a = rng.uniform(0, 2 * math.pi, k)
        w = rng.uniform(0.004, 0.0075, k) * size
        h = tall * rng.uniform(0.6, 1.25, k)
        side = np.stack([np.cos(a) * w, np.zeros(k), np.sin(a) * w], 1)
        foot = np.stack([x, np.full(k, -0.012), z], 1)
        bend = np.stack([rng.normal(0, 0.35, k) * h, h * 0.9, (lean + rng.normal(0, 0.35, k)) * h], 1)
        mid, tip = foot + bend * 0.55 + [0, 0, 0], foot + bend * [1.25, 1.0, 1.25]
        p = np.stack([foot - side, foot + side, mid + side * 0.8, mid - side * 0.8, tip], 1).reshape(-1, 3)
        i = np.arange(k)[:, None] * 5
        me = bpy.data.meshes.new(name)
        quads = (i + [0, 1, 2, 3]).tolist()
        tris = (i + [3, 2, 4]).tolist()
        me.from_pydata(blender(p).tolist(), [], quads + tris)
        for g in greens:
            me.materials.append(g)
        kind = rng.choice(4, k, p=[0.46, 0.34, 0.14, 0.06])
        me.polygons.foreach_set('material_index', np.concatenate([kind, kind]))
        me.update()
        return me

    if not blades:
        return
    tile, per = SQUARE / 4, 21000
    squares = {}
    for lean in LEANS:
        for v in range(3):
            squares[lean, v] = turf(f'Turf {lean} {v}', rng.uniform(0, tile, per), rng.uniform(0, tile, per), lean)
    count = 0
    for i in range(-56, 56):
        for j in range(-7, 46):
            x, z = i * tile, j * tile
            near = x0 - 0.75 - tile < x < x1 + 0.75 and z0 - 0.75 - tile < z < z1 + 0.75
            if near or math.hypot(x, z - 8) > 62:
                continue
            o = link('turf', squares[mown(x + 0.1, z + 0.1), rng.integers(3)])
            o.location = (x, z, 0)
            count += 1
    # Along the pitch the turf thins out into the clay.
    n = int(per / tile**2 * (x1 - x0 + 1.5 + 2 * tile) * (z1 - z0 + 1.5 + 2 * tile))
    x = rng.uniform(x0 - 0.75 - tile, x1 + 0.75 + tile, n)
    z = rng.uniform(z0 - 0.75 - tile, z1 + 0.75 + tile, n)
    gx = (np.floor(x / tile) * tile, np.floor(z / tile) * tile)
    mine = (gx[0] > x0 - 0.75 - tile) & (gx[0] < x1 + 0.75) & (gx[1] > z0 - 0.75 - tile) & (gx[1] < z1 + 0.75)
    wave = 0.03 * np.sin(z * 1.7) + 0.02 * np.sin(z * 5.3 + 1) + 0.02 * np.sin(x * 7 + z * 3.1)
    out = np.maximum(np.maximum(x0 - x, x - x1), np.maximum(z0 - z, z - z1)) + wave
    keep = mine & (rng.random(n) < np.clip(0.5 + out / 0.35, 0, 1) ** 1.5) & (out > -0.2)
    q = np.array([mown(*v) for v in zip(x, z)])
    for lean in LEANS:
        k = keep & (q == lean)
        link('Edge turf', turf('Edge turf', x[k], z[k], lean))
    print(count, 'squares of turf')
    # White discs of the inner ring.
    s = Shape()
    a = -0.35 + np.arange(44) / 43 * (math.pi + 0.7)
    t = np.linspace(0, 2 * math.pi, 13)
    for t0, t1 in zip(t, t[1:]):
        c = np.stack([np.cos(a) * 21, np.full(44, 0.06), 7 + np.sin(a) * 21], 1)
        e = lambda g: c + [0.17 * math.cos(g), -0.03, 0.17 * math.sin(g)]
        s.quads(c, e(t0), e(t1), e(t1))
    s.add('Ring', material('Disc', (0.85, 0.85, 0.82), 0.6))


def camera(s, low, high, width, height):
    """All round the eye: every column the same angle, every row too."""
    c = bpy.data.cameras.new('Eye')
    c.type = 'PANO'
    c.panorama_type = 'EQUIRECTANGULAR'
    c.latitude_min, c.latitude_max = math.radians(low), math.radians(high)
    c.longitude_min, c.longitude_max = -HALF_ANGLE, HALF_ANGLE
    c.clip_end = 1000
    o = link('Eye', c)
    o.location = blender(EYE)
    o.rotation_euler = (math.pi / 2, 0, 0)
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = width, height


def shoot(s, path, samples):
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 4
    s.cycles.diffuse_bounces = 3
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False

    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_depth = '16'
    s.render.filepath = str(path)
    if os.environ.get('THREADS'):
        s.render.threads_mode, s.render.threads = 'FIXED', int(os.environ['THREADS'])
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    work = Path(sys.argv[1])
    work.mkdir(parents=True, exist_ok=True)
    width = int(sys.argv[2]) if len(sys.argv) > 2 else 3072
    samples = int(sys.argv[3]) if len(sys.argv) > 3 else 96
    what = sys.argv[4:] or ['ground', 'sit-a', 'sit-b', 'up-a', 'up-b']
    per = width / math.degrees(2 * HALF_ANGLE)
    if 'ground' in what:
        s = fresh()
        lamps()
        boards()
        stands()
        grass()
        camera(s, -61, -2, width, round(59 * per))
        shoot(s, work / 'ground.exr', samples)
    people = [w for w in what if w != 'ground']
    if people:
        s = fresh()
        lamps()
        boards()
        stands()
        grass(False)
        show = crowd(people[0])
        camera(s, *BAND, width, round((BAND[1] - BAND[0]) * per))
        for w in people:
            show(w)
            shoot(s, work / f'{w}.exr', samples)
