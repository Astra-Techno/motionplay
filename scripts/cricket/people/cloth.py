"""Hangs a jersey on a man as real cloth: cut wider, with longer sleeves, then left to fall in Blender."""

import bpy
import numpy as np

from human import B
from shapes import NAMES, unit


def solid(name, p, f, thick):
    """Something the cloth cannot pass through."""
    me = bpy.data.meshes.new(name)
    u = np.unique(np.concatenate(f))
    n = -np.ones(len(p), int)
    n[u] = np.arange(len(u))
    me.from_pydata(p[u].tolist(), [], [n[g].tolist() for g in f])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.modifiers.new('c', 'COLLISION')
    o.collision.thickness_outer = thick
    o.collision.cloth_friction = 6
    return o


def cut_wider(tee, J, wide, long, sleeve):
    """The pattern: wider towards the hem, `long` metres longer, sleeves `sleeve` m further down."""
    p = tee['p'].copy()
    u = np.unique(np.concatenate(tee['f']))
    at = lambda n: J[NAMES.index(n)]
    arm = tee['w'][:, [NAMES.index('armL'), NAMES.index('armR')]].sum(1)
    body = np.clip(1 - arm * 1.6, 0, 1)
    y = p[:, 1]
    hi, lo = y[u].max(), y[u].min()
    mid = p[u][:, 2].mean()
    k = 1 + (wide - 1) * np.clip((hi - 0.05 - y) / (hi - lo), 0, 1)
    q = p.copy()
    q[:, 0] = p[:, 0] * k
    q[:, 2] = mid + (p[:, 2] - mid) * k
    q[:, 1] -= long * np.clip((hi - 0.28 - y) / (hi - 0.28 - lo), 0, 1)
    for s in 'LR':
        a, b = at('arm' + s), at('fore' + s)
        d = unit(b - a)
        t = (p - a) @ d
        axis = a + t[:, None] * d
        out = np.clip((t - 0.02) / 0.12, 0, 1)
        far = max(t[i] for i in u if p[i, 0] * (1 if s == 'L' else -1) > 0 and arm[i] > 0.4)
        stretch = 1 + sleeve / far * out
        new = a + (t * stretch)[:, None] * d + (p - axis) * (1 + 0.22 * out)[:, None]
        m = ((p[:, 0] > 0) == (s == 'L')) & (body < 1)
        q[m] = (q * body[:, None] + new * (1 - body[:, None]))[m]
    return dict(tee, p=q)


def hang(tee, legs, skin, J, to_blender, frames=56, wide=1.2, long=0.05, sleeve=0.045, gust=9, seed=0):
    """Returns the fallen cloth as a Blender object with weights and picture places."""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    P = skin['p']
    F = B['faceVerts'].reshape(-1, 4).tolist()
    bodyf = [f for f in F if P[f][:, 1].min() > 0.55 and B['regions'][f[0]] != 255]
    things = [solid('body', P, bodyf, 0.004), solid('legs', legs['p'], legs['f'], 0.004)]
    tee = cut_wider(tee, J, wide, long, sleeve)
    o = to_blender('cloth', tee)
    y = tee['p'][np.unique(np.concatenate(tee['f']))][:, 1]
    hi = y.max()
    g = o.vertex_groups.new(name='pin')
    for v in o.data.vertices:
        c = v.co
        if c.y > hi - 0.045 and abs(c.x) < 0.11:
            g.add([v.index], 1.0, 'REPLACE')
        elif c.y > hi - 0.075 and abs(c.x) < 0.16:
            g.add([v.index], 0.4, 'REPLACE')
    s = o.modifiers.new('fine', 'SUBSURF')
    s.levels = s.render_levels = 2
    m = o.modifiers.new('cloth', 'CLOTH')
    c = m.settings
    c.quality = 9
    c.mass = 0.2
    c.tension_stiffness = 14
    c.compression_stiffness = 8
    c.shear_stiffness = 3
    c.bending_stiffness = 0.02
    c.vertex_group_mass = 'pin'
    c.pin_stiffness = 1
    c.air_damping = 2
    m.collision_settings.distance_min = 0.004
    m.collision_settings.collision_quality = 4
    m.collision_settings.use_self_collision = False
    bpy.ops.object.effector_add(type='TURBULENCE', location=(0, 1.2, 0))
    e = bpy.context.object
    e.field.strength = gust
    e.field.size = 0.09
    e.field.noise = 1.5
    e.field.seed = seed + 1
    e.field.keyframe_insert('strength', frame=1)
    e.field.keyframe_insert('strength', frame=30)
    e.field.strength = 0
    e.field.keyframe_insert('strength', frame=44)
    sc.gravity = (0, -9.81, 0)
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    out = bpy.data.objects.new('shirt', me)
    sc.collection.objects.link(out)
    for n in NAMES:
        out.vertex_groups.new(name=n) if n not in out.vertex_groups else None
    for x in things + [o, e]:
        bpy.data.objects.remove(x)
    return out
