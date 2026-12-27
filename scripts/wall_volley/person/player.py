"""Wall Volley's player: body, clothes hung as cloth, shade in the folds, bones, colours.
Run: MAKEHUMAN=path/to/ara3d-data/package python scripts/wall_volley/person/player.py
(needs `pip install bpy==5.3.1 pillow` and `npm pack ara3d-data@1.4.0`, unpacked). About a minute."""

import json
import struct
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from parts import BONES, NAMES, build
import dress  # after parts
import look
import man

OUT = Path(__file__).resolve().parents[3] / 'apps/web/src/games/wall-volley/art'
HAIR = 'short04'


def thin(o, r, name):
    q = o.copy()
    q.data = o.data.copy()
    q.name = name
    bpy.context.collection.objects.link(q)
    m = q.modifiers.new('thin', 'DECIMATE')
    m.ratio = r
    m.use_collapse_triangulate = True
    return q


def move_uv(o, f):
    ul = o.data.uv_layers[0]
    a = np.zeros(len(o.data.loops) * 2, 'f4')
    ul.data.foreach_get('uv', a)
    ul.data.foreach_set('uv', f(a.reshape(-1, 2).astype(float)).ravel().astype('f4'))


def canonical(J, toe, kn):
    """For every bone the turn from the modelled stance to a soldier's: arms and legs straight down."""
    # man.canonical knows whole limbs; the halves of a limb and the fingers turn with their limb.
    old = ['pelvis', 'spine', 'chest', 'neck', 'head'] + [
        n + s for s in 'LR' for n in ('clavicle', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot', 'toe')
    ]
    names, man.NAMES = man.NAMES, old
    C = man.canonical(np.stack([J[NAMES.index(n)] for n in old]), toe, kn)
    man.NAMES = names
    for s in 'LR':
        C['biceps' + s] = C['arm' + s]
        C['cuff' + s] = C['fore' + s]
        C['grip' + s] = C['tips' + s] = C['hand' + s]
    return C


def write(path, groups, head):
    """Positions as 16-bit numbers, the rest in bytes; x turns round, as Babylon counts it to his right."""
    buf = b''
    entries = []
    scale = 16000
    for name, m in groups:
        n = len(m['p'])
        flip = np.array([-1, 1, 1])
        p = np.zeros((n, 4), '<i2')
        p[:, :3] = np.round(m['p'] * flip * scale)
        d = np.zeros((n, 4), 'i1')
        d[:, :3] = np.round(m['n'] * flip * 127)
        uv = np.round(np.clip(np.stack([m['uv'][:, 0], m['uv'][:, 1]], 1), 0, 1) * 65535).astype('<u2')
        w = np.floor(m['w'] * 255).astype(int)
        w[:, 0] += 255 - w.sum(1)
        c = np.zeros((n, 4), 'u1')
        c[:, 0] = np.round(np.clip(m.get('ao', np.ones(n)) * 0.7, 0, 1) * 255)
        c[:, 1] = np.round(np.clip(m.get('flap', np.zeros(n)), 0, 1) * 255)
        t = m['t'].astype('<u2')
        tb = t.tobytes()
        tb += b'\0' * (-len(tb) % 4)
        buf += p.tobytes() + d.tobytes() + uv.tobytes() + m['j'].astype('u1').tobytes() + w.astype('u1').tobytes() + c.tobytes() + tb
        entries.append(dict(name=name, verts=n, indices=int(t.size)))
        print(name, n, 'corners', len(t), 'triangles')
    head = json.dumps(dict(version=1, scale=scale, parts=entries, **head), separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    Path(path).write_bytes(struct.pack('<I', len(head)) + head + buf)
    print(path, (4 + len(head) + len(buf)) // 1024, 'KB')


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    parts, whole, J, toe, kn, pal = build(HAIR)
    at = dict(zip(NAMES, J))
    tee, legs = dress.split(parts.pop('outfit'))
    trousers = dress.shorts(legs, whole, J, at['shinL'][1] + 0.125)
    jersey = dress.jersey(tee, whole, trousers)
    trousers.modifiers.clear()
    # Under the shirt nobody sees the shorts: there they stay close to him, or they would come through
    # when he turns or lifts a knee.
    hem = min(v.co.y for v in jersey.data.vertices)
    for v in trousers.data.vertices:
        v.co -= v.normal * 0.016 * min(1, max(0, (v.co.y - hem + 0.005) / 0.04))
    shorts_pic = look.shorts(trousers)
    spots = look.shirt(jersey, OUT / 'person-shirt.webp')
    x, y, w, h = look.PLACE['shorts']
    move_uv(trousers, lambda a: np.stack([x + a[:, 0] * w, 1 - (y + (1 - a[:, 1] / 0.6) * h)], 1))
    move_uv(jersey, lambda a: look.shirt_place(a) * [1, -1] + [0, 1])
    bands = []
    row = look.ROWS
    for s in 'LR':
        knee, hip, foot = at['shin' + s], at['thigh' + s], at['foot' + s]
        elbow, wrist = at['cuff' + s], at['hand' + s]
        # The pad sits over the bend: measured along the shin's line, from above the knee.
        ax = (foot - knee) / np.linalg.norm(foot - knee)
        top = knee - ax * 0.085
        bump = lambda t, f: 0.006 + 0.016 * np.clip(f, 0, 1) ** 1.5 * np.exp(-(((t - 0.45) / 0.3) ** 2))
        bands.append(dress.band('padL' if s == 'L' else 'padR', whole, top, foot, 0, 0.165, bump, look.PLACE['bands'], row['pad']))
        long = np.linalg.norm(foot - knee)
        bands.append(
            dress.band('sock' + s, whole, foot, knee, -0.02, long * 0.5, lambda t, f: 0.0045 + 0.0015 * (t > 0.92), look.PLACE['bands'], row['sock'])
        )
        bands.append(
            dress.band('wrist' + s, whole, wrist, elbow, 0.028, 0.095, lambda t, f: 0.005, look.PLACE['bands'], row['wrist'])
        )
    ratio = {'skin': 0.42, 'face': 0.72, 'shoes': 0.33, 'lashes': 0.5}
    order = ['shoes', 'skin', 'face', 'eyes', 'hair', 'brows', 'lashes']
    m = man.extract(
        [thin(trousers, 0.11, 'shorts'), thin(dress.hems(trousers, lambda c: c.y < 0.8), 0.14, 'shortsin')]
        + bands
        + man.joined(parts, order, ratio)
    )
    # The bands leave no shade on the skin beside them: at this fineness it would run up the limb.
    ring = np.array([t.startswith(('pad', 'sock', 'wrist')) for t in m['tag']])
    bare = dict(m, tag=np.where(ring, 'brows', m['tag']))
    m['ao'] = np.where(ring, 0.92, man.occlusion(bare))
    # Hall light comes from everywhere: the eyes do not sink into shade.
    head = np.isin(m['tag'], ['face', 'eyes', 'lashes', 'brows'])
    m['ao'] = np.where(head, 0.42 + 0.58 * m['ao'], m['ao'])
    j = man.extract([thin(jersey, 0.13, 'jersey'), thin(dress.hems(jersey, lambda c: True), 0.09, 'jerseyin')])
    # The jersey's shade also counts what stands near it.
    both = {k: np.concatenate([j[k], bare[k]]) for k in ('p', 'n', 'tag')}
    both['t'] = np.concatenate([j['t'], m['t'] + len(j['p'])])
    j['ao'] = man.occlusion(both)[: len(j['p'])]
    for q in (m, j):
        q['ao'] = np.where(np.isin(q['tag'], ['shortsin', 'jerseyin']), 0.3, q['ao'])
    y_ = j['p'][:, 1]
    j['flap'] = np.clip((1.2 - y_) / 0.3, 0, 1) ** 1.5
    y_ = m['p'][:, 1]
    m['flap'] = np.where(np.char.startswith(m['tag'].astype(str), 'shorts'), np.clip((0.88 - y_) / 0.25, 0, 1) ** 1.5 * 0.6, 0)
    cut = np.isin(m['tag'][m['t'][:, 0]], ['hair', 'brows', 'lashes'])

    def some(q, t):
        u = np.unique(t)
        n = -np.ones(len(q['p']), int)
        n[u] = np.arange(len(u))
        return dict({k: q[k][u] for k in ('p', 'n', 'uv', 'j', 'w', 'ao', 'flap') if k in q}, t=n[t])

    low = man.extract(
        [thin(trousers, 0.03, 'shorts'), thin(jersey, 0.035, 'jersey')]
        + man.joined(parts, ['shoes', 'skin', 'face', 'hair'], {'shoes': 0.08, 'skin': 0.1, 'face': 0.1, 'hair': 0.12})
    )
    C = canonical(J, toe, kn)
    q = lambda R: (lambda v: [round(float(k), 5) for k in (v[0], -v[1], -v[2], v[3])])(man.quat(R))
    par = dict(BONES)
    off = []
    for k, n in enumerate(NAMES):
        v = J[0] if not par[n] else C[par[n]] @ (J[k] - J[NAMES.index(par[n])])
        off.append([round(float(-v[0]), 4), round(float(v[1]), 4), round(float(v[2]), 4)])
    palm = {}
    for s in 'LR':
        v = C['hand' + s] @ pal[s]
        palm[s] = [round(float(-v[0]), 3), round(float(v[1]), 3), round(float(v[2]), 3)]
    head = dict(
        bones=[[n, NAMES.index(p) if p else -1] for n, p in BONES],
        bind=[[round(float(-a[0]), 5), round(float(a[1]), 5), round(float(a[2]), 5)] for a in J],
        rest=[q(C[n]) for n in NAMES],
        joints=off,
        palm=palm,
        ankle=round(float(at['footL'][1]), 4),
        ball=round(float(at['toeL'][1]), 4),
        tall=round(float(m['p'][:, 1].max()), 3),
        number=spots,
    )
    write(OUT / 'person.bin', [('body', some(m, m['t'][~cut])), ('hair', some(m, m['t'][cut])), ('jersey', some(j, j['t'])), ('shade', some(low, low['t']))], head)
    a = look.atlas(2048, parts, shorts_pic, HAIR)
    hi = Image.fromarray((a * 255 + 0.5).astype('u1'))
    hi.save(OUT / 'person.webp', quality=84, method=6, exact=True)
    hi.resize((1024, 1024), Image.BOX).save(OUT / 'person-small.webp', quality=84, method=6, exact=True)


if __name__ == '__main__':
    main()
