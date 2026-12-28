"""Wall Volley's player before he is dressed: an invented man blended from MakeHuman's sample bodies
(CC0 1.0), not a likeness of anyone, with 29 bones. Uses the readers of Skybound's runner."""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'skybound' / 'person'))
import man
from human import B, BM, body, faces, fit, joint, rot, weights

TALL = 1.76
FACE = 'expression/units/asian/'
MIX = {
    'macrodetails/caucasian-male-young': 0.42,
    'macrodetails/african-male-young': 0.2,
    'macrodetails/asian-male-young': 0.38,
    'macrodetails/universal-male-young-averagemuscle-averageweight': 0.55,
    'macrodetails/universal-male-young-maxmuscle-averageweight': 0.25,
    'macrodetails/universal-male-young-averagemuscle-minweight': 0.2,
    'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions': 0.7,
    'macrodetails/height/male-young-averagemuscle-averageweight-maxheight': 0.35,
    'torso/torso-vshape-incr': 0.2,
    'head/head-oval': 0.45,
    'head/head-fat-decr': 0.2,
    'chin/chin-width-decr': 0.1,
    'chin/chin-prominent-incr': 0.2,
    'mouth/mouth-scale-horiz-incr': 0.25,
    'mouth/mouth-upperlip-volume-decr': 0.15,
    'nose/nose-width1-decr': 0.25,
    'nose/nose-width2-decr': 0.2,
    'nose/nose-scale-horiz-decr': 0.2,
    'eyes/l-eye-scale-incr': 0.45,
    'eyes/r-eye-scale-incr': 0.45,
    'eyes/l-eye-height2-incr': 0.4,
    'eyes/r-eye-height2-incr': 0.4,
    'eyebrows/eyebrows-angle-up': 0.1,
    # A friendly look: the corners of the mouth and the cheeks go up, the brows lift a little.
    FACE + 'mouth-corner-puller': 0.75,
    FACE + 'mouth-compression': 0.12,
    FACE + 'eyebrows-left-up': 0.25,
    FACE + 'eyebrows-right-up': 0.25,
}
BONES = [('pelvis', None), ('spine', 'pelvis'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck')]
HEAD = dict(pelvis='spine05', spine='spine04', chest='spine02', neck='neck01', head='head')
for s in 'LR':
    BONES += [
        ('clavicle' + s, 'chest'),
        ('arm' + s, 'clavicle' + s),
        ('biceps' + s, 'arm' + s),
        ('fore' + s, 'biceps' + s),
        ('cuff' + s, 'fore' + s),
        ('hand' + s, 'cuff' + s),
        ('grip' + s, 'hand' + s),
        ('tips' + s, 'grip' + s),
        ('thigh' + s, 'pelvis'),
        ('shin' + s, 'thigh' + s),
        ('foot' + s, 'shin' + s),
        ('toe' + s, 'foot' + s),
    ]
    HEAD.update(
        {
            'clavicle' + s: 'clavicle.' + s,
            'arm' + s: 'upperarm01.' + s,
            'biceps' + s: 'upperarm02.' + s,
            'fore' + s: 'lowerarm01.' + s,
            'cuff' + s: 'lowerarm02.' + s,
            'hand' + s: 'wrist.' + s,
            'grip' + s: 'finger3-1.' + s,
            'tips' + s: 'finger3-2.' + s,
            'thigh' + s: 'upperleg01.' + s,
            'shin' + s: 'lowerleg01.' + s,
            'foot' + s: 'foot.' + s,
            'toe' + s: 'toe3-1.' + s,
        }
    )
NAMES = [b for b, _ in BONES]
_par = {b['name']: b['parent'] for b in BM['bones']}
_back = {v: k for k, v in HEAD.items()}
_back.update({'root': 'pelvis', 'pelvis.L': 'pelvis', 'pelvis.R': 'pelvis', 'spine03': 'spine'})
for s in 'LR':
    for k in '245':
        _back[f'finger{k}-1.{s}'] = 'grip' + s
        _back[f'finger{k}-2.{s}'] = 'tips' + s


def group(n):
    while n not in _back:
        if n.startswith('toe'):
            return 'toe' + n[-1]
        n = _par[n]
    return _back[n]


def relax(p):
    """Fingers a little bent, as in a hand that waits for the ball. Returns the palms too."""
    p = p.copy()
    W = weights()
    names = [b['name'] for b in BM['bones']]

    def below(n):
        out = []
        for b in names:
            q = b
            while q and q != n:
                q = _par[q]
            if q == n:
                out.append(names.index(b))
        return out

    for s, sg in (('L', 1), ('R', -1)):
        wr = joint(p, f'wrist.{s}____head')
        f = lambda k, i, e: joint(p, f'finger{k}-{i}.{s}____{e}')
        along = f(3, 1, 'head') - wr
        across = f(2, 1, 'head') - f(5, 1, 'head')
        palm = np.cross(along, across) * sg
        palm /= np.linalg.norm(palm)
        for k, bends in {2: (4, 10, 6), 3: (6, 13, 8), 4: (9, 15, 9), 5: (12, 17, 10), 1: (0, 4, 8)}.items():
            for i, deg in enumerate(bends, 1):
                h = f(k, i, 'head').copy()
                d = f(k, i, 'tail') - h
                d /= np.linalg.norm(d)
                pl = palm if k != 1 else (across / np.linalg.norm(across) * -1 + palm * 0.6)
                ax = np.cross(d, pl)
                ax /= np.linalg.norm(ax)
                R = rot(ax, np.radians(deg))
                w = W[:, below(f'finger{k}-{i}.{s}')].sum(1)[:, None]
                hw = np.zeros(len(p))
                for j in range(i, 4):
                    for e in ('head', 'tail'):
                        if not (j == i and e == 'head'):
                            hw[BM['joints'][f'finger{k}-{j}.{s}____{e}']] = 1
                w = np.maximum(w, hw[:, None])
                q = (p - h) @ R.T + h
                p = p * (1 - w) + q * w
    return p


def palms(p):
    out = {}
    for s, sg in (('L', 1), ('R', -1)):
        a = joint(p, f'finger3-1.{s}____head') - joint(p, f'wrist.{s}____head')
        c = joint(p, f'finger2-1.{s}____head') - joint(p, f'finger5-1.{s}____head')
        n = np.cross(a, c) * sg
        out[s] = n / np.linalg.norm(n)
    return out


man.MIX, man.BONES, man.NAMES, man.HEAD, man.group = MIX, BONES, NAMES, HEAD, group


def build(hairdo, shoes='shoes02', brow='009'):
    """Everything he wears and is, in metres, y up, facing +z, his left on +x."""
    p = relax(body(MIX))
    W = weights()
    G = np.zeros((len(p), len(NAMES)))
    for i, b in enumerate(BM['bones']):
        G[:, NAMES.index(group(b['name']))] += W[:, i]
    parts = {
        'outfit': fit('outfit_male_casualsuit04', p),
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
    J = np.stack([joint(p, HEAD[n] + '____head') for n in NAMES]) * 0.1
    J[0] = (joint(p, 'upperleg01.L____head') + joint(p, 'upperleg01.R____head')) * 0.05
    floor = parts['shoes']['p'][:, 1].min() * 0.1
    tall = TALL / (parts['hair']['p'][:, 1].max() * 0.1 - floor)
    place = lambda q: (q * 0.1 - [0, floor, 0]) * tall
    knee = place(joint(p, 'lowerleg01.L____head') / 1)[1]
    F = faces(None, B['faceVerts'], B['faceUVs'], B['uvs'].reshape(-1, 2))
    Fv = B['faceVerts'].reshape(-1, 4)
    y = place(p)[:, 1]
    # Skin that clothes always cover goes; the legs come back below the middle of the shorts.
    kill = np.zeros(len(p), bool)
    for q in parts.values():
        kill[q['kill']] = True
    kill &= ~((y < knee + 0.24) & (y > 0.05) & (B['regions'] != 255) & (np.abs(p[:, 0]) < 3.2))
    ankles = np.zeros(len(p), bool)
    ankles[parts['shoes']['kill']] = True
    kill |= ankles & (y < 0.075)
    keep = [i for i in range(len(Fv)) if not kill[Fv[i]].any() or (not kill[Fv[i]].all() and y[Fv[i]].min() > 1)]
    parts['skin'] = dict(p=p, w=G, f=[F['f'][i] for i in keep], fu=[F['fu'][i] for i in keep], uv=F['uv'])
    sk = parts['skin']
    u = sk['uv']
    isface = [
        all(u[i][0] > 0.635 and 0.14 < u[i][1] < 0.83 for i in f) and y[g].min() > 1.4
        for f, g in zip(sk["fu"], sk["f"])
    ]
    parts['face'] = dict(
        sk,
        f=[f for f, a in zip(sk['f'], isface) if a],
        fu=[f for f, a in zip(sk['fu'], isface) if a],
        uv=(u - [0.635, 0.14]) / [0.365, 0.69],
    )
    sk['f'], sk['fu'] = (
        [f for f, a in zip(sk['f'], isface) if not a],
        [f for f, a in zip(sk['fu'], isface) if not a],
    )
    whole = dict(p=place(p), w=G, f=Fv.tolist(), regions=B['regions'])
    whole['w'] = whole['w'] / (whole['w'].sum(1, keepdims=True) + 1e-9)
    for q in parts.values():
        q['p'] = place(q['p'])
        q['w'] = q['w'] / (q['w'].sum(1, keepdims=True) + 1e-9)
    J = (J - [0, floor, 0]) * tall
    toe = place(np.stack([joint(p, f'toe3-3.{s}____tail') for s in 'LR']))
    knuckle = place(np.stack([joint(p, f'finger3-1.{s}____head') for s in 'LR']))
    return parts, whole, J, toe, knuckle, palms(p)
