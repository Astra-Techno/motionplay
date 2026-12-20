"""Run with blender -b --factory-startup --python-exit-code 1 -P scripts/hop_props.py."""
import bpy
from math import pi, sin, cos
from mathutils import Vector, Euler
from pathlib import Path

out = Path(__file__).resolve().parents[1] / "art" / "hop-kingdom" / "props"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1200, 580
scene.render.resolution_percentage = 100
scene.render.filepath = str(out / "preview.png")
scene.world = bpy.data.worlds.new("Softbox")
scene.world.color = (.45,.49,.63)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.file_format = 'PNG'

def material(name, color, metal=.0, rough=.32):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color,1)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = mat.diffuse_color
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    return mat

gold = material("Honey gold",(1,.43,.033),.72,.23)
bright = material("Champagne",(1,.745,.205),.63,.21)
bronze = material("Antique brass",(.49,.135,.014),.76,.34)
green = material("Jade enamel",(.011,.405,.125),.32,.23)
mint = material("Emerald glaze",(.022,.68,.28),.34,.2)
dark = material("Recess",(.004,.053,.04),.23)
blue = material("Sapphire",(.012,.18,.41),.43,.19)

def begin(name):
    global group
    group = bpy.data.objects.new(name,None)
    scene.collection.objects.link(group)
    group.empty_display_size = .12

def part(obj,name,mat,bevel=0):
    obj.name = name
    obj.data.materials.append(mat)
    obj.parent = group
    if bevel:
        b = obj.modifiers.new("Rounded edges",'BEVEL')
        b.width,b.segments,b.harden_normals = bevel,3,True
        obj.modifiers.new("Face normals",'WEIGHTED_NORMAL')
    return obj

def box(name,xyz,size,mat,bevel):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return part(o,name,mat,bevel)

def radial(name,profile,mat,n=48):
    verts = [(r*cos(i*2*pi/n),r*sin(i*2*pi/n),z) for r,z in profile for i in range(n)]
    faces = []
    for k in range(len(profile)-1):
        for i in range(n):
            a,b = k*n+i,k*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for f in mesh.polygons:
        f.use_smooth = True
    o = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(o)
    return part(o,name,mat)

def trim(radius,z,tube,mat=bright):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius,minor_radius=tube,
        major_segments=48,minor_segments=8,location=(0,0,z))
    o = part(bpy.context.object,'Filigree',mat)
    bpy.ops.object.shade_smooth()
    return o

def badge(name,pts,xyz,rot,mat,thickness=.06):
    n = len(pts)
    verts = [(x,y,z) for z in (0,thickness) for x,y in pts]
    faces = [tuple(reversed(range(n))),tuple(range(n,2*n))]
    faces.extend((i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    o = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(o)
    o.location,o.rotation_euler = xyz,rot
    return part(o,name,mat,.018)

def finish(location,yaw=0):
    bpy.ops.object.select_all(action='DESELECT')
    for o in [group,*group.children]:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(group.name+'.glb')),export_format='GLB',
        use_selection=True,export_apply=True,export_yup=True)
    group.location,group.rotation_euler.z = location,yaw

begin('star-cube')
box('Shell',(0,0,.81),(1.62,)*3,gold,.14)
star = [(-sin(i*pi/5)*r,cos(i*pi/5)*r) for i,r in enumerate([.49,.244]*5)]
for rot in [(pi/2,0,i*pi/2) for i in range(4)]+[(0,0,0)]:
    def offset(d):
        return Vector((0,0,.81))+Euler(rot).to_matrix()@Vector((0,0,d))
    for label,size,depth,mat in [('Border',1.38,.796,bronze),('Inset',1.25,.815,gold)]:
        plate = box(label,offset(depth),(size,size,.058),mat,.028)
        plate.rotation_euler = rot
    badge('Wishing star',star,offset(.838),rot,bright,.087)
for x in (-.69,.69):
    for y in (-.69,.69):
        for z in (.12,1.5):
            box('Corner guard',(x,y,z),(.314,)*3,bright,.073)
for child in group.children:
    child.location.z += .037
finish((-1.35,0,0),-.32)

begin('crown-coin')
def upright(o):
    o.location.z = .87
    o.rotation_euler.x = pi/2
upright(radial('Fluted rim',[(.001,-.093),(.74,-.093),(.81,-.09),(.87,-.04),
    (.87,.04),(.81,.09),(.74,.093),(.001,.093)],gold,16))
for s in [-1,1]:
    ring=trim(.667,0,.038,bright)
    upright(ring)
    ring.location.y=s*.096
    rot=(pi/2,0,pi if s==1 else 0)
    badge('Crown',[(-.34,-.14),(.34,-.14),(.425,.247),(.193,.08),(0,.395),
        (-.193,.08),(-.425,.247)],(0,s*.093,.87),rot,bright)
    box('Crown band',(0,s*.122,.635),(.68,.068,.09),bright,.018)
finish((.81,-.18,0),.28)

begin('jade-pipe')
radial('Pipe',[(.65,0),(.706,.035),(.71,.11),(.71,1.31),(.81,1.33),(.855,1.38),
    (.855,1.8),(.832,1.855),(.776,1.88),(.615,1.88),(.575,1.84),(.575,1.75)],green)
radial('Bore',[(.575,1.75),(.575,.06),(.001,.06)],dark)
trim(.826,1.846,.025,mint)
trim(.717,1.28,.033,mint)
trim(.704,.12,.025,mint)
finish((-3.65,.2,0))

begin('victory-bell')
radial('Cast brass',[(.886,.24),(.965,.257),(.984,.308),(.984,.362),(.937,.397),
    (.83,.476),(.715,.635),(.654,.826),(.623,1.23),(.581,1.418),(.5,1.57),
    (.37,1.686),(.202,1.73),(.001,1.743)],gold)
radial('Under rim',[(.001,1.38),(.5,1.26),(.595,.658),(.886,.24)],bronze)
for z,r in [(.375,.966),(.57,.766),(.82,.656),(1.25,.618),(1.376,.595),(1.676,.36)]:
    trim(r,z,.03)
for i in range(12):
    a=i*pi/6
    badge('Lozenge',[(0,-.14),(.104,0),(0,.14),(-.104,0)],(.63*sin(a),-.63*cos(a),1.04),
          (pi/2-.075,0,a),blue if i%2==0 else bright,.041)
loop=trim(.196,1.92,.065,gold)
loop.rotation_euler.x=pi/2
bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.211,location=(0,0,.212))
part(bpy.context.object,'Clapper',bright)
bpy.ops.object.shade_smooth()
radial('Stem',[(.057,.25),(.057,1.45)],bronze,12)
finish((3.05,0,0))

bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006))
floor = bpy.context.object
floor.data.materials.append(material('Studio slate',(.043,.071,.13),0,.6))
for xyz,power,size in [((-4,-4,7),900,5),((5,-3,4),610,4),((0,4,6),1200,5)]:
    bpy.ops.object.light_add(type='AREA',location=xyz)
    light=bpy.context.object
    light.rotation_euler=(Vector((0,0,.9))-light.location).to_track_quat('-Z','Y').to_euler()
    light.data.energy,light.data.size=power,size
bpy.ops.object.camera_add(location=(.5,-13,5.7))
cam=scene.camera=bpy.context.object
cam.rotation_euler=(Vector((-.16,0,.93))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=10.3
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.overlay.show_overlays=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Hop-Kingdom.blend'))
bpy.ops.render.render(write_still=True)
