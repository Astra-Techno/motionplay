"""Reads MakeHuman data: a morphed body and clothes fitted to it, in decimetres, y up, facing +z."""

import gzip
import json
import os
import struct

import numpy as np

# The unpacked `ara3d-data` 1.4.0 from npm (MakeHuman's own bodies, clothes and hair, CC0 1.0).
SRC = os.path.join(os.environ.get('MAKEHUMAN', 'ara3d-data/package'), 'assets', '')


def pack(f):
    b = gzip.open(SRC + f).read()
    n = struct.unpack('<I', b[4:8])[0]
    j = json.loads(b[8 : 8 + n])
    d = b[8 + n :]
    T = {
        'Uint32Array': '<u4',
        'Uint8Array': 'u1',
        'Float32Array': '<f4',
        'Uint16Array': '<u2',
        'Int16Array': '<i2',
    }
    return j['meta'], {
        a['name']: np.frombuffer(d, T[a['type']], a['length'], a['offset']) for a in j['arrays']
    }


BM, B = pack('base.pack')
TM, T = pack('targets.pack')


def target(name):
    o, n, s = TM['targets'][name]
    out = np.zeros((BM['vertexCount'], 3))
    d = []
    for a in 'xyz':
        v = T[a + 'lo'][o : o + n].astype(int) | (T[a + 'hi'][o : o + n].astype(int) << 8)
        v = np.cumsum(v) & 65535
        v = np.where(v > 32767, v - 65536, v)
        d.append(v * s)
    out[np.cumsum(T['idx'][o : o + n].astype(int))] = np.stack(d, 1)
    return out


def body(mix):
    p = B['positions'].reshape(-1, 3).astype(float).copy()
    for k, w in mix.items():
        p += w * target(k)
    return p


def fit(name, p):
    m, a = pack('proxies/' + name + '.pack')
    r = a['refs'].reshape(-1, 3)
    w = a['weights'].reshape(-1, 3)
    o = a['offsets'].reshape(-1, 3)
    sc = np.array([abs(p[i][k] - p[j][k]) / d for k, (i, j, d) in enumerate(m['scale'])])
    v = (p[r] * w[:, :, None]).sum(1) + o * sc
    return dict(
        p=v,
        refs=r,
        rw=w,
        meta=m,
        **faces(a['faceSizes'], a['faceVerts'], a['faceUVs'], a['uvs'].reshape(-1, 2)),
        kill=a['deleteVerts'],
    )


def faces(sz, fv, fu, uv):
    if sz is None:
        sz = np.full(len(fv) // 4, 4)
    o = np.concatenate([[0], np.cumsum(sz.astype(int))]).astype(int)
    return dict(
        f=[fv[o[i] : o[i + 1]].tolist() for i in range(len(sz))],
        fu=[fu[o[i] : o[i + 1]].tolist() for i in range(len(sz))],
        uv=uv,
    )


def weights():
    n = BM['vertexCount']
    W = np.zeros((n, len(BM['bones'])), np.float32)
    o = B['wOff']
    v = np.repeat(np.arange(n), np.diff(o))
    W[v, B['wBone']] = B['wVal']
    return W


def joint(p, name):
    return p[BM['joints'][name]].mean(0)


def curl(p):
    """Relaxed fists: every finger joint bends towards the palm."""
    p = p.copy()
    W = weights()
    names = [b['name'] for b in BM['bones']]
    par = {b['name']: b['parent'] for b in BM['bones']}

    def below(n):
        out = []
        for b in names:
            q = b
            while q and q != n:
                q = par[q]
            if q == n:
                out.append(names.index(b))
        return out

    for s, sg in (('L', 1), ('R', -1)):
        wr = joint(p, f'wrist.{s}____head')
        f = lambda k, i, e: joint(p, f'finger{k}-{i}.{s}____{e}')
        along = f(3, 1, 'head') - wr
        across = f(2, 1, 'head') - f(5, 1, 'head')
        axis = np.cross(along, np.cross(along, across))
        axis /= np.linalg.norm(axis)  # points from index to little or back
        palm = np.cross(along, across) * sg
        palm /= np.linalg.norm(palm)
        for k, (a, b, c) in {
            2: (38, 48, 32),
            3: (44, 52, 34),
            4: (50, 54, 34),
            5: (54, 54, 34),
            1: (10, 22, 28),
        }.items():
            for i, deg in ((1, a), (2, b), (3, c)):
                h = f(k, i, 'head').copy()
                d = f(k, i, 'tail') - h
                d /= np.linalg.norm(d)
                pl = palm if k != 1 else (across / np.linalg.norm(across) * -1 + palm * 0.6)
                ax = np.cross(d, pl)
                ax /= np.linalg.norm(ax)
                R = rot(ax, np.radians(deg))
                w = W[:, below(f'finger{k}-{i}.{s}')].sum(1)[:, None]
                # helper cubes that mark the joints follow too
                hw = np.zeros(len(p))
                for j in range(i, 4):
                    for e in ('head', 'tail'):
                        if not (j == i and e == 'head'):
                            hw[BM['joints'][f'finger{k}-{j}.{s}____{e}']] = 1
                w = np.maximum(w, hw[:, None])
                q = (p - h) @ R.T + h
                p = p * (1 - w) + q * w
    return p


def rot(ax, t):
    x, y, z = ax
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
