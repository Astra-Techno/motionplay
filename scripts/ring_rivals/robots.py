"""Ring Rivals: the robots as light parts for the game. Every part is built once by bots.py, its hidden
faces are thrown away, it is thinned, and its paint is baked into one picture a robot.
Run: python scripts/ring_rivals/robots.py tinker (needs `pip install bpy==5.3.1 pillow`)."""
import json, math, struct, sys
from pathlib import Path
import bpy, numpy as np
from mathutils import Matrix, Vector as V
from mathutils.bvhtree import BVHTree
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
import bots
from bots import *

OUT = Path(__file__).resolve().parents[2] / 'apps/web/src/games/ring-rivals/art'
L1, L2, L3 = 0.30, 0.27, 0.41
# How many triangles each part may keep.
KEEP = dict(torso=3400, head=2600, pelvis=500, shoulder=500, uarm=380, farm=560, elbow=260, gloveL=1100, gloveR=1100,
            hipball=120, thigh=420, shin=600, knee=260, cap=220, boot=800)


def parts(q):
    b = q['bulk']; leg = dict(q, bulk=q['legs'] * 1.18); T = lambda: paint(q['trim'], q['wear'] * 0.5)
    def shoulder():
        k = b ** 0.8
        ball(0.068 * b ** 0.6, (0, 0, 0), DARK())
        loft([(-0.045,0.090*k,0.088*k,0,2.5),(-0.036,0.099*k,0.097*k,0,2.5),(0.02,0.096*k,0.095*k,0,2.4),(0.065,0.070*k,0.070*k,0,2.3),(0.085,0.03*k,0.03*k,0,2)], paint(q['paint'], q['wear']))
        loft([(-0.030,0.0985*k,0.0965*k,0,2.5),(-0.028,0.103*k,0.101*k,0,2.5),(-0.012,0.103*k,0.101*k,0,2.5),(-0.010,0.098*k,0.096*k,0,2.5)], T(), 28, 1)
    def pelvis():
        w = q['w']
        loft([(-0.085,0.05,0.05,0,3),(-0.07,0.085*w,0.075,0,3),(-0.01,0.145*w,0.095,0,3),(0.035,0.150*w,0.098,0,3),(0.045,0.13*w,0.08,0,3)], paint(q['second'], q['wear'] * 0.8))
        loft([(0.0,0.05,0.02,0,3),(0.006,0.062,0.028,0,3),(0.045,0.062,0.028,0,3),(0.051,0.05,0.02,0,3)], T(), 24).location = (0, -0.092, -0.012)
    def cap():
        loft([(-0.055,0.03,0.018,0,2.6),(-0.045,0.046,0.026,0,2.6),(0.035,0.050,0.028,0,2.6),(0.05,0.034,0.018,0,2.6)], T(), 22).location = (0, -0.058 * q['legs'] ** 0.6, 0)
    g = lambda side: glove(q['glove'], q['trim'], 1.12 * b ** 0.35, None, side=side, trim=q['trim'])
    n = q['legs'] ** 0.6
    return dict(torso=lambda: torso(q), head=lambda: head(q), pelvis=pelvis, shoulder=shoulder,
                uarm=lambda: limb_upper(q, L1), farm=lambda: limb_lower(q, L2), elbow=lambda: joint(0.050 * b ** 0.7, 0.085 * b ** 0.7, V((1, 0, 0)), q),
                gloveL=lambda: g(-1), gloveR=lambda: g(1), hipball=lambda: ball(0.066, (0, 0, 0), DARK()),
                thigh=lambda: limb_upper(leg, L3), shin=lambda: limb_lower(q, L3, 1.12, True), knee=lambda: joint(0.058 * n, 0.10 * n, V((1, 0, 0)), q), cap=cap, boot=lambda: boot(q))


def yours():
    """The player's own gloves."""
    g = lambda side: glove('#c9150f', '#f2f2ee', 1.0, None, side=side)
    return dict(gloveL=lambda: g(1), gloveR=lambda: g(-1))


def solid(name, fn, at):
    """Builds a part and makes one mesh of it, `at` metres along x."""
    before = set(bpy.data.objects)
    fn()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    v, f, m, s = [], [], [], []
    mats = []
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.type not in ('MESH', 'CURVE'): continue
        for mod in o.modifiers:
            if mod.type == 'SUBSURF': mod.levels = 1
            if mod.type == 'BEVEL': mod.segments = 1
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
        e = o.evaluated_get(dg); me = e.to_mesh(); M = o.matrix_world; base = len(v)
        v += [tuple(M @ p.co) for p in me.vertices]
        slots = [x.material for x in o.material_slots] or [None]
        flip = M.determinant() < 0
        for p in me.polygons:
            t = [base + i for i in p.vertices]; f.append(t[::-1] if flip else t)
            k = slots[min(p.material_index, len(slots) - 1)]
            if k not in mats: mats.append(k)
            m.append(mats.index(k))
        e.to_mesh_clear()
    for o in [o for o in bpy.data.objects if o not in before]: bpy.data.objects.remove(o)
    # What nobody can see from outside goes.
    tree = BVHTree.FromPolygons(v, f, epsilon=0.0)
    dirs = [V(d).normalized() for d in ((x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if x or y or z)]
    P = [V(p) for p in v]; keep = []
    for i, t in enumerate(f):
        c = sum((P[k] for k in t), V()) / len(t); n = (P[t[1]] - P[t[0]]).cross(P[t[2]] - P[t[0]])
        if n.length < 1e-10: n = V((0, 0, 1))
        n.normalize()
        if any(d.dot(n) > 0.05 and tree.ray_cast(c + n * 0.0006, d)[0] is None for d in dirs): keep.append(i)
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], [f[i] for i in keep])
    for k in mats: me.materials.append(k)
    me.polygons.foreach_set('material_index', [m[i] for i in keep]); me.polygons.foreach_set('use_smooth', [True] * len(keep))
    o = link(bpy.data.objects.new(name, me))
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0003)
    bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.mesh.delete_loose(); bpy.ops.object.mode_set(mode='OBJECT')
    n = len(me.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, KEEP[name] / n); bpy.ops.object.modifier_apply(modifier='d')
    try: bpy.ops.object.shade_smooth_by_angle(angle=0.7)
    except Exception as e: print(e)
    for x in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=x.name)
    o.select_set(False); o.location = (at, 0, 0)
    print(name, n, '->', len(me.polygons)); return o


def bake(objs, size, tmp):
    """Colour and corner shade in one picture; lamps stay out of it."""
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    for o in objs:
        if not o.data.uv_layers: o.data.uv_layers.new(name='u')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.003, area_weight=0.3)
    bpy.ops.object.mode_set(mode='OBJECT')
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.bake.margin = 6
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = 0.22
    img = bpy.data.images.new('bake', size, size, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
    todo = {m for o in objs for m in o.data.materials}; back = {}
    for m in todo:
        t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = img; t.nodes.active = n
        b = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); out = next(x for x in t.nodes if x.type == 'OUTPUT_MATERIAL')
        e = t.nodes.new('ShaderNodeEmission'); c = b.inputs['Base Color']
        if b.inputs['Emission Strength'].default_value > 0: e.inputs[0].default_value = b.inputs['Emission Color'].default_value
        elif c.is_linked: t.links.new(c.links[0].from_socket, e.inputs[0])
        else: e.inputs[0].default_value = c.default_value
        back[m] = (t, b, out, e); t.links.new(e.outputs[0], out.inputs[0])
    def get():
        a = np.empty(size * size * 4, 'f4'); img.pixels.foreach_get(a); return a.reshape(size, size, 4)[::-1, :, :3].copy()
    sc.cycles.samples = 12; bpy.ops.object.bake(type='EMIT', use_clear=True); col = get()
    for t, b, out, e in back.values(): t.links.new(b.outputs[0], out.inputs[0])
    sc.cycles.samples = 48; bpy.ops.object.bake(type='AO', use_clear=True); ao = get()[..., :1]
    c = col * (0.32 + 0.68 * ao)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)
    return Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype('u1'))


def pack(o):
    """Corners that agree share a point. Blender's x, y, z become the game's x, z, y."""
    me = o.data; me.calc_loop_triangles(); n = len(me.loops)
    co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    li = np.empty(n, int); me.loops.foreach_get('vertex_index', li)
    no = np.array([tuple(c.vector) for c in me.corner_normals], 'f4'); uv = np.empty(n * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    glow = [m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value > 0 for m in me.materials]
    t = np.array([tuple(x.loops) for x in me.loop_triangles]); lit = np.array([glow[x.material_index] for x in me.loop_triangles])
    out = []
    for want in (False, True):
        q = t[lit == want]
        if not len(q): continue
        p = np.round(co[li][:, [0, 2, 1]] * 16000).astype(int); d = np.round(no[:, [0, 2, 1]] * 127).astype(int); w = np.round(uv * 65535).astype(int)
        rows = np.concatenate([p, d, w], 1); used = np.unique(q); u, inv = np.unique(rows[used], axis=0, return_inverse=True); at = np.zeros(n, int); at[used] = inv.ravel()
        out.append((want, u, at[q]))
    return out


def main(kind):
    kit.fresh(); bots.PAINT.clear(); mine = kind == 'you'; q = SPECS['volt' if mine else kind]; size = 256 if mine else 1024
    objs = [solid(k, f, i * 2.0) for i, (k, f) in enumerate((yours() if mine else parts(q)).items())]
    for o in objs: o.data.uv_layers.new(name='u')
    pic = bake(objs, size, None); OUT.mkdir(exist_ok=True, parents=True)
    pic.save(OUT / f'{kind}.webp', quality=86, method=6)
    if not mine: pic.resize((512, 512), Image.LANCZOS).save(OUT / f'{kind}-small.webp', quality=86, method=6)
    buf = b''; entries = []; total = 0
    for o in objs:
        for lit, u, t in pack(o):
            a = np.zeros((len(u), 4), '<i2'); a[:, :3] = u[:, :3]; d = np.zeros((len(u), 4), 'i1'); d[:, :3] = u[:, 3:6]
            tb = t.astype('<u2').tobytes(); tb += b'\0' * (-len(tb) % 4)
            buf += a.tobytes() + d.tobytes() + u[:, 6:8].astype('<u2').tobytes() + tb
            entries.append(dict(name=o.name, lit=bool(lit), verts=len(u), indices=int(t.size))); total += len(t)
    h = json.dumps(dict(version=1, scale=16000, s=q['s'], w=q['w'], legs=q['legs'], neck=0.535 if kind == 'anvil' else 0.575, glow=q['glow'], parts=entries), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    (OUT / f'{kind}.bin').write_bytes(struct.pack('<I', len(h)) + h + buf); print(kind, total, 'triangles', (len(h) + len(buf)) // 1024, 'KB')


main(sys.argv[1])
