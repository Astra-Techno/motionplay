"""Skybound's backdrop: misty wooded mountains under summer clouds, rendered with Blender's Cycles.
Run: python scripts/skybound/sky.py [width] [samples] (needs `pip install bpy==5.3.1 pillow`)."""
import math
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from fields import fbm, smooth

ART = Path(__file__).resolve().parents[2] / 'apps/web/src/games/skybound/art'
WIDTH = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 96
# The game shows it on a sheet 348 wide and 180 high, 117 ahead of a camera 16 above its middle.
SHEET_W, SHEET_H, AHEAD, RAISED = 348, 180, 117, 16
SUN_AZIMUTH, SUN_HEIGHT = math.radians(50), math.radians(38)  # right of straight ahead

bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = SAMPLES
s.cycles.use_denoising = True
s.cycles.volume_bounces = 3
s.cycles.max_bounces = 5
s.render.resolution_x = WIDTH
s.render.resolution_y = round(WIDTH * SHEET_H / SHEET_W)
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
s.view_settings.exposure = 0.3


def nodes(tree):
    tree.nodes.clear()
    return lambda kind, **k: _set(tree.nodes.new(kind), k)


def _set(n, k):
    for a, b in k.items():
        setattr(n, a, b)
    return n


# --- land: a river valley between two chains, 14 km deep ---------------------------------------
N, DEPTH, HALF = 900, 14000.0, 11000.0
t = np.linspace(0, 1, N)
yy = 250 + DEPTH * t**1.8
xx = np.linspace(-1, 1, N)
X = xx[None, :] * (900 + yy[:, None] * 1.75)
Y = np.repeat(yy[:, None], N, 1)


def noise(seed, slope, low, scale):
    """Samples a repeating field at world places."""
    f = fbm(1024, 1024, seed, slope, low)
    u, v = (X / scale) % 1 * 1024, (Y / scale) % 1 * 1024
    i, j = u.astype(int), v.astype(int)
    a, b = u - i, v - j
    g = lambda p, q: f[q % 1024, p % 1024]
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b


ridge = 1 - np.abs(noise(2, 3.5, 2, 9000)) * 1.1
ridge = np.sign(ridge) * np.abs(ridge) ** 1.2
detail = noise(3, 3.2, 5, 4200)
bend = 260 * np.sin(Y / 1500 + 0.6) + 140 * np.sin(Y / 640)
side = np.abs(X - bend)
wall = smooth(160, 1500, side) * 330 + smooth(900, 5200, side) * 860
Z = -330 + wall * (0.62 + 0.42 * ridge) + smooth(80, 700, side) * (110 * detail + 34 * noise(4, 3.0, 6, 1500))
Z += smooth(7000, 14000, Y) * 420 * (0.5 + 0.5 * ridge)
Z = np.maximum(Z, -326 + 5 * detail)
Z = np.where(side < 95, -345, Z)
mesh = bpy.data.meshes.new('land')
idx = np.arange(N * N).reshape(N, N)
quads = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
mesh.vertices.add(N * N)
mesh.vertices.foreach_set('co', np.stack([X, Y, Z], -1).astype(np.float32).ravel())
mesh.loops.add(quads.size)
mesh.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
mesh.polygons.add(len(quads))
mesh.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
mesh.update()
mesh.shade_smooth()
land = bpy.data.objects.new('land', mesh)
s.collection.objects.link(land)

mat = bpy.data.materials.new('land')
mat.use_nodes = True
tr = mat.node_tree
new = nodes(tr)
link = tr.links.new
geo = new('ShaderNodeNewGeometry')
sep = new('ShaderNodeSeparateXYZ')
link(geo.outputs['Normal'], sep.inputs[0])
steep = new('ShaderNodeMapRange')
steep.inputs[1].default_value, steep.inputs[2].default_value = 0.40, 0.62
link(sep.outputs[2], steep.inputs[0])
trees = new('ShaderNodeTexVoronoi')
trees.inputs['Scale'].default_value = 0.075
link(geo.outputs['Position'], trees.inputs['Vector'])
patch = new('ShaderNodeTexNoise')
patch.inputs['Scale'].default_value = 0.0035
patch.inputs['Detail'].default_value = 8
link(geo.outputs['Position'], patch.inputs['Vector'])
wood = new('ShaderNodeValToRGB')
wood.color_ramp.elements[0].position, wood.color_ramp.elements[1].position = 0.36, 0.66
wood.color_ramp.elements[0].color = (0.030, 0.070, 0.020, 1)
wood.color_ramp.elements[1].color = (0.130, 0.190, 0.050, 1)
link(patch.outputs[0], wood.inputs[0])
rockc = new('ShaderNodeValToRGB')
rockc.color_ramp.elements[0].color = (0.10, 0.085, 0.07, 1)
rockc.color_ramp.elements[1].color = (0.30, 0.27, 0.235, 1)
strata = new('ShaderNodeTexNoise')
strata.inputs['Scale'].default_value = 0.02
strata.inputs['Detail'].default_value = 9
stretch = new('ShaderNodeMapping')
stretch.inputs['Scale'].default_value = (0.5, 0.5, 2.2)
link(geo.outputs['Position'], stretch.inputs[0])
link(stretch.outputs[0], strata.inputs['Vector'])
link(strata.outputs[0], rockc.inputs[0])
ground = new('ShaderNodeMix', data_type='RGBA')
link(steep.outputs[0], ground.inputs[0])
link(rockc.outputs[0], ground.inputs[6])
link(wood.outputs[0], ground.inputs[7])
bump = new('ShaderNodeBump')
bump.inputs['Strength'].default_value = 0.6
bump.inputs['Distance'].default_value = 9
link(trees.outputs['Distance'], bump.inputs['Height'])
bump.invert = True
dif = new('ShaderNodeBsdfDiffuse')
link(ground.outputs[2], dif.inputs[0])
link(bump.outputs[0], dif.inputs['Normal'])
# Air between: the farther, the paler and bluer.
cam_ = new('ShaderNodeCameraData')
far = new('ShaderNodeMath', operation='MULTIPLY')
far.inputs[1].default_value = -1 / 5200
link(cam_.outputs['View Distance'], far.inputs[0])
air = new('ShaderNodeMath', operation='EXPONENT')
link(far.outputs[0], air.inputs[0])
haze = new('ShaderNodeEmission')
haze.inputs[0].default_value = (0.48, 0.66, 0.86, 1)
haze.inputs[1].default_value = 0.86
mix = new('ShaderNodeMixShader')
link(air.outputs[0], mix.inputs[0])
link(haze.outputs[0], mix.inputs[1])
link(dif.outputs[0], mix.inputs[2])
out = new('ShaderNodeOutputMaterial')
link(mix.outputs[0], out.inputs[0])
mesh.materials.append(mat)

# --- river -------------------------------------------------------------------------------------
bpy.ops.mesh.primitive_plane_add(size=60000, location=(0, 0, -338))
riv = bpy.data.materials.new('river')
riv.use_nodes = True
b = riv.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.05, 0.16, 0.17, 1)
b.inputs['Roughness'].default_value = 0.12
bpy.context.object.data.materials.append(riv)


# --- clouds: a slab of heaped noise, and low mist in the valley ----------------------------------
def cloud(name, centre, size, scale, cut, dense, flat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    o = bpy.context.object
    o.name = name
    o.scale = size
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    new = nodes(tree)
    link = tree.links.new
    pos = new('ShaderNodeNewGeometry')
    big = new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = scale
    big.inputs['Detail'].default_value = 9
    big.inputs['Roughness'].default_value = 0.57
    link(pos.outputs['Position'], big.inputs['Vector'])
    uv = new('ShaderNodeTexCoord')
    split = new('ShaderNodeSeparateXYZ')
    link(uv.outputs['Object'], split.inputs[0])
    # Flat below, heaped above: the noise has to be stronger the higher it is.
    up = new('ShaderNodeMath', operation='MULTIPLY_ADD')
    up.inputs[1].default_value, up.inputs[2].default_value = -flat, -cut
    link(split.outputs[2], up.inputs[0])
    add = new('ShaderNodeMath', operation='ADD')
    link(big.outputs[0], add.inputs[0])
    link(up.outputs[0], add.inputs[1])
    amount = new('ShaderNodeMapRange')
    amount.inputs[1].default_value, amount.inputs[2].default_value = 0, 0.05
    amount.inputs[4].default_value = dense
    link(add.outputs[0], amount.inputs[0])
    vol = new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (1, 1, 1, 1)
    vol.inputs['Anisotropy'].default_value = 0.35
    # Light that has bounced many times inside a cloud, which a short render leaves out.
    vol.inputs['Emission Color'].default_value = (0.80, 0.88, 1, 1)
    glow_ = new('ShaderNodeMath', operation='MULTIPLY')
    glow_.inputs[1].default_value = 0.17
    link(amount.outputs[0], glow_.inputs[0])
    link(glow_.outputs[0], vol.inputs['Emission Strength'])
    link(amount.outputs[0], vol.inputs['Density'])
    out = new('ShaderNodeOutputMaterial')
    link(vol.outputs[0], out.inputs['Volume'])
    o.data.materials.append(m)


cloud('heaps', (1500, 11500, 3300), (30000, 13000, 2300), 0.00042, 0.60, 0.0055, 0.14)
cloud('mist', (0, 5200, -60), (9000, 8200, 520), 0.0016, 0.55, 0.0016, 0.35)

# --- light and camera ----------------------------------------------------------------------------
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle = 4.2, math.radians(0.6)
sun.color = (1, 0.93, 0.82)
so = bpy.data.objects.new('sun', sun)
so.rotation_euler = (SUN_HEIGHT - math.pi / 2, 0, 0)
so.rotation_mode = 'QUATERNION'
from mathutils import Vector

to_sun = Vector((math.cos(SUN_HEIGHT) * math.sin(SUN_AZIMUTH), math.cos(SUN_HEIGHT) * math.cos(SUN_AZIMUTH), math.sin(SUN_HEIGHT)))
so.rotation_quaternion = to_sun.to_track_quat('Z', 'Y')
s.collection.objects.link(so)
w = bpy.data.worlds.new('w')
w.use_nodes = True
s.world = w
tree = w.node_tree
new = nodes(tree)
sky = new('ShaderNodeValToRGB')
sky.color_ramp.elements[0].position, sky.color_ramp.elements[1].position = 0.0, 0.62
sky.color_ramp.elements[0].color = (0.56, 0.74, 0.90, 1)
sky.color_ramp.elements[1].color = (0.055, 0.19, 0.50, 1)
e = sky.color_ramp.elements.new(0.16)
e.color = (0.27, 0.49, 0.79, 1)
tc = new('ShaderNodeTexCoord')
sp = new('ShaderNodeSeparateXYZ')
tree.links.new(tc.outputs['Generated'], sp.inputs[0])
tree.links.new(sp.outputs[2], sky.inputs[0])
bg = new('ShaderNodeBackground')
bg.inputs[1].default_value = 0.95
tree.links.new(sky.outputs[0], bg.inputs[0])
wo = new('ShaderNodeOutputWorld')
tree.links.new(bg.outputs[0], wo.inputs[0])
cam = bpy.data.cameras.new('c')
cam.angle_x = 2 * math.atan(SHEET_W / 2 / AHEAD)
cam.shift_y = -RAISED / SHEET_W
cam.clip_end = 60000
c = bpy.data.objects.new('c', cam)
c.location = (0, 0, 40)
c.rotation_euler = (math.pi / 2, 0, 0)
s.collection.objects.link(c)
s.camera = c

with tempfile.TemporaryDirectory() as d:
    s.render.filepath = d + '/sky.png'
    bpy.ops.render.render(write_still=True)
    im = Image.open(d + '/sky.png').convert('RGB')
    out = Path(sys.argv[3]) if len(sys.argv) > 3 else ART / 'sky.webp'
    im.save(out, quality=88, method=6)
    print('sky', im.size, out.stat().st_size // 1024, 'KB')
