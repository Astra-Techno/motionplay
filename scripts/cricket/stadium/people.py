"""Spectators for the stands: invented men and women from MakeHuman's free parts, dressed, posed and
kept as plain meshes. Each comes in four pictures: sitting (two that differ a little) and cheering
(two). Colours are given to every one of them later, by the seat."""

import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'skybound/person'))
import man  # noqa: E402
from human import rot  # noqa: E402

NAMES, PAR = man.NAMES, dict(man.BONES)
MALE = {
    'macrodetails/asian-male-young': 0.5,
    'macrodetails/african-male-young': 0.2,
    'macrodetails/caucasian-male-young': 0.3,
}
FEMALE = {k.replace('-male-', '-female-'): v for k, v in MALE.items()}


def shape(sex, **weight):
    """`weight`: MakeHuman's body kinds, like averagemuscle_maxweight=1."""
    return {
        **(MALE if sex == 'male' else FEMALE),
        **{f'macrodetails/universal-{sex}-young-{k.replace("_", "-")}': v for k, v in weight.items()},
    }


# body, outfit, shoes, hair
KINDS = [
    (shape('male', averagemuscle_averageweight=1), 'male_casualsuit04', 'shoes02', 'short01'),
    (shape('male', averagemuscle_maxweight=0.7, averagemuscle_averageweight=0.3), 'male_casualsuit02', 'shoes01', 'short02'),
    (shape('male', averagemuscle_minweight=0.8, averagemuscle_averageweight=0.2), 'male_casualsuit05', 'shoes02', 'short04'),
    (shape('male', maxmuscle_averageweight=0.6, averagemuscle_averageweight=0.4), 'male_casualsuit06', 'shoes03', 'short03'),
    (shape('female', averagemuscle_averageweight=1), 'female_casualsuit01', 'shoes04', 'ponytail01'),
    (shape('female', averagemuscle_averageweight=0.5, averagemuscle_maxweight=0.5), 'female_casualsuit01', 'shoes04', 'long01'),
]


def deg(x=0, y=0, z=0):
    """x bows forward, y looks to the left, z leans to the right (turned z, then x, then y)."""
    r = [rot(np.eye(3)[i], np.radians(v)) for i, v in enumerate((x, y, z))]
    return r[1] @ r[0] @ r[2]


def sitting(r, second):
    """On a seat, hands on the lap, on a phone, clapping, chin in hand or arms folded."""
    p = dict(
        pelvis=deg(-6), spine=deg(8 + r.uniform(-6, 10)), chest=deg(6 + r.uniform(-4, 8), r.uniform(-14, 14)),
        neck=deg(-6 + r.uniform(-6, 8), r.uniform(-18, 18)), head=deg(-4 + r.uniform(-8, 10), r.uniform(-22, 22)),
    )
    apart = r.uniform(4, 14)
    for s, k in (('L', 1), ('R', -1)):
        p['thigh' + s] = deg(-80 + r.uniform(-4, 6), 0, k * apart)
        p['shin' + s] = deg(84 + r.uniform(-10, 14))
    kind = r.choice(['lap', 'lap', 'clap', 'phone', 'chin', 'point'], p=[0.3, 0.2, 0.24, 0.12, 0.08, 0.06])
    if second and r.random() < 0.7:
        kind = 'clap' if kind == 'lap' else 'lap'
    for s, k in (('L', 1), ('R', -1)):
        u = r.uniform(-5, 5)
        arm, fore = {
            'lap': (deg(-28 + u, 0, k * 8), deg(-58 + u, k * -20)),
            'clap': (deg(-46 + u, 0, k * 10), deg(-88 + u, k * -34)),
            'phone': (deg(-34 + u, 0, k * 4), deg(-108 + u, k * -26)),
            'chin': (deg(-46, 0, k * 2), deg(-128 if k > 0 else -70, k * -20)),
            'point': (deg(-88 if k > 0 else -28, 0, k * 14), deg(-12 if k > 0 else -58)),
        }[kind]
        p['arm' + s], p['fore' + s] = arm, fore
    return p


def cheering(r, second):
    """On their feet: both arms up, one fist up, clapping over the head, or filming it."""
    lean = r.uniform(-6, 6)
    p = dict(
        pelvis=deg(2, r.uniform(-10, 10)), spine=deg(-4, 0, lean), chest=deg(-6, r.uniform(-14, 14), lean * 0.6),
        neck=deg(-6), head=deg(-6 + r.uniform(-8, 6), r.uniform(-18, 18)),
    )
    for s, k in (('L', 1), ('R', -1)):
        bend = r.uniform(0, 14)
        p['thigh' + s], p['shin' + s] = deg(-bend, 0, k * 6), deg(bend * 1.8)
    kind = r.choice(['up', 'fist', 'clap', 'film'], p=[0.5, 0.2, 0.2, 0.1])
    for s, k in (('L', 1), ('R', -1)):
        swing = r.uniform(-16, 16) * (1.3 if second else 1)
        arm, fore = {
            'up': (deg(-158 + swing, 0, k * r.uniform(10, 26)), deg(-r.uniform(4, 40))),
            'fist': (deg(-150 + swing, 0, k * 14) if k > 0 else deg(-24, 0, k * 14), deg(-60 if k > 0 else -80)),
            'clap': (deg(-128 + swing * 0.5, 0, k * 10), deg(-52, k * -34)),
            'film': (deg(-84, 0, k * 6), deg(-58, k * -22)),
        }[kind]
        p['arm' + s], p['fore' + s] = arm, fore
    return p


class Kind:
    """One body with its clothes, ready to be posed."""

    def __init__(self, mix, outfit, shoes, hair):
        man.MIX = mix
        self.parts, self.J, toe, knuckle = man.build(outfit, shoes, hair)
        self.C = man.canonical(self.J, toe, knuckle)
        self.tall = self.parts['hair']['p'][:, 1].max()
        # waist: trousers below, shirt above
        self.waist = self.J[NAMES.index('pelvis')][1] + 0.07

    def posed(self, pose, sit):
        G, at = {}, {}
        for i, n in enumerate(NAMES):
            par = PAR[n]
            T = pose.get(n, np.eye(3))
            if par is None:
                G[n], at[n] = T, np.zeros(3)
            else:
                G[n] = G[par] @ T
                at[n] = at[par] + G[par] @ (self.C[par] @ (self.J[i] - self.J[NAMES.index(par)]))
        M = np.stack([G[n] @ self.C[n] for n in NAMES])
        A = np.stack([at[n] for n in NAMES])
        out = {}
        for k in ('outfit', 'shoes', 'skin', 'face', 'hair'):
            q = self.parts[k]
            used, inv = np.unique(np.concatenate(q['f']), return_inverse=True)
            p, w = q['p'][used], q['w'][used]
            d = p[:, None] - self.J[None]
            v = np.einsum('vb,bij,vbj->vi', w, M, d) + w @ A
            out[k] = (v, inv, [len(f) for f in q['f']], p)
        # Sitting: the seat is under the hips. Standing: the soles are on the step.
        low = out['shoes'][0][:, 1].min()
        return out, (-0.12 if sit else low)

    def mesh(self, name, pose, sit, mats):
        parts, low = self.posed(pose, sit)
        V, F, M, n = [], [], [], 0
        for k, (v, inv, sizes, rest) in parts.items():
            o = np.concatenate([[0], np.cumsum(sizes)])
            for i in range(len(sizes)):
                f = inv[o[i] : o[i + 1]]
                F.append((f + n).tolist())
                M.append(
                    dict(outfit=0 if rest[f][:, 1].mean() > self.waist else 1, shoes=2, skin=3, face=3, hair=4)[k]
                )
            V.append(v - [0, low, 0])
            n += len(v)
        V = np.concatenate(V)
        me = bpy.data.meshes.new(name)
        me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], F)  # faces -y
        for m in mats:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', M)
        me.polygons.foreach_set('use_smooth', [True] * len(M))
        me.update()
        return me


def crowd_meshes(mats, each=5, seed=4):
    """[(sitting A, sitting B, cheering A, cheering B), ...]"""
    r = np.random.default_rng(seed)
    out = []
    for i, k in enumerate(KINDS):
        body = Kind(*k)
        for j in range(each):
            four = []
            for pose, sit in ((sitting, True), (cheering, False)):
                s = int(r.integers(1 << 30))
                for second in (False, True):
                    # the second picture is the same person a moment later
                    four.append(body.mesh(f'fan {i}-{j}', pose(np.random.default_rng(s + 7 * second), second), sit, mats))
            out.append(four)
    return out
