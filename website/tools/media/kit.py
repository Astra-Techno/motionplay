"""What the concept pictures are built from: materials, screens, furniture, lamps, and the way a
picture is taken. Everything is modelled here in code; the light round the rooms comes from Poly
Haven's CC0 pictures (npm `@pmndrs/assets`), given with HDRI=folder of .exr files."""

import math
import os
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image, ImageFilter

HDRI = Path(os.environ.get('HDRI', Path.home() / 'hdri'))
SPP = float(os.environ.get('SPP', 1))  # share of the rays, for a slow computer
QUICK = float(os.environ.get('QUICK', 1))  # 0.3: a small, rough try
V = Vector


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    CACHE.clear()


def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def aim(o, eye, to):
    o.location = eye
    o.rotation_euler = (V(to) - V(eye)).to_track_quat('-Z', 'Y').to_euler()
    return o


def rgb(c, k=1.0):
    """'#rrggbb' as linear light."""
    if not isinstance(c, str):
        return (*c, 1) if len(c) == 3 else c
    v = [int(c[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) * k for x in v], 1)


# ---- materials -------------------------------------------------------------------------------------
CACHE = {}


def new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']


def mat(colour, rough=0.5, metal=0.0, coat=0.0, glow=0.0, clear=0.0, sheen=0.0, bump=0.0, scale=60):
    key = (colour, rough, metal, coat, glow, clear, sheen, bump, scale)
    if key in CACHE:
        return CACHE[key]
    m, t, b = new(str(key))
    b.inputs['Base Color'].default_value = rgb(colour)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Transmission Weight'].default_value = clear
    b.inputs['Sheen Weight'].default_value = sheen
    if glow:
        b.inputs['Emission Color'].default_value = rgb(colour)
        b.inputs['Emission Strength'].default_value = glow
    if bump:
        n = t.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 4
        c = t.nodes.new('ShaderNodeTexCoord')
        u = t.nodes.new('ShaderNodeBump')
        u.inputs['Strength'].default_value = bump
        u.inputs['Distance'].default_value = 0.01
        t.links.new(c.outputs['Object'], n.inputs['Vector'])
        t.links.new(n.outputs['Fac'], u.inputs['Height'])
        t.links.new(u.outputs['Normal'], b.inputs['Normal'])
    CACHE[key] = m
    return m


def ramp(t, src, stops):
    r = t.nodes.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    while len(e) < len(stops):
        e.new(0.5)
    for q, (p, c) in zip(e, stops):
        q.position, q.color = p, rgb(c)
    t.links.new(src, r.inputs[0])
    return r


def wood(light='#b98d5e', dark='#8a6239', rough=0.38, plank=(1.8, 0.16), turn=0, gap='#2a1c10'):
    """Boards with grain. Object coordinates, metres."""
    key = ('wood', light, dark, rough, plank, turn)
    if key in CACHE:
        return CACHE[key]
    m, t, b = new('wood')
    N, L = t.nodes, t.links
    c = N.new('ShaderNodeTexCoord')
    p = N.new('ShaderNodeMapping')
    p.inputs['Rotation'].default_value = (0, 0, math.radians(turn))
    L.new(c.outputs['Object'], p.inputs['Vector'])
    k = N.new('ShaderNodeTexBrick')
    k.offset = 0.37
    k.inputs['Scale'].default_value = 1
    k.inputs['Brick Width'].default_value, k.inputs['Row Height'].default_value = plank
    k.inputs['Mortar Size'].default_value = 0.0016
    k.inputs['Mortar Smooth'].default_value = 0.2
    k.inputs['Color1'].default_value = (0, 0, 0, 1)
    k.inputs['Color2'].default_value = (1, 1, 1, 1)
    k.inputs['Mortar'].default_value = (0.5, 0.5, 0.5, 1)
    L.new(p.outputs['Vector'], k.inputs['Vector'])
    s = N.new('ShaderNodeMapping')
    s.inputs['Scale'].default_value = (1.3, 22, 1)
    L.new(p.outputs['Vector'], s.inputs['Vector'])
    # every board has its own piece of grain
    a = N.new('ShaderNodeVectorMath')
    a.operation = 'MULTIPLY_ADD'
    a.inputs[1].default_value = (13, 7, 3)
    L.new(k.outputs['Color'], a.inputs[0])
    L.new(s.outputs['Vector'], a.inputs[2])
    g = N.new('ShaderNodeTexNoise')
    g.inputs['Scale'].default_value, g.inputs['Detail'].default_value = 1.6, 7
    g.inputs['Distortion'].default_value = 0.9
    L.new(a.outputs['Vector'], g.inputs['Vector'])
    mx = N.new('ShaderNodeMix')
    mx.inputs[0].default_value = 0.35
    L.new(g.outputs['Fac'], mx.inputs[2])
    L.new(k.outputs['Color'], mx.inputs[3])
    r = ramp(t, mx.outputs[0], [(0.25, dark), (0.75, light)])
    x = N.new('ShaderNodeMix')
    x.data_type = 'RGBA'
    L.new(k.outputs['Fac'], x.inputs[0])
    L.new(r.outputs[0], x.inputs[6])
    x.inputs[7].default_value = rgb(gap)
    L.new(x.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = 0.15
    b.inputs['Coat Roughness'].default_value = 0.2
    u = N.new('ShaderNodeBump')
    u.inputs['Strength'].default_value, u.inputs['Distance'].default_value = 0.25, 0.003
    h = N.new('ShaderNodeMath')
    h.operation = 'MULTIPLY_ADD'
    L.new(k.outputs['Fac'], h.inputs[0])
    h.inputs[1].default_value = -1
    L.new(g.outputs['Fac'], h.inputs[2])
    L.new(h.outputs[0], u.inputs['Height'])
    L.new(u.outputs['Normal'], b.inputs['Normal'])
    CACHE[key] = m
    return m


def stone(base='#8d9096', spread=0.16, rough=0.28, tile=None, joint='#5a5d62', scale=1.4, vein=0.0):
    """Polished concrete, or stone tiles with `tile` = (width, height) in metres."""
    key = ('stone', base, spread, rough, tile, scale, vein)
    if key in CACHE:
        return CACHE[key]
    m, t, b = new('stone')
    N, L = t.nodes, t.links
    c = N.new('ShaderNodeTexCoord')
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, 9
    n.inputs['Roughness'].default_value = 0.62
    n.inputs['Distortion'].default_value = 0.4 + vein
    L.new(c.outputs['Object'], n.inputs['Vector'])
    v = np.array([int(base[i : i + 2], 16) for i in (1, 3, 5)])
    h = lambda k: '#%02x%02x%02x' % tuple(int(q) for q in np.clip(v * k, 0, 255))
    r = ramp(t, n.outputs['Fac'], [(0.3, h(1 - spread)), (0.7, h(1 + spread))])
    out = r.outputs[0]
    if tile:
        k = N.new('ShaderNodeTexBrick')
        k.offset = 0
        k.inputs['Scale'].default_value = 1
        k.inputs['Brick Width'].default_value, k.inputs['Row Height'].default_value = tile
        k.inputs['Mortar Size'].default_value = 0.002
        k.inputs['Mortar Smooth'].default_value = 0
        L.new(c.outputs['Object'], k.inputs['Vector'])
        x = N.new('ShaderNodeMix')
        x.data_type = 'RGBA'
        L.new(k.outputs['Fac'], x.inputs[0])
        L.new(out, x.inputs[6])
        x.inputs[7].default_value = rgb(joint)
        out = x.outputs[2]
    L.new(out, b.inputs['Base Color'])
    w = N.new('ShaderNodeMapRange')
    w.inputs['To Min'].default_value, w.inputs['To Max'].default_value = rough * 0.8, rough * 1.25
    L.new(n.outputs['Fac'], w.inputs['Value'])
    L.new(w.outputs[0], b.inputs['Roughness'])
    CACHE[key] = m
    return m


def carpet(base='#2b3340', other='#3a4454', scale=420, patch=None):
    key = ('carpet', base, other, patch)
    if key in CACHE:
        return CACHE[key]
    m, t, b = new('carpet')
    N, L = t.nodes, t.links
    c = N.new('ShaderNodeTexCoord')
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, 2
    L.new(c.outputs['Object'], n.inputs['Vector'])
    f = n.outputs['Fac']
    if patch:  # big soft shapes, as woven carpets of halls have
        q = N.new('ShaderNodeTexVoronoi')
        q.inputs['Scale'].default_value = patch
        L.new(c.outputs['Object'], q.inputs['Vector'])
        z = N.new('ShaderNodeMix')
        z.inputs[0].default_value = 0.7
        L.new(f, z.inputs[2])
        L.new(q.outputs['Distance'], z.inputs[3])
        f = z.outputs[0]
    r = ramp(t, f, [(0.35, base), (0.65, other)])
    L.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.95
    b.inputs['Sheen Weight'].default_value = 0.4
    u = N.new('ShaderNodeBump')
    u.inputs['Strength'].default_value, u.inputs['Distance'].default_value = 0.6, 0.004
    L.new(n.outputs['Fac'], u.inputs['Height'])
    L.new(u.outputs['Normal'], b.inputs['Normal'])
    CACHE[key] = m
    return m


def slats(colour='#8a6239'):
    return wood('#b58757', colour, 0.5, (3, 0.5))


METAL = lambda: mat('#c9ced6', 0.28, 1.0)
BLACK = lambda: mat('#0c0e12', 0.42, 0.0)
STEEL = lambda: mat('#2a2f38', 0.35, 0.9)
GLASS = lambda: mat('#ffffff', 0.0, 0.0, clear=1.0)


# ---- shapes ----------------------------------------------------------------------------------------
def solid(name, verts, polys, m, smooth=False, bevel=0.0, seg=3):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], polys)
    me.validate()
    if m:
        me.materials.append(m)
    o = link(bpy.data.objects.new(name, me))
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if bevel:
        b = o.modifiers.new('edge', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, seg, 'ANGLE'
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        w = o.modifiers.new('flat', 'WEIGHTED_NORMAL')
        w.keep_sharp = False
    return o


def box(size, at, m, bevel=0.006, turn=0, tilt=0, name='box', seg=3):
    """`at`: middle of the foot."""
    x, y, z = (s / 2 for s in size)
    v = [(a, b, c) for c in (0, 2 * z) for b in (-y, y) for a in (-x, x)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    o = solid(name, v, f, m, bevel=min(bevel, x, y, z), seg=seg)
    o.location = at
    o.rotation_euler = (math.radians(tilt), 0, math.radians(turn))
    return o


def cushion(size, at, m, turn=0, tilt=0, round_=0.06, puff=0.02):
    o = box(size, at, m, 0, turn, tilt)
    o.modifiers.clear()
    b = o.modifiers.new('r', 'BEVEL')
    b.width, b.segments = round_, 5
    s = o.modifiers.new('s', 'SUBSURF')
    s.levels = s.render_levels = 2
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o


def plane(w, d, at, m, turn=0, rot=(0, 0, 0)):
    o = solid('plane', [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0)], [(0, 1, 2, 3)], m)
    o.location = at
    o.rotation_euler = tuple(math.radians(a) for a in rot) if any(rot) else (0, 0, math.radians(turn))
    return o


def lathe(profile, at, m, n=48, scale=1.0):
    """Turned round the vertical: [(radius, height), ...]"""
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in profile for i in range(n)]
    f = [
        (a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i)
        for a in range(len(profile) - 1)
        for i in range(n)
    ]
    f += [tuple(range(n))[::-1], tuple((len(profile) - 1) * n + i for i in range(n))]
    o = solid('turned', v, f, m, bevel=0.003, seg=2)
    o.location = at
    o.scale = (scale,) * 3
    return o


def rod(a, b, r, m, n=20):
    a, b = V(a), V(b)
    d = b - a
    o = lathe([(r, 0), (r, d.length)], a, m, n)
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return o


def tube(points, r, m, closed=False, smooth=True):
    c = bpy.data.curves.new('tube', 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth, c.bevel_resolution = r, 4
    s = c.splines.new('BEZIER' if smooth else 'POLY')
    k = s.bezier_points if smooth else s.points
    k.add(len(points) - 1)
    for q, p in zip(k, points):
        q.co = p if smooth else (*p, 1)
        if smooth:
            q.handle_left_type = q.handle_right_type = 'AUTO'
    s.use_cyclic_u = closed
    c.materials.append(m)
    return link(bpy.data.objects.new('tube', c))


# ---- light -----------------------------------------------------------------------------------------
def area(at, to, power, size=(1, 1), colour='#ffffff', seen=False, spread=180):
    d = bpy.data.lights.new('area', 'AREA')
    d.shape = 'RECTANGLE'
    d.size, d.size_y = size
    d.energy, d.color = power, rgb(colour)[:3]
    d.spread = math.radians(spread)
    o = link(bpy.data.objects.new('area', d))
    aim(o, at, to)
    o.visible_camera = o.visible_transmission = seen  # also not through a window
    return o


def spot(at, to, power, angle=50, blend=0.6, colour='#fff1df', r=0.04):
    d = bpy.data.lights.new('spot', 'SPOT')
    d.energy, d.color, d.shadow_soft_size = power, rgb(colour)[:3], r
    d.spot_size, d.spot_blend = math.radians(angle), blend
    return aim(link(bpy.data.objects.new('spot', d)), at, to)


def downlight(x, y, z, power=60, colour='#ffe9d0', angle=75):
    lathe([(0.055, 0), (0.055, 0.012)], (x, y, z - 0.012), mat(colour, glow=9), 24)
    lathe([(0.075, 0), (0.06, 0.004)], (x, y, z - 0.008), mat('#e8eaee', 0.4), 24)
    return spot((x, y, z - 0.03), (x, y, 0), power, angle, 0.7, colour)


def strip(a, b, colour='#5aa8ff', glow=14, r=0.008):
    """A lit line."""
    return rod(a, b, r, mat(colour, glow=glow), 8)


def world(name=None, strength=1.0, turn=0, colour='#0a0e16', seen=None):
    """`seen`: what the camera sees where nothing stands, else the same picture."""
    w = bpy.data.worlds.new('world')
    w.use_nodes = True
    t = w.node_tree
    N, L = t.nodes, t.links
    b = N['Background']
    b.inputs[1].default_value = strength
    if name:
        e = N.new('ShaderNodeTexEnvironment')
        e.image = bpy.data.images.load(str(HDRI / f'{name}.exr'), check_existing=True)
        c, p = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping')
        p.inputs['Rotation'].default_value = (0, 0, math.radians(turn))
        L.new(c.outputs['Generated'], p.inputs['Vector'])
        L.new(p.outputs['Vector'], e.inputs['Vector'])
        L.new(e.outputs['Color'], b.inputs[0])
    else:
        b.inputs[0].default_value = rgb(colour)
    if seen:
        q, i, x = N.new('ShaderNodeBackground'), N.new('ShaderNodeLightPath'), N.new('ShaderNodeMixShader')
        q.inputs[0].default_value = rgb(seen)
        L.new(i.outputs['Is Camera Ray'], x.inputs[0])
        L.new(b.outputs[0], x.inputs[1])
        L.new(q.outputs[0], x.inputs[2])
        L.new(x.outputs[0], N['World Output'].inputs[0])
    bpy.context.scene.world = w


# ---- screens ---------------------------------------------------------------------------------------
def screen(picture, w, at, turn=0, h=None, glow=2.2, gloss=0.25, tilt=0, name='screen'):
    """A lit picture, `at` its middle, facing -y. It lights the room; its own dots are laid into the
    finished picture as they are in the game, so that the camera's tone curve does not dull them."""
    h = h or w * 9 / 16
    m, t, b = new(name)
    N, L = t.nodes, t.links
    i = N.new('ShaderNodeTexImage')
    i.image = bpy.data.images.load(str(picture), check_existing=True)
    i.extension = 'EXTEND'
    b.inputs['Base Color'].default_value = (0.004, 0.004, 0.005, 1)
    b.inputs['Roughness'].default_value = gloss
    p = N.new('ShaderNodeLightPath')
    q = N.new('ShaderNodeMath')
    q.operation = 'MULTIPLY_ADD'
    q.inputs[1].default_value, q.inputs[2].default_value = -glow, glow
    L.new(p.outputs['Is Camera Ray'], q.inputs[0])
    L.new(i.outputs['Color'], b.inputs['Emission Color'])
    L.new(q.outputs[0], b.inputs['Emission Strength'])
    a = N.new('ShaderNodeOutputAOV')
    a.aov_name = 'screen'
    L.new(i.outputs['Color'], a.inputs['Color'])
    k = N.new('ShaderNodeOutputAOV')
    k.aov_name = 'glass'
    k.inputs['Value'].default_value = 1
    k.inputs['Color'].default_value = (1, 1, 1, 1)
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [], [(0, 1, 2, 3)])
    me.uv_layers.new().data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1])
    me.materials.append(m)
    o = link(bpy.data.objects.new(name, me))
    o.location = at
    o.rotation_euler = (math.radians(tilt), 0, math.radians(turn))
    return o


def group(objects, at=(0, 0, 0), turn=0):
    """Moves a thing built round the origin as one."""
    e = link(bpy.data.objects.new('group', None))
    for o in objects:
        if o.parent is None:
            o.parent = e
    e.location = at
    e.rotation_euler = (0, 0, math.radians(turn))
    return e


def made(fn, *a, at=(0, 0, 0), turn=0, **k):
    """Runs a builder and moves all it made."""
    before = set(bpy.data.objects)
    fn(*a, **k)
    return group([o for o in bpy.data.objects if o not in before], at, turn)


def television(picture, w=1.66, z=1.35, glow=2.2):
    """A flat television, its middle at height z, its back at y = 0."""
    h = w * 9 / 16
    box((w + 0.022, 0.035, h + 0.022), (0, -0.02, z - h / 2 - 0.011), BLACK(), 0.004)
    screen(picture, w, (0, -0.0385, z), glow=glow)


def camera_bar(at=(0, 0, 0)):
    """The camera that follows the player: a small bar with one lens and a small light."""
    x, y, z = at
    box((0.17, 0.045, 0.034), at, mat('#15181e', 0.35, 0.3), 0.012)
    o = lathe([(0.0125, 0), (0.0125, 0.004), (0.010, 0.0045)], (x, y - 0.0225, z + 0.017), mat('#05070a', 0.08, 0.2, coat=1), 32)
    o.rotation_euler = (math.radians(90), 0, 0)
    o = lathe([(0.0022, 0), (0.0022, 0.002)], (x + 0.032, y - 0.0225, z + 0.017), mat('#38bdf8', glow=20), 12)
    o.rotation_euler = (math.radians(90), 0, 0)


def player_box(at=(0, 0, 0)):
    """The small computer behind the screen."""
    x, y, z = at
    box((0.19, 0.19, 0.045), at, mat('#1b1f27', 0.4, 0.5), 0.016)
    box((0.02, 0.002, 0.003), (x + 0.06, y - 0.096, z + 0.02), mat('#38bdf8', glow=14), 0.0005)


def tripod(h=1.25, m=None):
    m = m or mat('#14171c', 0.4, 0.5)
    rod((0, 0, 0.42), (0, 0, h), 0.012, m)
    for a in (90, 210, 330):
        x, y = math.cos(math.radians(a)), math.sin(math.radians(a))
        rod((x * 0.02, y * 0.02, 0.62), (x * 0.36, y * 0.36, 0.012), 0.011, m)
        lathe([(0.016, 0), (0.014, 0.02)], (x * 0.36, y * 0.36, 0), mat('#07080a', 0.8), 16)
    lathe([(0.026, 0), (0.026, 0.06)], (0, 0, 0.6), m, 24)


def truss(a, b, w=0.22, r=0.017, m=None):
    """Square truss between two points along x or z."""
    m = m or mat('#b9bfc8', 0.32, 1.0)
    a, b = V(a), V(b)
    d = (b - a).normalized()
    u = V((0, 1, 0))
    v = d.cross(u)
    c = [(u * s + v * q) * (w / 2) for s, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in c:
        rod(a + k, b + k, r, m, 14)
    n = max(1, round((b - a).length / (w * 1.25)))
    for i in range(n):
        p, q = a + (b - a) * (i / n), a + (b - a) * ((i + 1) / n)
        for s in range(4):
            rod(p + c[s], q + c[(s + 1) % 4], r * 0.5, m, 8)
            if i:
                rod(p + c[s], p + c[(s + 1) % 4], r * 0.5, m, 8)
    for e in (a, b):
        box((w + 0.05,) * 3, e - V((0, 0, (w + 0.05) / 2)), m, 0.01)


def mark(w=2.0, d=1.6, at=(0, 0, 0), colour='#38bdf8', glow=5, r=0.18, line=0.014):
    """Where the player stands: a thin lit line on the floor."""
    pts = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(9):
            a = math.radians(a0 + i * 90 / 8)
            pts.append((at[0] + cx * (w / 2 - r) + r * math.cos(a), at[1] + cy * (d / 2 - r) + r * math.sin(a)))
    n = len(pts)
    c = V((at[0], at[1]))
    vs, fs = [], []
    for p in pts:
        q = V(p)
        k = (c - q).normalized() * line
        vs += [(*q, at[2] + 0.003), (*(q + k), at[2] + 0.003)]
    for i in range(n):
        j = (i + 1) % n
        fs.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    return solid('mark', vs, fs, mat(colour, glow=glow))


# ---- furniture -------------------------------------------------------------------------------------
def sofa(w=2.3, m=None, legs=None):
    m = m or mat('#5b6472', 0.9, sheen=0.4, bump=0.25, scale=300)
    legs = legs or mat('#2a1c12', 0.4)
    box((w, 0.92, 0.18), (0, 0, 0.14), m, 0.03)
    n = 3 if w > 2 else 2
    s = (w - 0.36) / n
    for i in range(n):
        x = -w / 2 + 0.18 + s * (i + 0.5)
        cushion((s - 0.01, 0.72, 0.18), (x, -0.08, 0.30), m, round_=0.05)
        cushion((s - 0.02, 0.18, 0.46), (x, 0.26, 0.44), m, tilt=-12, round_=0.06)
    for k in (-1, 1):
        cushion((0.2, 0.92, 0.46), (k * (w / 2 - 0.09), 0, 0.14), m, round_=0.05)
    cushion((w - 0.1, 0.18, 0.62), (0, 0.41, 0.14), m, round_=0.05)
    for x in (-w / 2 + 0.12, w / 2 - 0.12):
        for y in (-0.36, 0.36):
            rod((x, y, 0), (x, y, 0.15), 0.016, legs)


def round_table(r=0.75, h=0.75, cloth='#eceff4', top=True):
    """A banquet table with a cloth down to the floor."""
    n = 96
    rng = np.random.default_rng(int(r * 100))
    v, f = [], []
    rows = [(0.0, h + 0.002, 0), (r * 0.98, h + 0.002, 0), (r, h - 0.01, 0), (r * 1.015, h - 0.12, 0.012), (r * 1.05, h * 0.45, 0.035), (r * 1.09, 0.012, 0.055)]
    ph = rng.uniform(0, 6.28, 3)
    for q, z, k in rows:
        for i in range(n):
            a = 2 * math.pi * i / n
            wob = k * (math.sin(a * 13 + ph[0]) + 0.5 * math.sin(a * 21 + ph[1]) + 0.4 * math.sin(a * 5 + ph[2]))
            v.append(((q + wob) * math.cos(a), (q + wob) * math.sin(a), z))
    for a in range(len(rows) - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((a * n + i, a * n + j, (a + 1) * n + j, (a + 1) * n + i)[::-1])
    o = solid('cloth', v, f, mat(cloth, 0.85, sheen=0.3), smooth=True)
    s = o.modifiers.new('s', 'SUBSURF')
    s.levels = s.render_levels = 2


def banquet_chair(m=None):
    m = m or mat('#e9ecf1', 0.8, sheen=0.3)
    g = mat('#c6a15b', 0.3, 1.0)
    cushion((0.42, 0.42, 0.07), (0, 0, 0.42), m, round_=0.03)
    for x in (-0.19, 0.19):
        rod((x, -0.18, 0), (x, -0.18, 0.43), 0.011, g)
        tube([(x, 0.2, 0), (x, 0.19, 0.45), (x * 0.96, 0.25, 0.94)], 0.011, g)
    cushion((0.38, 0.04, 0.42), (0, 0.235, 0.52), m, tilt=-7, round_=0.03)


def stool(h=0.72, m=None):
    m = m or mat('#1a1e26', 0.6)
    lathe([(0.17, 0), (0.18, 0.01), (0.18, 0.045), (0.165, 0.055)], (0, 0, h - 0.055), m)
    for a in (45, 135, 225, 315):
        x, y = math.cos(math.radians(a)), math.sin(math.radians(a))
        rod((x * 0.11, y * 0.11, h - 0.05), (x * 0.2, y * 0.2, 0), 0.011, STEEL())
    tube([(0.185 * math.cos(t), 0.185 * math.sin(t), 0.24) for t in np.linspace(0, 2 * math.pi, 9)[:-1]], 0.007, STEEL(), True)


def leaf(length, width, m, bend=0.5, fold=0.12, n=9):
    v, f = [], []
    for i in range(n):
        t = i / (n - 1)
        w = width * math.sin(math.pi * min(1, t * 0.93 + 0.05) ** 0.8)
        a = bend * t * t
        y, z = length * t * math.cos(a * 0.8), length * (t * 0.75 - a * 0.55 * t)
        for k in (-1, 0, 1):
            v.append((k * w, y, z + abs(k) * w * fold * 3))
    for i in range(n - 1):
        for k in range(2):
            f.append((i * 3 + k, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3))
    me = bpy.data.meshes.new('leaf')
    me.from_pydata(v, [], f)
    me.polygons.foreach_set('use_smooth', [True] * len(f))
    me.materials.append(m)
    return me


def plant(h=1.7, pot='#e4e7ec', kind='tree', seed=1, leaves=70):
    """A potted plant: 'tree' on thin stems, or 'palm' with long arching leaves."""
    r = np.random.default_rng(seed)
    ph = 0.38 if h > 1 else 0.2
    pr = ph * 0.52
    lathe([(pr * 0.78, 0), (pr, ph * 0.95), (pr, ph), (pr * 0.9, ph), (pr * 0.88, ph * 0.9)], (0, 0, 0), mat(pot, 0.55), 48)
    lathe([(pr * 0.88, 0), (pr * 0.5, 0.012)], (0, 0, ph * 0.88), mat('#2a1d14', 1.0), 32)
    greens = [mat(c, 0.42, coat=0.15) for c in ('#2f5a34', '#3c6b3a', '#274d30', '#4b7a43')]
    if kind == 'tree':
        shapes = [leaf(0.24 * k, 0.075 * k, g, b) for g in greens for k, b in ((1.0, 0.5), (1.25, 0.8), (0.75, 0.3))]
        for s in range(3):
            a = r.uniform(0, 6.28)
            top = V((math.cos(a) * 0.2, math.sin(a) * 0.2, h * r.uniform(0.75, 0.98)))
            mid = V((math.cos(a) * 0.05, math.sin(a) * 0.05, h * 0.5))
            tube([(0.03 * math.cos(a), 0.03 * math.sin(a), ph * 0.85), mid, top], 0.011, mat('#5a4632', 0.8))
            for i in range(leaves // 3):
                t = r.uniform(0.18, 1.0)
                p = mid.lerp(top, (t - 0.45) / 0.55) if t > 0.45 else V((0, 0, ph)).lerp(mid, t / 0.45)
                if p.z < h * 0.38:
                    continue
                o = link(bpy.data.objects.new('leaf', shapes[r.integers(len(shapes))]))
                o.location = p
                o.rotation_euler = (r.uniform(-0.5, 0.5), r.uniform(-0.3, 0.3), r.uniform(0, 6.28))
    else:
        for i in range(leaves):
            k = r.uniform(0.7, 1.05)
            g = greens[r.integers(4)]
            me = leaf(h * 0.85 * k, 0.032, g, r.uniform(0.9, 1.6), 0.3, 14)
            o = link(bpy.data.objects.new('blade', me))
            o.location = (0, 0, ph * 0.9)
            o.rotation_euler = (r.uniform(0.0, 0.6), 0, r.uniform(0, 6.28))


def floor_lamp(h=1.65, power=70):
    m = mat('#15181d', 0.35, 0.6)
    lathe([(0.15, 0), (0.15, 0.018), (0.02, 0.026)], (0, 0, 0), m)
    rod((0, 0, 0.02), (0, 0, h - 0.18), 0.009, m)
    s, t, b = new('shade')
    b.inputs['Base Color'].default_value = rgb('#f3e6d2')
    b.inputs['Transmission Weight'].default_value = 0.0
    b.inputs['Emission Color'].default_value = rgb('#ffd6a0')
    b.inputs['Emission Strength'].default_value = 2.4
    o = lathe([(0.21, 0), (0.17, 0.28)], (0, 0, h - 0.3), s)
    o.data.polygons[-1].select = True
    d = bpy.data.lights.new('bulb', 'POINT')
    d.energy, d.color, d.shadow_soft_size = power, rgb('#ffcf94')[:3], 0.12
    link(bpy.data.objects.new('bulb', d)).location = (0, 0, h + 0.05)


def rail(a, b, h=1.05, glass=True):
    """A glass balustrade with a steel rail."""
    a, b = V(a), V(b)
    d = b - a
    n = max(1, round(d.length / 1.4))
    ang = math.degrees(math.atan2(d.y, d.x))
    for i in range(n):
        c = a + d * ((i + 0.5) / n)
        box((d.length / n - 0.03, 0.012, h - 0.08), (c.x, c.y, a.z), mat('#dfeaf2', 0.02, clear=0.95), 0.002, ang)
    rod(a + V((0, 0, h)), b + V((0, 0, h)), 0.022, METAL())


# ---- taking the picture ----------------------------------------------------------------------------
def camera(eye, to, lens=35, focus=None, stop=None, shift=(0, 0)):
    c = bpy.data.cameras.new('camera')
    o = link(bpy.data.objects.new('camera', c))
    aim(o, eye, to)
    c.lens = lens
    c.clip_start = 0.05
    c.shift_x, c.shift_y = shift
    if stop:
        c.dof.use_dof = True
        c.dof.focus_distance = (V(focus if focus else to) - V(eye)).length
        c.dof.aperture_fstop = stop
    bpy.context.scene.camera = o
    return o


def oetf(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def pixels(path):
    i = bpy.data.images.load(str(path))
    i.colorspace_settings.name = 'Non-Color'
    w, h = i.size
    a = np.zeros(w * h * 4, np.float32)
    i.pixels.foreach_get(a)
    bpy.data.images.remove(i)
    return a.reshape(h, w, 4)[::-1, :, :3]


def layers(path, names):
    import OpenEXR

    out = {}
    with OpenEXR.File(str(path), separate_channels=True) as f:
        for part in f.parts:
            for k, c in part.channels.items():
                bits = k.split('.')
                if bits[-2] in names:
                    out.setdefault(bits[-2], {})[bits[-1]] = c.pixels
    return {n: np.stack([v[q] for q in ('RGB' if 'R' in v else 'XYZ')], -1).astype(np.float32) for n, v in out.items()}


def setup(w, h, samples=160, exposure=0.0, look='AgX - Medium High Contrast', bounces=8):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.samples = max(8, round(samples * SPP * (QUICK if QUICK < 1 else 1)))
    c.use_adaptive_sampling, c.adaptive_threshold = True, 0.02
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = bounces, 4, 4, 8
    c.sample_clamp_indirect, c.sample_clamp_direct = 6, 0
    c.caustics_reflective = c.caustics_refractive = False
    c.use_light_tree = True
    k = max(0.25, QUICK) if QUICK < 1 else 1
    sc.render.resolution_x, sc.render.resolution_y = round(w * k), round(h * k)
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = look
    sc.view_settings.exposure = exposure
    sc.render.use_persistent_data = True
    return sc


def shot(out, w, h, samples=160, exposure=0.0, bloom=0.10, grade=None, **k):
    """Renders the scene and lays the screens' own pictures in. Returns the finished picture."""
    began = time.time()
    sc = setup(w, h, samples, exposure, **k)
    vl = sc.view_layers[0]
    for n, kind in (('screen', 'COLOR'), ('glass', 'COLOR')):
        a = vl.aovs.add()
        a.name, a.type = n, kind
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    f = sc.render.image_settings
    f.media_type = 'MULTI_LAYER_IMAGE'
    f.file_format, f.color_depth = 'OPEN_EXR_MULTILAYER', '32'
    raw, base = out.with_suffix('.exr'), out.with_suffix('.base.png')
    sc.render.filepath = str(raw)
    bpy.ops.render.render(write_still=True)
    f.media_type = 'IMAGE'
    f.file_format, f.color_mode, f.color_depth = 'PNG', 'RGB', '16'
    bpy.data.images['Render Result'].save_render(str(base), scene=sc)
    view = pixels(base)
    side = layers(raw, ('screen', 'glass'))
    a = finish(view, side['screen'], side['glass'][..., :1], bloom, grade)
    im = Image.fromarray((a * 255 + 0.5).astype('u1'))
    im.save(out)
    print(out, im.size, round(time.time() - began), 's', flush=True)
    return im


def soft(a, r):
    """A wide blur, made small first so that it stays quick."""
    h, w = a.shape[:2]
    k = max(1, int(r / 6))
    s = [Image.fromarray(a[..., i].astype(np.float32)).resize((max(1, w // k), max(1, h // k)), Image.BOX) for i in range(3)]
    s = [q.filter(ImageFilter.GaussianBlur(r / k)) if q.mode != 'F' else blur_f(q, r / k) for q in s]
    return np.stack([np.asarray(q.resize((w, h), Image.BICUBIC)) for q in s], -1)


def blur_f(q, r):
    from scipy.ndimage import gaussian_filter

    return Image.fromarray(gaussian_filter(np.asarray(q), r))


def finish(view, screens, glass, bloom=0.10, grade=None, grain=0.006, seed=1):
    g = np.clip(glass, 0, 1)
    pic = oetf(np.where(g > 1e-3, screens / np.maximum(g, 1e-3), 0))
    a = view * (1 - g) + (pic * 0.97 + view * 0.5) * g
    w = a.shape[1]
    lin = a**2.2
    hot = np.clip(lin - 0.35, 0, None)
    lin = lin + bloom * (0.6 * soft(hot, w * 0.006) + 0.5 * soft(hot, w * 0.025) + 0.35 * soft(hot, w * 0.07))
    a = np.clip(lin, 0, 1) ** (1 / 2.2)
    if grade:
        a = grade(a)
    # deep parts lean to the site's own navy
    l = a.mean(-1, keepdims=True)
    k = np.clip(1 - l / 0.22, 0, 1) ** 2
    a = a + k * np.array([-0.006, 0.0, 0.016])
    r = np.random.default_rng(seed).normal(0, grain, a.shape[:2])[..., None]
    return np.clip(a + r * (1 - 0.5 * l), 0, 1)
