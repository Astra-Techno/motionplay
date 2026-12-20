"""Build the original jungle ruins and waterfall. Blender 5.3, run from the repository root."""
from pathlib import Path
from math import sin,cos,pi
from random import Random
import bpy,bmesh
from mathutils import Vector,Matrix

bpy.ops.wm.read_factory_settings(use_empty=True)
rand=Random(1412)
stone='65816d'
jade='225849'
shadow='122e2c'
trim='b77d33'
gold='ffd25b'
light='ffed9b'
mesh=bmesh.new()
layer=mesh.verts.layers.float_color.new('Color')
def block(x,y,z,w,d,h,col,cut=.05,angle=0):
    part=bmesh.new()
    bmesh.ops.create_cube(part,size=1)
    bmesh.ops.scale(part,vec=(w,d,h),verts=list(part.verts))
    if cut:
        bmesh.ops.bevel(part,geom=list(part.edges),offset=min(w*.34,d*.34,h*.34,cut),segments=1,affect='EDGES')
    part.normal_update()
    rot=Matrix.Rotation(angle,3,'Y')
    origin=Vector((x,y,z))
    rgb=[(a/255)**.84 for a in bytes.fromhex(col)]
    points={}
    for v in part.verts:
        p=rot@v.co+origin
        target=mesh.verts.new(p)
        ao=(.79+.24*v.co.z/h+.08*sin(p.x*5+p.z*2)+rand.uniform(-.054,.054))
        target[layer]=[min(1,c*ao) for c in rgb]+[1.]
        points[v]=target
    for face in part.faces:
        mesh.faces.new([points[v] for v in face.verts])
    part.free()

for s in (-1,1):
    x=4.54*s
    for j in range(6):
        block(x,0,.46+j*.91,1.36,1.76,.908,stone,.09)
    for z,w,h in [(.2,1.96,.6),(.65,1.73,.32),(1.15,1.6,.28),(4.3,1.68,.23),(4.65,1.88,.42),(5.05,2.1,.38)]:
        block(x,0,z,w,2,h,jade,.06)
        block(x,0,z,w+.045,2.05,.09,trim,.02)
    block(x,-.91,2.74,1.02,.17,2.8,shadow)
    block(x,-1.03,2.74,.8,.12,2.57,jade)
    for q in (-1,1):
        block(x+q*.54,-1.01,2.72,.086,.13,2.7,trim)
    for i in range(3):
        z=1.94+.82*i
        block(x,-1.14,z,.56,.16,.56,trim,angle=pi/4)
        block(x,-1.24,z,.38,.12,.38,gold,angle=pi/4)
        block(x,-1.31,z,.25,.075,.25,'02c3b1',angle=pi/4)
    for i in range(3):
        block(x-s*(i+1)*.44,0,5.55-i*.01,.95,1.13,1.2-.22*i,stone)
    block(s*3.32,0,5.45,1.99,1.34,.54,jade,.13,-s*.64)

block(0,0,5.91,11.45,1.91,.94,stone,.095)
for z in (5.48,6.39):
    block(0,-.06,z,11.74,2,.14,trim)
block(0,0,6.6,12,2.24,.36,jade)
for i in range(-8,9):
    block(i*.66,-1.03,5.93,.428,.16,.428,trim,angle=pi/4)
    block(i*.66,-1.15,5.93,.215,.113,.215,'00ceac',angle=pi/4)
    block(i*.67,0,6.85,.75,2.13,rand.uniform(.2,.52),'78a32e',.12)

# The lintel forms a carved guardian head with inset eyes, whiskers and fangs.
block(0,-1.07,5.97,2.45,.83,1.98,jade,.26)
for s in (-1,1):
    block(s*1.06,-1.06,6.72,.69,.65,.84,trim,.14,s*.35)
    block(s*1.07,-1.39,6.75,.41,.12,.41,shadow,.09)
    block(s*.58,-1.57,6.03,1.08,.37,.66,shadow,.14)
    block(s*.55,-1.81,6.04,.62,.18,.35,gold,.08,-s*.26)
    block(s*.55,-1.92,6.04,.105,.06,.3,shadow,.02)
    block(s*.63,-1.82,6.34,1.33,.37,.21,trim,.05,-s*.26)
    block(s*.49,-1.73,5.54,.88,.81,.61,stone,.18)
    block(s*.53,-1.82,5.08,.23,.37,.57,light,.085,s*.09)
    for i in range(3):
        block(s*(.96+i*.19),-1.41,5.63+i*.24,.51,.28,.15,trim,.026,-s*.36)
block(0,-1.74,5.92,.49,.6,.81,trim,.12)
block(0,-2.05,5.73,.64,.49,.44,shadow,.12)
block(0,-1.59,6.76,.65,.23,.65,gold,.06,pi/4)
block(0,-1.74,6.76,.46,.21,.46,'05edde',.05,pi/4)
def export(name):
    data=bpy.data.meshes.new(name)
    mesh.to_mesh(data)
    mesh.free()
    asset=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(asset)
    mat=bpy.data.materials.new('Patinated stone')
    tree=mat.node_tree
    if not tree:
        mat.use_nodes=True
        tree=mat.node_tree
    node=tree.nodes.new('ShaderNodeVertexColor')
    node.layer_name='Color'
    tree.links.new(node.outputs[0],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    data.materials.append(mat)
    path=Path(f'apps/web/src/games/jungle-guardians/assets/{name}.glb').resolve()
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_animations=False)
    bpy.data.objects.remove(asset, do_unlink=True)

export('jaguar-gate')
mesh=bmesh.new()
layer=mesh.verts.layers.float_color.new('Color')
# The trail sentinel echoes the temple carvings, with amber eyes and a sun crest.
block(0,0,1.31,1.93,1.42,2.32,jade,.19)
for z in (.17,2.45):
    block(0,0,z,2.14,1.61,.38,stone,.09)
    block(0,0,z,2.19,1.67,.08,trim)
for s in (-1,1):
    block(s*.89,-.63,1.36,.26,.36,1.83,trim)
    block(s*.46,-.76,1.59,.83,.3,.47,shadow)
    block(s*.45,-.95,1.54,.54,.12,.2,'ff8300',angle=-s*.27)
    block(s*.44,-1.03,1.55,.34,.05,.13,light,angle=-s*.27)
    block(s*.46,-.94,1.91,.93,.32,.23,stone,angle=-s*.27)
    block(s*.39,-.84,.98,.75,.42,.48,stone,.12)
    block(s*.51,-.95,.66,.18,.23,.46,light)
    block(s*.73,0,2.73,.62,.85,.58,trim,.12,s*.36)
    for i in range(3):
        block(s*(.12+i*.23),-.87,2.44,.15,.11,.15,gold,angle=pi/4)
block(0,-1.04,1.17,.45,.39,.34,shadow,.1)
block(0,-.85,2.53,.56,.27,.56,gold,angle=pi/4)
block(0,-1,2.53,.38,.12,.38,'ff5900',angle=pi/4)
export('sentinel')
mesh=bmesh.new()
layer=mesh.verts.layers.float_color.new('Color')
# Water spills forward over a fractured basalt ledge. Origin is at river level.
block(0,1.1,2.65,6.9,2.2,7.8,'245650',.4)
for s in (-1,1):
    for i in range(3):
        h=rand.uniform(6.5,9.4)
        x=s*(2.16+i*.87)
        y=-.22+i*.42
        block(x,y,h/2-1,1.49,1.65,h,'336865',.21,s*.04)
        block(x,y,h-1,1.62,1.85,.6,'69ab38',.17)
        for j in range(4):
            block(x+rand.uniform(-.6,.6),y-.9,h-1.42,.17,.22,rand.uniform(.52,2.4),'4c942e')
for i in range(-7,8):
    x=i*.214
    y=rand.uniform(-.32,-.14)
    col=rand.choice(['44cfdf','25bed9','5bdde4','93eff4'])
    block(x,y,2.92,.235,.52,7.21,col,.063)
    block(x,y,6.5,.25,.65,.25,'beffff',.08)
    block(x,y-.26,5.9,.073,.08,rand.uniform(.5,1.25),'d2ffff')
    for j in range(2):
        block(x,y-.34-j*.23,rand.uniform(-.17,.19),.61,.55,rand.uniform(.44,.95),'cbffff',.17)
export('cascade')
