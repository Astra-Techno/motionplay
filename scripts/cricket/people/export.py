"""Blender helpers, corner shade and the glb file: solid, cut-out and light shapes on one skeleton."""

import json
import struct

import bpy
import numpy as np

from shapes import BONES, NAMES


def to_blender(name, q, ratio=1.0, place=None):
    """`place` turns a part's own picture places into places in the atlas."""
    me = bpy.data.meshes.new(name)
    used = np.unique(np.concatenate(q['f']))
    new = -np.ones(len(q['p']), int)
    new[used] = np.arange(len(used))
    me.from_pydata(q['p'][used].tolist(), [], [new[f].tolist() for f in q['f']])
    uv = np.concatenate([q['uv'][f] for f in q['fu']])
    if place is not None:
        uv = place(uv)
    me.uv_layers.new().data.foreach_set('uv', uv.ravel().astype(np.float32))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    for i, n in enumerate(NAMES):
        g = o.vertex_groups.new(name=n)
        w = q['w'][used, i]
        for v in np.nonzero(w > 1e-4)[0]:
            g.add([int(v)], float(w[v]), 'REPLACE')
    if ratio < 1:
        thin(o, ratio)
    return o


def thin(o, ratio):
    m = o.modifiers.new('thin', 'DECIMATE')
    m.ratio = ratio
    m.use_collapse_triangulate = True
    return o


def copy(o, ratio, name=None):
    q = o.copy()
    q.data = o.data.copy()
    q.name = name or o.name
    q.modifiers.clear()
    bpy.context.scene.collection.objects.link(q)
    return thin(q, ratio) if ratio < 1 else q


def extract(objs):
    """Unique corners: position, normal, atlas place, four strongest bones."""
    P, N, U, I, Wt, T, tag = [], [], [], [], [], [], []
    base = 0
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        me = o.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        nv = len(me.vertices)
        co = np.zeros(nv * 3, np.float32)
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        w = np.zeros((nv, len(NAMES)))
        idx = {g.index: NAMES.index(g.name) for g in o.vertex_groups if g.name in NAMES}
        for v in me.vertices:
            for g in v.groups:
                if g.group in idx:
                    w[v.index, idx[g.group]] = g.weight
        li = np.zeros(len(me.loop_triangles) * 3, int)
        me.loop_triangles.foreach_get('loops', li)
        lv = np.zeros(len(me.loops), int)
        me.loops.foreach_get('vertex_index', lv)
        uv = np.zeros(len(me.loops) * 2, np.float32)
        me.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        tri = lv[li].reshape(-1, 3)
        fn = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
        ok = np.linalg.norm(fn, axis=1) > 1e-12
        li = li.reshape(-1, 3)[ok].ravel()
        tri, fn = tri[ok], fn[ok]
        vn = np.zeros_like(co)
        for k in range(3):
            np.add.at(vn, tri[:, k], fn)
        vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
        key = np.concatenate([lv[li][:, None], np.round(uv[li] * 8192).astype(int)], 1)
        _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        v = lv[li][ix]
        P.append(co[v])
        N.append(vn[v])
        U.append(uv[li][ix])
        top = np.argsort(-w[v], 1)[:, :4]
        ww = np.take_along_axis(w[v], top, 1)
        ww /= ww.sum(1, keepdims=True) + 1e-9
        I.append(top)
        Wt.append(ww)
        T.append(inv.reshape(-1, 3) + base)
        tag += [o.name.split('.')[0]] * len(v)
        base += len(v)
        print('  ', o.name, len(tri), 'triangles', len(v), 'corners')
    c = np.concatenate
    return dict(p=c(P), n=c(N), uv=c(U), j=c(I), w=c(Wt), t=c(T), tag=np.array(tag))


def occlusion(m, samples=80, reach=0.45, clear=('lashes', 'brows')):
    """How much open sky each corner sees, by rays."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    solid = [t for t in m['t'].tolist() if m['tag'][t[0]] not in clear]
    tree = BVHTree.FromPolygons(m['p'].tolist(), solid)
    r = np.random.default_rng(1)
    d = r.normal(size=(samples, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    d[:, 1] = d[:, 1] * 0.8 + 0.2
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    key = np.concatenate([np.round(m['p'] * 1e4), np.round(m['n'] * 4)], 1).astype(int)
    _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    out = np.ones(len(ix))
    for a, i in enumerate(ix):
        n = m['n'][i]
        o = Vector(m['p'][i] + n * 0.003)
        s = t = 0
        for v in d:
            c = float(v @ n)
            if c <= 0.02:
                continue
            t += c
            h = tree.ray_cast(o, Vector(v), reach)
            s += c * (1 if h[0] is None else min(1, h[3] / reach) ** 0.7 * 0.9)
        out[a] = s / max(t, 1e-6)
    return out[inv.ravel()]


def glb(path, J, shapes):
    """`shapes`: list of (name, mesh, triangles to use, full). A light one has no picture places or
    shade unless `full`. Numbers are packed small: pictures, weights and shade as whole numbers."""
    buf, views, acc = b'', [], []

    def add(a, ty, ct, target=None, mm=False, norm=False):
        nonlocal buf
        buf += b'\0' * (-len(buf) % 4)
        views.append(
            dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes, **({'target': target} if target else {}))
        )
        buf += a.tobytes()
        d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty)
        if mm:
            d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        if norm:
            d['normalized'] = True
        acc.append(d)
        return len(acc) - 1

    made, meshes = {}, []
    for name, m, t, full in shapes:
        key = (id(m), full)
        if key not in made:
            w = np.round(m['w'] * 255).astype(int)
            w[:, 0] += 255 - w.sum(1)
            at = dict(
                POSITION=add(m['p'].astype('<f4'), 'VEC3', 5126, 34962, True),
                JOINTS_0=add(m['j'].astype('u1'), 'VEC4', 5121, 34962),
                WEIGHTS_0=add(w.astype('u1'), 'VEC4', 5121, 34962, norm=True),
            )
            if full:
                c = np.stack([m['ao']] * 3 + [m['flap']], 1)
                at.update(
                    NORMAL=add(m['n'].astype('<f4'), 'VEC3', 5126, 34962),
                    TEXCOORD_0=add(
                        np.round(np.clip(m['uv'], 0, 1) * 65535).astype('<u2'), 'VEC2', 5123, 34962, norm=True
                    ),
                    COLOR_0=add(np.round(np.clip(c, 0, 1) * 255).astype('u1'), 'VEC4', 5121, 34962, norm=True),
                )
            made[key] = at
        meshes.append(
            dict(
                name=name,
                primitives=[
                    dict(attributes=made[key], indices=add(t.astype('<u2').ravel(), 'SCALAR', 5123, 34963))
                ],
            )
        )
    nodes = []
    for i, (n, par) in enumerate(BONES):
        o = J[i] - (J[NAMES.index(par)] if par else 0)
        kids = [k for k, (_, q) in enumerate(BONES) if q == n]
        nodes.append(dict(name=n, translation=o.tolist(), **({'children': kids} if kids else {})))
    nodes += [dict(name=s[0], mesh=i, skin=0) for i, s in enumerate(shapes)]
    ib = np.tile(np.eye(4, dtype='<f4'), (len(J), 1, 1))
    ib[:, 3, :3] = -J
    g = dict(
        asset=dict(version='2.0'),
        scene=0,
        scenes=[dict(nodes=[0] + [len(BONES) + i for i in range(len(shapes))])],
        nodes=nodes,
        meshes=meshes,
        skins=[dict(joints=list(range(len(BONES))), skeleton=0, inverseBindMatrices=add(ib, 'MAT4', 5126))],
        accessors=acc,
        bufferViews=views,
    )
    write(path, g, buf)


def plain_glb(path, things):
    """Things without bones: list of (name, mesh)."""
    buf, views, acc, meshes = b'', [], [], []

    def add(a, ty, ct, target, mm=False, norm=False):
        nonlocal buf
        buf += b'\0' * (-len(buf) % 4)
        views.append(dict(buffer=0, byteOffset=len(buf), byteLength=a.nbytes, target=target))
        buf += a.tobytes()
        d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty)
        if mm:
            d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        if norm:
            d['normalized'] = True
        acc.append(d)
        return len(acc) - 1

    for name, m in things:
        c = np.stack([m['ao']] * 3 + [np.ones(len(m['p']))], 1)
        at = dict(
            POSITION=add(m['p'].astype('<f4'), 'VEC3', 5126, 34962, True),
            NORMAL=add(m['n'].astype('<f4'), 'VEC3', 5126, 34962),
            TEXCOORD_0=add(m['uv'].astype('<f4'), 'VEC2', 5126, 34962),
            COLOR_0=add(np.round(np.clip(c, 0, 1) * 255).astype('u1'), 'VEC4', 5121, 34962, norm=True),
        )
        meshes.append(
            dict(
                name=name,
                primitives=[
                    dict(attributes=at, indices=add(m['t'].astype('<u2').ravel(), 'SCALAR', 5123, 34963))
                ],
            )
        )
    g = dict(
        asset=dict(version='2.0'),
        scene=0,
        scenes=[dict(nodes=list(range(len(things))))],
        nodes=[dict(name=n, mesh=i) for i, (n, _) in enumerate(things)],
        meshes=meshes,
        accessors=acc,
        bufferViews=views,
    )
    write(path, g, buf)


def write(path, g, buf):
    buf += b'\0' * (-len(buf) % 4)
    g['buffers'] = [dict(byteLength=len(buf))]
    j = json.dumps(g, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    with open(path, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, 28 + len(j) + len(buf)))
        f.write(struct.pack('<I', len(j)) + b'JSON' + j + struct.pack('<I', len(buf)) + b'BIN\0' + buf)
    print(path, (28 + len(j) + len(buf)) // 1024, 'KB')
