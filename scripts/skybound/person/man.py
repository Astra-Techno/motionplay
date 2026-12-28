"""Dressed man -> one skinned mesh in two detail levels, atlas, skeleton and recorded run."""

import json
import struct
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from human import B, BM, body, curl, faces, fit, joint, rot, weights
from paint import hair, im, outfit, skin

# An invented man: a blend of MakeHuman's sample bodies, not a likeness of anyone.
MIX = {
    'macrodetails/caucasian-male-young': 0.6,
    'macrodetails/african-male-young': 0.15,
    'macrodetails/asian-male-young': 0.25,
    'macrodetails/universal-male-young-averagemuscle-averageweight': 0.45,
    'macrodetails/universal-male-young-maxmuscle-averageweight': 0.4,
    'macrodetails/universal-male-young-averagemuscle-minweight': 0.15,
    'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': 0.6,
    'macrodetails/height/male-young-averagemuscle-averageweight-maxheight': 0.2,
    'torso/torso-vshape-incr': 0.25,
    'head/head-rectangular': 0.25,
    'chin/chin-width-incr': 0.25,
    'chin/chin-prominent-incr': 0.15,
    'mouth/mouth-upperlip-volume-decr': 0.35,
    'mouth/mouth-lowerlip-volume-decr': 0.25,
    'mouth/mouth-angles-up': 0.2,
    'nose/nose-width1-decr': 0.2,
    'nose/nose-hump-incr': 0.15,
    'eyebrows/eyebrows-trans-down': 0.15,
    'eyebrows/eyebrows-angle-down': 0.2,
}
BONES = [('pelvis', None), ('spine', 'pelvis'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck')]
for s in 'LR':
    BONES += [
        ('clavicle' + s, 'chest'),
        ('arm' + s, 'clavicle' + s),
        ('fore' + s, 'arm' + s),
        ('hand' + s, 'fore' + s),
        ('thigh' + s, 'pelvis'),
        ('shin' + s, 'thigh' + s),
        ('foot' + s, 'shin' + s),
        ('toe' + s, 'foot' + s),
    ]
NAMES = [b for b, _ in BONES]
HEAD = dict(pelvis='spine05', spine='spine04', chest='spine02', neck='neck01', head='head')
for s in 'LR':
    HEAD.update(
        {
            'clavicle' + s: 'clavicle.' + s,
            'arm' + s: 'upperarm01.' + s,
            'fore' + s: 'lowerarm01.' + s,
            'hand' + s: 'wrist.' + s,
            'thigh' + s: 'upperleg01.' + s,
            'shin' + s: 'lowerleg01.' + s,
            'foot' + s: 'foot.' + s,
            'toe' + s: 'toe3-1.' + s,
        }
    )


def group(n):
    par = {b['name']: b['parent'] for b in BM['bones']}
    back = {v: k for k, v in HEAD.items()}
    back.update({'root': 'pelvis', 'pelvis.L': 'pelvis', 'pelvis.R': 'pelvis', 'spine03': 'spine'})
    while n not in back:
        if n.startswith('toe'):
            return 'toe' + n[-1]
        n = par[n]
    return back[n]


def build(outfit='male_casualsuit04', shoes='shoes02', hairdo='short01', brow='009', mix=MIX, height=1.77):
    p = body(mix)
    p = curl(p)
    W = weights()
    G = np.zeros((len(p), len(NAMES)))
    for i, b in enumerate(BM['bones']):
        G[:, NAMES.index(group(b['name']))] += W[:, i]
    parts = {
        'outfit': fit('outfit_' + outfit, p),
        'shoes': fit('shoes_' + shoes, p),
        'hair': fit('hair_' + hairdo, p),
        'brows': fit('eyebrows_eyebrow' + brow, p),
        'lashes': fit('eyelashes_eyelashes01', p),
        'eyes': fit('eyes_low-poly', p),
    }
    for q in parts.values():
        q['w'] = np.maximum((G[q['refs']] * q['rw'][:, :, None]).sum(1), 0)
    for k in ('hair', 'brows', 'lashes', 'eyes'):
        parts[k]['w'][:] = 0
        parts[k]['w'][:, NAMES.index('head')] = 1
    kill = np.zeros(len(p), bool)
    for q in parts.values():
        kill[q['kill']] = True
    F = faces(None, B['faceVerts'], B['faceUVs'], B['uvs'].reshape(-1, 2))
    Fv = B['faceVerts'].reshape(-1, 4)
    keep = [i for i in range(len(Fv)) if not kill[Fv[i]].all()]
    parts['skin'] = dict(p=p, w=G, f=[F['f'][i] for i in keep], fu=[F['fu'][i] for i in keep], uv=F['uv'])
    # The head has its own, sharper place in the atlas.
    sk = parts['skin']
    u = sk['uv']
    isface = [all(u[i][0] > 0.635 and 0.14 < u[i][1] < 0.83 for i in f) for f in sk['fu']]
    face = dict(
        sk,
        f=[f for f, a in zip(sk['f'], isface) if a],
        fu=[f for f, a in zip(sk['fu'], isface) if a],
        uv=(u - [0.635, 0.14]) / [0.365, 0.69],
    )
    sk['f'] = [f for f, a in zip(sk['f'], isface) if not a]
    sk['fu'] = [f for f, a in zip(sk['fu'], isface) if not a]
    parts['face'] = face
    J = np.stack([joint(p, HEAD[n] + '____head') for n in NAMES]) * 0.1
    J[0] = (joint(p, 'upperleg01.L____head') + joint(p, 'upperleg01.R____head')) * 0.05
    floor = parts['shoes']['p'][:, 1].min() * 0.1
    tall = height / (parts['hair']['p'][:, 1].max() * 0.1 - floor)
    for q in parts.values():
        q['p'] = (q['p'] * 0.1 - [0, floor, 0]) * tall
        q['w'] /= q['w'].sum(1, keepdims=True) + 1e-9
    J = J - [0, floor, 0]
    toe = np.stack([joint(p, f'toe3-3.{s}____tail') for s in 'LR']) * 0.1 - [0, floor, 0]
    knuckle = np.stack([joint(p, f'finger3-1.{s}____head') for s in 'LR']) * 0.1 - [0, floor, 0]
    return parts, J * tall, toe * tall, knuckle * tall


# --- atlas: where each texture sits, as x, y, w, h of the whole -----------------------------------
PLACE = {
    'outfit': (0, 0, 0.5, 0.5),
    'face': (0.5, 0, 0.25, 0.5),
    'skin': (0.75, 0, 0.25, 0.5),
    'hair': (0, 0.5, 0.5, 0.5),
    'shoes': (0.5, 0.5, 0.25, 0.25),
    'pack': (0.75, 0.5, 0.25, 0.25),
    'eyes': (0.5, 0.75, 0.125, 0.125),
    'brows': (0.5, 0.875, 0.25, 0.125),
    'lashes': (0.625, 0.75, 0.125, 0.125),
}


def fill(a, n=6):
    """Colour flows outwards from the opaque part, so that smaller copies keep clean edges."""
    c, al = a[..., :3].copy(), a[..., 3:].copy()
    c[al[..., 0] < 0.35] = 0
    m = (al >= 0.35).astype(np.float32)
    out, mm = c.copy(), m.copy()
    for k in range(n):
        r = 2**k
        f = lambda q: np.stack(
            [
                np.asarray(
                    Image.fromarray((np.clip(q[..., i], 0, 1) * 255).astype('u1')).filter(
                        ImageFilter.BoxBlur(r)
                    )
                ).astype(np.float32)
                / 255
                for i in range(q.shape[-1])
            ],
            -1,
        )
        cc, cm = f(c * m), f(m)
        new = (mm < 0.5) & (cm > 1e-3)
        out = np.where(new, cc / np.maximum(cm, 1e-3), out)
        mm = np.where(new, 1, mm)
    return np.concatenate([out, al], -1)


def only(a, q, flat, grow=10):
    """Keeps just the painted skin that is really seen; the rest becomes plain colour."""
    h, w = a.shape[:2]
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)
    for f in q['fu']:
        d.polygon([(float(q['uv'][i][0] * w), float((1 - q['uv'][i][1]) * h)) for i in f], fill=255)
    m = (
        np.asarray(m.filter(ImageFilter.MaxFilter(2 * grow + 1)).filter(ImageFilter.GaussianBlur(4))).astype(
            np.float32
        )[..., None]
        / 255
    )
    return a * m + np.array(flat, np.float32) * (1 - m)


def atlas(
    size,
    parts,
    shoes='shoes02',
    hairdo='short01',
    brow='009',
    tone=skin,
    coat=outfit,
    boots=(1.12, 1.0, 0.86),
    locks=hair,
):
    A = np.zeros((size, size, 4), np.float32)
    rgb = lambda a: np.concatenate([a, np.ones_like(a[..., :1])], -1)
    br = im(f'eyebrows_eyebrow{brow}.png', 'RGBA')
    br[..., :3] = 0.035
    la = im('eyelashes_eyelashes01.png', 'RGBA')
    la[..., :3] = 0.02
    ey = im('eyes_darkbrown.png', 'RGBA')
    ey[..., 3] = 1
    sk = tone()
    flat = np.median(sk[int(0.3 * 2048) : int(0.4 * 2048), int(0.3 * 2048) : int(0.4 * 2048)], (0, 1))
    H = 2048
    fc = sk[int(round(0.17 * H)) : int(round(0.86 * H)), int(round(0.635 * H)) :]
    of = coat()
    hh = of.shape[0]
    of[int(0.965 * hh) :, int(0.8 * hh) :] = np.median(of[int(0.95 * hh) :, : int(0.05 * hh)], (0, 1))
    src = {
        'outfit': rgb(of),
        'skin': rgb(only(sk, parts['skin'], flat)),
        'face': rgb(only(fc, parts['face'], flat)),
        'hair': locks(hairdo),
        'shoes': rgb(np.clip(im(f'outfit_{shoes}.jpg') * list(boots), 0, 1)),
        'eyes': ey,
        'brows': br,
        'lashes': la,
    }
    for k, a in src.items():
        if k in ('hair', 'brows', 'lashes'):
            a = fill(a)
        x, y, w, h = [int(round(v * size)) for v in PLACE[k]]
        r = np.stack(
            [
                np.asarray(Image.fromarray(a[..., i].astype(np.float32)).resize((w, h), Image.LANCZOS))
                for i in range(4)
            ],
            -1,
        )
        A[y : y + h, x : x + w] = np.clip(r, 0, 1)
    return A


def joined(parts, names, ratio):
    """Blender object of some parts, thinned to `ratio` of the faces. Corners carry atlas places."""
    out = []
    for k in names:
        q = parts[k]
        me = bpy.data.meshes.new(k)
        used = np.unique(np.concatenate(q['f']))
        new = -np.ones(len(q['p']), int)
        new[used] = np.arange(len(used))
        me.from_pydata(q['p'][used].tolist(), [], [new[f].tolist() for f in q['f']])
        ul = me.uv_layers.new()
        uv = np.concatenate([q['uv'][f] for f in q['fu']])
        x, y, w, h = PLACE[k]
        uv = np.stack([x + np.clip(uv[:, 0], 0, 1) * w, 1 - (y + (1 - np.clip(uv[:, 1], 0, 1)) * h)], 1)
        ul.data.foreach_set('uv', uv.ravel().astype(np.float32))
        o = bpy.data.objects.new(k, me)
        bpy.context.collection.objects.link(o)
        for i, n in enumerate(NAMES):
            g = o.vertex_groups.new(name=n)
            w = q['w'][used, i]
            for v in np.nonzero(w > 1e-4)[0]:
                g.add([int(v)], float(w[v]), 'REPLACE')
        r = ratio.get(k, 1)
        if r < 1:
            m = o.modifiers.new('thin', 'DECIMATE')
            m.ratio = r
            m.use_collapse_triangulate = True
        out.append(o)
    return out


def extract(objs):
    """Unique corners: position, normal, atlas place, four strongest bones."""
    P, N, U, I, Wt, T = [], [], [], [], [], []
    base = 0
    dg = bpy.context.evaluated_depsgraph_get()
    tag = []
    for o in objs:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        me.calc_loop_triangles()
        nv = len(me.vertices)
        co = np.zeros(nv * 3, np.float32)
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        w = np.zeros((nv, len(NAMES)))
        for v in me.vertices:
            for g in v.groups:
                if g.group < len(NAMES):
                    w[v.index, g.group] = g.weight
        li = np.zeros(len(me.loop_triangles) * 3, int)
        me.loop_triangles.foreach_get('loops', li)
        lv = np.zeros(len(me.loops), int)
        me.loops.foreach_get('vertex_index', lv)
        uv = np.zeros(len(me.loops) * 2, np.float32)
        me.uv_layers[0].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        tri = lv[li].reshape(-1, 3)
        fn = np.cross(co[tri[:, 1]] - co[tri[:, 0]], co[tri[:, 2]] - co[tri[:, 0]])
        vn = np.zeros_like(co)
        for k in range(3):
            np.add.at(vn, tri[:, k], fn)
        vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
        key = np.concatenate([lv[li][:, None], np.round(uv[li] * 8192).astype(int)], 1)
        uq, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        v = lv[li][ix]
        P.append(co[v])
        N.append(vn[v])
        U.append(uv[li][ix])
        wt = w[v]
        top = np.argsort(-wt, 1)[:, :4]
        ww = np.take_along_axis(wt, top, 1)
        ww /= ww.sum(1, keepdims=True) + 1e-9
        I.append(top)
        Wt.append(ww)
        T.append(inv.reshape(-1, 3) + base)
        tag += [o.name.split('.')[0]] * len(v)
        base += len(v)
        print('  ', o.name, len(tri), 'triangles', len(v), 'corners')
    return dict(
        p=np.concatenate(P),
        n=np.concatenate(N),
        uv=np.concatenate(U),
        j=np.concatenate(I),
        w=np.concatenate(Wt),
        t=np.concatenate(T),
        tag=np.array(tag),
    )


def occlusion(m, samples=96):
    """How much open sky each corner sees, by rays; hair and lashes do not block."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector

    solid = [t for t in m['t'].tolist() if m['tag'][t[0]] not in ('lashes', 'brows')]
    tree = BVHTree.FromPolygons(m['p'].tolist(), solid)
    r = np.random.default_rng(1)
    d = r.normal(size=(samples, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    d[:, 1] = d[:, 1] * 0.8 + 0.2
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    key = np.round(m['p'] * 1e4).astype(int)
    uq, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    out = np.ones(len(ix))
    for a, i in enumerate(ix):
        n = m['n'][i]
        o = Vector(m['p'][i] + n * 0.004)
        s = t = 0
        for v in d:
            c = float(v @ n)
            if c <= 0.02:
                continue
            t += c
            h = tree.ray_cast(o, Vector(v), 0.45)
            s += c * (1 if h[0] is None else min(1, h[3] / 0.45) ** 0.7 * 0.9)
        out[a] = s / max(t, 1e-6)
    return out[inv.ravel()]


# --- skeleton -------------------------------------------------------------------------------------
def unit(v):
    return v / np.linalg.norm(v)


def turn(a, b):
    a, b = unit(a), unit(b)
    c = np.cross(a, b)
    s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-8 else rot(c / s, np.arctan2(s, a @ b))


def canonical(J, toe, knuckle):
    """For every bone the turn from the modelled stance to a soldier's: arms and legs straight down."""
    C = {n: np.eye(3) for n in NAMES}
    at = {n: J[i] for i, n in enumerate(NAMES)}
    down = np.array([0, -1.0, 0])
    for k, s in enumerate('LR'):
        u = at['fore' + s] - at['arm' + s]
        f = at['hand' + s] - at['fore' + s]
        R = turn(u, down)
        q = R @ f
        spin = np.arctan2(q[0], q[2])
        R = rot(np.array([0, 1.0, 0]), -spin) @ R  # the elbow bends straight ahead
        C['arm' + s] = R
        C['fore' + s] = turn(R @ f, down) @ R
        h = C['fore' + s] @ (knuckle[k] - at['hand' + s])
        C['hand' + s] = turn(h, down) @ C['fore' + s]
        t = at['shin' + s] - at['thigh' + s]
        R = turn(t, down)
        C['thigh' + s] = R
        C['shin' + s] = turn(R @ (at['foot' + s] - at['shin' + s]), down) @ R
        ft = toe[k] - at['foot' + s]
        a = np.arctan2(ft[0], ft[2])
        C['foot' + s] = C['toe' + s] = rot(np.array([0, 1.0, 0]), -a)
    return C


def quat(R):
    m = R
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2
        q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m)))
        j, k = (i + 1) % 3, (i + 2) % 3
        s = np.sqrt(max(0, m[i, i] - m[j, j] - m[k, k] + 1)) * 2
        q = [0] * 4
        q[i] = s / 4
        q[j] = (m[j, i] + m[i, j]) / s
        q[k] = (m[k, i] + m[i, k]) / s
        q[3] = (m[k, j] - m[j, k]) / s
    q = np.array(q)
    return q / np.linalg.norm(q) * (1 if q[3] >= 0 else -1)


def mat(q):
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


RUN = dict(pelvis='Hips', spine='Spine1', chest='Spine2', neck='Neck', head='Head')
for s, S in (('L', 'Left'), ('R', 'Right')):
    RUN.update(
        {
            'clavicle' + s: S + 'Shoulder',
            'arm' + s: S + 'Arm',
            'fore' + s: S + 'ForeArm',
            'hand' + s: S + 'Hand',
            'thigh' + s: S + 'UpLeg',
            'shin' + s: S + 'Leg',
            'foot' + s: S + 'Foot',
            'toe' + s: S + 'Foot',
        }
    )


def recorded(frames=32):
    """The recorded run (CMU motion capture) as turns away from the soldier's stance."""
    d = json.load(open(Path(__file__).with_name('run-recording.json')))
    R = np.array(d['rot'])
    H = np.array(d['hips'])
    n = len(R) - 1
    out = np.zeros((frames, len(NAMES), 4))
    hip = np.zeros((frames, 3))
    z = lambda a: rot(np.array([0, 0, 1.0]), np.radians(a))
    for f in range(frames):
        t = f / frames * n
        i = int(t)
        a = t - i
        D = {}
        for b, name in enumerate(NAMES):
            k = d['bones'].index(RUN[name])
            q0, q1 = R[i, k], R[i + 1, k]
            q1 = q1 * (1 if q0 @ q1 >= 0 else -1)
            m = mat(unit(q0 * (1 - a) + q1 * a))
            sg = 1 if name[-1] == 'L' else -1
            if name[:-1] in ('arm', 'fore', 'hand'):
                m = m @ z(90 * sg)
            elif name[:-1] in ('thigh', 'shin'):
                m = m @ z(20 * sg)
            D[name] = m
            par = dict(BONES)[name]
            out[f, b] = quat(D[par].T @ m if par else m)
        hip[f] = H[i] * (1 - a) + H[i + 1] * a
    return out, hip


def glb(m, J, path, thin):
    buf = b''
    views = []
    acc = []

    def add(a, ty, ct, target=None, mm=False, norm=False):
        nonlocal buf
        while len(buf) % 4:
            buf += b'\0'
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

    at = dict(
        POSITION=add(m['p'].astype('<f4'), 'VEC3', 5126, 34962, True),
        NORMAL=add(m['n'].astype('<f4'), 'VEC3', 5126, 34962),
        TEXCOORD_0=add(m['uv'].astype('<f4'), 'VEC2', 5126, 34962),
        JOINTS_0=add(m['j'].astype('u1'), 'VEC4', 5121, 34962),
        WEIGHTS_0=add(m['w'].astype('<f4'), 'VEC4', 5126, 34962),
        COLOR_0=add(np.stack([m['ao']] * 3 + [m['flap']], 1).astype('<f4'), 'VEC4', 5126, 34962),
    )
    cut = np.isin(m['tag'][m['t'][:, 0]], ['hair', 'brows', 'lashes'])
    prims = []
    for c in (False, True):
        prims.append(
            dict(attributes=at, indices=add(m['t'][cut == c].astype('<u2').ravel(), 'SCALAR', 5123, 34963))
        )
    low = dict(
        POSITION=add(thin['p'].astype('<f4'), 'VEC3', 5126, 34962, True),
        JOINTS_0=add(thin['j'].astype('u1'), 'VEC4', 5121, 34962),
        WEIGHTS_0=add(thin['w'].astype('<f4'), 'VEC4', 5126, 34962),
    )
    prims.append(dict(attributes=low, indices=add(thin['t'].astype('<u2').ravel(), 'SCALAR', 5123, 34963)))
    ib = np.tile(np.eye(4, dtype='<f4'), (len(J), 1, 1))
    ib[:, 3, :3] = -J
    nodes = []
    for i, (n, par) in enumerate(BONES):
        o = J[i] - (J[NAMES.index(par)] if par else 0)
        nodes.append(
            dict(name=n, translation=o.tolist(), children=[k for k, (_, q) in enumerate(BONES) if q == n])
        )
        if not nodes[-1]['children']:
            del nodes[-1]['children']
    nodes += [
        dict(name='Runner solid', mesh=0, skin=0),
        dict(name='Runner cutout', mesh=1, skin=0),
        dict(name='Runner shade', mesh=2, skin=0),
    ]
    g = dict(
        asset=dict(version='2.0'),
        scene=0,
        scenes=[dict(nodes=[0] + [len(BONES) + i for i in range(3)])],
        nodes=nodes,
        meshes=[
            dict(name='solid', primitives=[prims[0]]),
            dict(name='cutout', primitives=[prims[1]]),
            dict(name='shade', primitives=[prims[2]]),
        ],
        skins=[dict(joints=list(range(len(BONES))), skeleton=0, inverseBindMatrices=add(ib, 'MAT4', 5126))],
        accessors=acc,
        bufferViews=views,
    )
    g['buffers'] = [dict(byteLength=len(buf))]
    j = json.dumps(g, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4)
    buf += b'\0' * (-len(buf) % 4)
    open(path, 'wb').write(
        b'glTF'
        + struct.pack('<II', 2, 28 + len(j) + len(buf))
        + struct.pack('<I', len(j))
        + b'JSON'
        + j
        + struct.pack('<I', len(buf))
        + b'BIN\0'
        + buf
    )
    print(path, (28 + len(j) + len(buf)) // 1024, 'KB', len(m['t']), 'triangles')


def pictures(parts, OUT, name='runner', **look):
    a = atlas(2048, parts, **look)
    hi = Image.fromarray((a * 255 + 0.5).astype('u1'))
    hi.save(f'{OUT}/{name}.webp', quality=86, method=6, exact=True)
    hi.resize((1024, 1024), Image.BOX).save(f'{OUT}/{name}-small.webp', quality=84, method=6, exact=True)


def movement(J, toe, kn, OUT, name='run', recording=True):
    C = canonical(J, toe, kn)
    q, h = recorded()
    par = dict(BONES)
    off = [[0, 0, 0]] + [
        (C[par[n]] @ (J[k] - J[NAMES.index(par[n])])).round(4).tolist() for k, n in enumerate(NAMES) if par[n]
    ]
    json.dump(
        dict(
            rest=[quat(C[n]).round(5).tolist() for n in NAMES],
            joints=off,
            ankle=round(float(J[NAMES.index('footL')][1]), 4),
            ball=round(float(J[NAMES.index('toeL')][1]), 4),
            **(dict(run=(q * 32767).round().astype(int).reshape(len(q), -1).tolist()) if recording else {}),
        ),
        open(f'{OUT}/{name}.json', 'w'),
        separators=(',', ':'),
    )
