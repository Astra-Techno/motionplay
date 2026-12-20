"""Build Hop Kingdom modular scenery and batch the studio props for Babylon.
Run Blender in background with --python-exit-code 1 -P scripts/hop_world.py.
"""
import bpy
from pathlib import Path
from math import pi, sin, cos
from mathutils import Vector, Euler
from random import Random

root = Path(__file__).resolve().parents[1]
src = root/'art/hop-kingdom'
art = root/'apps/web/src/games/hop-kingdom/art'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = Random(417)
palette = {}
def color(hexcode):
    if hexcode not in palette:
        m = bpy.data.materials.new(hexcode)
        m.diffuse_color = (*[(v/255)**2.2 for v in bytes.fromhex(hexcode)],1)
        palette[hexcode] = m
    return palette[hexcode]

def batch(name,objects):
    # Preserve evaluated bevels and bake the palette into one mesh per instanced asset.
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.parent = None
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    ob.name = name
    m = ob.data
    m.name = name
    attr = m.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    for f in m.polygons:
        mat = m.materials[f.material_index]
        rgba = mat.diffuse_color
        if mat.name not in palette and mat.node_tree:
            bs = mat.node_tree.nodes.get('Principled BSDF')
            if bs:
                rgba = bs.inputs['Base Color'].default_value
        for idx in f.loop_indices:
            x,y,z = m.vertices[m.loops[idx].vertex_index].co
            shade = 1
            if name=='causeway':
                shade = max(.33,1-max(0,abs(x)-2.2)*.4) if z<.09 else (.55 if z<.66 else 1)
            if name=='grove':
                shade = min(1,max(.18,(z+2)*.19))
            attr.data[idx].color = (*[v*shade for v in rgba[:3]],1)
    m.materials.clear()
    models.append(ob)
    return ob

models = []
for file in ('crown-coin','jade-pipe','star-cube','victory-bell'):
    bpy.ops.import_scene.gltf(filepath=str(src/'props'/(file+'.glb')))
    objects = list(bpy.context.selected_objects)
    parts = [o for o in objects if o.type=='MESH']
    for o in parts:
        world = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = world
    for o in objects:
        if o.type=='EMPTY':
            bpy.data.objects.remove(o,do_unlink=True)
    prop = batch(file,parts)
    if file == 'jade-pipe':
        # The side rails present a small cross section at play distance.
        simplify = prop.modifiers.new('Rail detail','DECIMATE')
        simplify.ratio = .23
        bpy.ops.object.modifier_apply(modifier=simplify.name)

parts = []
def add(c,rounding=0,smooth=False):
    o = bpy.context.object
    o.data.materials.append(color(c))
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    if rounding:
        b = o.modifiers.new('Chamfer','BEVEL')
        b.width, b.segments = rounding,1
        b.harden_normals = True
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    parts.append(o)
    return o

def block(c,x,y,z,w,d,h,bevel=.034,rot=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object
    o.scale=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler.z=rot
    return add(c,bevel)
def roundel(c,x,y,z,r,h,r2=None,n=16):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if r2 is None else r2,depth=h,location=(x,y,z))
    return add(c)
def oval(c,x,y,z,w,d,h,n=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n,radius=1,location=(x,y,z))
    bpy.context.object.scale=(w,d,h)
    return add(c,smooth=True)
def finish(name):
    batch(name,parts)
    parts.clear()

stone=['ab947c','c4ae95','c9b49a','d5bfa6','b39f8a','bcaa91']
cap='e4d1aa'
iron='465572'
gold='ffb627'
red='ce2b46'
# Eight metres of staggered paving, inlaid lane seams and crenellated parapets.
block('74685c',0,0,-.4,9.64,8,.64,0)
for col in range(6):
    for i in range(6):
        x=(col-2.5)*1.24
        block(rng.choice(stone[1:]),x,(i-2.5)*8/6,-.111,1.233,1.325,.22,.026)
for s in (-1,1):
    block('876645',s*1.24,0,.002,.135,8,.012,0)
    block('ffcf58',s*1.24,0,.009,.06,8,.012,0)
    block('524658',s*3.85,0,.04,.32,8,.18,.02)
    block(gold,s*3.74,0,.136,.057,8,.025,0)
    block('8f785d',s*4.415,0,.24,.875,8,.68,0)
    for j in range(6):
        y=(j-2.5)*8/6
        block(rng.choice(stone),s*4.415,y,.34,.914,1.329,.64)
        block(cap,s*4.415,y,.72,.995,1.329,.19)
        if j%2==0:
            block(rng.choice(stone),s*4.415,y,1.02,.984,1.32,.44)
        if j%2:
            block('a5a542',s*4.01,y,.795,.22,.57,.073,.019)
finish('causeway')

# Gilded lanterns and split silk pennants, mounted on the bridge merlons.
for z,r,h,c in [(.1,.33,.2,iron),(.24,.26,.09,gold),(1.36,.076,2.2,iron),
                (2.45,.13,.13,gold),(2.59,.28,.12,iron),(2.88,.22,.47,'fff298')]:
    roundel(c,0,0,z,r,h,n=8)
roundel(iron,0,0,3.25,.39,.32,.055,n=8)
oval(gold,0,0,3.45,.08,.08,.12)
for s in (-1,1):
    block(iron,s*.19,.098,2.88,.035,.04,.48,0)
block(gold,.51,0,2.27,1.21,.07,.072)
block(red,.595,0,1.53,.82,.065,1.42,.012)
for s in (-1,1):
    block(gold,.595+s*.37,0,1.53,.035,.079,1.4,0)
    block(gold,.595,s*.044,1.58,.38,.02,.38,0).rotation_euler.y=pi/4
    block(red,.595,s*.063,1.58,.19,.02,.19,0).rotation_euler.y=pi/4
finish('lantern')
# Gate masonry, gilded voussoirs, a suspended bell and red heraldry.
for s in (-1,1):
    for j in range(8):
        block(rng.choice(stone),s*4.13,0,.327+j*.65,1.8,3,.646)
    for z in (.32,4.76):
        block(cap,s*4.13,0,z,2,3.22,.42)
    for j in range(7):
        block(rng.choice(stone[1:]),s*3.16,1.39,.34+j*.658,.47,.44,.65)
    for j in range(6):
        block(rng.choice(stone),s*4.5,0,5.51+j*.586,1.67,2.4,.577)
    block(red,s*4.23,1.654,3.28,1.015,.071,2.78,.014)
    for side in (-1,1):
        block(gold,s*4.23+side*.46,1.698,3.28,.04,.035,2.7,0)
    block(gold,s*4.23,1.711,3.37,.56,.039,.56,.015).rotation_euler.y=pi/4
    block(red,s*4.23,1.734,3.37,.32,.038,.32,.01).rotation_euler.y=pi/4
for i in range(19):
    a=(i+.5)*pi/19
    block(cap if i%3 else stone[1],3.69*cos(a),0,4.6+3.69*sin(a),.635,3.1,1.38).rotation_euler.y=pi/2-a
    block(gold if i==9 else cap,3.18*cos(a),1.466,4.6+3.18*sin(a),.525,.45,.46 if i!=9 else .98).rotation_euler.y=pi/2-a
block('67452b',0,0,6.99,.112,.112,2.67)
block(iron,0,0,8.66,10.2,2.95,.48)
block(cap,0,0,9.016,10.7,3.12,.25)
for i in range(-4,5):
    block(stone[1],i*1.16,0,9.56,.717,2.72,.883)
finish('arch')

# Turret with slit windows, stone corbels, blue shingles and a pennant.
roundel('968475',0,0,1.5,2.37,13,n=24)
for row in range(11):
    z=.366+row*.683
    for i in range(12):
        a=(i+.5*(row%2))*pi/6
        block(rng.choice(stone),2.336*sin(a),2.336*cos(a),z,1.292,.26,.677,0,-a)
for i in range(6):
    a=pi*i/3
    for w,h,r,c in [(1,2.44,2.51,cap),(.62,2.14,2.56,'243353')]:
        block(c,r*sin(a),r*cos(a),5.46,w,.111,h,.043,-a)
    block(gold,2.623*sin(a),2.623*cos(a),5.49,.069,.052,2.08,0,-a)
for z,r in [(1,2.585),(3.85,2.595),(7.61,2.707),(8.08,2.822)]:
    roundel(cap,0,0,z,r,.25,n=24)
for i in range(14):
    a=i*2*pi/14
    block(stone[2],2.493*sin(a),2.493*cos(a),8.68,.733,.618,1,.05,-a)
for i in range(6):
    roundel(['245589','3976a5'][i%2],0,0,8.59+i*.658,2.28-i*.367,.77,1.815-i*.356,n=20)
roundel(gold,0,0,12.917,.069,2.34)
oval(gold,0,0,12.33,.201,.201,.244)
block(red,.657,0,13.56,1.3,.052,.72,0)
block('ed5334',1.522,-.108,13.49,.68,.052,.533,0,-.284)
finish('turret')

oval('78a341',0,0,-5,9,8,6,3)
for j in range(26):
    a=j*2.4
    r=7*(j/26)**.5
    x,y=r*cos(a),r*sin(a)
    z=1-.055*r*r
    h=rng.uniform(3,7.3)
    roundel('74432d',x,y,z+.45,.24,2,.13,n=7)
    oval('376440',x,y,z-.16,1.65,1.5,.52,1)
    if j%3:
        for k,c in enumerate(['15504d','216c58','459052','86b948']):
            roundel(c,x,y,z+h*(.3+.165*k),h*(.29-.04*k),h*.46,.03,n=9)
    else:
        for k in range(7):
            a=k*2.4
            oval(['266348','518c38','8ebd38','bed947'][k//2],x+cos(a),y+sin(a),z+1.3+k*.37,1.45,1.3,1.5,2)
    oval('657075',x*1.21,y*1.21,z-1,1.37,1.38,1.64,1)
finish('grove')
for j in range(9):
    oval('fff8ee',j*.95-4,rng.uniform(-.6,.6),0,1.62,1.4,rng.uniform(.75,2.24))
finish('cloud')
oval('ec2851',0,0,.448,.407,.369,.426,3)
roundel('bc1843',0,0,.199,.09,.339,.364)
for i in range(6):
    a=i*pi/3
    oval('80d84b',.147*cos(a),.147*sin(a),.825,.213,.112,.07).rotation_euler.z=a
    for j in range(2):
        oval('ffe059',(.365-j*.09)*cos(a),(.345-j*.073)*sin(a),.452-j*.19,.042,.042,.062)
roundel('338c30',0,0,.91,.051,.237)
finish('star-berry')
oval('fff0ca',0,0,.275,.176,.176,.282)
roundel('fff0ca',0,0,.49,.132,.199,.08)
oval('fff0ca',0,0,.728,.131,.131,.186)
for z in (.569,.639):
    roundel(gold,0,0,z,.118,.046)
finish('pin')

for side in [-1,1]:
    block('80ff83',side*.28,0,0,.18,.94,.036,.012,side*.72)
finish('arrow')
for i in range(15):
    a=pi*(i+.5)/15
    block('7bf7ff',1.17*cos(a),0,1.29+.88*sin(a),.11,.11,.255,.016).rotation_euler.y=-a
for s in [-1,1]:
    block('42caff',s*1.16,0,.92,.072,.082,.81,.02)
finish('wind-arch')
for s in (-1,1):
    roundel('fff280',0,0,s*.125,.125 if s==1 else .004,.25,.004 if s==1 else .125,n=5)
    roundel('ffcf2a',s*.133,0,0,.098,.317,.004,n=5).rotation_euler.y=s*pi/2
finish('star')

bpy.ops.object.select_all(action='DESELECT')
for o in models:
    o.select_set(True)
    print(o.name,len(o.data.vertices))
bpy.ops.export_scene.gltf(filepath=str(art/'world.glb'),export_format='GLB',use_selection=True,
    export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True)
# Lay out the editable asset library after exporting each object at its local origin.
mat=bpy.data.materials.new('Palette')
mat.use_nodes=True
tree=mat.node_tree
vc=tree.nodes.new('ShaderNodeVertexColor')
vc.layer_name='Color'
tree.links.new(vc.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
for o,p in zip(models,[(-5,5,0),(-2,5,0),(2,5,0),(5,5,0),(0,0,0),(6,2,0),(0,-7,0),(-8,-7,0),(18,-5,0),(10,0,7),(0,5,0),(4,5,0),(-5,8,0),(0,8,0),(5,8,1)],strict=True):
    o.location=p
    o.data.materials.append(mat)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='VERTEX'
        area.spaces.active.region_3d.view_distance=32
        area.spaces.active.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=str(src/'Hop-World.blend'))
