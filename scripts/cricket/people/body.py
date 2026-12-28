"""An invented man from MakeHuman's free bodies: skin, face, hair, clothes, shoes, 21 bones."""

import numpy as np

from human import B, BM, body, faces, fit, joint, rot, weights
from shapes import BONES, NAMES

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
PAR = {b['name']: b['parent'] for b in BM['bones']}
MHN = [b['name'] for b in BM['bones']]
M = 'macrodetails/'


def group(n):
    back = {v: k for k, v in HEAD.items()}
    back.update({'root': 'pelvis', 'pelvis.L': 'pelvis', 'pelvis.R': 'pelvis', 'spine03': 'spine'})
    while n not in back:
        if n.startswith('toe'):
            return 'toe' + n[-1]
        n = PAR[n]
    return back[n]


def curl(p, bend, spread=0.0):
    """Closes the hands. `bend`: degrees at the three joints of finger 1 (thumb) to 5."""
    p = p.copy()
    W = weights()

    def below(n):
        out = []
        for b in MHN:
            q = b
            while q and q != n:
                q = PAR[q]
            if q == n:
                out.append(MHN.index(b))
        return out

    for s, sg in (('L', 1), ('R', -1)):
        wr = joint(p, f'wrist.{s}____head')
        f = lambda k, i, e: joint(p, f'finger{k}-{i}.{s}____{e}')
        along = f(3, 1, 'head') - wr
        across = f(2, 1, 'head') - f(5, 1, 'head')
        palm = np.cross(along, across) * sg
        palm /= np.linalg.norm(palm)
        thumb_to = palm * 0.85 - 0.55 * across / np.linalg.norm(across)
        for k, angles in bend.items():
            for i, deg in enumerate(angles, 1):
                h = f(k, i, 'head').copy()
                if i == 1:  # one hinge for all three joints of a finger
                    d = f(k, i, 'tail') - h
                    ax = np.cross(d / np.linalg.norm(d), palm if k != 1 else thumb_to)
                    ax /= np.linalg.norm(ax)
                R = rot(ax, np.radians(deg))
                w = W[:, below(f'finger{k}-{i}.{s}')].sum(1)[:, None]
                hw = np.zeros(len(p))
                for j in range(i, 4):
                    for e in ('head', 'tail'):
                        if not (j == i and e == 'head'):
                            hw[BM['joints'][f'finger{k}-{j}.{s}____{e}']] = 1
                w = np.maximum(w, hw[:, None])
                p = p * (1 - w) + ((p - h) @ R.T + h) * w
    return p


GRIP = {2: (50, 58, 36), 3: (52, 60, 38), 4: (54, 60, 38), 5: (56, 58, 36), 1: (8, 20, 26)}
LOOSE = {2: (24, 34, 20), 3: (30, 38, 24), 4: (34, 42, 26), 5: (38, 44, 26), 1: (6, 14, 16)}


def man(mix, tall, bend, hair, brow, shoes='shoes02'):
    """Returns parts in metres, bone heads J, tips of toes, and the bare body P with its joints."""
    p = curl(body(mix), bend)
    W = weights()
    G = np.zeros((len(p), len(NAMES)))
    for i, b in enumerate(BM['bones']):
        G[:, NAMES.index(group(b['name']))] += W[:, i]
    parts = {
        'outfit': fit('outfit_male_casualsuit04', p),
        'shoes': fit('shoes_' + shoes, p),
        'hair': fit('hair_' + hair, p),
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
    seen = [i for i in range(len(Fv)) if not kill[Fv[i]].all()]
    skin = dict(p=p, w=G, f=[F['f'][i] for i in seen], fu=[F['fu'][i] for i in seen], uv=F['uv'])
    u = skin['uv']
    isface = [all(u[i][0] > 0.635 and 0.14 < u[i][1] < 0.83 for i in f) for f in skin['fu']]
    pick = lambda a: dict(
        skin,
        f=[f for f, b in zip(skin['f'], isface) if b == a],
        fu=[f for f, b in zip(skin['fu'], isface) if b == a],
    )
    parts['skin'], parts['face'] = pick(False), pick(True)
    # The clothes' picture holds the shirt in its upper part and the trousers below.
    o = parts.pop('outfit')
    top = [all(o['uv'][i][1] > 0.59 for i in f) for f in o['fu']]
    cut = lambda a: dict(
        o, f=[f for f, b in zip(o['f'], top) if b == a], fu=[f for f, b in zip(o['fu'], top) if b == a]
    )
    parts['shirt'], parts['trousers'] = cut(True), cut(False)

    floor = parts['shoes']['p'][:, 1].min()
    k = tall / (parts['hair']['p'][:, 1].max() - floor)
    real = lambda v: (np.asarray(v) - [0, floor, 0]) * k
    at = lambda name: real(joint(p, name))
    J = np.stack([at(HEAD[n] + '____head') for n in NAMES])
    J[0] = (at('upperleg01.L____head') + at('upperleg01.R____head')) / 2
    for q in parts.values():
        q['p'] = real(q['p'])
        q['w'] = q['w'] / (q['w'].sum(1, keepdims=True) + 1e-9)
    toe = np.stack([at(f'toe3-3.{s}____tail') for s in 'LR'])
    knuckle = np.stack([at(f'finger3-1.{s}____head') for s in 'LR'])
    return parts, J, toe, knuckle, dict(p=real(p), w=G, at=at)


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
    Y = np.array([0, 1.0, 0])
    for k, s in enumerate('LR'):
        f = at['hand' + s] - at['fore' + s]
        R = turn(at['fore' + s] - at['arm' + s], down)
        q = R @ f
        R = rot(Y, -np.arctan2(q[0], q[2])) @ R  # the elbow bends straight ahead
        C['arm' + s] = R
        C['fore' + s] = turn(R @ f, down) @ R
        h = C['fore' + s] @ (knuckle[k] - at['hand' + s])
        C['hand' + s] = turn(h, down) @ C['fore' + s]
        R = turn(at['shin' + s] - at['thigh' + s], down)
        C['thigh' + s] = R
        C['shin' + s] = turn(R @ (at['foot' + s] - at['shin' + s]), down) @ R
        ft = toe[k] - at['foot' + s]
        C['foot' + s] = C['toe' + s] = rot(Y, -np.arctan2(ft[0], ft[2]))
    return C


def quat(m):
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


def handle(at, s):
    """The line a bat handle takes through the closed fist (rest pose): a point and its direction
    towards the thumb. Each finger bends round it, so its
    three bones touch a circle about it. Also returns the mean radius of those circles."""
    mids, room = [], []
    for k in (2, 3, 4, 5):
        q = [at(f'finger{k}-{i}.{s}____head') for i in (1, 2, 3)] + [at(f'finger{k}-3.{s}____tail')]
        q = np.stack(q)
        o = q.mean(0)
        plane = np.linalg.svd(q - o)[2][:2]
        x = (q - o) @ plane.T
        n = np.diff(x, axis=0)
        n = np.stack([-n[:, 1], n[:, 0]], 1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        n *= np.sign((n[1] @ (x[0] + x[3] - x[1] - x[2])))  # towards the inside of the bend
        mid = (x[1:] + x[:-1]) / 2
        # the point as far from all three finger bones: n (c - mid) = r
        c = np.linalg.solve(np.column_stack([n, -np.ones(3)]), (n * mid).sum(1))
        mids.append(o + c[:2] @ plane)
        room.append(c[2])
    mids = np.stack(mids)
    m = mids.mean(0)
    return m, unit(mids[0] - mids[-1]), float(np.mean(room))


def bone_data(J, toe, knuckle, at, grip=True):
    C = canonical(J, toe, knuckle)
    par = dict(BONES)
    off = [[0, 0, 0]] + [
        (C[par[n]] @ (J[k] - J[NAMES.index(par[n])])).round(4).tolist() for k, n in enumerate(NAMES) if par[n]
    ]
    out = dict(
        rest=[quat(C[n]).round(5).tolist() for n in NAMES],
        joints=off,
        ankle=round(float(J[NAMES.index('footL')][1]), 4),
        ball=round(float(J[NAMES.index('toeL')][1]), 4),
    )
    g = {}
    for k, s in enumerate('LR'):
        m, d, _ = handle(at, s)
        R = C['hand' + s]
        q = R @ (m - J[NAMES.index('hand' + s)])
        a = R @ d
        palm = np.array([-1.0 if s == 'L' else 1.0, 0, 0])
        palm = unit(palm - a * (palm @ a))
        g[s] = dict(at=q.round(4).tolist(), axis=a.round(4).tolist(), palm=palm.round(4).tolist())
    out['grip'] = g
    return out
