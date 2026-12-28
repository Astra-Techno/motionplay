"""Small mesh kit in plain numpy. A part is a dict: p corners (metres, y up, facing +z), f faces,
fu faces into uv, uv, w weights for the 21 bones. Gear is lofted from grids and tubes."""

import numpy as np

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
unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def on(bone, n):
    """Weights of n corners that all hang on one bone."""
    w = np.zeros((n, len(NAMES)))
    w[:, NAMES.index(bone)] = 1
    return w


def part(p, f, uv, bone, fu=None):
    p = np.asarray(p, float)
    return dict(p=p, f=f, fu=fu or f, uv=np.asarray(uv, float), w=on(bone, len(p)))


def grid(p, bone, box=(0, 0, 1, 1), flip=False, wrap=False, hard=()):
    """A sheet from an array of points (rows, columns, 3). `box` is its place in the part's picture.
    `wrap` joins the last column to the first; `hard` lists rows that keep a sharp edge."""
    p = np.asarray(p, float)
    if wrap:
        p = np.concatenate([p, p[:, :1]], 1)
    R, C = p.shape[:2]
    rows = []
    for r in range(R):
        rows.append(r)
        if r in hard:
            rows.append(-r - 1000)
    v = np.linspace(0, 1, R)
    q, uv, starts = [], [], []
    for r in rows:
        k = r if r >= 0 else -r - 1000
        q.append(p[k])
        uv.append(
            np.stack(
                [
                    box[0] + np.linspace(0, 1, C) * (box[2] - box[0]),
                    np.full(C, box[1] + v[k] * (box[3] - box[1])),
                ],
                1,
            )
        )
    f = []
    for i, r in enumerate(rows[:-1]):
        if rows[i + 1] == -r - 1000:
            continue
        for c in range(C - 1):
            a, b, d, e = i * C + c, i * C + c + 1, (i + 1) * C + c + 1, (i + 1) * C + c
            f.append([a, e, d, b] if flip else [a, b, d, e])
    q = np.concatenate(q)
    out = part(q, f, np.concatenate(uv), bone)
    if wrap:  # one corner for both sides of the seam, two places in the picture
        n = len(rows)
        same = np.arange(len(q)).reshape(n, C)
        same[:, -1] = same[:, 0]
        same = same.ravel()
        out['f'] = [[int(same[k]) for k in g] for g in f]
        out['fu'] = f
    return out


def tube(path, r, bone, sides=8, box=(0, 0, 1, 1), closed=False, flat=1.0, up=None, caps=True):
    """A round bar along a path; `r` may change along it; `flat` under 1 squashes it along `up`."""
    path = np.asarray(path, float)
    n = len(path)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    t = np.roll(path, -1, 0) - np.roll(path, 1, 0) if closed else np.gradient(path, axis=0)
    t = unit(t)
    ref = np.array([0, 1.0, 0]) if up is None else np.asarray(up, float)
    if ref.ndim == 1:
        ref = np.broadcast_to(ref, (n, 3)).copy()
        bad = abs((ref * t).sum(1)) > 0.95
        ref[bad] = [1, 0, 0.1]
    a = unit(ref - t * (ref * t).sum(1, keepdims=True))
    b = np.cross(t, a)
    k = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    ring = (
        path[:, None]
        + (r[:, None] * np.cos(k)[None])[..., None] * a[:, None] * flat
        + (r[:, None] * np.sin(k)[None])[..., None] * b[:, None]
    )
    if closed:
        ring = np.concatenate([ring, ring[:1]])
    elif caps:
        ring = np.concatenate([np.repeat(path[:1, None], sides, 1), ring, np.repeat(path[-1:, None], sides, 1)])
    return grid(ring, bone, box, wrap=True, flip=False)


def merge(*qs):
    out = dict(p=[], f=[], fu=[], uv=[], w=[])
    n = m = 0
    for q in qs:
        out['p'].append(q['p'])
        out['uv'].append(q['uv'])
        out['w'].append(q['w'])
        out['f'] += [[i + n for i in g] for g in q['f']]
        out['fu'] += [[i + m for i in g] for g in q['fu']]
        n += len(q['p'])
        m += len(q['uv'])
    return dict(out, p=np.concatenate(out['p']), uv=np.concatenate(out['uv']), w=np.concatenate(out['w']))


def keep(q, faces):
    return dict(q, f=[f for f, a in zip(q['f'], faces) if a], fu=[f for f, a in zip(q['fu'], faces) if a])


def outward(q, middle=None):
    """Turns the whole part inside out if most of its faces look at `middle` (or its own middle)."""
    mid = q['p'].mean(0) if middle is None else middle
    s = 0
    for g in q['f']:
        a, b, c = q['p'][g[0]], q['p'][g[1]], q['p'][g[2]]
        s += np.cross(b - a, c - a) @ (q['p'][g].mean(0) - mid)
    if s < 0:
        q = dict(q, f=[g[::-1] for g in q['f']], fu=[g[::-1] for g in q['fu']])
    return q
