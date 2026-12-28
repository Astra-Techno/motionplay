"""Skybound's runners: an explorer (explorer.py) and a woman, from MakeHuman's free parts. Their
clothes hang on them as cloth, with the shade in the folds, a skeleton of 21 bones (the explorer's
backpack has one more), a light shape for the shadow and the recorded run.
Run: MAKEHUMAN=path/to/ara3d-data/package python scripts/skybound/person/build.py [man] [woman]
(needs `pip install bpy==5.3.1 pillow scipy scikit-image` and `npm pack ara3d-data@1.4.0`, unpacked).
About five minutes for the man, 90 seconds for the woman."""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from human import B
from man import NAMES, build, extract, glb, joined, movement, occlusion, pictures

OUT = str(Path(__file__).resolve().parents[3] / 'apps/web/src/games/skybound/art')


def thin(o, r, name=None):
    q = o.copy()
    q.data = o.data.copy()
    q.name = name or o.name
    bpy.context.collection.objects.link(q)
    m = q.modifiers.new('thin', 'DECIMATE')
    m.ratio = r
    m.use_collapse_triangulate = True
    return q


def shirt(parts, frames=60, loose=1.24, upper=lambda u: u[1] > 0.59, soften=0):
    q = parts['outfit']
    top = [all(upper(q['uv'][i]) for i in f) for f in q['fu']]

    def sub(keep):
        return dict(
            q,
            f=[f for f, a in zip(q['f'], top) if a == keep],
            fu=[f for f, a in zip(q['fu'], top) if a == keep],
        )

    tee, legs = sub(True), sub(False)
    sc = bpy.context.scene
    sc.frame_start = 1
    sc.frame_end = frames
    # what it lies on: the bare body under it, and the trousers
    F = [f for f in B['faceVerts'].reshape(-1, 4)[:].tolist()]
    W = parts['skin']['w']
    P = parts['skin']['p']
    bodyf = [f for f in F if P[f][:, 1].min() > 0.55 and B['regions'][f[0]] != 255]

    def solid(name, p, f, thick, soften=0):
        me = bpy.data.meshes.new(name)
        u = np.unique(np.concatenate(f))
        n = -np.ones(len(p), int)
        n[u] = np.arange(len(u))
        me.from_pydata(p[u].tolist(), [], [n[g].tolist() for g in f])
        o = bpy.data.objects.new(name, me)
        sc.collection.objects.link(o)
        if soften:  # cloth bridges small hollows instead of drawing them
            m = o.modifiers.new('soft', 'SMOOTH')
            m.factor, m.iterations = 0.6, soften
        m = o.modifiers.new('c', 'COLLISION')
        o.collision.thickness_outer = thick
        o.collision.cloth_friction = 6
        return o

    solid('body', P, bodyf, 0.004 if not soften else 0.012, soften)
    solid('legs', q['p'], legs['f'], 0.004 if not soften else 0.009)
    p = q['p'].copy()
    u = np.unique(np.concatenate(tee['f']))
    y = p[u][:, 1]
    mid = np.array([0, 0, p[u][:, 2].mean()])
    # cut it wider, more so towards the hem and the sleeves' ends
    lo, hi = y.min(), y.max()
    k = 1 + (loose - 1) * np.clip((hi - 0.05 - p[:, 1]) / (hi - lo), 0, 1)[:, None] * 1.0
    for i in u:
        p[i, [0, 2]] = mid[[0, 2]] + (p[i, [0, 2]] - mid[[0, 2]]) * (k[i] if abs(p[i, 0]) < 0.2 else 1.02)
    low = np.clip((hi - 0.28 - p[:, 1]) / (hi - 0.28 - lo), 0, 1)
    p[u, 1] -= 0.045 * low[u] * (abs(p[u, 0]) < 0.2)
    tee['p'] = p
    o = joined({'outfit': tee}, ['outfit'], {})[0]
    g = o.vertex_groups.new(name='pin')
    for v in o.data.vertices:
        c = v.co
        r = np.hypot(c.x, c.z - 0.0)
        if c.y > hi - 0.045 and abs(c.x) < 0.11:
            g.add([v.index], 1.0, 'REPLACE')
        elif c.y > hi - 0.075 and abs(c.x) < 0.16:
            g.add([v.index], 0.4, 'REPLACE')
    s = o.modifiers.new('fine', 'SUBSURF')
    s.levels = s.render_levels = 2
    m = o.modifiers.new('cloth', 'CLOTH')
    c = m.settings
    c.quality = 10
    c.mass = 0.22
    c.tension_stiffness = 14
    c.compression_stiffness = 8
    c.shear_stiffness = 3
    c.bending_stiffness = 0.03
    c.vertex_group_mass = 'pin'
    c.pin_stiffness = 1
    c.air_damping = 2
    m.collision_settings.distance_min = 0.004
    m.collision_settings.collision_quality = 4
    m.collision_settings.use_self_collision = False
    # a gust now and then, as when he moves
    bpy.ops.object.effector_add(type='TURBULENCE', location=(0, 1.2, 0))
    e = bpy.context.object
    e.field.strength = 9
    e.field.size = 0.09
    e.field.noise = 1.5
    e.field.keyframe_insert('strength', frame=1)
    e.field.keyframe_insert('strength', frame=32)
    e.field.strength = 0
    e.field.keyframe_insert('strength', frame=48)
    sc.gravity = (0, -9.81, 0)
    m.point_cache.frame_start = 1
    m.point_cache.frame_end = frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    out = bpy.data.objects.new('outfit', me)
    sc.collection.objects.link(out)
    for n in NAMES:
        if n not in out.vertex_groups:
            out.vertex_groups.new(name=n)
    print('shirt', len(me.vertices), 'max move', max((a.co.length for a in me.vertices)))
    return out, legs


def make(out, name, run, figure=None, look=None, cut=None, swing=None):
    """One runner: `figure` for man.build, `look` for man.atlas, `cut` for the shirt."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts, J, toe, kn = build(**(figure or {}))
    o, legs = shirt(parts, **(cut or {}))
    parts['outfit'] = legs
    order = ['outfit', 'shoes', 'skin', 'face', 'eyes', 'hair', 'brows', 'lashes']
    m = extract(
        [thin(o, 0.15, 'tee')]
        + joined(parts, order, {'skin': 0.5, 'face': 0.6, 'shoes': 0.4, 'hair': 0.8, 'lashes': 0.5})
    )
    m['ao'] = occlusion(m)
    # Folds: hollows darker, ridges lighter.
    t = m['t']
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    e = np.concatenate([e, e[:, ::-1]])
    d = m['p'][e[:, 1]] - m['p'][e[:, 0]]
    L = np.linalg.norm(d, axis=1) + 1e-6
    c = (d * m['n'][e[:, 0]]).sum(1) / L
    cv = np.zeros(len(m['p']))
    ct = np.zeros(len(m['p']))
    np.add.at(cv, e[:, 0], c)
    np.add.at(ct, e[:, 0], 1)
    cv /= np.maximum(ct, 1)
    cloth_ = np.isin(m['tag'], ['tee', 'outfit'])
    m['ao'] = np.where(cloth_, m['ao'] * np.clip(1 - cv * 1.6, 0.6, 1.35), m['ao'])
    y = m['p'][:, 1]
    m['flap'] = np.where(m['tag'] == 'tee', np.clip((1.28 - y) / 0.38, 0, 1) ** 1.5, 0)
    if swing:
        m['flap'] = np.where(m['tag'] == 'hair', swing(m['p'], J[NAMES.index('head')]), m['flap'])
    low = extract(
        [thin(o, 0.045, 'tee')]
        + joined(
            parts,
            ['outfit', 'shoes', 'skin', 'face', 'hair'],
            {'outfit': 0.35, 'shoes': 0.08, 'skin': 0.12, 'face': 0.12, 'hair': 0.06},
        )
    )
    glb(m, J, f'{out}/{name}.glb', low)
    pictures(parts, out, name, **(look or {}))
    movement(J, toe, kn, out, run, recording=run == 'run')


if __name__ == '__main__':
    who = sys.argv[1:] or ['man', 'woman']
    if 'man' in who:
        import explorer

        explorer.make(OUT, 'runner', 'run')
    if 'woman' in who:
        import woman

        make(OUT, 'runner-woman', 'run-woman', woman.FIGURE, woman.LOOK, woman.CUT, woman.swing)
