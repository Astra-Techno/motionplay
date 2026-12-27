"""His clothes: jersey and shorts hang on him as cloth (Blender works out the folds); knee pads, socks
and wristbands are bands around the skin."""

import bmesh
import bpy
import numpy as np

from parts import NAMES

UP = np.array([0, 1.0, 0])


def solid(name, p, f, thick):
    """Something the cloth lies on."""
    me = bpy.data.meshes.new(name)
    u = np.unique(np.concatenate(f))
    n = -np.ones(len(p), int)
    n[u] = np.arange(len(u))
    me.from_pydata(p[u].tolist(), [], [n[g].tolist() for g in f])
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.modifiers.new('c', 'COLLISION')
    o.collision.thickness_outer = thick
    o.collision.cloth_friction = 8
    return o


def split(outfit):
    top = [all(outfit['uv'][i][1] > 0.59 for i in f) for f in outfit['fu']]
    out = []
    for keep in (True, False):
        out.append(
            dict(
                outfit,
                p=outfit['p'].copy(),
                f=[f for f, a in zip(outfit['f'], top) if a == keep],
                fu=[f for f, a in zip(outfit['fu'], top) if a == keep],
            )
        )
    return out


def raw(q, name):
    """The part as a Blender object with its own picture places (not the atlas's)."""
    me = bpy.data.meshes.new(name)
    used = np.unique(np.concatenate(q['f']))
    new = -np.ones(len(q['p']), int)
    new[used] = np.arange(len(used))
    me.from_pydata(q['p'][used].tolist(), [], [new[f].tolist() for f in q['f']])
    ul = me.uv_layers.new()
    ul.data.foreach_set('uv', np.concatenate([q['uv'][f] for f in q['fu']]).ravel().astype('f4'))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    for i, n in enumerate(NAMES):
        g = o.vertex_groups.new(name=n)
        for v in np.nonzero(q['w'][used, i] > 1e-4)[0]:
            g.add([int(v)], float(q['w'][used[v], i]), 'REPLACE')
    return o


def cut(o, co, no):
    """Takes away everything on the side `no` points to."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(
        bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True
    )
    bm.to_mesh(o.data)
    bm.free()


def hang(o, pins, frames, **cloth):
    """Lets the cloth fall; `pins(co)` says how firmly each point is held."""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    g = o.vertex_groups.new(name='pin')
    for v in o.data.vertices:
        k = pins(v.co)
        if k > 0:
            g.add([v.index], k, 'REPLACE')
    s = o.modifiers.new('fine', 'SUBSURF')
    s.levels = s.render_levels = 2
    m = o.modifiers.new('cloth', 'CLOTH')
    c = m.settings
    c.quality = 10
    c.mass = 0.2
    c.tension_stiffness = cloth.get('stretch', 14)
    c.compression_stiffness = 8
    c.shear_stiffness = 3
    c.bending_stiffness = cloth.get('bend', 0.03)
    c.vertex_group_mass = 'pin'
    c.pin_stiffness = 1
    c.air_damping = 2
    m.collision_settings.distance_min = 0.004
    m.collision_settings.collision_quality = 4
    m.collision_settings.use_self_collision = False
    bpy.ops.object.effector_add(type='TURBULENCE', location=(0, 1.1, 0))
    e = bpy.context.object
    f = e.field
    f.size, f.noise = 0.09, 1.5
    for at, k in ((1, 9), (int(frames * 0.5), 9), (int(frames * 0.8), 0)):
        f.strength = k * cloth.get('gust', 1)
        f.keyframe_insert('strength', frame=at)
    sc.gravity = (0, -9.81, 0)
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    for k in range(1, frames + 1):
        sc.frame_set(k)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    out = bpy.data.objects.new(o.name + ' hung', me)
    bpy.context.collection.objects.link(out)
    for n in NAMES + ['pin']:
        if n not in out.vertex_groups:
            out.vertex_groups.new(name=n)
    bpy.data.objects.remove(e)
    bpy.data.objects.remove(o)
    print(out.name, len(me.polygons), 'faces')
    return out


def shorts(q, whole, J, hem):
    at = dict(zip(NAMES, J))
    waist = q['p'][np.unique(np.concatenate(q['f']))][:, 1].max()
    crotch = at['pelvis'][1] - 0.075
    o = raw(q, 'shorts')
    cut(o, (0, hem, 0), (0, -1, 0))
    # Cut wide: each leg away from its own thigh, the seat a little.
    for v in o.data.vertices:
        c = v.co
        s = 1 if c.x > 0 else -1
        leg = np.clip((crotch + 0.09 - c.y) / 0.16, 0, 1)
        t = np.clip((at['thighL'][1] - c.y) / (at['thighL'][1] - at['shinL'][1]), 0, 1)
        mid = at['thighL'] * (1 - t) + at['shinL'] * t
        x, z = mid[0] * s, mid[2]
        k = 0.05 + 0.2 * leg
        d = np.array([c.x - x * leg, c.z - z])
        c.x, c.z = c.x + d[0] * k, c.z + d[1] * k
        c.x = max(0.004, c.x * s) * s if c.y < crotch - 0.005 else c.x
    F = [f for f in whole['f'] if whole['regions'][f[0]] != 255]
    legs = [f for f in F if 0.3 < whole['p'][f][:, 1].mean() < waist + 0.05 and abs(whole['p'][f][:, 0]).max() < 0.24]
    b = solid('legs', whole['p'], legs, 0.004)
    out = hang(o, lambda c: 1.0 if c.y > waist - 0.05 else 0.0, 45, stretch=16, bend=0.05, gust=0.5)
    bpy.data.objects.remove(b)
    return out


def jersey(q, whole, under, loose=1.17):
    F = [f for f in whole['f'] if whole['p'][f][:, 1].min() > 0.55 and whole['regions'][f[0]] != 255]
    a = solid('body', whole['p'], F, 0.004)
    under.modifiers.new('c', 'COLLISION')
    under.collision.thickness_outer = 0.005
    under.collision.cloth_friction = 6
    p = q['p']
    u = np.unique(np.concatenate(q['f']))
    lo, hi = p[u][:, 1].min(), p[u][:, 1].max()
    mz = p[u][:, 2].mean()
    k = 1 + (loose - 1) * np.clip((hi - 0.05 - p[:, 1]) / (hi - lo), 0, 1)
    arms = q['w'][:, [NAMES.index(n) for n in ('armL', 'armR', 'bicepsL', 'bicepsR')]].sum(1)
    for i in u:
        trunk = 1 - np.clip(arms[i] * 1.5, 0, 1)
        s = 1 + (k[i] - 1) * trunk
        p[i, 0] *= s
        p[i, 2] = mz + (p[i, 2] - mz) * s
    low = np.clip((hi - 0.28 - p[:, 1]) / (hi - 0.28 - lo), 0, 1)
    p[u, 1] -= 0.05 * low[u] * (abs(p[u, 0]) < 0.2)
    # Sleeves: a little wider and longer than a tight one.
    for s, sg in (('L', 1), ('R', -1)):
        W = q['w'][:, NAMES.index('arm' + s)] + q['w'][:, NAMES.index('biceps' + s)]
        c = np.average(p[u], axis=0, weights=np.maximum(W[u], 1e-6))
        ax = np.array([0.72 * sg, -0.69, 0])
        for i in u:
            if W[i] < 0.05:
                continue
            r = p[i] - c
            al = r @ ax
            out = r - al * ax
            g = np.clip(W[i], 0, 1)
            open_ = np.clip(0.5 + al / 0.14, 0, 1)
            p[i] = c + ax * (al * (1 + 0.3 * g * (al > 0))) + out * (1 + 0.24 * g * open_)
    o = raw(q, 'jersey')

    def pins(c):
        if c.y > hi - 0.045 and abs(c.x) < 0.11:
            return 1.0
        return 0.4 if c.y > hi - 0.075 and abs(c.x) < 0.16 else 0.0

    out = hang(o, pins, 60)
    bpy.data.objects.remove(a)
    return out


def hems(o, inside, depth=0.05):
    """The inner side of the cloth near its open edges, so that nobody sees through a sleeve."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    edge = np.array([e.verts[0].co[:] for e in bm.edges if e.is_boundary])
    from mathutils.kdtree import KDTree

    t = KDTree(len(edge))
    for i, c in enumerate(edge):
        t.insert(c, i)
    t.balance()
    bm.normal_update()
    far = [f for f in bm.faces if t.find(f.calc_center_median())[2] > depth or not inside(f.calc_center_median())]
    bmesh.ops.delete(bm, geom=far, context='FACES')
    for v in bm.verts:
        v.co -= v.normal * 0.0015
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(o.name + ' inside')
    bm.to_mesh(me)
    bm.free()
    q = bpy.data.objects.new(o.name.split()[0] + 'in', me)
    bpy.context.collection.objects.link(q)
    for n in NAMES:
        q.vertex_groups.new(name=n)
    return q


def band(name, whole, a, b, start, end, thick, place, rows):
    """A ring around the limb from joint `a` to joint `b`, between two distances from `a`.
    `thick(t, front)` is its thickness; `place` its row of the atlas."""
    ax = (b - a) / np.linalg.norm(b - a)
    p = whole['p']
    t = (p - a) @ ax
    r = np.linalg.norm(p - a - t[:, None] * ax, axis=1)
    near = (t > start - 0.05) & (t < end + 0.05) & (r < 0.11) & (whole['regions'] != 255)
    f = [g for g in whole['f'] if near[g].all()]
    u = np.unique(np.concatenate(f))
    n = np.zeros_like(p)
    for g in f:
        c = np.cross(p[g[1]] - p[g[0]], p[g[2]] - p[g[0]])
        n[g] += c
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    q = p.copy()
    for i in u:
        q[i] += n[i] * thick((t[i] - start) / (end - start), n[i][2])
    me = bpy.data.meshes.new(name)
    new = -np.ones(len(p), int)
    new[u] = np.arange(len(u))
    me.from_pydata(q[u].tolist(), [], [new[g].tolist() for g in f])
    me.uv_layers.new()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    for i, m in enumerate(NAMES):
        g = o.vertex_groups.new(name=m)
        for v in np.nonzero(whole['w'][u, i] > 1e-4)[0]:
            g.add([int(v)], float(whole['w'][u[v], i]), 'REPLACE')
    cut(o, a + ax * start, -ax)
    cut(o, a + ax * end, ax)
    bm = bmesh.new()
    bm.from_mesh(me)
    # The edges turn in towards the skin.
    rim = [e for e in bm.edges if e.is_boundary]
    new = bmesh.ops.extrude_edge_only(bm, edges=rim)['geom']
    for v in new:
        if isinstance(v, bmesh.types.BMVert):
            c = np.array(v.co[:]) - a
            k = c @ ax
            out = c - k * ax
            L = np.linalg.norm(out)
            v.co = (a + ax * k + out * (1 - 0.007 / L)).tolist()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ul = bm.loops.layers.uv.verify()
    x, y, w, h = place
    side = np.cross(ax, [0, 0, 1.0])
    side /= np.linalg.norm(side)
    fwd = np.cross(side, ax)
    for g in bm.faces:
        g.smooth = True
        c = np.array(g.calc_center_median()[:]) - a
        mid = np.arctan2(c @ side, c @ fwd)
        for l in g.loops:
            c = np.array(l.vert.co[:]) - a
            an = np.arctan2(c @ side, c @ fwd)
            an += round((mid - an) / (2 * np.pi)) * 2 * np.pi
            u_ = 0.5 + an / (2 * np.pi) * 0.86
            v_ = np.clip((c @ ax - start) / (end - start), 0.0, 1.0)
            l[ul].uv = (x + np.clip(u_, 0, 1) * w, 1 - (y + (rows[0] + v_ * (rows[1] - rows[0])) * h))
    bm.to_mesh(me)
    bm.free()
    return o
