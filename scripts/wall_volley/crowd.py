"""Wall Volley's crowd: sixteen invented spectators from MakeHuman's free parts, dressed, seated on
the stands and pictured in three moments each (watching, clapping, cheering), as the game's camera
sees them. All go into one picture; `crowd.ts` puts them on the seats.
Run: MAKEHUMAN=path/to/ara3d-data/package python scripts/wall_volley/crowd.py [samples] [only]
(needs `pip install bpy==5.3.1 pillow` and `npm pack ara3d-data@1.4.0`, unpacked). About 6 minutes on two cores.
`only` (comma separated numbers) draws just those people into /tmp for a look."""

import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/skybound/person'))
from human import SRC, B, BM, body, faces, fit, joint, rot, weights
from man import BONES, HEAD, NAMES, fill, group, turn, unit
from paint import im, lum

ART = ROOT / 'apps/web/src/games/wall-volley/art'
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 32
ONLY = [int(i) for i in sys.argv[2].split(',')] if len(sys.argv) > 2 else None
# One picture of a person covers this much, in metres; the feet stand at the bottom.
WIDE, TALL = 1.5, 2.0
COLS, ROWS, CELL = 8, 6, (256, 341)
# Seen from the side a little more than from the front, and slightly from above.
AROUND, ABOVE = 54, 9

J_WHITE, KHAKI, NAVY, BLACK, GREY = (
    (0.80, 0.79, 0.76), (0.50, 0.42, 0.30), (0.06, 0.08, 0.16), (0.035, 0.035, 0.04), (0.30, 0.31, 0.33),
)  # fmt: skip
JEANS, FADED = (0.10, 0.17, 0.32), (0.24, 0.34, 0.50)
INK, BROWN, SILVER = (0.05, 0.042, 0.04), (0.11, 0.065, 0.04), (0.52, 0.51, 0.50)

# sex, age, weight, skin (0 light .. 1 dark), clothes, colours, hair and its colour, height, shoes
PEOPLE = [
    ('male', 'young', 0.1, 0.55, 'male_casualsuit04', (0.62, 0.15, 0.13), JEANS, 'short01', INK, 0.2, 2),
    ('female', 'young', -0.2, 0.40, 'wdg_mycenaean_tunic', (0.80, 0.42, 0.03), (0.40, 0.04, 0.10), 'braid01', INK, 0, 3),
    ('male', 'old', 0.4, 0.60, 'male_casualsuit06', J_WHITE, KHAKI, 'short02', SILVER, 0, 1),
    ('female', 'old', 0.5, 0.55, 'wdg_mycenaean_tunic', (0.05, 0.30, 0.24), (0.75, 0.55, 0.20), 'rehmanpolanski_hair_bun_brown', SILVER, -0.2, 3),
    ('male', 'child', 0, 0.45, 'male_casualsuit04', (0.90, 0.62, 0.05), NAVY, 'short03', INK, 0, 2),
    ('female', 'young', 0.1, 0.70, 'female_casualsuit01', (0.10, 0.42, 0.62), JEANS, 'long01', INK, 0.1, 2),
    ('male', 'young', 0.5, 0.75, 'male_casualsuit03', None, JEANS, 'short04', INK, 0, 1),
    ('female', 'child', 0, 0.50, 'female_casualsuit01', (0.85, 0.22, 0.42), (0.75, 0.74, 0.72), 'ponytail01', INK, 0, 2),
    ('male', 'young', -0.3, 0.35, 'male_casualsuit02', (0.05, 0.36, 0.20), BLACK, 'short03', INK, 0.4, 4),
    ('female', 'young', 0.4, 0.60, 'wdg_mycenaean_tunic', (0.62, 0.05, 0.28), (0.72, 0.70, 0.66), 'toigo_blunt_bob', INK, 0, 3),
    ('male', 'old', 0.1, 0.80, 'male_casualsuit02', (0.42, 0.62, 0.78), GREY, 'short01', SILVER, 0.1, 1),
    ('female', 'young', -0.1, 0.30, 'female_casualsuit01', (0.55, 0.50, 0.76), BLACK, 'ponytail01', BROWN, 0.2, 2),
    ('male', 'young', 0.2, 0.65, 'male_casualsuit06', (0.88, 0.36, 0.05), JEANS, 'short02', INK, 0, 2),
    ('female', 'old', 0.2, 0.40, 'wdg_mycenaean_tunic', (0.12, 0.16, 0.45), (0.12, 0.14, 0.32), 'bob01', SILVER, 0, 3),
    ('male', 'child', 0.3, 0.65, 'male_casualsuit06', (0.12, 0.45, 0.75), KHAKI, 'short01', INK, -0.1, 2),
    ('female', 'young', 0.2, 0.80, 'female_casualsuit01', (0.86, 0.80, 0.20), FADED, 'elvs_french_braid_variation', INK, -0.1, 4),
]  # fmt: skip
SIZE = {'young': (1.70, 1.60), 'old': (1.66, 1.55), 'child': (1.34, 1.32)}


def mix(sex, age, weight, seed):
    r = np.random.default_rng(seed)
    a, b, c = r.dirichlet([5, 2, 3])
    k = f'{sex}-{age}'
    w = {
        f'macrodetails/caucasian-{k}': a,
        f'macrodetails/african-{k}': b,
        f'macrodetails/asian-{k}': c,
        f'macrodetails/universal-{k}-averagemuscle-averageweight': 1 - abs(weight),
        f'macrodetails/universal-{k}-averagemuscle-{"max" if weight > 0 else "min"}weight': abs(weight),
        f'macrodetails/proportions/{k}-averagemuscle-averageweight-idealproportions': 0.4,
        'mouth/mouth-angles-up': 0.6,
        'chin/chin-width-incr': r.uniform(0, 0.3),
        'nose/nose-width1-decr': r.uniform(0, 0.3),
        'head/head-oval': r.uniform(0, 0.5),
    }
    return w


def cloth(name, top, legs):
    """The suit's own folds in our colours. No badge survives: only light and dark are kept, and the
    front's emblem is covered with the plain cloth beside it."""
    a = im(f'outfit_{name}.jpg')
    if top is None:  # the striped shirt: another colour of stripes, the same jeans
        h, w, _ = a.shape
        y, x = np.mgrid[0:h, 0:w] / h
        red = a[..., :1] > a[..., 2:] * 1.05
        return np.where(red, a[..., [2, 1, 0]] * [0.8, 1.6, 1.3] + 0.02, a)
    g = im(f'outfit_{name}_solid.jpg')
    h, w, _ = g.shape
    y, x = np.mgrid[0:h, 0:w] / h
    l = lum(g)
    if name != 'wdg_mycenaean_tunic':
        # Emblems, prints and the maker's address give way to blurred cloth.
        soft = np.asarray(
            Image.fromarray((l[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(w / 24))
        )[..., None] / 255.0  # fmt: skip
        l = np.where(((y < 0.41) | ((y > 0.955) & (x > 0.8)))[..., None], soft, l)
    l = l / np.median(l)
    up = (y < 0.415) | (x > (0.725 if 'female' in name else 0.785)) if name != 'wdg_mycenaean_tunic' else y < 2
    out = l * np.where(up[..., None], top, legs)
    out = out * 0.86 + 0.14 * lum(out)  # dyed cotton, not paint
    n = T_n(name, (w, h))
    if n is not None:
        out = out * np.clip(1 + 0.9 * n, 0.55, 1.5)
    if name == 'wdg_mycenaean_tunic':
        # Its dark border becomes one in gold thread, and small prints cover the cloth.
        edge = Image.open(SRC + f'textures/outfit_{name}.jpg').convert('L').resize((w, h))
        edge = 1 - np.asarray(edge)[..., None] / 255.0
        edge = np.clip((edge - 0.35) * 3, 0, 1)
        u, v = np.mgrid[0:h, 0:w] / h * 46
        dot = ((u % 1 - 0.5) ** 2 + ((v + np.floor(u) * 0.5) % 1 - 0.5) ** 2 < 0.035)[..., None]
        out = np.where(dot, np.clip(np.array(top) * 0.6 + np.array([0.3, 0.24, 0.1]), 0, 1), out)
        out = out * (1 - edge) + edge * np.array([0.72, 0.52, 0.16])
    return np.clip(out, 0, 1)


def T_n(name, size):
    try:
        i = im(f'outfit_{name}_normal.jpg')
    except FileNotFoundError:
        return None
    n = Image.fromarray((i[..., 1] * 255).astype('u1')).resize(size).filter(ImageFilter.GaussianBlur(2))
    return (np.asarray(n)[..., None] / 127.5 - 1).astype(np.float32)


def skin(sex, age, k):
    a = 'middleage' if age == 'old' else 'young'
    x, y, z = (im(f'skin_{a}_{r}_{sex}_bare.jpg') for r in ('asian', 'african', 'caucasian'))
    m = x * 0.4 + z * 0.6
    return np.clip(m ** (1 - k) * y**k * np.array([1.14, 1.03, 0.94]), 0, 1)


def picture(name, a):
    h, w = a.shape[:2]
    if a.shape[2] == 3:
        a = np.concatenate([a, np.ones_like(a[..., :1])], -1)
    i = bpy.data.images.new(name, w, h, alpha=True)
    i.pixels.foreach_set(a[::-1].astype(np.float32).ravel())
    i.pack()
    return i


def material(name, a, rough, cut=False, paint=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = rough
    p.inputs['Specular IOR Level'].default_value = 0.35
    q = t.nodes.new('ShaderNodeTexImage')
    q.image = picture(name, a)
    col = q.outputs['Color']
    if paint is not None:  # leggings, painted on the skin where the corners say so
        v = t.nodes.new('ShaderNodeVertexColor')
        v.layer_name = 'leg'
        x = t.nodes.new('ShaderNodeMix')
        x.data_type = 'RGBA'
        t.links.new(v.outputs['Color'], x.inputs[0])
        t.links.new(col, x.inputs[6])
        x.inputs[7].default_value = (*paint, 1)
        col = x.outputs[2]
    t.links.new(col, p.inputs['Base Color'])
    if name == 'suit':  # creases, as in worn cloth
        e = t.nodes.new('ShaderNodeTexNoise')
        e.inputs['Scale'].default_value = 7
        e.inputs['Detail'].default_value = 3
        e.inputs['Distortion'].default_value = 1.6
        b = t.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = 0.5
        b.inputs['Distance'].default_value = 0.035
        t.links.new(e.outputs[0], b.inputs['Height'])
        t.links.new(b.outputs[0], p.inputs['Normal'])
    if cut:
        t.links.new(q.outputs['Alpha'], p.inputs['Alpha'])
    return m


def dress(i):
    sex, age, weight, dark, suit, top, legs, hairdo, dye, tall, shoe = PEOPLE[i]
    p = body(mix(sex, age, weight, i))
    W = weights()
    G = np.zeros((len(p), len(NAMES)))
    for k, b in enumerate(BM['bones']):
        G[:, NAMES.index(group(b['name']))] += W[:, k]
    parts = {
        'suit': fit('outfit_' + suit, p),
        'shoes': fit(f'shoes_shoes0{shoe}', p),
        'hair': fit('hair_' + hairdo, p),
        'brows': fit('eyebrows_eyebrow00' + ('9' if sex == 'male' else '6'), p),
        'eyes': fit('eyes_low-poly', p),
    }
    for q in parts.values():
        q['w'] = np.maximum((G[q['refs']] * q['rw'][:, :, None]).sum(1), 0)
    for k in ('hair', 'brows', 'eyes'):
        parts[k]['w'][:] = 0
        parts[k]['w'][:, NAMES.index('head')] = 1
    kill = np.zeros(len(p), bool)
    for q in parts.values():
        kill[q['kill']] = True
    F = faces(None, B['faceVerts'], B['faceUVs'], B['uvs'].reshape(-1, 2))
    keep = [k for k, f in enumerate(F['f']) if not kill[f].all()]
    parts['skin'] = dict(p=p, w=G, f=[F['f'][k] for k in keep], fu=[F['fu'][k] for k in keep], uv=F['uv'])
    J = np.stack([joint(p, HEAD[n] + '____head') for n in NAMES])
    J[0] = (joint(p, 'upperleg01.L____head') + joint(p, 'upperleg01.R____head')) / 2
    floor = parts['shoes']['p'][:, 1].min()
    k = SIZE[age][sex == 'female'] * (1 + 0.06 * tall) / (parts['hair']['p'][:, 1].max() - floor)
    for q in parts.values():
        q['p'] = (q['p'] - [0, floor, 0]) * k
        q['w'] = q['w'] / (q['w'].sum(1, keepdims=True) + 1e-9)
    J = (J - [0, floor, 0]) * k
    mid = J[0][1]
    tunic = suit == 'wdg_mycenaean_tunic'
    parts['skin']['leg'] = (parts['skin']['p'][:, 1] < mid * 1.02) * 1.0 if tunic else None
    hr = im(f'hair_{hairdo}.png', 'RGBA')
    l = lum(hr)
    l = l / np.percentile(l[hr[..., 3] > 0.5], 60)
    hr = np.concatenate([np.clip(l**0.7 * np.array(dye), 0, 1), hr[..., 3:]], -1)
    br = im('eyebrows_eyebrow00' + ('9' if sex == 'male' else '6') + '.png', 'RGBA').copy()
    br[..., :3] = np.array(dye) * 0.8
    sh = im(f'outfit_shoes0{shoe}.jpg')
    if tunic:
        sh = lum(sh) * 0.7 + np.array([0.12, 0.07, 0.04])
    else:  # socks in the trousers' colour, where they show through
        h, w, _ = sh.shape
        y, x = np.mgrid[0:h, 0:w] / h
        sock = (x > 0.865) & (y > 0.83) if shoe == 2 else (x > 0.83) & (y < 0.28)
        sh = np.where(sock[..., None], lum(sh) * 1.3 * np.array(legs), sh)
    mats = {
        'suit': material('suit', cloth(suit, top, legs), 0.85),
        'shoes': material('shoes', np.clip(sh, 0, 1), 0.6),
        'hair': material('hair', fill(hr), 0.45, True),
        'brows': material('brows', fill(br), 0.8, True),
        'eyes': material('eyes', im('eyes_darkbrown.png', 'RGBA')[..., :3], 0.2),
        'skin': material('skin', skin(sex, age, dark), 0.5, paint=legs if tunic else None),
    }
    return parts, J, mats


def pose(kind, i):
    """Directions of the limbs (his left is +x, forward +z) and small turns of the trunk."""
    r = np.random.default_rng(100 + i * 7 + kind)
    j = lambda s=0.08: r.uniform(-s, s)
    lean = [6, 9, -3][kind] + j(5)
    out = {}
    one = kind == 2 and i % 4 == 1  # some raise a single fist
    for s, x in (('L', 1), ('R', -1)):
        knees = 0.10 + 0.10 * r.random() if PEOPLE[i][0] == 'female' else 0.2 + 0.2 * r.random()
        out['thigh' + s] = (x * knees, -0.06, 1)
        out['shin' + s] = (x * (0.02 + j(0.06)), -1, 0.05 + j(0.12))
        if kind == 0 or (one and s == 'L'):
            wide = i % 3 == 0
            out['arm' + s] = (x * (0.34 if wide else 0.16), -0.9, 0.34 + j())
            out['fore' + s] = (x * (-0.55 if wide else -0.2) + j(0.1), -0.34, 0.8)
        elif kind == 1:
            out['arm' + s] = (x * 0.24, -0.72 + 0.2 * (i % 3 == 0), 0.62)
            out['fore' + s] = (x * -0.52, 0.35 + 0.15 * (i % 2), 0.7)
        else:
            out['arm' + s] = (x * (0.45 + j(0.15)), 0.75 + j(), 0.3)
            out['fore' + s] = (x * (0.12 + j(0.2)), 1, 0.12 + j())
    return out, lean, 10 + j(16), (one, kind)


def posed(parts, J, kind, i):
    dirs, lean, look, (one, _) = pose(kind, i)
    at = {n: J[k] for k, n in enumerate(NAMES)}
    X, Y, Z = np.eye(3)
    R = {'pelvis': rot(X, np.radians(-8))}
    R['spine'] = rot(X, np.radians(lean * 0.5))
    R['chest'] = rot(X, np.radians(lean))
    # Heads turn towards the wall end of the court, where the ball is: to his right on this stand.
    R['neck'] = rot(Y, np.radians(look * 0.4)) @ R['chest']
    R['head'] = rot(Y, np.radians(look)) @ rot(X, np.radians(lean * 0.3 - (6 if kind == 2 else 0)))
    for s, x in (('L', 1), ('R', -1)):
        up = kind == 2 and not (one and s == 'L')
        R['clavicle' + s] = rot(Z, np.radians(x * (28 if up else 0))) @ R['chest']
        d = R['chest'] @ np.array(dirs['arm' + s])
        R['arm' + s] = turn(at['fore' + s] - at['arm' + s], d)
        R['fore' + s] = turn(at['hand' + s] - at['fore' + s], R['chest'] @ np.array(dirs['fore' + s]))
        R['hand' + s] = R['fore' + s]
        R['thigh' + s] = turn(at['shin' + s] - at['thigh' + s], np.array(dirs['thigh' + s]))
        R['shin' + s] = turn(at['foot' + s] - at['shin' + s], np.array(dirs['shin' + s]))
        # The leg turned with the thigh keeps its knee in front.
        R['foot' + s] = R['toe' + s] = rot(Y, np.radians(x * 8))
    T = {'pelvis': at['pelvis']}
    M = []
    par = dict(BONES)
    for n in NAMES:
        if par[n]:
            q = par[n]
            T[n] = T[q] + R[q] @ (at[n] - at[q])
        M.append((R[n], T[n] - R[n] @ at[n]))
    out = {}
    for k, q in parts.items():
        v = np.zeros_like(q['p'])
        for b, (r, t) in enumerate(M):
            w = q['w'][:, b : b + 1]
            if w.max() > 0:
                v += w * (q['p'] @ r.T + t)
        out[k] = v
    low = out['shoes'][:, 1].min()
    # The seat is half a metre above the feet's step; short legs hang.
    seat = T['pelvis'][1] - 0.115
    down = seat - 0.5 if seat - low < 0.5 else low
    return {k: v - [0, down, T['pelvis'][2]] for k, v in out.items()}


def show(parts, at, mats):
    for k, q in parts.items():
        me = bpy.data.meshes.new(k)
        me.from_pydata((at[k][:, [0, 2, 1]] * [1, -1, 1]).tolist(), [], q['f'])
        me.uv_layers.new().data.foreach_set(
            'uv', np.concatenate([q['uv'][f] for f in q['fu']]).ravel().astype(np.float32)
        )
        if q.get('leg') is not None:
            c = me.color_attributes.new('leg', 'FLOAT_COLOR', 'POINT')
            c.data.foreach_set('color', np.repeat(q['leg'][:, None], 4, 1).ravel().astype(np.float32))
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        o = bpy.data.objects.new(k, me)
        o.data.materials.append(mats[k])
        bpy.context.collection.objects.link(o)
        if k in ('suit', 'skin'):
            m = o.modifiers.new('s', 'SUBSURF')
            m.levels = m.render_levels = 1


def stage():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 2
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = CELL[0] * 2, CELL[1] * 2
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.62, 0.8, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.42

    def lamp(at, size, power, color):
        d = bpy.data.lights.new('l', 'AREA')
        d.size, d.energy, d.color = size, power, color
        o = bpy.data.objects.new('l', d)
        o.location = at
        o.rotation_euler = (-__import__('mathutils').Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(o)

    # The hall's lamps hang over the court, in front of the people; the screens add a cool glow.
    lamp((0.5, -4, 6), 3, 640, (1, 0.93, 0.83))
    lamp((-2, 1, 6), 3, 260, (1, 0.95, 0.88))
    lamp((4, -3, 1.4), 2, 60, (0.6, 0.8, 1))
    # Bench and step they sit on, which only throw light and shade.
    for z, y in ((0.495, 0.5), (0, -0.4)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, y - (0.02 if z else 0), z - 0.05))
        o = bpy.context.object
        o.scale = (3, 1, 0.1)
        o.visible_camera = False
        m = bpy.data.materials.new('step')
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.1, 0.16, 0.3, 1)
        o.data.materials.append(m)
    c = bpy.data.cameras.new('c')
    c.type = 'ORTHO'
    c.ortho_scale = TALL
    c.sensor_fit = 'VERTICAL'
    o = bpy.data.objects.new('c', c)
    a, e = np.radians(AROUND), np.radians(ABOVE)
    # Middle of the picture: half its height above the feet, a little in front of the hips.
    mid = np.array([0, -0.30, TALL / 2 - 0.06])
    d = np.array([np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)])
    import mathutils

    o.location = mid + d * 5
    o.rotation_euler = mathutils.Vector(-d).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    sc.camera = o
    return sc


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = stage()
    fixed = set(bpy.data.objects)
    A = np.zeros((2048, 2048, 4), np.float32)
    for i in ONLY or range(len(PEOPLE)):
        parts, J, mats = dress(i)
        for kind in range(3):
            show(parts, posed(parts, J, kind, i), mats)
            f = f'/tmp/w/extras/p{i}-{kind}.png' if ONLY else '/tmp/wv-crowd.png'
            sc.render.filepath = f
            bpy.ops.render.render(write_still=True)
            for o in set(bpy.data.objects) - fixed:
                bpy.data.meshes.remove(o.data)
            a = np.asarray(Image.open(f).convert('RGBa').resize(CELL, Image.BOX)).astype(np.float32) / 255
            for side in (np.s_[:4], np.s_[-4:], np.s_[:, :4], np.s_[:, -4:]):
                a[side] = 0  # nobody reaches into the neighbour's cell
            n = i * 3 + kind
            x, y = n % COLS * CELL[0], n // COLS * CELL[1]
            A[y : y + CELL[1], x : x + CELL[0]] = np.concatenate(
                [a[..., :3] / np.maximum(a[..., 3:], 1e-3), a[..., 3:]], -1
            )
        for m in mats.values():
            bpy.data.materials.remove(m)
        for q in list(bpy.data.images):
            bpy.data.images.remove(q)
        print('person', i)
    if ONLY:
        return
    A = fill(np.clip(A, 0, 1), 4)
    hi = Image.fromarray((A * 255 + 0.5).astype('u1'))
    hi.save(ART / 'crowd.webp', quality=74, method=6, exact=True)
    hi.resize((1024, 1024), Image.BOX).save(ART / 'crowd-small.webp', quality=74, method=6, exact=True)


if __name__ == '__main__':
    main()
