# Wall Volley's player: an original stylised volleyball kid in the orange and blue kit of the
# approved design. Built in Blender from smooth shapes, one rigid part per bone of the game's rig,
# so the game can keep animating (and copying the camera's body) joint by joint.
#
#   python -m venv /tmp/bpyenv && /tmp/bpyenv/bin/pip install bpy
#   /tmp/bpyenv/bin/python scripts/wall_volley_player.py            # writes art/player.bin
#   /tmp/bpyenv/bin/python scripts/wall_volley_player.py render DIR # also renders key poses
#
# Coordinates below are the game's (Babylon): metres, x = the player's right, y = up,
# z = towards the wall (the player faces +z; the camera sees the back). Origin at the soles.
import bpy, bmesh, math, os, struct, sys, json
from mathutils import Vector, Matrix

ARGS = sys.argv[1:]
RENDER = ARGS[0] == 'render' if ARGS else False
OUT_DIR = ARGS[1] if len(ARGS) > 1 else '/tmp/wv-player'
HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, '..', 'apps', 'web', 'src', 'games', 'wall-volley', 'art', 'player.bin')

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# The game's rig in its rest pose (all rotations zero, arms and legs hanging straight down).
# player.ts uses the same numbers (RIG).
RIG = {
    'pelvis': (0, 0.855, 0),
    'torso': (0, 0.895, 0),
    'head': (0, 1.53, 0),
    'upper_r': (0.19, 1.28, 0), 'upper_l': (-0.19, 1.28, 0),
    'fore_r': (0.19, 1.02, 0), 'fore_l': (-0.19, 1.02, 0),
    'thigh_r': (0.1, 0.84, 0), 'thigh_l': (-0.1, 0.84, 0),
    'shin_r': (0.1, 0.45, 0), 'shin_l': (-0.1, 0.45, 0),
}


def BV(x, y, z):
    """Game space to Blender space (Blender is z-up, the player faces Blender's -y)."""
    return Vector((-x, -z, y))


def GV(v):
    """Blender space back to game space."""
    return (-v.x, v.z, -v.y)


def hexc(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


# Material names are what the game maps to its own materials.
PALETTE = {
    'jersey': ('#ff6a13', 0.5, 0.5, 0),
    'trim': ('#1e8bff', 0.45, 0.3, 0),
    'shorts': ('#1f45c4', 0.55, 0.3, 0),
    'skin': ('#b4794a', 0.48, 0, 0.1),
    'hair': ('#1a120d', 0.62, 0, 0.1),
    'pad': ('#171a26', 0.7, 0, 0),
    'white': ('#f4f6ff', 0.4, 0, 0.3),
    'sole': ('#39ff6a', 0.4, 0, 0),
    'eye': ('#ffffff', 0.2, 0, 1),
    'pupil': ('#1a1020', 0.1, 0, 1),
    'mouth': ('#5a1520', 0.4, 0, 0),
}
MATS = {}
for name, (hx, rough, sheen, coat) in PALETTE.items():
    m = bpy.data.materials.new('wvp_' + name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*hexc(hx), 1)
    b.inputs['Roughness'].default_value = rough
    if sheen: b.inputs['Sheen Weight'].default_value = sheen
    if coat: b.inputs['Coat Weight'].default_value = coat
    if name == 'sole':
        b.inputs['Emission Color'].default_value = (*hexc(hx), 1)
        b.inputs['Emission Strength'].default_value = 0.6
    MATS[name] = m


class Part:
    """Accumulates shapes per material for one rigid part, in game space."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mat_index = {}

    def _mi(self, mat):
        if mat not in self.mat_index: self.mat_index[mat] = len(self.mat_index)
        return self.mat_index[mat]

    def _add(self, mat, build):
        before = set(self.bm.faces)
        build(self.bm)
        mi = self._mi(mat)
        for f in self.bm.faces:
            if f not in before: f.material_index = mi

    def ell(self, mat, c, r, seg=16, ring=10, rot=Matrix.Identity(3)):
        """Ellipsoid at game point c with game radii r = (rx, ry, rz)."""
        M = Matrix.Translation(BV(*c)) @ rot.to_4x4() @ Matrix.Diagonal((r[0], r[2], r[1], 1))
        self._add(mat, lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=ring, radius=1.0, matrix=M))

    def cap(self, mat, a, b, r1, r2=None, seg=16):
        """Capsule between game points a and b."""
        r2 = r1 if r2 is None else r2
        A, Bp = BV(*a), BV(*b); d = Bp - A; L = d.length
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        M = Matrix.Translation((A + Bp) / 2) @ q.to_matrix().to_4x4()
        self._add(mat, lambda bm: bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=r1, radius2=r2, depth=L, matrix=M))
        self._add(mat, lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r1, matrix=Matrix.Translation(A)))
        self._add(mat, lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r2, matrix=Matrix.Translation(Bp)))

    def ring(self, mat, c, R, r, tilt=0.0, seg=24, rseg=6, axis='y'):
        """Torus around the game's vertical axis (or along an arm), centred at c."""
        def build(bm):
            rings = []
            for i in range(seg):
                t = 2 * math.pi * i / seg
                row = []
                for j in range(rseg):
                    s = 2 * math.pi * j / rseg
                    x = (R + r * math.cos(s)) * math.cos(t)
                    zz = (R + r * math.cos(s)) * math.sin(t)
                    y = r * math.sin(s)
                    # tilt about the game's x axis
                    y2 = y * math.cos(tilt) - zz * math.sin(tilt)
                    z2 = y * math.sin(tilt) + zz * math.cos(tilt)
                    row.append(bm.verts.new(BV(c[0] + x, c[1] + y2, c[2] + z2)))
                rings.append(row)
            for i in range(seg):
                a, b = rings[i], rings[(i + 1) % seg]
                for j in range(rseg):
                    bm.faces.new((a[j], b[j], b[(j + 1) % rseg], a[(j + 1) % rseg]))
        self._add(mat, build)

    def build(self):
        me = bpy.data.meshes.new('wvp_' + self.name)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        self.bm.to_mesh(me); self.bm.free()
        for mat, i in sorted(self.mat_index.items(), key=lambda kv: kv[1]):
            me.materials.append(MATS[mat])
        me.shade_smooth()
        o = bpy.data.objects.new('wvp_' + self.name, me)
        sc.collection.objects.link(o)
        # Origin at the joint, so rotating the object poses it like the game does.
        j = BV(*RIG[self.name])
        me.transform(Matrix.Translation(-j))
        o.location = j
        return o


HR = 0.2  # head radius
POS_SCALE = 20000
parts = {}

# ---- pelvis: shorts and waistband
p = Part('pelvis')
p.ell('shorts', (0, 0.83, 0), (0.205, 0.135, 0.155))
p.ring('trim', (0, 0.93, 0), 0.178, 0.018, seg=28)
parts['pelvis'] = p.build()

# ---- torso: chest wider than waist, blue side panels, collar, number 7 on the back
p = Part('torso')
p.ell('jersey', (0, 1.0, 0), (0.19, 0.17, 0.135))
p.ell('jersey', (0, 1.16, 0.005), (0.232, 0.17, 0.152), seg=24, ring=14)
for s in (-1, 1):
    p.ell('trim', (s * 0.205, 1.08, 0), (0.035, 0.15, 0.085), seg=14, ring=10)
    p.ell('jersey', (s * 0.19, 1.27, 0), (0.09, 0.08, 0.09), seg=16, ring=10)  # shoulder cap
p.ring('trim', (0, 1.315, 0.0), 0.085, 0.024, seg=24)
p.cap('skin', (0, 1.3, 0), (0, 1.42, 0.005), 0.056, seg=12)
parts['torso'] = p.build()
# Number 7 as a raised shape on the back (the camera sees it).
cu = bpy.data.curves.new('wvp_num', 'FONT'); cu.body = '7'; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
cu.size = 0.2; cu.extrude = 0.006; cu.resolution_u = 4
num = bpy.data.objects.new('wvp_num', cu); sc.collection.objects.link(num)
num.data.materials.append(MATS['white'])
# Text lies in Blender's XY plane; stand it up facing the camera (Blender +y is the game's back).
num.matrix_world = Matrix.Translation(BV(0, 1.13, -0.158)) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
num_mesh = bpy.data.meshes.new_from_object(num.evaluated_get(dg))
num_obj = bpy.data.objects.new('wvp_num_mesh', num_mesh); sc.collection.objects.link(num_obj)
num_obj.matrix_world = num.matrix_world.copy()
bpy.data.objects.remove(num)
# Join the number into the torso.
bpy.ops.object.select_all(action='DESELECT')
num_obj.select_set(True); parts['torso'].select_set(True)
bpy.context.view_layer.objects.active = parts['torso']
bpy.ops.object.join()

# ---- head: face, glossy hair with curls (front and back), headband, ears
p = Part('head')
hc = RIG['head']
p.ell('skin', hc, (HR * 0.94, HR * 1.06, HR * 1.0), seg=24, ring=16)
# A smooth glossy dome that covers the back of the head down to the nape (what the camera sees),
# a soft fringe in front and a small tuft on the crown.
p.ell('hair', (hc[0], hc[1] + 0.04, hc[2] - 0.012), (HR * 1.06, HR * 1.06, HR * 1.05), seg=28, ring=16)
p.ell('hair', (hc[0], hc[1] - 0.06, hc[2] - 0.085), (HR * 0.86, HR * 0.55, HR * 0.6), seg=20, ring=12)
for i in range(4):
    a = -0.36 + i * 0.24
    p.ell('hair', (a * HR * 0.9, hc[1] + HR * 0.66 - abs(a) * 0.05, hc[2] + HR * 0.58), (0.06, 0.045, 0.045), seg=12, ring=8)
p.ell('hair', (0.02, hc[1] + HR * 1.02, hc[2] - 0.02), (0.055, 0.04, 0.06), seg=12, ring=8)
p.ring('trim', (0, hc[1] + HR * 0.62, -0.01), HR * 0.99, 0.02, tilt=0.28, seg=40)
for s in (-1, 1):
    p.ell('skin', (s * HR * 0.95, hc[1] - 0.01, 0), (0.028, 0.048, 0.045), seg=12, ring=8)
    p.ell('eye', (s * 0.075, hc[1] + 0.03, hc[2] + HR * 0.87), (0.045, 0.05, 0.028), seg=12, ring=8)
    p.ell('pupil', (s * 0.075, hc[1] + 0.024, hc[2] + HR * 0.87 + 0.022), (0.028, 0.034, 0.014), seg=10, ring=6)
    p.cap('hair', (s * 0.045, hc[1] + 0.1, hc[2] + HR * 0.9), (s * 0.11, hc[1] + 0.095, hc[2] + HR * 0.84), 0.011, seg=6)
p.ell('skin', (0, hc[1] - 0.005, hc[2] + HR * 0.98), (0.026, 0.038, 0.03), seg=10, ring=8)  # nose
p.ell('mouth', (0, hc[1] - 0.07, hc[2] + HR * 0.9), (0.045, 0.012, 0.012), seg=14, ring=8)
parts['head'] = p.build()

# ---- arms: jersey sleeve with a blue cuff, skin, wristband, hand with thumb
for s, side in ((1, 'r'), (-1, 'l')):
    sx = s * 0.19
    p = Part('upper_' + side)
    p.cap('jersey', (sx, 1.28, 0), (sx, 1.14, 0), 0.078, 0.07, seg=12)
    p.ring('trim', (sx, 1.135, 0), 0.07, 0.014, seg=20, rseg=6)
    p.cap('skin', (sx, 1.14, 0), (sx, 1.02, 0), 0.056, 0.05, seg=12)
    parts['upper_' + side] = p.build()
    p = Part('fore_' + side)
    p.cap('skin', (sx, 1.02, 0), (sx, 0.82, 0), 0.05, 0.04, seg=12)
    p.ring('trim', (sx, 0.83, 0), 0.044, 0.016, seg=16, rseg=6)
    p.ell('skin', (sx, 0.755, 0.005), (0.032, 0.075, 0.05), seg=16, ring=10)
    p.ell('skin', (sx - s * 0.03, 0.765, 0.03), (0.018, 0.04, 0.018), seg=10, ring=6)
    parts['fore_' + side] = p.build()

# ---- legs: shorts leg with a blue hem, knee pad, sock, shoe with a glowing sole
for s, side in ((1, 'r'), (-1, 'l')):
    x = s * 0.1
    p = Part('thigh_' + side)
    p.cap('shorts', (x, 0.84, 0), (x, 0.68, 0), 0.1, 0.092, seg=12)
    p.ring('trim', (x, 0.675, 0), 0.094, 0.014, seg=20, rseg=6)
    p.cap('skin', (x, 0.68, 0), (x, 0.45, 0), 0.075, 0.062, seg=12)
    parts['thigh_' + side] = p.build()
    p = Part('shin_' + side)
    p.ell('pad', (x, 0.45, 0.025), (0.08, 0.09, 0.075), seg=16, ring=10)
    p.cap('skin', (x, 0.45, 0), (x, 0.2, 0), 0.06, 0.05, seg=12)
    p.cap('white', (x, 0.2, 0), (x, 0.085, 0), 0.05, 0.046, seg=12)
    p.ell('white', (x, 0.06, 0.05), (0.066, 0.058, 0.14), seg=20, ring=10)
    p.ell('sole', (x, 0.022, 0.05), (0.07, 0.022, 0.145), seg=20, ring=8)
    parts['shin_' + side] = p.build()


# ---- export: one entry per (part, material), vertices relative to the part's joint
def export(path):
    entries, blobs = [], []
    total_tris = 0
    for name, o in parts.items():
        me = o.data
        me.calc_loop_triangles()
        j = Vector(RIG[name])
        by_mat = {}
        for tri in me.loop_triangles:
            by_mat.setdefault(tri.material_index, []).append(tri)
        for mi, tris in by_mat.items():
            mat = me.materials[mi].name.replace('wvp_', '')
            verts, index_of, idx = [], {}, []
            for tri in tris:
                face_n = Vector(GV(tri.normal))
                corners = []
                for li in tri.loops:
                    vi = me.loops[li].vertex_index
                    n = me.loops[li].normal if me.shape_keys is None else me.vertices[vi].normal
                    key = (vi, round(n.x, 3), round(n.y, 3), round(n.z, 3))
                    if key not in index_of:
                        co = Vector(GV(me.vertices[vi].co + BV(*RIG[name]))) - j
                        index_of[key] = len(verts)
                        verts.append((co, Vector(GV(n))))
                    corners.append(index_of[key])
                a, b, c = (verts[k][0] for k in corners)
                # Babylon's front face: (a - b) x (c - b) points out.
                if (a - b).cross(c - b).dot(face_n) < 0: corners = [corners[0], corners[2], corners[1]]
                idx.extend(corners)
            total_tris += len(idx) // 3
            # Positions as 16-bit integers (1/20000 m), normals as signed bytes: a third of the size.
            q = lambda x: max(-32767, min(32767, round(x * POS_SCALE)))
            pos = b''.join(struct.pack('<3h', q(v[0].x), q(v[0].y), q(v[0].z)) for v in verts)
            if len(pos) % 4: pos += b'\0\0'
            nq = lambda x: max(-127, min(127, round(x * 127)))
            nor = b''.join(struct.pack('<4b', nq(v[1].x), nq(v[1].y), nq(v[1].z), 0) for v in verts)
            ind = struct.pack('<%dH' % len(idx), *idx)
            if len(ind) % 4: ind += b'\0\0'
            entries.append({'part': name, 'mat': mat, 'verts': len(verts), 'indices': len(idx)})
            blobs.append(pos + nor + ind)
    header = json.dumps({'version': 2, 'scale': POS_SCALE, 'rig': RIG, 'entries': entries}).encode()
    header += b' ' * ((4 - len(header) % 4) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<I', len(header))); f.write(header)
        for b in blobs: f.write(b)
    print('wrote', path, os.path.getsize(path), 'bytes,', total_tris, 'triangles')


export(BIN)

if not RENDER:
    sys.exit(0)

# ---------------- key pose renders ----------------
os.makedirs(OUT_DIR, exist_ok=True)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(os.environ.get('WVP_SAMPLES', '48')); sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.render.resolution_x = 900; sc.render.resolution_y = 1000
sc.render.resolution_percentage = int(os.environ.get('WVP_PCT', '100'))
sc.view_settings.view_transform = 'Standard'
sc.view_settings.exposure = -0.4
try: sc.view_settings.look = 'Medium High Contrast'
except Exception: pass
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (*hexc('#1b2470'), 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
fm = bpy.data.materials.new('floor'); fm.use_nodes = True
fb = fm.node_tree.nodes['Principled BSDF']; fb.inputs['Base Color'].default_value = (*hexc('#2f63ff'), 1); fb.inputs['Roughness'].default_value = 0.25
bpy.ops.mesh.primitive_plane_add(size=12); fl = bpy.context.object; fl.data.materials.append(fm)
for loc, energy, col in (((-2.5, 3, 4), 900, '#ffffff'), ((3, 2, 2.5), 450, '#9cc8ff'), ((0, -3, 3), 500, '#ffd2a8')):
    L = bpy.data.lights.new('l', 'AREA'); L.energy = energy; L.size = 2.5; L.color = hexc(col)
    o = bpy.data.objects.new('l', L); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 0.9)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
cam_d = bpy.data.cameras.new('c'); cam_d.lens = 50
cam = bpy.data.objects.new('c', cam_d); sc.collection.objects.link(cam); sc.camera = cam


DOWN = Vector((0, 0, -1))


def pose(arms, squat=0.0):
    """Poses the parts like the game: arm directions in the torso's space, squat bends the knees."""
    drop = Vector((0, 0, 0.3 * squat))
    T = Matrix.Rotation(-0.38 * squat, 3, BV(1, 0, 0))  # torso leans forward
    tq = T.to_quaternion()
    tor = BV(*RIG['torso']) - drop
    for n in ('pelvis', 'torso', 'head'):
        o = parts[n]; o.rotation_mode = 'QUATERNION'
        o.location = tor + T @ (BV(*RIG[n]) - BV(*RIG['torso'])) if n != 'pelvis' else BV(*RIG[n]) - drop
        o.rotation_quaternion = tq if n != 'pelvis' else (1, 0, 0, 0)
    for side, s in (('r', 1), ('l', -1)):
        up_d, fo_d = arms[side]
        u = parts['upper_' + side]; f = parts['fore_' + side]
        u.rotation_mode = f.rotation_mode = 'QUATERNION'
        shoulder = tor + T @ (BV(*RIG['upper_' + side]) - BV(*RIG['torso']))
        du = (T @ BV(up_d[0] * s, up_d[1], up_d[2])).normalized()
        df = (T @ BV(fo_d[0] * s, fo_d[1], fo_d[2])).normalized()
        u.location = shoulder
        u.rotation_quaternion = DOWN.rotation_difference(du)
        f.location = shoulder + du * (RIG['upper_' + side][1] - RIG['fore_' + side][1])
        f.rotation_quaternion = DOWN.rotation_difference(df)
        # Legs: thigh forward and out, shin back, so the feet stay under the hips.
        th = parts['thigh_' + side]; sh = parts['shin_' + side]
        th.rotation_mode = sh.rotation_mode = 'QUATERNION'
        hip = BV(*RIG['thigh_' + side]) - drop
        dth = (Matrix.Rotation(-1.15 * squat, 3, BV(1, 0, 0)) @ Matrix.Rotation(-s * (0.14 * squat + 0.06), 3, BV(0, 0, 1)) @ DOWN)
        th.location = hip
        th.rotation_quaternion = DOWN.rotation_difference(dth)
        dsh = Matrix.Rotation(0.85 * squat, 3, BV(1, 0, 0)) @ DOWN
        sh.location = hip + dth * (RIG['thigh_' + side][1] - RIG['shin_' + side][1])
        sh.rotation_quaternion = DOWN.rotation_difference(dsh)
    bpy.context.view_layer.update()


POSES = {
    'ready': ({'r': ((0.3, -0.85, 0.35), (0.05, -0.25, 1)), 'l': ((0.3, -0.85, 0.35), (0.05, -0.25, 1))}, 0.12),
    'set': ({'r': ((0.5, 0.82, 0.25), (-0.3, 0.85, 0.35)), 'l': ((0.5, 0.82, 0.25), (-0.3, 0.85, 0.35))}, 0.15),
    'bump': ({'r': ((-0.08, -0.62, 0.78), (-0.12, -0.42, 0.9)), 'l': ((-0.08, -0.62, 0.78), (-0.12, -0.42, 0.9))}, 0.42),
    'dig': ({'r': ((-0.08, -0.7, 0.7), (-0.12, -0.5, 0.85)), 'l': ((-0.08, -0.7, 0.7), (-0.12, -0.5, 0.85))}, 0.95),
    'smash': ({'r': ((0.35, 0.85, -0.35), (0.1, 0.9, -0.3)), 'l': ((0.25, 0.75, 0.55), (0.05, 0.75, 0.6))}, 0.1),
}
VIEWS = {'back': (BV(0.9, 1.6, -3.6), BV(0, 1.0, 0)), 'front': (BV(-1.1, 1.5, 3.4), BV(0, 1.0, 0))}
for pname, (arms, squat) in POSES.items():
    pose(arms, squat)
    for vname, (loc, tgt) in VIEWS.items():
        if vname == 'front' and pname not in ('ready', 'set'): continue
        cam.location = loc
        cam.rotation_euler = (tgt - loc).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(OUT_DIR, f'{pname}-{vname}.png')
        bpy.ops.render.render(write_still=True)
        print('rendered', sc.render.filepath, flush=True)
