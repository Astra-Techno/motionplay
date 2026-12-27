"""What a cricketer wears on top: helmet with grille, pads, gloves, collar, cap, hats.
Everything is measured on the man himself (rest pose, metres), lofted with real thickness and hung on
one bone, because none of it bends. Pictures: every piece has its own box inside its part's picture."""

import numpy as np

from human import B
from shapes import NAMES, grid, merge, on, outward, part, smooth, tube, unit

rad = np.radians


def head_size(P):
    """Middle at brow height, half width, front and back, and top of the bare head."""
    w = P['w'][:, NAMES.index('head')]
    used = np.zeros(len(w), bool)
    F = B['faceVerts'].reshape(-1, 4)
    used[F[B['regions'][F[:, 0]] != 255].ravel()] = True
    q = P['p'][(w > 0.6) & used]
    top = q[:, 1].max()
    brow = top - 0.108
    s = q[abs(q[:, 1] - brow) < 0.02]
    return dict(
        top=top,
        y=brow,
        a=np.percentile(s[:, 0], 90) if len(s) else 0.075,
        front=s[:, 2].max(),
        back=s[:, 2].min(),
        z=(s[:, 2].max() + s[:, 2].min()) / 2,
        chin=q[q[:, 2] > s[:, 2].max() - 0.05][:, 1].min(),
    )


def dome(h, phi, y, grow, narrow=0.10):
    """A point on the head's own rounded shape, `grow` metres outside it. phi 0 is ahead."""
    a = h['a'] + 0.017 + grow
    c = (h['front'] - h['back']) / 2 + 0.006 + grow
    b = h['top'] - h['y'] - 0.010 + grow
    t = np.clip((y - h['y']) / b, -1, 1)
    up = np.clip(1 - np.abs(t) ** 2.35, 0, 1) ** (1 / 2.2)
    low = 1 - narrow * np.clip((h['y'] - y) / 0.1, 0, 1.5) ** 2
    k = np.where(t > 0, up, low)
    s, co = np.sin(phi), np.cos(phi)
    e = 0.93  # a little squarer than an egg
    x = a * k * np.sign(s) * np.abs(s) ** e
    z = c * k * np.sign(co) * np.abs(co) ** e
    return np.stack([x, y, h['z'] + z], -1)


def helmet(P):
    h = head_size(P)
    cols, rows = 48, 20
    phi = np.linspace(-np.pi, np.pi, cols, endpoint=False)
    f = np.abs(phi)
    # Where the shell ends: over the brow in front, down the cheek beside the face, up at the neck.
    low = h['y'] + 0.012 - 0.118 * smooth(rad(48), rad(66), f) + 0.040 * smooth(rad(112), rad(150), f)
    b = h['top'] - h['y'] + 0.016

    def shell(grow, edge=low, r=rows, start=0.0):
        P_ = []
        for v in np.linspace(start, 1, r):
            quarter = 1.5 * b
            depth = h['y'] - edge
            s = v * (quarter + depth)
            y = np.where(s < quarter, h['y'] + b * np.cos(np.clip(s / quarter, 0, 1) * np.pi / 2), h['y'] - (s - quarter))
            g = np.full(cols, float(grow))
            if grow > 0.02:
                # a raised band over the crown, and thicker ear pieces
                p0 = dome(h, phi, y, grow)
                g = g + 0.0035 * (1 - smooth(0.024, 0.030, abs(p0[:, 0]))) * smooth(0.12, 0.3, v)
                g = g + 0.007 * smooth(rad(64), rad(74), f) * (1 - smooth(rad(112), rad(124), f)) * smooth(
                    h['y'] + 0.02, h['y'] + 0.004, y
                )
            P_.append(dome(h, phi, y, g))
            if v == 0:  # the crown closes in one point
                P_[-1][:, [0, 2]] = 0, h['z']
        return np.stack(P_)

    out = shell(0.030)
    rim = [out[-1] + (shell(0.026, low - 0.004, 2)[-1] - out[-1])]
    inner = shell(0.016, low, 9, 0.55)[::-1]
    top = grid(out, 'head', (0, 0.37, 1, 1), wrap=True)
    lip = grid(np.stack([out[-1], rim[0], inner[0]]), 'head', (0, 0.30, 1, 0.33), wrap=True)
    pad = grid(inner, 'head', (0, 0.2, 1, 0.29), wrap=True)
    parts = [outward(q, np.array([0, h['y'], h['z']])) for q in (top, lip)]
    pad = outward(pad, np.array([0, h['y'], h['z']]))
    parts.append(dict(pad, f=[g[::-1] for g in pad['f']], fu=[g[::-1] for g in pad['fu']]))

    # The peak: a thin curved plate over the eyes.
    k = np.linspace(-rad(58), rad(58), 17)
    long = 0.056 * np.cos(k / rad(58) * np.pi / 2) ** 0.55
    base = dome(h, k, np.full(17, h['y'] + 0.020), 0.028)
    away = np.stack([np.sin(k) * 0.35, 0 * k - 0.20 - 0.10 * (1 - np.cos(k)), 0.4 + np.cos(k)], 1)
    away = unit(away)
    top_ = np.stack([base + away * (long * t)[:, None] + [0, 0.004 * np.sin(t * np.pi), 0] for t in (0, 0.35, 0.7, 0.95, 1)])
    bot = np.stack([base + away * (long * t)[:, None] - [0, 0.0045, 0] for t in (1, 0.95, 0.5, 0)])
    parts.append(outward(grid(np.concatenate([top_, bot]), 'head', (0, 0.02, 0.5, 0.18)), base.mean(0) - [0, 0.002, -0.02]))

    # The neck guard hanging from the back edge: three soft ribs.
    k = np.linspace(rad(128), rad(232), 15)
    edge = np.interp(np.abs((k + np.pi) % (2 * np.pi) - np.pi), np.sort(f), low[np.argsort(f)])
    side = np.sin(np.linspace(0, np.pi, 15)) ** 0.35
    R = []
    for t in np.linspace(0, 1, 13):
        y = edge + 0.012 - 0.050 * t * side
        R.append(dome(h, k, y, 0.030 + 0.007 * abs(np.sin(t * 3 * np.pi)) * side + 0.004 * t, 0.02))
    back = [dome(h, k, edge + 0.012 - 0.050 * t * side, 0.024, 0.02) for t in (1, 0.5, 0)]
    parts.append(outward(grid(np.stack(R + back), 'head', (0.52, 0.02, 1, 0.18)), np.array([0, h['y'], h['z']])))

    # The grille: steel bars from ear to ear, held by two uprights each side.
    bars = []
    k = np.linspace(-rad(74), rad(74), 15)
    steel = (0.02, 0.0, 0.2, 0.012)

    def bar(drop, out_, bow):
        p = dome(h, k, np.full(15, h['y'] - drop), 0.036)
        c = np.cos(k / rad(74) * np.pi / 2) ** 0.8
        p[:, 2] += out_ * c
        p[:, 1] -= bow * c
        return p

    lines = [bar(0.030, 0.034, -0.004), bar(0.058, 0.044, 0.002), bar(0.086, 0.046, 0.004), bar(0.112, 0.036, 0.008)]
    for p in lines:
        bars.append(tube(p, 0.0027, 'head', 5, steel, caps=False))
    for i in (1, 13, 5, 9):
        a = np.stack([lines[0][i], lines[1][i], lines[2][i], lines[3][i]])
        if i in (1, 13):
            a = np.concatenate([[lines[0][i] + [0, 0.045, -0.004]], a])
        bars.append(tube(a, 0.003 if i in (1, 13) else 0.0022, 'head', 5, steel, caps=False))
    # Chin strap
    k = np.linspace(0, np.pi, 13)
    j = 0.072 * np.cos(k)
    strap = np.stack([j, h['chin'] + 0.036 - 0.046 * np.sin(k) ** 0.7, h['z'] + 0.02 + 0.045 * np.sin(k)], 1)
    parts.append(tube(strap, 0.008, 'head', 6, (0.3, 0.0, 0.5, 0.012), flat=0.25, up=np.stack([np.cos(k), -np.sin(k), 0 * k], 1)))
    hidden = lambda q: (q[:, 1] > dome_edge(h, q) + 0.012)
    return merge(*parts), merge(*bars), hidden


def dome_edge(h, q):
    """Height of the helmet's lower edge above or below a point of the head."""
    f = np.abs(np.arctan2(q[:, 0], q[:, 2] - h['z']))
    return h['y'] + 0.012 - 0.118 * smooth(rad(48), rad(66), f) + 0.040 * smooth(rad(112), rad(150), f)


def leg_frame(J, C, s):
    k, a = J[NAMES.index('shin' + s)], J[NAMES.index('foot' + s)]
    up = unit(k - a)
    ahead = C['shin' + s].T @ np.array([0, 0, 1.0])
    ahead = unit(ahead - up * (ahead @ up))
    return a, up, ahead, np.cross(up, ahead), np.linalg.norm(k - a)


def girth(points, o, up, ahead, side, heights, angles):
    """How far the trousers stand from the leg's own line, all round it."""
    d = points - o
    h = d @ up
    x, z = d @ side, d @ ahead
    r, a = np.hypot(x, z), np.arctan2(x, z)
    out = np.zeros((len(heights), len(angles)))
    for i, hh in enumerate(heights):
        for j, aa in enumerate(angles):
            da = np.angle(np.exp(1j * (a - aa)))
            w = np.exp(-(((h - hh) / 0.022) ** 2) - (da / 0.35) ** 2) * (r < 0.16)
            w = w * np.exp(np.minimum(r, 0.16) * 150)  # the outermost cloth counts most
            out[i, j] = (w * r).sum() / (w.sum() + 1e-9) if w.sum() > 1e-3 else 0.05
    k = np.exp(-(((heights[:, None] - heights[None]) / 0.035) ** 2))
    return (k / k.sum(1, keepdims=True)) @ out


def pad(points, J, C, s):
    """A batting pad: seven upright rolls, three across the knee, a wing above it, wraps, straps."""
    o, up, ahead, side, L = leg_frame(J, C, s)
    bone = 'shin' + s
    lo, hi = -0.018, L + 0.165
    cols, rows = 31, 30
    H = np.linspace(lo, hi, rows)
    U = np.linspace(-1, 1, cols)
    knee = lambda h: smooth(L - 0.075, L - 0.06, h) * (1 - smooth(L + 0.065, L + 0.08, h))
    t = (H - lo) / (hi - lo)
    # half the way round the leg, in radians, narrower above the knee and at the bottom
    wide = rad(98) * (1 - 0.34 * smooth(L + 0.03, hi, H)) * (1 - 0.20 * smooth(0.06, 0, t))
    corner = np.sqrt(np.clip(1 - np.clip((t - 0.93) / 0.075, 0, 1) ** 2, 0, 1))
    wide = wide * (0.35 + 0.65 * corner)
    A = U[None] * wide[:, None]
    base = np.linspace(-np.pi, np.pi, 24, endpoint=False)
    g = girth(points, o, up, ahead, side, H, base)
    g[H > L + 0.02] = np.maximum(g[H > L + 0.02], 0.0)
    G = np.stack([np.interp(A[i], np.append(base, np.pi), np.append(g[i], g[i][0])) for i in range(rows)])
    lean = 0.012 * smooth(L + 0.04, hi, H)[:, None]  # the wing stands a little off the thigh
    G = np.where(H[:, None] > L, np.minimum(G, G[np.searchsorted(H, L) - 1][None] * 1.10), G) + 0.004 + lean
    edge = np.clip((1 - np.abs(U)) / 0.12, 0, 1)
    round_ = np.sqrt(1 - (1 - edge) ** 2)
    front = smooth(0.80, 0.70, np.abs(U))
    rolls = np.abs(np.sin((U / 0.72 * 3.5 + 0.5) * np.pi)) ** 0.7 * front
    across = np.abs(np.sin((H - (L - 0.068)) / 0.136 * 3 * np.pi)) ** 0.6
    kn = knee(H)[:, None]
    thick = 0.013 + 0.007 * front[None] + 0.008 * rolls[None] * (1 - kn) + 0.017 * across[:, None] * front[None] * kn
    ends = np.sqrt(1 - (1 - np.clip(np.minimum(t, 1 - t) / 0.03, 0, 1)) ** 2)[:, None]
    thick = 0.003 + thick * round_[None] * ends
    flare = 0.02 * smooth(0.07, -0.02, H)[:, None] * np.cos(A) ** 2 * (np.abs(A) < np.pi / 2)

    def at(r):
        return (
            o
            + H[:, None, None] * up
            + (r * np.sin(A))[..., None] * side
            + (r * np.cos(A))[..., None] * ahead
        )

    out, inn = at(G + thick + flare), at(G + flare)
    outer = outward(grid(out, bone, (0, 0, 0.5, 1)), o + up * L / 2 - ahead * 0.02)
    ii, jj = np.r_[0:rows:3, rows - 1], np.r_[0:cols:3]
    back = inn[ii][:, jj]
    inner = outward(grid(back, bone, (0.52, 0, 0.8, 1)), o + up * L / 2 - ahead * 0.02)
    inner = dict(inner, f=[f[::-1] for f in inner['f']], fu=[f[::-1] for f in inner['fu']])
    ring = lambda q: np.concatenate([q[0], q[1:, -1], q[-1, ::-1][1:], q[1:-1, 0][::-1]])
    edge_ = grid(np.stack([ring(out), ring(inn)]), bone, (0.82, 0, 0.84, 1), wrap=True)
    edge_ = outward(edge_, o + up * L / 2 + ahead * 0.03)
    parts = [outer, inner, edge_]
    # Three straps round the back, each with a square of touch-close tape.
    for n, hh in enumerate((0.075, 0.215, L - 0.045)):
        i = np.searchsorted(H, hh)
        a0 = wide[i] - 0.22
        a = np.linspace(a0, 2 * np.pi - a0, 15)
        hs = hh + 0.012 * np.sin(np.linspace(0, np.pi, 15))
        rr = np.array(
            [np.interp(np.angle(np.exp(1j * x)), np.append(base, np.pi), np.append(g[i], g[i][0])) for x in a]
        )
        rr = np.convolve(np.pad(rr, 2, 'edge'), np.ones(5) / 5, 'valid') + 0.006
        rr[0] += 0.006
        rr[-1] += 0.006
        dirs = np.sin(a)[:, None] * side + np.cos(a)[:, None] * ahead
        mid = o + hs[:, None] * up + rr[:, None] * dirs
        w = 0.019
        prof = [(-w, 0), (-w * 0.94, 0.0035), (w * 0.94, 0.0035), (w, 0)]
        sheet = np.stack([mid + y * up + z * dirs for y, z in prof])
        parts.append(outward(grid(sheet, bone, (0.86, n / 3 + 0.02, 0.92, n / 3 + 0.3)), o + hh * up))
        # tape tab
        out_side = 1 if s == 'L' else -1
        jx = slice(3, 7) if out_side > 0 else slice(8, 12)
        tab = np.stack([(mid + y * 1.12 * up + z * dirs)[jx] for y, z in [(-w, 0.003), (-w * 0.96, 0.0075), (w * 0.96, 0.0075), (w, 0.003)]])
        parts.append(outward(grid(tab, bone, (0.94, n / 3 + 0.02, 1, n / 3 + 0.3)), o + hh * up))
    return merge(*parts)


def capsule(a, b, r, bone, box, rows=5, sides=7):
    """A stuffed roll from a to b."""
    a, b = np.asarray(a), np.asarray(b)
    d = b - a
    k = np.linspace(0, 1, rows + 2)[1:-1]
    c = np.concatenate([[0], (1 - np.cos(np.pi * k)) / 2, [1]])
    e = np.concatenate([[0.02], np.sin(np.pi * np.clip(k * 1.0, 0, 1)) ** 0.42, [0.02]])
    return tube(a + c[:, None] * d, r * e, bone, sides, box, caps=False)


def glove(P, J, s, axis_point, axis):
    """A batting glove on a fist: padded palm, stuffed finger rolls, thumb, back of the hand, cuff."""
    at = P['at']
    bone = 'hand' + s
    hand, fore = NAMES.index(bone), NAMES.index('fore' + s)
    F = B['faceVerts'].reshape(-1, 4)
    w = P['w'][:, hand]
    f = [q.tolist() for q in F if w[q].min() > 0.45 and B['regions'][q[0]] != 255]
    p = P['p']
    n = np.zeros_like(p)
    for q in f:
        c = np.cross(p[q[2]] - p[q[0]], p[q[3]] - p[q[1]])
        for i in q:
            n[i] += c
    n = unit(n)
    to = p - (axis_point + ((p - axis_point) @ axis)[:, None] * axis)
    out = (unit(to) * n).sum(1)
    # thin leather inside, thicker outside
    fat = p + n * (0.0015 + 0.005 * smooth(-0.2, 0.6, out))[:, None]
    skin = part(fat, f, np.stack([0.02 + 0.16 * smooth(-0.3, 0.3, out), 0.5 + 0 * out], 1), bone)
    parts = [skin]
    wrist = J[hand]
    away = lambda m: unit(m - axis_point - ((m - axis_point) @ axis) * axis)
    white, violet = (0.22, 0.02, 0.46, 0.98), (0.50, 0.02, 0.60, 0.98)
    knuckles = {}
    for k in (2, 3, 4, 5):
        j = [at(f'finger{k}-{i}.{s}____head') for i in (1, 2, 3)] + [at(f'finger{k}-3.{s}____tail')]
        knuckles[k] = j[0]
        r = {2: 0.0108, 3: 0.0112, 4: 0.0108, 5: 0.0100}[k]
        for i in range(3):
            a, b = j[i], j[i + 1]
            u = away((a + b) / 2)
            lift = 0.0095
            a_, b_ = a + (b - a) * 0.04 + u * lift, a + (b - a) * 0.97 + u * lift
            if i == 0:  # the long first joint has two rolls
                m = (a_ + b_) / 2 + u * 0.003
                parts.append(capsule(a_, m, r * 1.05, bone, white))
                parts.append(capsule(m, b_, r * 1.05, bone, white))
            else:
                parts.append(capsule(a_, b_, r, bone, white if i == 1 else violet))
    j = [at(f'finger1-{i}.{s}____head') for i in (2, 3)] + [at(f'finger1-3.{s}____tail')]
    across = unit(knuckles[2] - knuckles[5])
    for i in range(2):
        u = unit(away((j[i] + j[i + 1]) / 2) + 0.35 * across)
        parts.append(capsule(j[i] + u * 0.009, j[i + 1] + u * 0.009, 0.0125, bone, white if i == 0 else violet))
    # Rolls over the back of the hand
    back = unit(np.cross(knuckles[3] - wrist, across))
    if back @ (axis_point - knuckles[3]) > 0:
        back = -back
    for k in (2, 3, 4, 5):
        a = wrist + (knuckles[k] - wrist) * 0.30 + across * {2: 0.010, 3: 0.003, 4: -0.003, 5: -0.010}[k]
        b = knuckles[k]
        m = a + (b - a) * 0.5
        for x, y in ((a, m), (m, b)):
            parts.append(capsule(x + back * 0.0135, y + back * 0.0125, 0.0115, bone, white))
    # Cuff: a flared band with a violet stripe, and its strap
    el = J[fore]
    d = unit(el - wrist)
    e1 = unit(across - d * (across @ d))
    e2 = np.cross(d, e1)
    k = np.linspace(0, 2 * np.pi, 16, endpoint=False)
    R = []
    prof = [(-0.022, 0.0335), (-0.006, 0.034), (0.012, 0.0365), (0.034, 0.042), (0.054, 0.0465), (0.057, 0.0445), (0.045, 0.038), (0.02, 0.033)]
    for h, r in prof:
        R.append(wrist + d * h + r * (1.08 * np.cos(k)[:, None] * e1 + 0.90 * np.sin(k)[:, None] * e2))
    cuff = outward(grid(np.stack(R), bone, (0.62, 0, 0.98, 1), wrap=True), wrist + d * 0.02)
    parts.append(cuff)
    return merge(*parts)


def collar(shirt, J, open_=0.012, tall=0.030, fall=0.040):
    """A turned-down collar round the jersey's neck, open a little in front."""
    from collections import Counter

    e = Counter()
    for f in shirt['f']:
        for a, b in zip(f, f[1:] + f[:1]):
            e[(min(a, b), max(a, b))] += 1
    p = shirt['p']
    hi = p[np.unique(np.concatenate(shirt['f']))][:, 1].max()
    ids = sorted({i for (a, b), n in e.items() if n == 1 for i in (a, b) if p[i, 1] > hi - 0.13 and abs(p[i, 0]) < 0.13})
    q = p[ids]
    mid = np.array([0, 0, (q[:, 2].max() + q[:, 2].min()) / 2])
    a = np.arctan2(q[:, 0], q[:, 2] - mid[2])
    o = np.argsort(a)
    q, a = q[o], a[o]
    n = 41
    k = np.linspace(-np.pi, np.pi, n)
    wrap = lambda v: np.interp(k, np.r_[a[-1] - 2 * np.pi, a, a[0] + 2 * np.pi], np.r_[v[-1], v, v[0]])
    sm = lambda v: np.convolve(np.r_[v[-4:-1], v, v[1:4]], np.ones(7) / 7, 'valid')
    loop = np.stack([sm(wrap(q[:, i])) for i in range(3)], 1)
    # Columns run from the front opening round the back to the front again.
    i = np.r_[n // 2 : n, 1 : n // 2 + 1]
    loop = loop[i]
    loop[0, 0], loop[-1, 0] = open_ / 2, -open_ / 2
    c = loop.mean(0)
    away = unit((loop - c) * [1, 0, 1])
    t = np.linspace(0, 1, len(loop))
    frontness = np.cos(t * 2 * np.pi) * 0.5 + 0.5  # 1 in front
    H = tall * (1 - 0.55 * frontness)
    D = fall * (1 + 0.45 * frontness**6)
    up = np.array([0, 1.0, 0])
    prof = [
        loop - away * 0.003 - up * 0.006,
        loop - away * 0.004 + up * H[:, None] * 0.6,
        loop - away * 0.005 + up * H[:, None],
        loop + away * 0.001 + up * (H[:, None] + 0.004),
        loop + away * 0.007 + up * (H[:, None] - 0.004),
        loop + away * 0.013 + up * (H - D * 0.55)[:, None],
        loop + away * 0.020 + up * (H - D)[:, None],
        loop + away * 0.016 + up * (H - D + 0.001)[:, None],
        loop + away * 0.009 + up * (H - D * 0.6)[:, None],
    ]
    out = grid(np.stack(prof), 'chest')
    out = outward(out, c - up * 0.05)
    w = out['w']
    w[:] = 0
    w[:, NAMES.index('chest')] = 0.75
    w[:, NAMES.index('neck')] = 0.25
    return out


def cap(P):
    """A red fielder's cap with a curved peak."""
    h = head_size(P)
    k = np.linspace(-np.pi, np.pi, 20, endpoint=False)
    low = h['y'] + 0.024 - 0.022 * smooth(rad(60), rad(150), abs(k))
    ys = lambda t: h['top'] + 0.026 - (h['top'] + 0.026 - low) * t
    R = [dome(h, k, ys(t), 0.016) for t in (0.0, 0.1, 0.3, 0.55, 0.8, 1.0)] + [dome(h, k, low + 0.004, 0.008)]
    crown = outward(grid(np.stack(R), 'head', (0, 0.4, 1, 1), wrap=True), np.array([0, h['y'], h['z']]))
    j = np.linspace(-rad(62), rad(62), 9)
    long = 0.078 * np.cos(j / rad(62) * np.pi / 2) ** 0.6
    base = dome(h, j, np.full(9, h['y'] + 0.026), 0.015)
    away = unit(np.stack([np.sin(j) * 0.25, -0.18 - 0.25 * abs(np.sin(j)), 0.5 + np.cos(j)], 1))
    S = [base + away * (long * t)[:, None] for t in (0, 0.5, 1)]
    S += [base + away * (long * t)[:, None] - [0, 0.004, 0] for t in (1, 0)]
    peak = outward(grid(np.stack(S), 'head', (0, 0, 1, 0.38)), base.mean(0) - [0, 0.002, -0.03])
    return merge(crown, peak)


def sun_hat(P, brim=0.082, sides=26):
    """The umpire's wide white hat: a soft crown with a band and a brim that dips fore and aft."""
    h = head_size(P)
    k = np.linspace(-np.pi, np.pi, sides, endpoint=False)
    y0 = h['y'] + 0.030
    top = h['top'] + 0.034
    R = []
    for t, g in ((0, 0.02), (0.03, 0.55), (0.10, 0.84), (0.22, 0.95), (0.5, 0.99), (0.72, 1.0), (0.74, 1.03), (0.98, 1.05), (1, 1.05)):
        ring = dome(h, k, np.full(sides, h['y']), 0.014)
        c = np.array([0, 0, h['z']])
        q = c + (ring - c) * [g, 0, g]
        q[:, 1] = top - (top - y0) * t - (0.010 * np.exp(-((ring[:, 0] / 0.03) ** 2)) if t < 0.03 else 0)
        R.append(q)
    edge = R[-1]
    away = unit((edge - [0, 0, h['z']]) * [1, 0, 1])
    wave = -0.10 * np.cos(2 * k) + 0.03 * np.sin(3 * k + 1)
    for t in (0.33, 0.66, 1.0):
        q = edge + away * brim * t
        q[:, 1] = y0 - brim * t * (0.20 - wave) * (0.5 + 0.5 * t)
        R.append(q)
    for t in (1.0, 0.5, 0.0):
        q = edge + away * (brim * t - 0.001)
        q[:, 1] = y0 - brim * t * (0.20 - wave) * (0.5 + 0.5 * t) - 0.0045
        R.append(q)
    out = grid(np.stack(R), 'head', wrap=True, hard=(6, 8))
    return outward(out, np.array([0, y0 + 0.02, h['z']]))
