"""Invented people for the concept pictures: MakeHuman's free bodies, clothes and hair (CC0 1.0),
with an armature, posed by turns away from standing straight, and shirts that hang as real cloth.

Needs MAKEHUMAN=path/to/ara3d-data/package (npm `ara3d-data` 1.4.0) and the runner's scripts."""

import atexit
import shutil
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'scripts/skybound/person'))
import man  # noqa: E402
from human import B, SRC, faces, rot  # noqa: E402

NAMES, PAR = man.NAMES, dict(man.BONES)
A = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # y up, facing +z -> z up, facing -y
TEX = Path(SRC) / 'textures'
# The body's own surface; the rest of MakeHuman's mesh are helpers for fitting clothes.
BM_BODY = B['regions'] != 255
TMP = Path(tempfile.mkdtemp(prefix='mp-people-'))  # each run its own: two at once would spoil each other's pictures
atexit.register(shutil.rmtree, TMP, True)


def deg(x=0, y=0, z=0):
    """x bows forward, y looks to the left, z leans to the right (turned z, then x, then y)."""
    r = [rot(np.eye(3)[i], np.radians(v)) for i, v in enumerate((x, y, z))]
    return r[1] @ r[0] @ r[2]


def mix(sex='male', skin=(0.55, 0.15, 0.30), age='young', build='averagemuscle-averageweight', **more):
    """`skin`: shares of asian, african, caucasian. `build`: MakeHuman's body kind."""
    m = {f'macrodetails/{k}-{sex}-{age}': v for k, v in zip(('asian', 'african', 'caucasian'), skin)}
    m[f'macrodetails/universal-{sex}-{age}-{build}'] = 1
    if age == 'young':
        m[f'macrodetails/proportions/{sex}-young-averagemuscle-averageweight-idealproportions'] = 0.5
    return {**m, **{k.replace('__', '/'): v for k, v in more.items()}}


# ---- colours ---------------------------------------------------------------------------------------
def im(n, mode='RGB'):
    return np.asarray(Image.open(TEX / n).convert(mode)).astype(np.float32) / 255


def blur(a, r):
    b = Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r))
    return np.asarray(b).astype(np.float32) / 255


def keep(name, a):
    p = TMP / (name + '.png')
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')).save(p)
    return p


def srgb(h):
    return np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def skin_picture(sex, tone, age='young'):
    """`tone`: 0 light to 1 dark."""
    n = f'skin_{age}_%s_{sex}_bare.jpg'
    a, b, c = im(n % 'asian'), im(n % 'african'), im(n % 'caucasian')
    m = a * 0.4 + c * 0.6
    s = m ** (1 - tone) * np.clip(b, 0.02, 1) ** tone
    return keep(f'skin-{sex}-{age}-{tone}', s * np.array([1.06, 1.0, 0.95]))


def plain(a, box, sigma=0.02):
    """Paints out a badge: the cloth's own colour, softly in."""
    h, w = a.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    cx, cy, rx, ry = box
    r = ((x / w - cx) / rx) ** 2 + ((y / h - cy) / ry) ** 2
    m = np.clip((1.25 - r) * 4, 0, 1)[..., None]
    ring = (r > 1.3) & (r < 2.2)
    flat = np.median(a[ring], 0)
    grain = np.random.default_rng(1).normal(0, 0.012, (h, w, 1))
    return a * (1 - m) + (flat + grain) * m


# outfits of a shirt and trousers that can be dyed: the badge to remove, as centre and half size
SHEET = {
    'male_casualsuit04': (0.555, 0.166, 0.072, 0.075),
    'male_casualsuit02': (0.555, 0.15, 0.075, 0.08),
    'male_casualsuit06': (0.52, 0.16, 0.13, 0.06),
    'male_casualsuit03': None,
    'female_casualsuit01': (0.79, 0.235, 0.085, 0.085),
    'female_casualsuit02': (0.79, 0.235, 0.085, 0.085),
    'female_sportsuit01': None,
}


def upper_faces(q, waist):
    """Which faces belong to the shirt: whole pieces of cloth that reach far above the waist."""
    n = len(q['p'])
    root = np.arange(n)

    def find(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i

    for f in q['f']:
        r = find(f[0])
        for v in f[1:]:
            root[find(v)] = r
    r = np.array([find(i) for i in range(n)])
    top = {}
    for i in np.unique(np.concatenate(q['f'])):
        top[r[i]] = max(top.get(r[i], -9), q['p'][i, 1])
    return np.array([top[r[f[0]]] > waist + 0.16 for f in q['f']])


def clothes_picture(outfit, q, is_top, top=None, legs=None, dark=0.0):
    if outfit not in SHEET:
        a = im(next(TEX.glob(f'outfit_{outfit}.*')).name)
        return keep(f'cloth-{outfit}-{dark}', a * (1 - dark))
    a = im(f'outfit_{outfit}_dye.jpg')
    a = np.asarray(Image.fromarray((a * 255).astype('u1')).resize((2048, 2048), Image.LANCZOS)) / 255.0
    if SHEET[outfit]:
        a = plain(a, SHEET[outfit])
    h, w = a.shape[:2]
    m = Image.new('L', (w, h), 128)
    d = ImageDraw.Draw(m)
    for grow in (9, 0):  # a rim round every piece keeps its colour clean at the seams
        for f, t in zip(q['fu'], is_top):
            at = [(float(q['uv'][i][0] * w), float((1 - q['uv'][i][1]) * h)) for i in f]
            d.polygon(at, fill=255 if t else 0)
            if grow:
                d.line(at + at[:1], fill=255 if t else 0, width=2 * grow)
    m = np.asarray(m)
    l = a.mean(-1)
    out = np.zeros_like(a)
    for on, c, k in ((m == 255, top or '#2b3648', 0.8), (m == 0, legs or '#26303f', 0.7)):
        v = np.clip(l / np.median(l[on]), 0.6, 1.18) ** k
        out[on] = (v[..., None] * srgb(c))[on]
    return keep(f'cloth-{outfit}-{top}-{legs}'.replace('#', ''), out)


SOCKS = {'shoes01': (0.82, 0, 1, 0.3), 'shoes02': (0.70, 0.84, 1, 1), 'shoes04': (0.82, 0, 1, 0.3)}


def shoe_picture(shoes, tint, socks=0.03):
    a = im(f'outfit_{shoes}.jpg') * np.array(tint)
    if shoes in SOCKS:
        h, w = a.shape[:2]
        x0, y0, x1, y1 = SOCKS[shoes]
        a[int(y0 * h) : int(y1 * h), int(x0 * w) : int(x1 * w)] = np.array([0.8, 0.95, 1.2]) * (socks + 0.03)
    return keep(f'{shoes}-{tint}-{socks}', a)


def hair_picture(n, colour):
    a = im(f'hair_{n}.png', 'RGBA')
    l = a[..., :3].mean(-1, keepdims=True)
    v = a[..., 3] > 0.5
    l = l / np.percentile(l[v], 60)
    return keep(f'hair-{n}-{colour}'.replace('#', ''), np.concatenate([np.clip(l**0.8 * srgb(colour), 0, 1), a[..., 3:]], -1))


# ---- materials -------------------------------------------------------------------------------------
def material(name, picture, rough=0.6, cut=False, normal=None, skin=False, cloth=False, bend=0.6):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    i = t.nodes.new('ShaderNodeTexImage')
    i.image = bpy.data.images.load(str(picture), check_existing=True)
    t.links.new(i.outputs['Color'], b.inputs['Base Color'])
    if cut:
        t.links.new(i.outputs['Alpha'], b.inputs['Alpha'])
    if skin:
        b.inputs['Subsurface Weight'].default_value = 0.12
        b.inputs['Subsurface Radius'].default_value = (0.012, 0.005, 0.003)
        b.inputs['Subsurface Scale'].default_value = 1
        b.inputs['Specular IOR Level'].default_value = 0.35
    if cloth:
        b.inputs['Sheen Weight'].default_value = 0.25
        b.inputs['Specular IOR Level'].default_value = 0.2
    if normal and Path(normal).exists():
        k = t.nodes.new('ShaderNodeTexImage')
        k.image = bpy.data.images.load(str(normal), check_existing=True)
        k.image.colorspace_settings.name = 'Non-Color'
        q = t.nodes.new('ShaderNodeNormalMap')
        q.inputs['Strength'].default_value = bend
        t.links.new(k.outputs['Color'], q.inputs['Color'])
        t.links.new(q.outputs['Normal'], b.inputs['Normal'])
    if cloth:  # soft creases besides the big folds
        c = t.nodes.new('ShaderNodeTexCoord')
        z = t.nodes.new('ShaderNodeTexNoise')
        z.inputs['Scale'].default_value = 7
        z.inputs['Detail'].default_value = 3
        z.inputs['Distortion'].default_value = 1.6
        u = t.nodes.new('ShaderNodeBump')
        u.inputs['Strength'].default_value = 0.55
        u.inputs['Distance'].default_value = 0.02
        t.links.new(c.outputs['Object'], z.inputs['Vector'])
        t.links.new(z.outputs['Fac'], u.inputs['Height'])
        if b.inputs['Normal'].is_linked:
            t.links.new(b.inputs['Normal'].links[0].from_socket, u.inputs['Normal'])
        t.links.new(u.outputs['Normal'], b.inputs['Normal'])
    return m


# ---- a person --------------------------------------------------------------------------------------
class Person:
    """`top`, `legs`: colours of the clothes. `drape`: the shirt hangs as cloth (set with `settle`)."""

    def __init__(self, name, sex='male', tone=0.5, age='young', body=None, outfit='male_casualsuit04', top=None,
                 legs=None, shoes='shoes02', shoe=(1, 1, 1), hair='short02', haircolour='#17120f', height=1.74,
                 drape=True, wide=1.12, dark=0.0, fine=1, long=0.05):
        self.name, self.drape, self.wide, self.fine, self.long = name, drape, wide, fine, long
        body = body or mix(sex, age=age)
        self.parts, self.J, toe, knuckle = man.build(outfit, shoes, hair, '009', body, height)
        self.C = man.canonical(self.J, toe, knuckle)
        self.pose = {}
        waist = self.J[NAMES.index('pelvis')][1] + 0.05
        q = self.parts['outfit']
        self.top = upper_faces(q, waist) if outfit in SHEET else None
        if outfit in SHEET:  # a loose shirt shows more of the arms and the waist: skin is there too
            self.whole_skin(waist)
        skins = skin_picture(sex, tone, 'young' if age == 'child' else age)
        n = next(TEX.glob(f'outfit_{outfit}_normal.*'), None)
        ns = next(TEX.glob(f'outfit_{shoes}_normal.*'), None)
        look = {
            'skin': material('skin', skins, 0.5, skin=True),
            'outfit': material('outfit', clothes_picture(outfit, q, self.top, top, legs, dark), 0.85, normal=n, cloth=True),
            'shoes': material('shoes', shoe_picture(shoes, shoe), 0.45, normal=ns),
            'hair': material('hair', hair_picture(hair, haircolour), 0.55, cut=True),
            'brows': material('brows', TEX / 'eyebrows_eyebrow009.png', 0.7, cut=True),
            'lashes': material('lashes', TEX / 'eyelashes_eyelashes01.png', 0.7, cut=True),
            'eyes': material('eyes', TEX / 'eyes_darkbrown.png', 0.08),
        }
        # the head's own place in the runner's picture is undone: plain MakeHuman skin
        f = self.parts['face']
        f['uv'] = f['uv'] * [0.365, 0.69] + [0.635, 0.14]
        self.rig = self.armature()
        self.objects = {}
        for k, q in self.parts.items():
            o = self.mesh(k, q)
            o.data.materials.append(look['skin' if k == 'face' else k])
            self.objects[k] = o
        self.cloth = None
        if drape and outfit in SHEET:
            if top:
                self.under_shirt(top)
            self.cut_shirt()

    def under_shirt(self, colour):
        """The skin that the shirt covers gets its colour, so that no gap under a lifted arm shows."""
        o, q = self.objects['skin'], self.parts['skin']
        J = lambda n: self.J[NAMES.index(n)]
        from kit import mat as plain_mat

        o.data.materials.append(plain_mat(colour, 0.85))
        w = q['w']
        neck = J('neck')[1] - 0.045
        for f, poly in zip(q['f'], o.data.polygons):
            c, v = q['p'][f].mean(0), w[f].mean(0)
            n = NAMES[int(v.argmax())]
            if n in ('armL', 'armR'):
                a, b = J(n), J('fore' + n[-1])
                hidden = (c - a) @ (b - a) / ((b - a) @ (b - a)) < 0.38
            else:
                hidden = n in ('spine', 'chest', 'clavicleL', 'clavicleR') and c[1] < neck
            if hidden:
                poly.material_index = 1

    def whole_skin(self, waist):
        q = self.parts['skin']
        F = faces(None, B['faceVerts'], B['faceUVs'], B['uvs'].reshape(-1, 2))
        have = {tuple(sorted(f)) for f in q['f']} | {tuple(sorted(f)) for f in self.parts['face']['f']}
        for f, u in zip(F['f'], F['fu']):
            if tuple(sorted(f)) in have or not all(BM_BODY[i] for i in f):
                continue
            y = q['p'][f][:, 1]
            if y.min() > waist - 0.02:
                q['f'].append(f)
                q['fu'].append(u)

    def armature(self):
        arm = bpy.data.armatures.new(self.name)
        rig = bpy.data.objects.new(self.name, arm)
        bpy.context.scene.collection.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode='EDIT')
        for i, n in enumerate(NAMES):
            b = arm.edit_bones.new(n)
            b.head = A @ self.J[i]
            b.tail = b.head + type(b.head)((0, 0, 0.08))
        bpy.ops.object.mode_set(mode='OBJECT')
        self.rest = {n: np.array(arm.bones[n].matrix_local) for n in NAMES}
        for b in rig.pose.bones:
            b.rotation_mode = 'QUATERNION'
        rig.hide_render = True
        return rig

    def mesh(self, name, q, weld=True):
        me = bpy.data.meshes.new(name)
        used, inv = np.unique(np.concatenate(q['f']), return_inverse=True)
        cuts = np.cumsum([len(f) for f in q['f']])[:-1]
        me.from_pydata((q['p'][used] @ A.T).tolist(), [], [f.tolist() for f in np.split(inv, cuts)])
        me.uv_layers.new().data.foreach_set('uv', q['uv'][np.concatenate(q['fu'])].ravel().astype(np.float32))
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        o = bpy.data.objects.new(f'{self.name} {name}', me)
        bpy.context.scene.collection.objects.link(o)
        w = q['w'][used]
        for i, n in enumerate(NAMES):
            g = o.vertex_groups.new(name=n)
            for v in np.nonzero(w[:, i] > 1e-3)[0]:
                g.add([int(v)], float(w[v, i]), 'REPLACE')
        m = o.modifiers.new('bones', 'ARMATURE')
        m.object = self.rig
        m.use_deform_preserve_volume = True
        o.parent = self.rig
        if name in ('outfit', 'skin', 'face', 'shoes'):
            s = o.modifiers.new('fine', 'SUBSURF')
            s.levels, s.render_levels = 1, 1
        return o

    def cut_shirt(self):
        """The shirt becomes a piece of cloth of its own, a little wider, pinned at the shoulders."""
        q = self.parts['outfit']
        is_top = self.top
        sub = lambda keep: dict(q, f=[f for f, a in zip(q['f'], is_top) if a == keep], fu=[f for f, a in zip(q['fu'], is_top) if a == keep])
        tee, legs = sub(True), sub(False)
        old = self.objects.pop('outfit')
        mat = old.data.materials[0]
        bpy.data.objects.remove(old)
        p = q['p'].copy()
        u = np.unique(np.concatenate(tee['f']))
        lo, hi = p[u][:, 1].min(), p[u][:, 1].max()
        mid = p[u][:, 2].mean()
        arm = tee['w'][:, [NAMES.index('armL'), NAMES.index('armR')]].sum(1)
        k = 1 + (self.wide - 1) * np.clip((hi - 0.05 - p[:, 1]) / (hi - lo), 0, 1) * np.clip(1 - arm * 1.5, 0, 1)
        p[:, 0] *= k
        p[:, 2] = mid + (p[:, 2] - mid) * k
        p[:, 1] -= self.long * np.clip((hi - 0.25 - p[:, 1]) / (hi - 0.25 - lo), 0, 1) * np.clip(1 - arm * 1.5, 0, 1)
        for name, part in (('legs', legs), ('shirt', dict(tee, p=p))):
            o = self.objects[name] = self.mesh('outfit', part)
            o.data.materials.append(mat)
        o = self.objects['shirt']
        o.modifiers.remove(o.modifiers['fine'])
        s = o.modifiers.new('fine', 'SUBSURF')
        s.levels = s.render_levels = self.fine
        g = o.vertex_groups.new(name='pin')
        top_z = max(v.co.z for v in o.data.vertices)
        for v in o.data.vertices:
            a = abs(v.co.x)
            w = 1.0 if v.co.z > top_z - 0.05 and a < 0.12 else 0.6 if v.co.z > top_z - 0.09 and a < 0.17 else 0.12
            g.add([v.index], w, 'REPLACE')
        m = o.modifiers.new('cloth', 'CLOTH')
        c = m.settings
        c.quality, c.mass = 7, 0.2
        c.tension_stiffness = c.compression_stiffness = 12
        c.shear_stiffness, c.bending_stiffness = 4, 0.05
        c.vertex_group_mass, c.pin_stiffness = 'pin', 1
        c.air_damping = 2
        m.collision_settings.distance_min = 0.004
        m.collision_settings.collision_quality = 3
        for k, t in (('skin', 0.005), ('legs', 0.004)):
            b = self.objects[k]
            b.modifiers.new('hit', 'COLLISION')
            b.modifiers.move(len(b.modifiers) - 1, 1)  # before it is made finer: much quicker
            b.collision.thickness_outer = t
            b.collision.cloth_friction = 8
        self.cloth = o

    def hold_shirt(self, w=0.42):
        """In a film with jumps the shirt stays nearer to the body, so that it doesn't fly up."""
        g = self.cloth.vertex_groups['pin']
        for v in self.cloth.data.vertices:
            if g.weight(v.index) < w:
                g.add([v.index], w, 'REPLACE')

    def calm_shirt(self, times=10):
        """Takes the zigzag out of the cloth where a raised arm pushes it together."""
        m = self.cloth.modifiers.new('calm', 'SMOOTH')
        m.factor, m.iterations = 0.5, times
        i = self.cloth.modifiers.find('cloth')
        self.cloth.modifiers.move(len(self.cloth.modifiers) - 1, i + 1)

    # ---- movement ----------------------------------------------------------------------------------
    def turned(self, pose):
        G, P = {}, {}
        for i, n in enumerate(NAMES):
            par = PAR[n]
            T = pose.get(n, np.eye(3))
            if par is None:
                G[n], P[n] = T, np.zeros(3)
            else:
                G[n] = G[par] @ T
                P[n] = P[par] + G[par] @ (self.C[par] @ (self.J[i] - self.J[NAMES.index(par)]))
        return G, P

    def both_feet(self, pose):
        """The same pose with both soles at one height: the leg that hangs in the air stretches or the other bends."""
        gap = lambda p: (lambda q: self.sole(*q, 'L') - self.sole(*q, 'R'))(self.turned(p))
        s = 'L' if gap(pose) > 0 else 'R'

        def bent(a):
            """The higher leg straighter by a, the other one more bent by a third of it."""
            o = 'R' if s == 'L' else 'L'
            p = dict(pose)
            for q, k in ((s, -a), (o, a * 0.35)):
                for b, w in (('thigh', -0.5), ('shin', 1), ('foot', -0.5)):
                    p[b + q] = p.get(b + q, np.eye(3)) @ deg(k * w)
            return p

        a, b = 0.0, 60.0
        sign = 1 if s == 'L' else -1
        for _ in range(14):
            m = (a + b) / 2
            a, b = (m, b) if gap(bent(m)) * sign > 0 else (a, m)
        return bent((a + b) / 2)

    def bones(self, pose, at=(0, 0, 0), turn=0.0, up=None, hips=None):
        """World matrix of every bone for turns from standing straight. `turn`: degrees round the
        vertical, 0 faces -y. `up`: height of the lowest sole. `hips`: height of the hips instead, for
        those who sit on the floor."""
        G, P = self.turned(pose)
        low = min(self.sole(G, P, s) for s in 'LR')
        lift = hips if hips is not None else -low + (up or 0)
        Y = rot(np.array([0, 1.0, 0]), np.radians(turn))
        out = {}
        for i, n in enumerate(NAMES):
            R = A @ Y @ G[n] @ self.C[n] @ A.T
            t = A @ Y @ (P[n] + [0, lift, 0]) + np.array(at, float) - R @ (A @ self.J[i])
            M = np.eye(4)
            M[:3, :3], M[:3, 3] = R, t
            out[n] = M
        self.where = {n: A @ Y @ (P[n] + [0, lift, 0]) + np.array(at, float) for n in NAMES}
        return out

    def sole(self, G, P, s):
        """Height of the lowest point of a shoe, as the shoe's own points stand after the turn."""
        if not hasattr(self, 'under'):
            self.under = {}
            q = self.parts['shoes']
            for side_ in 'LR':
                ids = [NAMES.index(b + side_) for b in ('foot', 'toe')]
                w = q['w'][:, ids]
                on = w.sum(1) > 0.5
                p, w = q['p'][on], w[on] / w[on].sum(1, keepdims=True)
                low = p[:, 1] < p[:, 1].min() + 0.035
                self.under[side_] = [(b + side_, (self.C[b + side_] @ (p[low] - self.J[k]).T).T, w[low, n:n + 1]) for n, (b, k) in enumerate(zip(('foot', 'toe'), ids))]
        return sum((P[n] + d @ G[n].T) * w for n, d, w in self.under[s])[:, 1].min()

    def set(self, pose, frame=None, **where):
        self.pose = pose
        M = self.bones(pose, **where)
        for n in NAMES:
            r = self.rest[n]
            b = self.rig.pose.bones[n]
            L = Matrix((np.linalg.inv(r) @ M[n] @ r).tolist())
            b.location, q, _ = L.decompose()
            if b.rotation_quaternion.dot(q) < 0:
                q.negate()
            b.rotation_quaternion = q
            if frame is not None:
                b.keyframe_insert('location', frame=frame)
                b.keyframe_insert('rotation_quaternion', frame=frame)

    def settle(self, pose, **where):
        """Takes the pose; the shirt then falls into its folds."""
        self.set(pose, **where)


def settle_all(people, frames=14):
    """Runs the cloth of everybody at once and freezes it. people: [(Person, pose, where)]"""
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, frames
    for p, pose, where in people:
        p.settle(pose, **where)
        if p.cloth:
            c = p.cloth.modifiers['cloth'].point_cache
            c.frame_start, c.frame_end = 1, frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for p, _, _ in people:
        if not p.cloth:
            continue
        o = p.cloth
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        k = bpy.data.objects.new(o.name + ' set', me)
        k.matrix_world = o.matrix_world
        sc.collection.objects.link(k)
        if p.fine == 1:
            m = k.modifiers.new('finer', 'SUBSURF')
            m.levels = m.render_levels = 1
        m = k.modifiers.new('thick', 'SOLIDIFY')
        m.thickness, m.offset = 0.0015, 1
        o.hide_render = True
        p.objects['shirt'] = k


# ---- poses -----------------------------------------------------------------------------------------
def sides(f):
    """The same for left (k = 1) and right (k = -1)."""
    out = {}
    for s, k in (('L', 1), ('R', -1)):
        out.update({n + s: v for n, v in f(k).items()})
    return out


def stand(sway=0, look=(0, 0), fold=False):
    p = dict(pelvis=deg(0, 0, sway), spine=deg(2, 0, -sway), chest=deg(1, 0, -sway * 0.5), neck=deg(4), head=deg(look[1] - 2, look[0]))
    p.update(sides(lambda k: dict(thigh=deg(-2, k * 6, k * 4 - sway), shin=deg(4), foot=deg(-2, k * 6), arm=deg(4, 0, k * 9), fore=deg(-16, k * -12))))
    if fold:
        p.update(armL=deg(-34, -20, 6), foreL=deg(-92, -62), armR=deg(-30, 20, -6), foreR=deg(-100, 58))
    return p


def pocket(look=(0, 0), sway=3):
    p = stand(sway, look)
    p.update(armL=deg(10, 0, 20), foreL=deg(-34, -34), armR=deg(10, 0, -20), foreR=deg(-34, 34))
    return p


def ready(bend=22, wide=12, arms=50):
    """Knees soft, arms up a little: a player who waits for the next moment."""
    p = dict(pelvis=deg(bend * 0.45), spine=deg(5), chest=deg(5), neck=deg(-6), head=deg(-8))
    p.update(sides(lambda k: dict(thigh=deg(-bend * 1.35, 0, k * wide), shin=deg(bend * 1.7), foot=deg(-bend * 0.6, 0, -k * wide * 0.8), arm=deg(-14, 0, k * 26), fore=deg(-arms - 24, k * -10))))
    return p


def lean(side=1, amount=22):
    """A step and a lean to one side (1: their left)."""
    a = -side * amount
    p = dict(pelvis=deg(6, 0, a * 0.55), spine=deg(4, 0, a * 0.35), chest=deg(4, 0, a * 0.3), neck=deg(-3, 0, -a * 0.4), head=deg(-4, 0, -a * 0.45))
    lead, other = ('L', 'R') if side > 0 else ('R', 'L')
    k = 1 if side > 0 else -1
    p.update({
        'thigh' + lead: deg(-34, 0, k * 26 + a * -0.3), 'shin' + lead: deg(42), 'foot' + lead: deg(-10, 0, -k * 10),
        'thigh' + other: deg(-4, 0, -k * 30 - a * 0.3), 'shin' + other: deg(8), 'foot' + other: deg(0, 0, k * 14),
        'arm' + lead: deg(-20, 0, k * 52), 'fore' + lead: deg(-46), 'arm' + other: deg(-10, 0, -k * 62), 'fore' + other: deg(-38),
    })
    return p


def jump(tuck=62, arms=66):
    """In the air: one knee higher than the other, arms swung up beside the head."""
    p = dict(pelvis=deg(10, 6), spine=deg(4), chest=deg(-2, -8), neck=deg(-4), head=deg(-4))
    p.update(
        thighL=deg(-tuck, 0, 8), shinL=deg(tuck * 1.45), footL=deg(24), thighR=deg(-tuck * 0.45, 0, -10), shinR=deg(tuck * 1.25), footR=deg(34),
        armL=deg(-arms, 0, 52), foreL=deg(-74), armR=deg(-arms * 0.7, 0, -64), foreR=deg(-62),
    )
    return p


def spike(arm='R'):
    """Reaches up to smash a ball, one foot off the ground."""
    k = -1 if arm == 'R' else 1
    o = 'L' if arm == 'R' else 'R'
    return {
        'pelvis': deg(-4, k * -16), 'spine': deg(-6), 'chest': deg(-8, k * -10), 'neck': deg(-6, k * 14), 'head': deg(-14, k * 10),
        'clavicle' + arm: deg(0, 0, k * 26), 'arm' + arm: deg(-164, 0, k * 16), 'fore' + arm: deg(-22),
        'arm' + o: deg(-66, 0, -k * 34), 'fore' + o: deg(-40),
        'thigh' + arm: deg(10, 0, k * 8), 'shin' + arm: deg(56), 'foot' + arm: deg(30), 'thigh' + o: deg(-16, 0, -k * 6), 'shin' + o: deg(22), 'foot' + o: deg(24),
    }


def dance(k=1):
    p = dict(pelvis=deg(4, 0, 9 * k), spine=deg(-2, 0, -8 * k), chest=deg(-2, 10 * k, -8 * k), neck=deg(0, 0, 4 * k), head=deg(-4, -12 * k, 6 * k))
    p.update(
        armL=deg(-30, 0, 118 if k > 0 else 62), foreL=deg(-44, 0, 16), armR=deg(-30, 0, -62 if k > 0 else -118), foreR=deg(-70, 0, -10),
        thighL=deg(-24, 0, 14), shinL=deg(34), footL=deg(-8, 0, -8), thighR=deg(-14, 0, -20), shinR=deg(20), footR=deg(-4, 0, 10),
    )
    return p


def sit(back=8, look=(0, 0), hands='lap'):
    p = dict(pelvis=deg(-back), spine=deg(4), chest=deg(4), neck=deg(2), head=deg(look[1], look[0]))
    p.update(sides(lambda k: dict(thigh=deg(-84 + back, 0, k * 9), shin=deg(80), arm=deg(-24, 0, k * 10), fore=deg(-56, k * -18))))
    if hands == 'clap':
        p.update(sides(lambda k: dict(arm=deg(-46, 0, k * 10), fore=deg(-84, k * -34))))
    return p


def tablet(look=(0, 14)):
    """Holds a tablet in front and looks down at it."""
    p = stand(2, look)
    p.update(neck=deg(12), head=deg(look[1], look[0]))
    p.update(sides(lambda k: dict(arm=deg(-22, 0, k * 6), fore=deg(-76, k * -24), hand=deg(0, 0, 0))))
    return p


def cheer(k=1):
    p = stand()
    p.update(armL=deg(-150, 0, 18), foreL=deg(-24), armR=deg(-140 if k > 0 else -30, 0, -20), foreR=deg(-40 if k > 0 else -70), chest=deg(-6), head=deg(-8))
    return p


def floor_sit(look=(0, 0), arms='lap'):
    """Cross-legged on the floor (give `hips`=0.12 or so)."""
    p = dict(pelvis=deg(-6), spine=deg(10), chest=deg(8), neck=deg(-4), head=deg(look[1] - 6, look[0]))
    # the thighs turn outwards round their own length, so that the shins cross in front
    p.update(thighL=deg(-76, 44) @ deg(0, 76), shinL=deg(116), footL=deg(24), thighR=deg(-80, -44) @ deg(0, -80), shinR=deg(122), footR=deg(24))
    p.update(sides(lambda k: dict(arm=deg(-30, 0, k * 14), fore=deg(-52, k * -16))))
    if arms == 'up':
        p.update(armR=deg(-160, 0, -12), foreR=deg(-14))
    if arms == 'clap':
        p.update(sides(lambda k: dict(arm=deg(-52, 0, k * 8), fore=deg(-78, k * -34))))
    return p


def point(look=(0, 0), arm='R', up=78):
    p = stand(2, look)
    k = -1 if arm == 'R' else 1
    p.update({'arm' + arm: deg(-up, 0, k * 12), 'fore' + arm: deg(-10)})
    return p


def drink(look=(0, 0)):
    """One hand raised to the chest as if holding a glass, the other loose."""
    p = stand(-3, look)
    p.update(armR=deg(-20, 0, -8), foreR=deg(-98, 24))
    return p


# ---- a cast: what recurs in the rooms ----------------------------------------------------------------
CAST = dict(
    navy_man=dict(sex='male', tone=0.55, outfit='male_casualsuit04', top='#22324c', legs='#1a202b', shoes='shoes02', hair='short02', height=1.76),
    white_man=dict(sex='male', tone=0.62, outfit='male_casualsuit04', top='#e3e8ef', legs='#20304a', shoes='shoes02', hair='short03', height=1.73),
    grey_man=dict(sex='male', tone=0.4, outfit='male_casualsuit02', top='#6d7683', legs='#1b222d', shoes='shoes01', shoe=(0.34, 0.36, 0.42), hair='short04', height=1.79),
    shirt_man=dict(sex='male', tone=0.5, outfit='male_casualsuit03', shoes='shoes04', hair='short01', height=1.75, drape=False),
    suit_man=dict(sex='male', tone=0.5, outfit='male_elegantsuit01', shoes='shoes03', hair='short04', height=1.78),
    suit_old=dict(sex='male', tone=0.42, age='old', outfit='male_elegantsuit01', shoes='shoes03', hair='short02', haircolour='#6f6d6a', height=1.72),
    teal_woman=dict(sex='female', tone=0.5, outfit='female_casualsuit01', top='#1f5f70', legs='#1c2533', shoes='shoes04', hair='ponytail01', height=1.64),
    cream_woman=dict(sex='female', tone=0.42, outfit='female_casualsuit01', top='#e6dfd2', legs='#2a3a55', shoes='shoes04', hair='long01', height=1.62),
    wine_woman=dict(sex='female', tone=0.55, outfit='female_casualsuit01', top='#74313f', legs='#20242c', shoes='shoes04', hair='braid01', height=1.6),
    sport_woman=dict(sex='female', tone=0.5, outfit='female_casualsuit01', top='#cfd8e4', legs='#151b26', shoes='shoes02', hair='ponytail01', height=1.65),
    suit_woman=dict(sex='female', tone=0.45, outfit='female_elegantsuit01', shoes='shoes04', hair='bob01', height=1.63),
    dress_woman=dict(sex='female', tone=0.5, outfit='toigo_halter_dress_midi', shoes='shoes04', hair='long01', height=1.63),
    boy=dict(sex='male', tone=0.55, age='child', outfit='male_casualsuit04', top='#e9edf3', legs='#1f2f4d', shoes='shoes04', hair='short02', height=1.27),
    girl=dict(sex='female', tone=0.5, age='child', outfit='female_casualsuit01', top='#e9edf3', legs='#1f2f4d', shoes='shoes04', hair='ponytail01', height=1.24),
)
COUNT = [0]


def cast(kind, **change):
    COUNT[0] += 1
    return Person(f'{kind}{COUNT[0]}', **{**CAST[kind], **change})
