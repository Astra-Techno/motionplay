"""Six Ball Challenge's people: batsman, bowler, fielder and umpire, and the bat, stumps and ball.
Invented men from MakeHuman's free bodies (CC0), dressed here; jerseys fall as real cloth, the gear is
modelled in gear.py, all pictures are painted in paint.py. About four minutes for everything.
Run: MAKEHUMAN=path/to/ara3d-data/package python scripts/cricket/people/build.py [batter] [team] [umpire] [gear]
(needs `pip install bpy==5.3.1 pillow scipy fonttools brotli`, `npm pack ara3d-data@1.4.0` unpacked)."""

import json
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import gear
import paint
from body import GRIP, LOOSE, M, bone_data, canonical, handle, man
from cloth import hang
from export import copy, extract, glb, occlusion, to_blender
from shapes import NAMES, keep, merge, smooth, unit

OUT = Path(__file__).resolve().parents[3] / 'apps/web/src/games/cricket/art'

VIOLET = dict(
    base='#3d1c92', dark='#17113f', bars='#5631b4', trim='#10b861', ink='#f6f6fb',
    number='21', back_y=1.265, front_y=1.20,
)
RED = dict(
    base='#b3121d', dark='#5d0a12', bars='#d2303a', trim='#f3f1ec', ink='#f8f7f3',
    number='11', back_y=1.32, front_y=1.24, outline=0,
)
CREAM = dict(base='#e4e1d6', dark='#d9d5c8', bars='#e4e1d6', trim='#1d1e24', ink='#1d1e24', pocket=1, weave=0.02, fold=0.45)
GEAR = dict(
    pad='#e4e4e2', trim='#4a24a8', trim2='#1b1450', inside='#c9c6bd', strap='#dcdcda',
    glove='#e6e5e1', shell='#0f1a3c', shell2='#0a1230', guard='#0c1430',
)


class Atlas:
    """One picture for a whole man. Every part has its box in its own picture (u0 v0 u1 v1, v up) and
    its place in the atlas (x, y, width, height from the top left)."""

    def __init__(self, size):
        self.size = size
        self.a = np.zeros((size, size, 4), np.float32)
        self.at = {}

    def px(self, name):
        _, (x, y, w, h) = self.at[name]
        return int(round(w * self.size)), int(round(h * self.size))

    def put(self, name, box, rect):
        self.at[name] = (box, rect)
        return self.px(name)

    def draw(self, name, picture):
        _, (x, y, w, h) = self.at[name]
        x, y = int(round(x * self.size)), int(round(y * self.size))
        h, w = picture.shape[:2]
        if picture.shape[2] == 3:
            picture = np.concatenate([picture, np.ones((h, w, 1), np.float32)], -1)
        self.a[y : y + h, x : x + w] = picture

    def place(self, name):
        b, (x, y, w, h) = self.at[name]

        def go(uv):
            u = np.clip((uv[:, 0] - b[0]) / (b[2] - b[0]), 0, 1)
            v = np.clip((uv[:, 1] - b[1]) / (b[3] - b[1]), 0, 1)
            return np.stack([x + u * w, 1 - (y + (1 - v) * h)], 1)

        return go

    def save(self, name, small, quality=86):
        a = Image.fromarray((np.clip(self.a, 0, 1) * 255 + 0.5).astype('u1'))
        a.save(OUT / f'{name}.webp', quality=quality, method=6, exact=True)
        a.resize((small, small), Image.BOX).save(OUT / f'{name}-small.webp', quality=84, method=6, exact=True)
        for n in (name, name + '-small'):
            print(n + '.webp', (OUT / f'{n}.webp').stat().st_size // 1024, 'KB')


def part_of(o):
    """A fallen cloth back into plain numbers, with normals and triangles."""
    me = o.data
    me.calc_loop_triangles()
    p = np.array([v.co for v in me.vertices])
    t = [list(q.vertices) for q in me.loop_triangles]
    uv = np.array([d.uv for d in me.uv_layers[0].data])
    fu = [list(q.loops) for q in me.loop_triangles]
    n = np.zeros_like(p)
    T = np.array(t)
    c = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]])
    for k in range(3):
        np.add.at(n, T[:, k], c)
    return dict(p=p, f=t, fu=fu, uv=uv, n=unit(n), f3=t)


def box_of(q, pad=0.004):
    u = q['uv'][np.unique(np.concatenate(q['fu']))]
    return (*(u.min(0) - pad), *(u.max(0) + pad))


def loosen(q, J, by):
    """Trousers cut wider, from below the hips to the hem."""
    p = q['p'].copy()
    at = lambda n: J[NAMES.index(n)]
    for s, sg in (('L', 1), ('R', -1)):
        h, k, a = at('thigh' + s), at('shin' + s), at('foot' + s)
        me = p[:, 0] * sg > 0.004
        y = p[:, 1]
        u = np.clip((h[1] - y) / (h[1] - k[1]), 0, 1)[:, None]
        v = np.clip((k[1] - y) / (k[1] - a[1]), 0, 1.2)[:, None]
        axis = np.where((y > k[1])[:, None], h + (k - h) * u, k + (a - k) * v)
        g = by * smooth(h[1] - 0.04, h[1] - 0.20, y)
        side = (p - axis) * [1, 0, 1]
        # the inside of the thighs stays where it is, or the legs would meet
        g = np.where(side[:, 0] * sg < 0, g * smooth(h[1] - 0.12, h[1] - 0.34, y), g)
        p[me] = (p + side * g[:, None])[me]
    return dict(q, p=p)


def no_hands(q, wrist=0.5):
    w = q['w'][:, [NAMES.index('handL'), NAMES.index('handR')]].sum(1)
    return keep(q, [w[f].min() < wrist for f in q['f']])


def close_sleeves(shirt, J, most=0.067):
    """Fallen cloth hangs far below a lifted arm. Drawn in to the arm, so a bent elbow keeps its sleeve."""
    me = shirt.data
    p = np.array([v.co for v in me.vertices])
    bones = {shirt.vertex_groups[n].index for n in NAMES}
    for s, sg in (('L', 1), ('R', -1)):
        i, j = NAMES.index('arm' + s), NAMES.index('fore' + s)
        g = shirt.vertex_groups['arm' + s].index
        w = np.array([sum(e.weight for e in v.groups if e.group == g) for v in me.vertices])
        v = unit(J[j] - J[i])
        t = (p - J[i]) @ v
        r = p - J[i] - t[:, None] * v
        off = np.linalg.norm(r, axis=1)
        # Under the arm a point goes with the sleeve or with the ribs; halfway it would stick out.
        sure = w + (smooth(0.35, 0.60, w) - w) * smooth(0.05, 0.10, t) * smooth(0.02, 0.06, J[i][1] - p[:, 1])
        for q in np.flatnonzero((abs(sure - w) > 0.01) & (p[:, 0] * sg > 0.1)):
            rest = 1 - w[q]
            for e in me.vertices[int(q)].groups:
                if e.group == g:
                    e.weight = sure[q]
                elif rest > 1e-3 and e.group in bones:
                    e.weight *= (1 - sure[q]) / rest
        w = sure
        k = smooth(0.03, 0.10, t) * smooth(0.3, 0.8, w) * (p[:, 0] * sg > 0.1)
        to = np.where(off > most, most + (off - most) * 0.08, off)
        p -= r * (k * (1 - to / np.maximum(off, 1e-6)))[:, None]
    for v, c in zip(me.vertices, p):
        v.co = c
    me.update()
    return shirt


def from_hem(tee, sg):
    """How far along the cloth each point is from the sleeve's hem on that side."""
    from collections import Counter
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import dijkstra
    p = tee['p']
    _, same = np.unique(p.round(5), axis=0, return_inverse=True)
    same = same.ravel()
    sides = Counter()
    for f in tee['f']:
        g = [same[q] for q in f]
        for a, b in zip(g, g[1:] + g[:1]):
            if a != b:
                sides[min(a, b), max(a, b)] += 1
    n = same.max() + 1
    at = np.zeros((n, 3))
    at[same] = p
    e = np.array(list(sides))
    open_ = e[np.array(list(sides.values())) == 1]
    hem = np.unique(open_[(at[open_, 0] * sg > 0.2).all(1)])
    far = np.linalg.norm(at[e[:, 0]] - at[e[:, 1]], axis=1)
    net = coo_matrix((far, (e[:, 0], e[:, 1])), (n, n)).tocsr()
    return dijkstra(net, directed=False, indices=hem, min_only=True)[same]


def sleeves_on_arms(tee, J):
    """Below the shoulder a sleeve follows the arm alone, or its hem would stretch from the ribs."""
    w = tee['w'].copy()
    for s, sg in (('L', 1), ('R', -1)):
        i, j = NAMES.index('arm' + s), NAMES.index('fore' + s)
        v = unit(J[j] - J[i])
        t = (tee['p'] - J[i]) @ v
        near_hem = smooth(0.085, 0.045, from_hem(tee, sg))
        off = np.linalg.norm(tee['p'] - J[i] - t[:, None] * v, axis=1)
        k = smooth(0.03, 0.075, t) * (off < 0.125) * (tee['p'][:, 0] * sg > 0.1)
        k = np.maximum(k, near_hem)
        only = np.zeros(w.shape[1])
        only[i] = 1
        w = w * (1 - k)[:, None] + only * k[:, None]
    return dict(tee, w=w)


def no_upper_arms(q, fallen, J, under=0.012):
    """Skin deep inside the sleeves goes, or it would show when the arms are lifted."""
    gone = np.zeros(len(q['p']), bool)
    for s, sg in (('L', 1), ('R', -1)):
        i, j = NAMES.index('arm' + s), NAMES.index('fore' + s)
        v = unit(J[j] - J[i])
        d = fallen['p'] - J[i]
        t = d @ v
        r = d - t[:, None] * v
        near = (np.linalg.norm(r, axis=1) < 0.11) & (t > 0.03) & (fallen['p'][:, 0] * sg > 0)
        x = unit(np.cross(v, [0, 0, 1.0]))
        a = np.floor((np.arctan2(r @ np.cross(v, x), r @ x) + np.pi) / (2 * np.pi) * 10).astype(int)
        end = min(t[near & (a == k)].max() for k in range(10) if (near & (a == k)).any())
        gone |= (q['p'][:, 0] * sg > 0.12) & ((q['p'] - J[i]) @ v < end - under) & (q['w'][:, i] > 0.3)
    return keep(q, [not gone[f].all() for f in q['f']])


def finish(m, cloth=('shirt', 'trousers', 'collar'), hem=1.0):
    m['ao'] = occlusion(m)
    y = m['p'][:, 1]
    m['flap'] = np.where(m['tag'] == 'shirt', np.clip((1.22 - y) / 0.34, 0, 1) ** 1.5 * hem, 0)
    return m


def triangles(m, cut):
    a = np.isin(m['tag'][m['t'][:, 0]], list(cut))
    return m['t'][~a], m['t'][a]


CUT = ('hair', 'brows', 'lashes')


def common(A, parts, J, look, hairdo, brow, tint, picture, beard, grey=0.0):
    """Paints what every man has. Expects the places in the atlas to be set."""
    for k in ('skin', 'face'):
        A.draw(k, paint.skin(parts[k], picture, A.at[k][0], A.px(k), beard if k == 'face' else 0, grey))
    A.draw('hair', paint.hair(hairdo, tint, A.at['hair'][0], A.px('hair')))
    b = paint.im(f'eyebrows_eyebrow{brow}.png', 'RGBA')
    b[..., :3] = 0.04 + 0.4 * grey
    A.draw('brows', np.clip(paint.crop(b, (0, 0, 1, 1), A.px('brows')), 0, 1))
    b = paint.im('eyelashes_eyelashes01.png', 'RGBA')
    b[..., :3] = 0.02
    A.draw('lashes', np.clip(paint.crop(b, (0, 0, 1, 1), A.px('lashes')), 0, 1))
    b = paint.im('eyes_darkbrown.png', 'RGBA')
    b[..., 3] = 1
    A.draw('eyes', np.clip(paint.crop(b, (0, 0, 1, 1), A.px('eyes')), 0, 1))


FACE = (0.635, 0.14, 1.0, 0.83)


def batter(bones):
    mix = {
        M + 'caucasian-male-young': 0.5, M + 'african-male-young': 0.2, M + 'asian-male-young': 0.3,
        M + 'universal-male-young-averagemuscle-averageweight': 0.4,
        M + 'universal-male-young-maxmuscle-averageweight': 0.6,
        M + 'proportions/male-young-averagemuscle-averageweight-idealproportions': 0.6,
        'torso/torso-vshape-incr': 0.3, 'chin/chin-width-incr': 0.2, 'head/head-oval': 0.3,
    }
    parts, J, toe, kn, P = man(mix, 1.78, GRIP, 'short01', '009')
    bones['batter'] = bone_data(J, toe, kn, P['at'])
    C = canonical(J, toe, kn)
    legs = loosen(parts['trousers'], J, 0.12)
    tee = sleeves_on_arms(parts['shirt'], J)
    shirt = close_sleeves(hang(tee, legs, P, J, to_blender, wide=1.20, long=0.045, sleeve=0.14), J)
    fallen = part_of(shirt)
    neck = gear.collar(tee, J)
    hat, grille, hidden = gear.helmet(P)
    around = np.concatenate([legs['p'], P['p'][P['w'][:, [NAMES.index('shinL'), NAMES.index('shinR')]].sum(1) > 0.3]])
    guards = {s: gear.pad(around[around[:, 0] * (1 if s == 'L' else -1) > 0], J, C, s) for s in 'LR'}
    gl = {s: gear.glove(P, J, s, *handle(P['at'], s)[:2]) for s in 'LR'}
    hands = no_upper_arms(no_hands(parts['skin']), fallen, J)
    # Hair and skin that the helmet covers are left out.
    hh = hidden(parts['hair']['p'])
    hairs = keep(parts['hair'], [not hh[f].all() for f in parts['hair']['f']])
    fh = hidden(parts['face']['p'])
    face = no_hands(keep(parts['face'], [not fh[f].all() for f in parts['face']['f']]))

    A = Atlas(2048)
    A.put('shirt', box_of(tee), (0, 0, 0.74, 0.33))
    A.put('trousers', box_of(legs), (0, 0.33, 0.40, 0.30))
    A.put('skin', (0, 0, 1, 1), (0.74, 0, 0.26, 0.26))
    A.put('face', FACE, (0.40, 0.33, 0.12, 0.23))
    A.put('pads', (0, 0, 1, 1), (0.52, 0.33, 0.48, 0.37))
    A.put('helmet', (0, 0, 1, 1), (0, 0.63, 0.40, 0.30))
    A.put('gloves', (0, 0, 1, 1), (0.40, 0.70, 0.30, 0.13))
    A.put('shoes', (0, 0, 1, 1), (0.70, 0.70, 0.17, 0.17))
    A.put('hair', (0, 0, 1, 1), (0.87, 0.70, 0.13, 0.13))
    A.put('collar', (0, 0, 1, 1), (0.74, 0.26, 0.26, 0.05))
    A.put('eyes', (0, 0, 1, 1), (0.40, 0.56, 0.06, 0.06))
    A.put('lashes', (0, 0, 1, 1), (0.46, 0.56, 0.06, 0.06))
    A.put('brows', (0, 0, 1, 1), (0.40, 0.84, 0.10, 0.05))
    common(A, parts, J, VIOLET, 'short01', '009', (0.055, 0.045, 0.04), paint.skin_picture(0.45), 0.55)
    A.draw('shirt', paint.jersey(tee, fallen, J, A.at['shirt'][0], A.px('shirt'), VIOLET))
    A.draw('trousers', paint.trousers(legs, J, A.at['trousers'][0], A.px('trousers'),
           dict(base='#141d45', stripe='#4a24a8', line='#12c66a', dust='#8d7a58', dirt=0.35)))
    look = dict(GEAR, trim='#4a24a8')
    A.draw('pads', paint.pads(A.px('pads'), look))
    whole = merge(hat, grille)
    A.draw('helmet', paint.helmet(whole, (0, 0, 1, 1), A.px('helmet'), dict(GEAR, trim='#12c66a')))
    A.draw('gloves', paint.gloves(A.px('gloves'), look))
    A.draw('shoes', paint.shoes(parts['shoes'], (0, 0, 1, 1), A.px('shoes'), dict(base='#e9e9e6', sole='#cfd0d2', accent='#4a24a8')))
    A.draw('collar', paint.cloth_band(A.px('collar'), '#1b1450', '#12c66a'))
    A.save('batter', 1024)

    to = lambda name, q, r=1.0, place=None: to_blender(name, q, r, A.place(place or name))
    # the fallen shirt still carries its own picture places: move them into the atlas
    d = shirt.data.uv_layers[0].data
    d.foreach_set('uv', A.place('shirt')(np.array([e.uv for e in d])).ravel().astype(np.float32))
    full = [
        copy(shirt, 0.13), to('trousers', legs), to('shoes', parts['shoes'], 0.30),
        to('skin', hands, 0.30), to('face', face, 0.24), to('eyes', parts['eyes'], 0.6), to('collar', neck),
        to('helmet', hat, 0.62), to('grille', grille, 1, 'helmet'),
        *[to('pads', guards[s], 0.70) for s in 'LR'], *[to('gloves', gl[s], 0.30) for s in 'LR'],
        to('hair', hairs, 0.6), to('brows', parts['brows']), to('lashes', parts['lashes'], 0.5),
    ]
    m = finish(extract(full))
    solid, cut = triangles(m, CUT)
    low = extract([
        copy(shirt, 0.016), to('trousers', legs, 0.12), to('shoes', parts['shoes'], 0.035), to('skin', hands, 0.07),
        to('face', face, 0.03), to('helmet', hat, 0.06), *[to('pads', guards[s], 0.05) for s in 'LR'],
        *[to('gloves', gl[s], 0.04) for s in 'LR'],
    ])
    print('batter', len(m['t']), 'triangles, shade', len(low['t']))
    glb(OUT / 'batter.glb', J, [
        ('Batter solid', m, solid, True), ('Batter cutout', m, cut, True), ('Batter shade', low, low['t'], False),
    ])


def fielding(bones):
    mix = {
        M + 'caucasian-male-young': 0.4, M + 'african-male-young': 0.35, M + 'asian-male-young': 0.25,
        M + 'universal-male-young-averagemuscle-averageweight': 0.5,
        M + 'universal-male-young-maxmuscle-minweight': 0.25,
        M + 'universal-male-young-averagemuscle-minweight': 0.25,
        M + 'proportions/male-young-averagemuscle-averageweight-idealproportions': 0.7,
        'torso/torso-vshape-incr': 0.25, 'chin/chin-prominent-incr': 0.2, 'head/head-rectangular': 0.25,
        'nose/nose-hump-incr': 0.2,
    }
    parts, J, toe, kn, P = man(mix, 1.84, LOOSE, 'short01', '009')
    bones['bowler'] = bone_data(J, toe, kn, P['at'])
    legs = loosen(parts['trousers'], J, 0.14)
    tee = sleeves_on_arms(parts['shirt'], J)
    shirt = close_sleeves(hang(tee, legs, P, J, to_blender, wide=1.20, long=0.03, sleeve=0.14, seed=4), J)
    fallen = part_of(shirt)
    parts['skin'] = no_upper_arms(parts['skin'], fallen, J)
    neck = gear.collar(tee, J)
    hat = gear.cap(P)
    A = Atlas(1024)
    A.put('shirt', box_of(tee), (0, 0, 0.74, 0.33))
    A.put('trousers', box_of(legs), (0, 0.33, 0.45, 0.34))
    A.put('skin', (0, 0, 1, 1), (0.45, 0.33, 0.29, 0.29))
    A.put('face', FACE, (0.74, 0, 0.26, 0.49))
    A.put('hair', (0, 0, 1, 1), (0, 0.67, 0.33, 0.33))
    A.put('shoes', (0, 0, 1, 1), (0.33, 0.67, 0.25, 0.25))
    A.put('cap', (0, 0, 1, 1), (0.58, 0.67, 0.30, 0.25))
    A.put('collar', (0, 0, 1, 1), (0.45, 0.62, 0.29, 0.05))
    A.put('brows', (0, 0, 1, 1), (0.74, 0.49, 0.18, 0.09))
    A.put('eyes', (0, 0, 1, 1), (0.88, 0.67, 0.12, 0.12))
    A.put('lashes', (0, 0, 1, 1), (0.88, 0.79, 0.12, 0.12))
    common(A, parts, J, RED, 'short01', '009', (0.055, 0.045, 0.04), paint.skin_picture(0.62), 0.85)
    A.draw('shirt', paint.jersey(tee, fallen, J, A.at['shirt'][0], A.px('shirt'), RED))
    A.draw('trousers', paint.trousers(legs, J, A.at['trousers'][0], A.px('trousers'),
           dict(base='#dcd9cf', stripe='#b3121d', line='#dcd9cf', dust='#b39a70', dirt=0.55)))
    A.draw('shoes', paint.shoes(parts['shoes'], (0, 0, 1, 1), A.px('shoes'), dict(base='#ebeae6', sole='#c9c9c9', accent='#b3121d')))
    A.draw('cap', paint.cap_picture(A.px('cap'), '#a3101a', '#f3f1ec'))
    A.draw('collar', paint.cloth_band(A.px('collar'), '#5d0a12', '#f3f1ec'))
    A.save('team', 512)
    to = lambda name, q, r=1.0, place=None: to_blender(name, q, r, A.place(place or name))
    d = shirt.data.uv_layers[0].data
    d.foreach_set('uv', A.place('shirt')(np.array([e.uv for e in d])).ravel().astype(np.float32))
    m = finish(extract([
        copy(shirt, 0.09), to('trousers', legs, 0.45), to('shoes', parts['shoes'], 0.20), to('skin', parts['skin'], 0.27),
        to('face', parts['face'], 0.30), to('eyes', parts['eyes']), to('collar', neck, 0.6), to('hair', parts['hair'], 0.55),
        to('brows', parts['brows'], 0.8), to('lashes', parts['lashes'], 0.4),
    ]))
    solid, cut = triangles(m, CUT)
    low = extract([
        copy(shirt, 0.016), to('trousers', legs, 0.11), to('shoes', parts['shoes'], 0.04), to('skin', parts['skin'], 0.07),
        to('face', parts['face'], 0.04), to('hair', parts['hair'], 0.03),
    ])
    h = gear.head_size(P)
    under = parts['face']['p'][:, 1] > h['y'] + 0.045
    face = keep(parts['face'], [not under[f].all() for f in parts['face']['f']])
    hair = keep(parts['hair'], [parts['hair']['p'][f][:, 1].min() < h['y'] + 0.02 for f in parts['hair']['f']])
    light = finish(extract([
        copy(shirt, 0.028), to('trousers', legs, 0.18), to('shoes', parts['shoes'], 0.07), to('skin', parts['skin'], 0.12),
        to('face', face, 0.12), to('hair', hair, 0.05), to('cap', hat, 0.8),
    ]))
    least = extract([
        copy(shirt, 0.007), to('trousers', legs, 0.05), to('shoes', parts['shoes'], 0.02), to('skin', parts['skin'], 0.03),
        to('face', face, 0.02), to('cap', hat, 0.2),
    ])
    print('bowler', len(m['t']), 'shade', len(low['t']), 'fielder', len(light['t']), 'shade', len(least['t']))
    glb(OUT / 'team.glb', J, [
        ('Bowler solid', m, solid, True), ('Bowler cutout', m, cut, True), ('Bowler shade', low, low['t'], False),
        ('Fielder solid', light, light['t'], True), ('Fielder shade', least, least['t'], False),
    ])


def umpire(bones):
    mix = {
        M + 'caucasian-male-old': 0.45, M + 'asian-male-old': 0.25, M + 'african-male-young': 0.15, M + 'caucasian-male-young': 0.15,
        M + 'universal-male-young-averagemuscle-averageweight': 0.65,
        M + 'universal-male-old-averagemuscle-maxweight': 0.35,
        'stomach/stomach-tone-decr': 0.6, 'head/head-fat-incr': 0.3,
    }
    parts, J, toe, kn, P = man(mix, 1.74, LOOSE, 'short01', '009')
    bones['umpire'] = bone_data(J, toe, kn, P['at'])
    legs, tee = loosen(parts['trousers'], J, 0.14), sleeves_on_arms(parts['shirt'], J)
    shirt = close_sleeves(hang(tee, legs, P, J, to_blender, wide=1.16, long=0.02, sleeve=0.13, gust=6, seed=8), J)
    fallen = part_of(shirt)
    parts['skin'] = no_upper_arms(parts['skin'], fallen, J)
    neck = gear.collar(tee, J, tall=0.028)
    hat = gear.sun_hat(P)
    h = gear.head_size(P)
    A = Atlas(1024)
    A.put('shirt', box_of(tee), (0, 0, 0.74, 0.33))
    A.put('trousers', box_of(legs), (0, 0.33, 0.40, 0.30))
    A.put('skin', (0, 0, 1, 1), (0.40, 0.33, 0.30, 0.30))
    A.put('face', FACE, (0.74, 0, 0.26, 0.49))
    A.put('hat', (0, 0, 1, 1), (0, 0.63, 0.45, 0.25))
    A.put('hair', (0, 0, 1, 1), (0.45, 0.63, 0.25, 0.25))
    A.put('shoes', (0, 0, 1, 1), (0.70, 0.63, 0.25, 0.25))
    A.put('collar', (0, 0, 1, 1), (0, 0.88, 0.4, 0.05))
    A.put('brows', (0, 0, 1, 1), (0.40, 0.88, 0.18, 0.09))
    A.put('eyes', (0, 0, 1, 1), (0.60, 0.88, 0.10, 0.10))
    A.put('lashes', (0, 0, 1, 1), (0.70, 0.88, 0.10, 0.10))
    common(A, parts, J, CREAM, 'short01', '009', (0.30, 0.29, 0.28), paint.skin_picture(0.5, 0.7), 0.75, 0.55)
    A.draw('shirt', paint.jersey(tee, fallen, J, A.at['shirt'][0], A.px('shirt'), CREAM))
    A.draw('trousers', paint.trousers(legs, J, A.at['trousers'][0], A.px('trousers'),
           dict(base='#1b1c22', stripe='#1b1c22', line='#1b1c22', dust='#6d6250', dirt=0.15)))
    A.draw('shoes', paint.shoes(parts['shoes'], (0, 0, 1, 1), A.px('shoes'), dict(base='#1a1a1c', sole='#0e0e10', accent='#1a1a1c', dirt=0.5)))
    A.draw('hat', paint.hat_picture(A.px('hat'), '#ece9df', '#23242b'))
    A.draw('collar', paint.cloth_band(A.px('collar'), '#e4e1d6', '#e4e1d6'))
    A.save('umpire', 512)
    to = lambda name, q, r=1.0, place=None: to_blender(name, q, r, A.place(place or name))
    d = shirt.data.uv_layers[0].data
    d.foreach_set('uv', A.place('shirt')(np.array([e.uv for e in d])).ravel().astype(np.float32))
    under = parts['face']['p'][:, 1] > h['y'] + 0.05
    face = keep(parts['face'], [not under[f].all() for f in parts['face']['f']])
    hair = keep(parts['hair'], [parts['hair']['p'][f][:, 1].min() < h['y'] + 0.03 for f in parts['hair']['f']])
    m = finish(extract([
        copy(shirt, 0.055), to('trousers', legs, 0.30), to('shoes', parts['shoes'], 0.12), to('skin', parts['skin'], 0.22),
        to('face', face, 0.22), to('eyes', parts['eyes'], 0.6), to('collar', neck, 0.4), to('hat', hat, 0.8),
        to('hair', hair, 0.25), to('brows', parts['brows'], 0.6),
    ]))
    solid, cut = triangles(m, CUT)
    low = extract([
        copy(shirt, 0.012), to('trousers', legs, 0.09), to('shoes', parts['shoes'], 0.03), to('skin', parts['skin'], 0.06),
        to('face', face, 0.03), to('hat', hat, 0.15),
    ])
    print('umpire', len(m['t']), 'shade', len(low['t']))
    glb(OUT / 'umpire.glb', J, [
        ('Umpire solid', m, solid, True), ('Umpire cutout', m, cut, True), ('Umpire shade', low, low['t'], False),
    ])


if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    todo = sys.argv[1:] or ['batter', 'team', 'umpire', 'gear']
    where = OUT / 'bodies.json'
    for name in todo:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        if name == 'gear':
            import kit

            kit.build(OUT)
        else:
            new = {}
            {'batter': batter, 'team': fielding, 'umpire': umpire}[name](new)
            old = json.loads(where.read_text()) if where.exists() else {}
            where.write_text(json.dumps({**old, **new}, separators=(',', ':')))
