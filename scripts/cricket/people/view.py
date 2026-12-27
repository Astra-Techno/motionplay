"""Looks at a finished person as the game will: reads the glb, poses it by its bones, lights it like a
stadium and renders with Cycles. Run: python view.py batter stance out.png [views: back,front,quarter] """

import json
import struct
import sys
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from shapes import BONES, NAMES

ART = Path(__file__).resolve().parents[3] / 'apps/web/src/games/cricket/art'
rad = np.pi / 180


def mat(q):
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


def turn(x=0, y=0, z=0):
    c, s = np.cos, np.sin
    a, b, g = x * rad, y * rad, z * rad
    X = np.array([[1, 0, 0], [0, c(a), -s(a)], [0, s(a), c(a)]])
    Y = np.array([[c(b), 0, s(b)], [0, 1, 0], [-s(b), 0, c(b)]])
    Z = np.array([[c(g), -s(g), 0], [s(g), c(g), 0], [0, 0, 1]])
    return Y @ X @ Z


POSES = dict(
    soldier={},
    stand=dict(armL=turn(5, 0, 12), foreL=turn(-18), armR=turn(3, 0, -12), foreR=turn(-20), thighL=turn(-4, 0, 5), thighR=turn(0, 0, -5), shinL=turn(4)),
    stance=dict(
        pelvis=turn(16, -70), spine=turn(12), chest=turn(14, 8), neck=turn(-8, 28), head=turn(-8, 34, 0),
        clavicleL=turn(0, -8, 2), clavicleR=turn(0, 6, -2),
        armL=turn(-38, -10, -8), foreL=turn(-42), handL=turn(0, 10, 0), armR=turn(-30, 12, 4), foreR=turn(-62), handR=turn(0, -10, 0),
        thighL=turn(-46, 0, 9), shinL=turn(42), footL=turn(-10, 0, -8), thighR=turn(-44, 0, -9), shinR=turn(42), footR=turn(-10, 0, 8),
    ),
    backlift=dict(
        pelvis=turn(12, -72), spine=turn(8), chest=turn(8, -6), neck=turn(-6, 34), head=turn(-4, 36),
        armL=turn(-62, -34, 0), foreL=turn(-72), armR=turn(-28, 30, -36), foreR=turn(-108),
        thighL=turn(-52, 0, 14), shinL=turn(44), footL=turn(0, 0, -10), thighR=turn(-34, 0, -9), shinR=turn(38), footR=turn(-14, 0, 8),
    ),
    guard=dict(
        pelvis=turn(10, -74), spine=turn(6), chest=turn(8, 4), neck=turn(-4, 30), head=turn(-6, 36),
        armL=turn(-50, -22, -10), foreL=turn(-50), armR=turn(-30, 14, 2), foreR=turn(-80),
        thighL=turn(-24, 0, 8), shinL=turn(22), thighR=turn(-20, 0, -8), shinR=turn(22),
    ),
    bowl=dict(
        pelvis=turn(10, 40), spine=turn(6), chest=turn(8, 10), head=turn(-6, -40), clavicleR=turn(0, 0, -30), armR=turn(-60, 0, -145), foreR=turn(-6),
        armL=turn(-30, 0, 30), foreL=turn(-70), thighL=turn(-42, 0, 4), shinL=turn(12), thighR=turn(28, 0, -8), shinR=turn(48), footR=turn(30),
    ),
    run=dict(
        pelvis=turn(8, 6), chest=turn(6, -10), armR=turn(-42, 0, -10), foreR=turn(-95), armL=turn(46, 0, 14), foreL=turn(-80),
        thighL=turn(-62, 0, 3), shinL=turn(78), footL=turn(5), thighR=turn(22, 0, -3), shinR=turn(20), footR=turn(20), toeR=turn(-20),
    ),
    crouch=dict(
        pelvis=turn(42), spine=turn(12), chest=turn(10), neck=turn(-20), head=turn(-24), armL=turn(-62, 0, 16), foreL=turn(-22), armR=turn(-62, 0, -16),
        foreR=turn(-22), thighL=turn(-92, 0, 14), shinL=turn(62), footL=turn(-10, 0, -12), thighR=turn(-92, 0, -14), shinR=turn(62), footR=turn(-10, 0, 12),
    ),
    six=dict(armL=turn(0, 0, 135), armR=turn(0, 0, -135), foreL=turn(-8), foreR=turn(-8), clavicleL=turn(0, 0, 32), clavicleR=turn(0, 0, -32), thighL=turn(0, 0, 5), thighR=turn(0, 0, -5)),
)


def read(path):
    d = open(path, 'rb').read()
    n = struct.unpack('<I', d[12:16])[0]
    g = json.loads(d[20 : 20 + n])
    b = d[28 + n :]
    T = {5126: '<f4', 5121: 'u1', 5123: '<u2'}
    K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

    def get(i):
        a = g['accessors'][i]
        v = g['bufferViews'][a['bufferView']]
        x = np.frombuffer(b, T[a['componentType']], a['count'] * K[a['type']], v['byteOffset']).astype(float)
        if a.get('normalized'):
            x /= {5121: 255, 5123: 65535}[a['componentType']]
        return x.reshape(a['count'], -1) if K[a['type']] > 1 else x.astype(int)

    out = {}
    for node in g['nodes']:
        if 'mesh' in node:
            p = g['meshes'][node['mesh']]['primitives'][0]
            out[node['name']] = {k: get(i) for k, i in p['attributes'].items()} | {'t': get(p['indices']).reshape(-1, 3)}
    J = {}
    for i, node in enumerate(g['nodes'][:21] if 'skins' in g else []):
        J[node['name']] = np.array(node['translation'])
    return out, J


def posed(J, body, pose):
    """Rotation and move of every bone for turns taken from the soldier's stance."""
    par = dict(BONES)
    head, W, at, out = {}, {}, {}, []
    for i, n in enumerate(NAMES):
        q = par[n]
        head[n] = J[n] + (head[q] if q else 0)
        t = pose.get(n, np.eye(3))
        W[n] = W[q] @ t if q else t
        at[n] = at[q] + W[q] @ np.array(body['joints'][i]) if q else np.zeros(3)
        out.append((W[n] @ mat(body['rest'][i]), head[n], at[n]))
    return out, W, at


def skin(m, bones):
    p = np.zeros((len(m['POSITION']), 3))
    for k in range(4):
        j = m['JOINTS_0'][:, k].astype(int)
        for b in np.unique(j):
            R, h, a = bones[b]
            s = j == b
            p[s] += m['WEIGHTS_0'][s, k : k + 1] * ((m['POSITION'][s] - h) @ R.T + a)
    return p


def material(name, img, cut):
    mt = bpy.data.materials.new(name)
    mt.use_nodes = True
    n, l = mt.node_tree.nodes, mt.node_tree.links
    b = n['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.62
    t = n.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(str(img), check_existing=True)
    c = n.new('ShaderNodeVertexColor')
    c.layer_name = 'ao'
    x = n.new('ShaderNodeMix')
    x.data_type = 'RGBA'
    x.blend_type = 'MULTIPLY'
    x.inputs[0].default_value = 1
    l.new(t.outputs['Color'], x.inputs[6])
    l.new(c.outputs['Color'], x.inputs[7])
    l.new(x.outputs[2], b.inputs['Base Color'])
    if cut:
        l.new(t.outputs['Alpha'], b.inputs['Alpha'])
    return mt


def add(name, p, m, mt):
    me = bpy.data.meshes.new(name)
    q = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
    me.from_pydata(q.tolist(), [], m['t'].tolist())
    li = np.zeros(len(me.loops), int)
    me.loops.foreach_get('vertex_index', li)
    me.uv_layers.new().data.foreach_set('uv', m['TEXCOORD_0'][li].ravel().astype(np.float32))
    ao = me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT')
    c = m['COLOR_0'].copy()
    c[:, :3] = 0.25 + 0.75 * c[:, :3]
    c[:, 3] = 1
    ao.data.foreach_set('color', c.ravel().astype(np.float32))
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.materials.append(mt)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    # normals as the file has them: corners split by picture seams stay smooth
    return o


def look(cam, eye, to, lens):
    from mathutils import Vector

    cam.location = eye
    cam.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens


def stage(samples=20, size=(560, 760)):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 2
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.045, 0.07, 0.13, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.5
    sc.world = w
    for x, y, z, e in ((-9, 8, 11, 900), (9, 8, 11, 760), (-8, -9, 10, 700), (9, -7, 10, 600)):
        d = bpy.data.lights.new('l', 'AREA')
        d.energy, d.size = e * 1.25, 2.0
        o = bpy.data.objects.new('l', d)
        sc.collection.objects.link(o)
        look_at(o, (x, y, z), (0, 0, 0.9))
    me = bpy.data.meshes.new('g')
    me.from_pydata([(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new('g', me)
    mt = bpy.data.materials.new('g')
    mt.use_nodes = True
    mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.36, 0.26, 0.15, 1)
    mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.95
    me.materials.append(mt)
    sc.collection.objects.link(g)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    sc.collection.objects.link(c)
    sc.camera = c
    return sc, c


def look_at(o, eye, to):
    from mathutils import Vector

    o.location = eye
    o.rotation_euler = (Vector(to) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()


def person(file, body, pose, only=('solid', 'cutout'), who=None, bat=None, tex=None):
    meshes, J = read(ART / (file + '.glb'))
    B = json.loads((ART / 'bodies.json').read_text())[body]
    bones, W, at = posed(J, B, POSES[pose])
    tex = ART / f'{tex or file}.webp'
    drawn = []
    for n, m in meshes.items():
        if not any(n.endswith(k) for k in only) or (who and not n.startswith(who)):
            continue
        drawn.append((n, skin(m, bones), m))
    low = min(p[:, 1].min() for _, p, _ in drawn)
    for n, p, m in drawn:
        add(n, p - [0, low, 0], m, material(n, tex, n.endswith('cutout')))
    if bat and (ART / 'gear.glb').exists():
        g, _ = read(ART / 'gear.glb')
        s = [k for k in B['grip'] if k == 'L'][0]
        q = {k: W['hand' + k] @ np.array(B['grip'][k]['at']) + at['hand' + k] for k in 'LR'}
        ax = {k: W['hand' + k] @ np.array(B['grip'][k]['axis']) for k in 'LR'}
        up = ax['L'] + ax['R']
        up = up / np.linalg.norm(up)
        face = np.array([0, 0, 1.0])
        x = np.cross(up, face)
        x /= np.linalg.norm(x)
        R = np.stack([x, up, np.cross(x, up)], 1)
        m = g['Bat']
        add('bat', m['POSITION'] @ R.T + (q['L'] + q['R']) / 2 - [0, low, 0], m, material('bat', ART / 'gear.webp', False))
        print('hands apart', np.linalg.norm(q['L'] - q['R']).round(3), 'axes', ax)


VIEWS = dict(
    game=((0.55, 3.1, 2.1), (0.1, 0, 1.0)),
    back=((0.35, 4.3, 1.75), (0, 0, 0.92)), front=((0.2, -4.3, 1.55), (0, 0, 0.92)), quarter=((-3.0, 3.1, 1.75), (0, 0, 0.92)),
    left=((4.3, 0.2, 1.5), (0, 0, 0.92)), fq=((-2.6, -3.4, 1.5), (0, 0, 0.92)),
    headback=((0.5, 1.8, 1.9), (0, 0, 1.45)), headfront=((-0.6, -1.7, 1.65), (0, 0, 1.5)), legs=((0.7, 2.2, 0.9), (0, 0, 0.45)),
    legsfront=((-0.6, -2.2, 0.8), (0, 0, 0.45)), hands=((1.3, -1.2, 1.1), (0.1, 0, 0.85)),
)

if __name__ == '__main__':
    file, body, pose, out = sys.argv[1:5]
    views = (sys.argv[5] if len(sys.argv) > 5 else 'back,quarter,front').split(',')
    who = sys.argv[6] if len(sys.argv) > 6 else None
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc, cam = stage()
    person(file, body, pose, who=who, bat=file == 'batter' and pose in ('stance', 'backlift'))
    from PIL import Image

    ims = []
    for v in views:
        look(cam, *VIEWS[v], 62 if 'head' not in v and 'leg' not in v and v != 'hands' else 60)
        sc.render.filepath = f'/tmp/view_{file}_{v}.png'
        bpy.ops.render.render(write_still=True)
        ims.append(Image.open(sc.render.filepath).convert('RGB'))
    S = Image.new('RGB', (sum(i.width for i in ims), ims[0].height))
    x = 0
    for i in ims:
        S.paste(i, (x, 0))
        x += i.width
    S.save(out, quality=90)
