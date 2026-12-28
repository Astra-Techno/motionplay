"""The man runner: an explorer in a rolled-up shirt, loose cargo trousers and boots, with a canvas
backpack, a belt and pouches. An invented man, not a likeness of anyone. Built by build.py.
Shirt and trousers hang on him as real cloth; their creases, seams and dirt are painted from the fine
cloth into the picture, so that the light mesh of the game still shows them."""

import bpy
import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

import locks
import man
from human import B, faces
from kitbag import carry, dots, noise, rgb, smooth
from man import MIX as PLAIN
from man import NAMES, build, joined

MIX = {
    **PLAIN,
    'macrodetails/universal-male-young-averagemuscle-averageweight': 0.3,
    'macrodetails/universal-male-young-maxmuscle-averageweight': 0.7,
    'macrodetails/universal-male-young-averagemuscle-minweight': 0.0,
    'torso/torso-vshape-incr': 0.35,
}
FIGURE = dict(outfit='male_casualsuit03', shoes='shoes02', hairdo='short04', mix=MIX, height=1.8)
BELT = 1.035  # height of the belt's middle, in metres


def unit(v):
    return v / np.linalg.norm(v)


def at(J, n):
    return J[NAMES.index(n)]


def pieces(q):
    """Shirt and trousers are separate sheets of one outfit."""
    e = np.concatenate([[(f[0], v) for v in f[1:]] for f in q['f']])
    n = len(q['p'])
    _, tag = connected_components(coo_matrix((np.ones(len(e)), e.T), (n, n)), directed=False)
    at_ = np.array([tag[f[0]] for f in q['f']])
    out = []
    for k in np.unique(at_):
        i = np.nonzero(at_ == k)[0]
        out.append(dict(q, f=[q['f'][j] for j in i], fu=[q['fu'][j] for j in i]))
    out.sort(key=lambda s: -max(s['p'][f][:, 1].max() for f in s['f']))
    return out


def keep(q, test):
    i = [k for k, f in enumerate(q['f']) if test(q['p'][f].mean(0))]
    return dict(q, f=[q['f'][k] for k in i], fu=[q['fu'][k] for k in i])


def along(p, a, b):
    """How far along the line a-b each point is, in metres, and the point on the line."""
    d = unit(b - a)
    t = (p - a) @ d
    return t, a + t[:, None] * d


def rims(q):
    """Points on the open edges of a sheet."""
    e = np.concatenate([[(f[i], f[(i + 1) % len(f)]) for i in range(len(f))] for f in q['f']])
    e, n = np.unique(np.sort(e, 1), axis=0, return_counts=True)
    out = np.zeros(len(q['p']), bool)
    out[e[n == 1].ravel()] = True
    return out


def solid(name, p, f, thick, soften=0):
    me = bpy.data.meshes.new(name)
    u = np.unique(np.concatenate(f))
    n = -np.ones(len(p), int)
    n[u] = np.arange(len(u))
    me.from_pydata(p[u].tolist(), [], [n[g].tolist() for g in f])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if soften:
        m = o.modifiers.new('soft', 'SMOOTH')
        m.factor, m.iterations = 0.6, soften
    o.modifiers.new('c', 'COLLISION')
    o.collision.thickness_outer = thick
    o.collision.cloth_friction = 12
    return o


def drape(name, cut, goal, pin, frames=64, gust=7, stiff=0.05, seed=1):
    """Cloth cut as `cut`, whose pinned rims are pulled to `goal` while the rest falls."""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    o = joined({'outfit': cut}, ['outfit'], {})[0]
    used = np.unique(np.concatenate(cut['f']))
    o.shape_key_add(name='cut')
    k = o.shape_key_add(name='worn')
    k.data.foreach_set('co', goal[used].astype(np.float32).ravel())
    k.value = 0
    k.keyframe_insert('value', frame=1)
    k.value = 1
    k.keyframe_insert('value', frame=30)
    g = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin[used]):
        if w > 0:
            g.add([i], float(w), 'REPLACE')
    s = o.modifiers.new('fine', 'SUBSURF')
    s.levels = s.render_levels = 2
    m = o.modifiers.new('cloth', 'CLOTH')
    c = m.settings
    c.quality = 10
    c.mass = 0.3
    c.tension_stiffness = 18
    c.compression_stiffness = 12
    c.shear_stiffness = 4
    c.bending_stiffness = stiff
    c.vertex_group_mass = 'pin'
    c.pin_stiffness = 1
    c.air_damping = 2
    m.collision_settings.distance_min = 0.004
    m.collision_settings.collision_quality = 4
    m.collision_settings.use_self_collision = False
    bpy.ops.object.effector_add(type='TURBULENCE', location=(0, 1, 0))
    e = bpy.context.object
    e.field.strength, e.field.size, e.field.noise, e.field.seed = gust, 0.09, 1.5, seed
    e.field.keyframe_insert('strength', frame=1)
    e.field.keyframe_insert('strength', frame=34)
    e.field.strength = 0
    e.field.keyframe_insert('strength', frame=50)
    sc.gravity = (0, -9.81, 0)
    m.point_cache.frame_start, m.point_cache.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    out = bpy.data.objects.new(name, me)
    sc.collection.objects.link(out)
    for n in NAMES:
        if n not in out.vertex_groups:
            out.vertex_groups.new(name=n)
    bpy.data.objects.remove(o)
    bpy.data.objects.remove(e)
    print(name, len(me.vertices), 'points')
    return out


def trousers(q, J, skin):
    """Loose cargo trousers: wider, longer, gathered over the boots, so that they fall in creases."""
    p = q['p']
    used = np.unique(np.concatenate(q['f']))
    cut, goal = p.copy(), p.copy()
    pin = np.zeros(len(p))
    hip = at(J, 'thighL')[1]
    for s, sg in (('L', 1), ('R', -1)):
        i = used[(p[used, 0] * sg >= 0)]
        a, k, f = (at(J, n + s) for n in ('thigh', 'shin', 'foot'))
        y = p[i, 1]
        # the leg's own middle at that height
        mid = np.stack([np.interp(y, [f[1], k[1], a[1]], [f[j], k[j], a[j]]) for j in range(3)], 1)
        mid[:, 1] = y
        wide = np.interp(y, [f[1], f[1] + 0.12, k[1], hip - 0.12, hip + 0.02], [1.34, 1.42, 1.36, 1.2, 1.0])
        inner = np.clip((hip - 0.06 - y) / 0.1, 0, 1)  # not between the legs
        out = (p[i] - mid) * (wide * inner + 1 - inner)[:, None]
        cut[i] = mid + out
        low = np.clip((hip - y) / (hip - f[1]), 0, 1.1)
        cut[i, 1] = y - 0.1 * low
        # worn: the rim sits tight on the boot
        rim = y < y.min() + 0.012
        goal[i] = cut[i]
        c = p[i[rim]].mean(0)
        goal[i[rim]] = c + (p[i[rim]] - c) * [1.12, 0, 1.12] + [0, 0.035, 0]
        pin[i[rim]] = 1
        # a light hold under the knee and at mid-thigh keeps the spare cloth there, in folds
        for h, up in ((k[1] - 0.05, 0.03), (k[1] + 0.17, 0.015)):
            hold = np.exp(-(((y - h) / 0.022) ** 2))
            goal[i, 1] += up * hold
            pin[i] = np.maximum(pin[i], np.where(hold > 0.4, 0.12 * hold, 0))
    top = p[used, 1].max()
    waist = used[p[used, 1] > top - 0.07]
    pin[waist] = 1
    goal[waist] = p[waist]
    cut[waist] = p[waist]
    F = B['faceVerts'].reshape(-1, 4).tolist()
    legs = [f for f in F if skin['p'][f][:, 1].max() < 1.2 and B['regions'][f[0]] != 255]
    b = solid('legs', skin['p'], legs, 0.006, 4)
    o = drape('trousers', dict(q, p=cut), goal, pin, stiff=0.12)
    bpy.data.objects.remove(b)
    return o


def shirt(q, J, skin):
    """A shirt with the sleeves rolled up to the elbow, tucked in at the belt."""
    p = q['p'].copy()
    sleeve = {}
    for s in 'LR':
        a, b = at(J, 'arm' + s), at(J, 'fore' + s)
        sleeve[s] = (a, b, np.linalg.norm(b - a) - 0.035)

    def inside(c):
        s = 'L' if c[0] > 0 else 'R'
        a, b, end = sleeve[s]
        t = (c - a) @ unit(b - a)
        return (abs(c[0]) < 0.2 or t < end) and c[1] > BELT - 0.004

    q = keep(q, inside)
    edge = rims(q)
    used = np.unique(np.concatenate(q['f']))
    arm = q['w'][
        :, [NAMES.index('armL'), NAMES.index('armR'), NAMES.index('foreL'), NAMES.index('foreR')]
    ].sum(1)
    cut = p.copy()
    hi = p[used, 1].max()
    lo = p[used, 1].min()
    mid = p[used, 2].mean()
    k = 1 + 0.24 * np.clip((hi - 0.06 - p[:, 1]) / (hi - lo) * 1.6, 0, 1)
    cut[:, 0] = p[:, 0] * k
    cut[:, 2] = mid + (p[:, 2] - mid) * k
    cut[:, 1] -= 0.085 * np.clip((hi - 0.2 - p[:, 1]) / (hi - 0.2 - lo), 0, 1)
    body = np.clip(1 - arm * 1.6, 0, 1)
    pin = np.zeros(len(p))
    goal = cut.copy()
    for s, sg in (('L', 1), ('R', -1)):
        a, b, end = sleeve[s]
        t, line = along(p, a, b)
        w = 1 + 0.3 * np.clip((t - 0.03) / 0.1, 0, 1)
        new = line + (p - line) * w[:, None] + unit(b - a) * (0.03 * np.clip(t / end, 0, 1.2))[:, None]
        m = (p[:, 0] * sg > 0) & (body < 1)
        cut[m] = (cut * body[:, None] + new * (1 - body[:, None]))[m]
        goal[m] = cut[m]
        i = used[(p[used, 0] * sg > 0.2) & edge[used] & (p[used, 1] < a[1])]
        pin[i] = 1
        goal[i] = a + unit(b - a) * end + (p[i] - line[i]) * 1.2
    rim = used[edge[used] & (abs(p[used, 0]) < 0.2) & (p[used, 1] < BELT + 0.08)]
    pin[rim] = 1
    # tucked in: the hem lies round the waist, and the spare length hangs over the belt
    near = skin['p'][(abs(skin['p'][:, 1] - BELT) < 0.025) & (abs(skin['p'][:, 0]) < 0.2)]
    c = np.array([0, BELT, near[:, 2].mean()])
    turn = lambda v: np.arctan2(v[:, 0], v[:, 2] - c[2])
    n = np.stack([np.cos(turn(near)), np.sin(turn(near))], 1)
    r = np.hypot(near[:, 0], near[:, 2] - c[2])
    for i in rim:
        a = turn(p[i][None])[0]
        w = np.exp(((n @ [np.cos(a), np.sin(a)]) - 1) / 0.01)
        reach = (w * r).sum() / w.sum() + 0.016
        goal[i] = c + [np.sin(a) * reach, -0.006, np.cos(a) * reach]
    neck = np.hypot(p[:, 0], p[:, 2] - at(J, 'neck')[2])
    top = used[(p[used, 1] > at(J, 'neck')[1] - 0.045) & (neck[used] < 0.105)]
    pin[top] = 1
    goal[top] = cut[top] = p[top]
    F = B['faceVerts'].reshape(-1, 4).tolist()
    bodyf = [
        f
        for f in F
        if skin['p'][f][:, 1].min() > 0.9
        and skin['p'][f][:, 1].max() < 1.58
        and abs(skin['p'][f][:, 0]).max() < 0.52
        and B['regions'][f[0]] != 255
    ]
    b = solid('body', skin['p'], bodyf, 0.008, 6)
    o = drape('shirt', dict(q, p=cut), goal, pin, stiff=0.06, seed=3)
    bpy.data.objects.remove(b)
    return o, sleeve


def bare(parts, sleeve, J):
    """Skin that shows: head and neck, and the arms below the rolled sleeves."""
    q = parts['skin']
    p, w = q['p'], q['w']
    F = faces(None, B['faceVerts'], B['faceUVs'], B['uvs'].reshape(-1, 2))
    show = np.zeros(len(p), bool)
    for s, sg in (('L', 1), ('R', -1)):
        a, b, end = sleeve[s]
        t = (p - a) @ unit(b - a)
        show |= (p[:, 0] * sg > 0.2) & (t > end - 0.05) & (p[:, 1] > 0.75)
    neck = np.hypot(p[:, 0], p[:, 2] - at(J, 'neck')[2])
    show |= (p[:, 1] > at(J, 'neck')[1] - np.where(p[:, 2] > at(J, 'neck')[2], 0.16, 0.05)) & (neck < 0.14)
    body = B['regions'] != 255
    face = {tuple(f) for f in parts['face']['f']}
    i = [k for k, f in enumerate(F['f']) if show[f].all() and body[f[0]] and tuple(f) not in face]
    parts['skin'] = dict(q, f=[F['f'][k] for k in i], fu=[F['fu'][k] for k in i])


# --- finishing: creases, pockets and cuffs on the fallen cloth, and its picture ---------------------
def arrays(o):
    """A Blender mesh as plain numbers, one step finer."""
    m = o.modifiers.new('fine', 'SUBSURF')
    m.levels = m.render_levels = 1
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    n = len(me.vertices)
    p, w = np.zeros(n * 3, np.float32), np.zeros((n, len(NAMES)))
    me.vertices.foreach_get('co', p)
    for v in me.vertices:
        for g in v.groups:
            if g.group < len(NAMES):
                w[v.index, g.group] = g.weight
    uv, f = np.zeros(len(me.loops) * 2, np.float32), np.zeros(len(me.loops), int)
    me.uv_layers[0].data.foreach_get('uv', uv)
    me.loops.foreach_get('vertex_index', f)
    o.modifiers.remove(m)
    w /= w.sum(1, keepdims=True) + 1e-9
    uv = uv.reshape(-1, 4, 2)
    x, y, a, b = man.PLACE['outfit']  # `joined` has put it in the shared picture already
    uv = np.stack([(uv[..., 0] - x) / a, 1 - (1 - uv[..., 1] - y) / b], -1)
    return dict(p=p.reshape(-1, 3).astype(float), w=w, uv=uv, f=f.reshape(-1, 4))


def normals(p, f):
    n = np.zeros_like(p)
    a = np.cross(p[f[:, 2]] - p[f[:, 0]], p[f[:, 3 % f.shape[1]]] - p[f[:, 1]])
    for k in range(f.shape[1]):
        np.add.at(n, f[:, k], a)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def spread(f, n):
    """Averages every point with its neighbours."""
    i = np.concatenate([f[:, k] for k in range(4)] * 2)
    j = np.concatenate([f[:, (k + 1) % 4] for k in range(4)] + [f[:, k - 1] for k in range(4)])
    a = coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr()
    a.data[:] = 1
    return a.multiply(1 / np.maximum(a.sum(1), 1)).tocsr()


def round_leg(p, J):
    """Place on a trouser leg: which one, angle round it (0 ahead, 1.57 outwards) and distance."""
    s = np.where(p[:, 0] > 0, 1, -1)
    hip, k, f = (at(J, n + 'L') for n in ('thigh', 'shin', 'foot'))
    mid = np.stack([np.interp(p[:, 1], [f[1], k[1], hip[1]], [f[j], k[j], hip[j]]) for j in (0, 2)], 1)
    x, z = p[:, 0] * s - mid[:, 0], p[:, 2] - mid[:, 1]
    return s, np.arctan2(x, z), np.hypot(x, z)


def bump(x, half, soft=0.35):
    """1 inside, 0 outside, with a slope between."""
    return smooth(1 + soft, 1, np.abs(x) / half)


def crease_trousers(q, J):
    """Folds where a leg bends and where cloth piles up; cargo pockets and back pockets."""
    p = q['p']
    y = p[:, 1]
    s, a, r = round_leg(p, J)
    knee, hip, foot = at(J, 'shinL')[1], at(J, 'thighL')[1], at(J, 'footL')[1]
    out = np.zeros(len(p))
    place = np.stack([np.sin(a) * 0.13 + s * 3, y + 0.0 * a, np.cos(a) * 0.13], 1).astype(np.float32)
    tilt = place.copy()
    tilt[:, 1] += 0.32 * np.abs(np.sin(a / 2)) * 0.2
    ridge = lambda v, w: np.exp(-((v / w) ** 2))
    n1 = noise('patch', tilt, (1.1, 0.36, 1.1))
    n2 = noise('soft', tilt + 5, (0.8, 0.27, 0.8))
    n3 = noise('patch', place + 9, (0.45, 0.6, 0.45))
    behind = 0.6 + 0.4 * np.clip(-np.cos(a), -0.5, 1)
    atknee = ridge(y - knee, 0.15) * behind
    ankle = smooth(foot + 0.24, foot + 0.05, y)
    seat = ridge(y - hip + 0.05, 0.1) * 0.7
    out += (0.011 * ridge(n1, 0.45) + 0.006 * n2) * np.maximum(atknee, 1.15 * ankle)
    out += (0.0065 * ridge(n1, 0.4) + 0.004 * n2) * seat
    out += (0.0045 * ridge(n3, 0.4) + 0.0025 * n2) * (1 - np.maximum(atknee, ankle))
    q['mark'] = np.zeros(len(p))
    # Cargo pockets on the outside of the thighs: a gusset, a flap, a button.
    u, v = (a - 1.62) * 0.1, y - (knee + hip) / 2 + 0.015
    pocket = bump(u, 0.07, 0.22) * bump(v, 0.088, 0.18)
    flap = bump(u, 0.076, 0.12) * bump(v - 0.066, 0.031, 0.25)
    out = out * (1 - 0.6 * pocket) + 0.017 * pocket + 0.0075 * flap
    line = lambda b: np.exp(-(((b - 0.5) / 0.3) ** 2)) * (b > 0.02) * (b < 0.98)
    q['mark'] = np.maximum(line(pocket), 1.2 * line(flap))
    # Patch pockets behind, with flaps.
    rear = p[:, 2] < at(J, 'thighL')[2]
    u, v = np.abs(p[:, 0]) - 0.088, y - 0.925
    pocket = bump(u, 0.055, 0.16) * bump(v, 0.062, 0.16) * rear
    flap = bump(u, 0.059, 0.12) * bump(v - 0.045, 0.024, 0.25) * rear
    out += 0.0045 * pocket + 0.005 * flap
    q['mark'] = np.maximum(q['mark'], np.maximum(line(pocket), 1.2 * line(flap)))
    q['p'] = p + normals(p, q['f']) * out[:, None]
    q['y0'] = y


def crease_shirt(q, sleeve):
    p = q['p']
    x = p.astype(np.float32)
    n1 = noise('patch', x + (0, 0, 2), (0.42, 0.75, 0.42))
    n2 = noise('soft', x, 0.4)
    arm = np.abs(p[:, 0]) > 0.24
    out = 0.0035 * np.exp(-((n1 / 0.4) ** 2)) + 0.002 * n2
    for s, sg in (('L', 1), ('R', -1)):
        a, b, end = sleeve[s]
        t = (p - a) @ unit(b - a)
        m = arm & (p[:, 0] * sg > 0)
        k = noise('patch', (p * 1.0 + np.outer(t, unit(b - a)) * 1.4).astype(np.float32), 0.5)
        out[m] += (0.0055 * np.exp(-((k / 0.45) ** 2)))[m]
    q['p'] = p + normals(p, q['f']) * out[:, None]
    q['mark'] = np.zeros(len(p))


def cuffs(q, sleeve):
    """The rolled-up end of each sleeve: two thick turns of cloth."""
    P, Fc, U, W = [], [], [], []
    tree = cKDTree(q['p'])
    n, base = 40, 0
    for k, s in enumerate('LR'):
        a, b, end = sleeve[s]
        d = unit(b - a)
        t = (q['p'] - a) @ d
        m = (np.abs(q['p'][:, 0]) > 0.24) & (q['p'][:, 0] * b[0] > 0) & (t > end - 0.05)
        e1 = unit(np.cross(d, [0, 0, 1.0]))
        e2 = np.cross(d, e1)
        v = q['p'][m] - a
        th = np.arctan2(v @ e2, v @ e1)
        r = np.hypot(v @ e1, v @ e2)
        prof = [
            (-0.062, -0.004),
            (-0.06, 0.008),
            (-0.045, 0.0125),
            (-0.031, 0.0105),
            (-0.027, 0.0065),
            (-0.023, 0.011),
            (-0.008, 0.0135),
            (0.006, 0.011),
            (0.01, 0.004),
            (0.004, -0.008),
        ]
        rows = []
        for i in range(n + 1):
            g = 2 * np.pi * i / n
            w = np.exp((np.cos(th - g) - 1) / 0.03)
            rad = (w * r).sum() / w.sum()
            row = []
            for j, (h, o) in enumerate(prof):
                g_ = g % (2 * np.pi)
                h_ = h + end + 0.006 * np.sin(2 * g_ + k) + 0.003 * np.sin(5 * g_ + j)
                o_ = o + 0.0022 * np.sin(7 * g_ + 1.3 * j + k) * (0 < j < 9) + 0.0015 * np.sin(11 * g_ + j)
                row.append(a + d * h_ + (e1 * np.cos(g) + e2 * np.sin(g)) * (rad + o_))
            rows.append(row)
        g = np.array(rows).reshape(-1, 3)
        l = len(prof)
        for i in range(n):
            for j in range(l - 1):
                c = [i * l + j, i * l + j + 1, (i + 1) * l + j + 1, (i + 1) * l + j]
                Fc.append([base + z for z in c])
                U.append([((z // l) / n, (k + 0.06 + 0.88 * (z % l) / (l - 1)) / 2) for z in c])
        P.append(g)
        i = tree.query(np.tile(a + d * (end - 0.03), (1, 1)) + (g - (a + d * end)) * 0.6, k=6)[1]
        W.append(np.tile(q['w'][i].mean((0, 1)), (len(g), 1)))
        base += len(g)
    p, f = np.concatenate(P), np.array(Fc)
    # outside faces outwards
    c = p[f].mean(1)
    n_ = np.cross(p[f[:, 2]] - p[f[:, 0]], p[f[:, 3]] - p[f[:, 1]])
    mid = np.array([sleeve['L' if x[0] > 0 else 'R'][0] for x in c])
    dd = np.array(
        [unit(sleeve['L' if x[0] > 0 else 'R'][1] - sleeve['L' if x[0] > 0 else 'R'][0]) for x in c]
    )
    v = c - mid
    v -= (v * dd).sum(1, keepdims=True) * dd
    uv = np.array(U)
    if ((v * n_).sum(1) < 0).mean() > 0.5:
        f, uv = f[:, ::-1], uv[:, ::-1]
    return dict(p=p, w=np.concatenate(W), uv=uv, f=f, mark=np.zeros(len(p)))


def relief(q):
    """Light and shade of the folds: hollows dark, crests bright, a little brighter from above."""
    p, f = q['p'], q['f']
    a = spread(f, len(p))
    n = normals(p, f)
    s1 = p.copy()
    out = np.ones(len(p))
    for steps, k in ((3, 34), (10, 17), (26, 7)):
        s1 = p.copy()
        for _ in range(steps):
            s1 = a @ s1
        out -= k * ((s1 - p) * n).sum(1) * 1.0
    flat = n.copy()
    for _ in range(18):
        flat = a @ flat
    flat /= np.linalg.norm(flat, axis=1, keepdims=True) + 1e-9
    out += 0.55 * ((n - flat) @ np.array([0.25, 0.85, -0.2]))
    return np.clip(out, 0.38, 1.5)


def dyed(sheets, size):
    """A picture of cloth: every sheet with the painter that says what it is made of at each point."""
    image = np.zeros((size, size, 3), np.float32)
    known = np.zeros((size, size), bool)
    for q, colour in sheets:
        f = np.concatenate([q['f'][:, [0, 1, 2]], q['f'][:, [0, 2, 3]]])
        uv = np.concatenate([q['uv'][:, [0, 1, 2]], q['uv'][:, [0, 2, 3]]])
        v = np.concatenate([q['p'], relief(q)[:, None], q['mark'][:, None]], 1)
        y, x, got = dots(v, f, uv, size)
        ok = (x >= 0) & (y >= 0) & (x < size) & (y < size)
        y, x, got = y[ok], x[ok], got[ok]
        mine = np.zeros((size, size), bool)
        mine[y, x] = True
        rim = distance_transform_edt(binary_fill_holes(mine))[y, x] * 1024 / size
        c = colour(got[:, :3], rim, got[:, 4])
        # sewn edges: a dark line, then a row of stitches
        c = c * (1 - 0.4 * np.exp(-((rim / 1.6) ** 2)))[:, None]
        image[y, x] = c * np.clip(got[:, 3], 0.3, 1.6)[:, None] ** 1.15
        known |= mine
    i = distance_transform_edt(~known, return_distances=False, return_indices=True)
    return np.clip(image[tuple(i)], 0, 1)[::-1] ** (1 / 2.2)


def green(P, rim, mark):
    soft, rough, grit, patch = (
        noise(n, P, s) for n, s in (('soft', 0.9), ('rough', 0.3), ('grit', 0.09), ('patch', 0.7))
    )
    c = rgb('#464c33') * (1 + 0.1 * soft + 0.07 * rough + 0.08 * grit)[:, None]
    c = c + (rgb('#616548') - c) * (0.35 * smooth(0.2, 1.8, patch))[:, None]
    # sweat down the back, dust on the shoulders
    wet = np.exp(-((P[:, 0] / 0.12) ** 2)) * (P[:, 2] < 0) * smooth(1.1, 1.35, P[:, 1])
    c = c * (1 - 0.3 * wet * smooth(-1, 1, soft))[:, None]
    return c * (1 + 0.16 * np.exp(-(((rim - 5) / 1.2) ** 2)) * (grit > 0))[:, None]


def khaki(P, rim, mark):
    soft, rough, grit, patch = (
        noise(n, P, s) for n, s in (('soft', 0.8), ('rough', 0.35), ('grit', 0.09), ('patch', 0.55))
    )
    c = rgb('#8a7049') * (1 + 0.1 * soft + 0.08 * rough + 0.1 * grit)[:, None]
    c = c + (rgb('#9c8a63') - c) * (0.4 * smooth(0.1, 1.6, noise('patch', P + 4, 0.8)))[:, None]
    # faded blotches of brown and olive
    c = c + (rgb('#584527') - c) * (0.62 * smooth(0.35, 0.8, patch + 0.25 * rough))[:, None]
    c = (
        c
        + (rgb('#625c36') - c) * (0.5 * smooth(0.45, 0.9, noise('patch', P + 7, 0.62) + 0.2 * rough))[:, None]
    )
    # mud: up from the boots, and on the knees
    knee = np.exp(-(((P[:, 1] - 0.55) / 0.07) ** 2)) * (P[:, 2] > 0.05)
    mud = smooth(0.5, 0.12, P[:, 1] + 0.07 * soft + 0.05 * rough) + 0.8 * knee * smooth(-0.6, 1, rough)
    mud = np.clip(mud * (0.75 + 0.35 * grit * 0.5 + 0.2 * rough), 0, 0.85)
    c = c + (rgb('#4a3621') * (1 + 0.2 * rough)[:, None] - c) * mud[:, None]
    c = c * (1 - 0.45 * np.clip(mark, 0, 1))[:, None]
    return c * (1 + 0.2 * np.exp(-(((rim - 5) / 1.2) ** 2)) * (grit > 0))[:, None]


def sheet(name, q):
    """Back to Blender, to be thinned."""
    me = bpy.data.meshes.new(name)
    me.from_pydata(q['p'].tolist(), [], q['f'].tolist())
    me.uv_layers.new().data.foreach_set('uv', q['uv'].astype(np.float32).ravel())
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    weigh(o, q['w'])
    return o


def weigh(o, w):
    for i, n in enumerate(man.NAMES[: w.shape[1]]):
        g = o.vertex_groups.new(name=n)
        for v in np.nonzero(w[:, i] > 1e-3)[0]:
            g.add([int(v)], float(w[v, i]), 'REPLACE')


# --- putting him together -------------------------------------------------------------------------
PLACE = {
    'outfit': (0, 0, 0.5, 0.5),
    'gear': (0.5, 0, 0.5, 0.5),
    'hair': (0, 0.5, 0.375, 0.375),
    'face': (0.375, 0.5, 0.1875, 0.375),
    'skin': (0.5625, 0.5, 0.1875, 0.375),
    'shoes': (0.75, 0.5, 0.25, 0.25),
    'eyes': (0.75, 0.75, 0.125, 0.125),
    'lashes': (0.875, 0.75, 0.125, 0.125),
    'brows': (0, 0.875, 0.25, 0.125),
    'cuffs': (0.25, 0.875, 0.5, 0.125),
}
#            faces in the game, and in the light shape that throws the shadow
FACES = {'shirt': (2200, 380), 'trousers': (3600, 600), 'gear': (4600, 420), 'cuffs': (720, 90)}
BOOTS = (0.95, 0.78, 0.6)
BONE = 'pack'  # the bag has a bone of its own, so that it can swing a little


HAIR = (0.168, 0.113, 0.072)


def mane(_):
    return locks.picture(HAIR)


def placed(uv, k):
    x, y, w, h = PLACE[k]
    return np.stack([x + uv[..., 0] * w, 1 - (y + (1 - uv[..., 1]) * h)], -1)


def copy(o, share, name):
    q = o.copy()
    q.data = o.data.copy()
    q.name = name
    bpy.context.scene.collection.objects.link(q)
    if share < 1:
        m = q.modifiers.new('thin', 'DECIMATE')
        m.ratio = share
        m.use_collapse_triangulate = True
    return q


def triangles(o):
    return sum(len(f.vertices) - 2 for f in o.data.polygons)


def finish(out, name, run, parts, J, toe, kn, cloth, sleeve):
    """From the fallen cloth to the files of the game."""
    S, T = cloth
    crease_shirt(S, sleeve)
    crease_trousers(T, J)
    C = cuffs(S, sleeve)
    # What the kit lies on: the shirt above the belt, the trousers below it.
    up, low = S['p'][:, 1] > BELT - 0.012, T['p'][:, 1] < BELT + 0.012
    p = np.concatenate([S['p'][up], T['p'][low]])
    n = np.concatenate([normals(S['p'], S['f'])[up], normals(T['p'], T['f'])[low]])
    w = np.concatenate([S['w'][up], T['w'][low]])
    bag, bag_picture, bag_w, loose = carry(p, n, w, BELT, FACES['gear'][0])
    man.movement(J, toe, kn, out, run)

    before = man.PLACE, list(man.BONES), list(man.NAMES)
    man.PLACE = PLACE
    man.BONES.append((BONE, 'chest'))
    man.NAMES.append(BONE)
    try:
        J = np.concatenate([J, [[0, 1.47, -0.12]]])
        for q in parts.values():
            q['w'] = np.pad(q['w'], ((0, 0), (0, 1)))
        parts['hair'], scalp = locks.grow(parts['skin']['p'], at(J, 'head'))
        crown = locks.cap(scalp, parts['skin']['p'])
        for q in (parts['hair'], crown):
            q['w'] = np.zeros((len(q['p']), len(man.NAMES)))
            q['w'][:, NAMES.index('head')] = 1
        coat = dyed([(S, green), (T, khaki)], 1024)
        cuff = dyed([(C, green)], 1024)
        wear = {}
        for k, q in (('shirt', S), ('trousers', T), ('cuffs', C)):
            q['uv'] = placed(q['uv'], 'outfit' if k != 'cuffs' else 'cuffs')
            wear[k] = sheet(k, q)
        uv = np.zeros(len(bag.data.loops) * 2, np.float32)
        bag.data.uv_layers[0].data.foreach_get('uv', uv)
        bag.data.uv_layers[0].data.foreach_set(
            'uv', placed(uv.reshape(-1, 2), 'gear').astype(np.float32).ravel()
        )
        weigh(bag, bag_w)
        wear['gear'] = bag
        order = ['shoes', 'skin', 'face', 'eyes', 'hair', 'brows', 'lashes']
        share = {'skin': 0.35, 'face': 0.36, 'shoes': 0.4, 'lashes': 0.5}
        worn = lambda i: [
            copy(o, min(1, FACES[k][i] / triangles(o)), k) for k, o in wear.items()
        ]  # noqa: E731
        m = man.extract(worn(0) + joined(parts, order, share))
        m['ao'] = man.occlusion(m)
        kit = m['tag'] == 'gear'
        # The kit's picture has its own shade. Where cloth lies on cloth it is dark, never black.
        soft = np.isin(m['tag'], ['shirt', 'trousers', 'cuffs'])
        m['ao'] = np.where(
            kit, np.maximum(m['ao'], 0.05) ** 0.35, np.where(soft, np.maximum(m['ao'], 0.42), m['ao'])
        )
        under = np.isin(m['tag'], ['skin', 'face'])
        m['ao'] = np.where(under, np.maximum(m['ao'], 0.4), m['ao'])
        # Hair is lit as one soft shape, darker at the roots.
        tuft = np.nonzero(m['tag'] == 'hair')[0]
        i = cKDTree(parts['hair']['p']).query(m['p'][tuft])[1]
        m['n'][tuft], m['ao'][tuft] = parts['hair']['n'][i], parts['hair']['ao'][i]
        m['flap'] = np.zeros(len(m['p']))
        i = np.nonzero(kit)[0]
        points = np.array([v.co[:] for v in bag.data.vertices])
        m['flap'][i] = loose[cKDTree(points).query(m['p'][i])[1]]
        thin = {'shoes': 0.08, 'skin': 0.06, 'face': 0.12, 'hair': 0.2}
        low = man.extract(worn(1) + joined({**parts, 'hair': crown}, ['shoes', 'skin', 'face', 'hair'], thin))
        man.glb(m, J, f'{out}/{name}.glb', low)
        save(out, name, parts, scalp, coat, cuff, bag_picture)
    finally:
        man.PLACE = before[0]
        man.BONES[:], man.NAMES[:] = before[1], before[2]


def save(out, name, parts, scalp, coat, cuff, bag_picture, size=2048):
    a = man.atlas(
        size, parts, coat=lambda: coat.astype(np.float32), hairdo=FIGURE['hairdo'], locks=mane, boots=BOOTS
    )
    for k, b in (('gear', bag_picture), ('cuffs', cuff)):
        x, y, w, h = (int(round(q * size)) for q in PLACE[k])
        b = Image.fromarray((np.clip(b, 0, 1) * 255 + 0.5).astype('u1')).resize((w, h), Image.LANCZOS)
        a[y : y + h, x : x + w, :3] = np.asarray(b) / 255
        a[y : y + h, x : x + w, 3] = 1
    for k in ('face', 'skin'):
        x, y, w, h = (int(round(q * size)) for q in PLACE[k])
        a[y : y + h, x : x + w] = locks.shaved(a[y : y + h, x : x + w], parts[k], scalp, HAIR)
    hi = Image.fromarray((a * 255 + 0.5).astype('u1'))
    hi.save(f'{out}/{name}.webp', quality=86, method=6, exact=True)
    hi.resize((size // 2,) * 2, Image.BOX).save(f'{out}/{name}-small.webp', quality=84, method=6, exact=True)


def make(out, name, run):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts, J, toe, kn = build(**FIGURE)
    top, legs = pieces(parts['outfit'])
    T = arrays(trousers(legs, J, parts['skin']))
    S, sleeve = shirt(top, J, parts['skin'])
    bare(parts, sleeve, J)
    finish(out, name, run, parts, J, toe, kn, (arrays(S), T), sleeve)
