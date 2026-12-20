"""Generate the Skybound courier and editable Blender rig.

blender -b --factory-startup --python-exit-code 1 -P scripts/skybound_runner.py
One skinned mesh, one vertex-colour palette. Pose the named bones in runner.ts.
"""
from pathlib import Path
from math import pi, sin, cos, radians
from mathutils import Vector, Euler
import bpy

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / 'art/skybound'
assets = ROOT / 'apps/web/src/games/skybound/art'
for directory in [source, assets]:
    directory.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rig = bpy.data.armatures.new('Courier rig')
arm = bpy.data.objects.new('Rig', rig)
bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')

# All bones share local axes. Initial coordinates are in metres.
def bone(name, parent, x, y, z, size=.095):
    b = rig.edit_bones.new(name)
    b.head = (x,y,z)
    b.tail = (x,y,z+size)
    if parent:
        b.parent = rig.edit_bones[parent]

bone('pelvis',None,0,0,.94)
bone('chest','pelvis',0,0,1.0,.405)
bone('neck','chest',0,0,1.51)
bone('tail','neck',0,.117,1.733)
for side,sign in [('L',1), ('R',-1)]:
    bone('sleeve'+side, 'chest', .227*sign,0,1.41)
    bone('gauntlet'+side, 'sleeve'+side,.227*sign,0,1.127)
    bone('thigh'+side, 'pelvis', .105*sign,0,.94)
    bone('shin'+side, 'thigh'+side, .105*sign,0,.52)
    bone('boot'+side, 'shin'+side,.105*sign,0,.108)
for k in range(6):
    bone('silk'+str(k), 'silk'+str(k-1) if k else 'chest', .057,.136+.127*k,1.465,.045)
bpy.ops.object.mode_set(mode='OBJECT')

verts, faces, colors, weights = [], [], [], []
dusk,ink,pants,denim = '14112a','22192e','223152','38527a'
jade, aqua, mint, surf = '036673','0ab7ac','84f9d4','138b91'
rubine, red, flame = '951738','ec2c32','ff5b25'
leather, sienna, strap = '592739','92402b','b46134'
gold, sun, cream = 'ed8d15','ffd359','fff6c6'
skin, cheek = 'ae4a31','f59958'

def vert(co, color, group, shade=1):
    verts.append(tuple(co))
    colors.append(tuple(min(1,int(color[i:i+2],16)/255 * shade) for i in [0,2,4]) + (1,))
    weights.append({group:1.0} if isinstance(group,str) else group)

def lathe(group, color, center, rows, n=12, rot=(0,0,0), power=1):
    matrix = Euler(tuple(radians(r) for r in rot)).to_matrix()
    def curve(t):
        return (abs(t)**power) * (-1 if t<0 else 1)
    for j,(z,w,d,*rest) in enumerate(rows):
        offset = rest[0] if rest else 0
        start = len(verts)
        for i in range(n):
            a = 2*pi*i/n
            pos = Vector(center) + matrix @ Vector((w*curve(cos(a)),offset+d*curve(sin(a)),z))
            shade = .74+.26*(j/(len(rows)-1))**.55 + .04*cos(a-.3)
            vert(pos,color[j] if isinstance(color,list) else color,
                 group(pos.z) if callable(group) else group,shade)
            if j:
                u,v = start+i,start+(i+1)%n
                faces.append((u-n,v-n,v,u))
        if not j:
            faces.append(tuple(reversed(range(start,start+n))))
    faces.append(tuple(range(start,start+n)))

def band(g,c,x,y,z,w,d,r,rot=(0,0,0),n=12,power=1):
    lathe(g,c,(x,y,z), [(-r,w*.92,d*.92),(-r*.68,w,d),(r*.68,w,d),(r,w*.91,d*.91)],
          n,rot,power)

def oval(g,c,x,y,z,w,d,r,rot=(0,0,0),n=12):
    rows=[]
    for k in range(-3,4):
        a = k*pi/6.25
        rows.append((r*sin(a),w*cos(a),d*cos(a)))
    lathe(g,c,(x,y,z),rows,n,rot)

def blend(a,b,z,rad):
    def weight(h):
        v=min(1,max(0,.5+.5*(h-z)/rad))
        return {a:v,b:1-v}
    return weight

def ribbon(g,c,x,y,z,w,d,r,rot=0):
    band(g,c,x,y,z,w,d,r,(0,rot,0),8,.43)

# Fitted trousers, articulated leggings, twill knee panels and hiking boots.
oval('pelvis',pants,0,0,.946,.194,.13,.123,n=18)
for side,s in [('L',1),('R',-1)]:
    x=s*.105
    thigh, shin, boot = 'thigh'+side,'shin'+side,'boot'+side
    leg = blend(thigh,shin,.52,.044)
    lathe(leg, pants, (x,0,0),[
        (.23,.054,.058),(.34,.075,.079,.015),(.412,.077,.081,.009),
        (.486,.067,.072),(.517,.075,.078),(.558,.084,.089),
        (.67,.086,.107),(.784,.099,.114),(.873,.104,.113),(.956,.088,.099),(.976,.067,.068)
    ],16)
    band(thigh,denim,x,0,.704,.091,.116,.022)
    band(thigh,ink,x,0,.744,.098,.118,.031)
    ribbon(thigh,gold,x+s*.091,0,.749,.012,.034,.029)
    band(shin,leather,x,0,.461,.078,.091,.023)
    oval(shin,ink,x,-.067,.508,.072,.035,.088)
    oval(shin,surf,x,-.083,.508,.059,.028,.071)
    band(shin,cream,x,.01,.385,.081,.091,.048,(0,s*7,0))
    band(shin,strap,x,.01,.399,.085,.096,.012,(0,s*8,0))
    lathe(shin,[ink,leather,sienna,sienna,strap,sienna],(x,0,0),[
        (.087,.061,.07),(.16,.067,.072),(.187,.058,.062),(.243,.063,.067),
        (.319,.081,.088),(.349,.081,.087)],14)
    band(shin,ink,x,.002,.313,.083,.092,.025)
    band(shin,sun,x,.002,.332,.084,.093,.009)
    band(shin,gold,x,.002,.204,.066,.07,.012)
    ribbon(shin,leather,x,.068,.273,.025,.012,.063)
    # Raised toes, a rounded heel and rubber sole.
    lathe(boot, [dusk,dusk,ink,sienna,leather,sienna],(x,0,0), [
        (.008,.076,.151,-.057),(.035,.085,.16,-.057),(.058,.083,.16,-.055),
        (.098,.08,.149,-.049),(.124,.076,.095,-.005),(.167,.06,.071)],16,power=.73)
    band(boot, gold,x,-.057,.047,.085,.162,.011,power=.68,n=16)
    band(boot, dusk,x,-.146,.075,.081,.071,.032,power=.65)
    ribbon(boot,jade,x,.093,.088,.059,.013,.031)
    ribbon(boot,mint,x,.105,.092,.038,.007,.008)
    for j in range(4):
        ribbon(boot,denim,x,.041-.066*j,.009,.058,.018,.009)

# Tailored flight jacket with contrasting shoulder panels and utility belt.
body=blend('chest','pelvis',1.067,.06)
lathe(body,[dusk,jade,jade,surf,aqua,surf,jade],(0,0,0),[
    (.997,.162,.111),(1.045,.171,.119),(1.106,.138,.098),
    (1.245,.151,.112),(1.372,.206,.139),(1.422,.226,.114),(1.49,.089,.075)],24)
band('pelvis',rubine,0,0,1.018,.19,.127,.061,(0,6,0),20)
band('pelvis',leather,0,0,.993,.196,.131,.036,(0,5,0),20)
band('pelvis',strap,0,0,1.013,.199,.131,.009,(0,5,0),20)
for s in [-1,1]:
    ribbon('pelvis',gold,0,.129*s,.987,.052,.013,.04)
    ribbon('pelvis',leather,0,.144*s,.987,.033,.007,.022)
    ribbon('pelvis',sienna,s*.118,.114,.953,.062,.045,.079)
    ribbon('pelvis',strap,s*.118,.137,.985,.065,.049,.033)
    oval('pelvis',sun,s*.118,.183,.971,.012,.006,.012,n=8)
    # Crossed harness over the back.
    ribbon('chest',ink,s*.083,.117,1.276,.032,.016,.197,s*20)
    ribbon('chest',strap,s*.083,.131,1.276,.022,.01,.197,s*20)
    ribbon('chest',cream,s*.073,.142,1.244,.022,.008,.01,s*20)
    ribbon('chest',sienna,s*.088,-.113,1.276,.026,.019,.197,s*22)
band('chest',cheek,0,0,1.509,.081,.074,.07)
# Sun compass enamel badge with a winged, four-pointed star.
for j,c in enumerate([ink,gold,cream,jade,dusk]):
    oval('chest',c,0,.135+j*.012,1.295,.136-j*.009,.021,.136-j*.009,n=20)
for s in [-1,1]:
    for j in range(3):
        ribbon('chest',sun if j==0 else gold,s*(.134-.008*j),.143,1.333-.028*j,
               .012,.011,.052-.009*j,s*62)
for a in [0,90]:
    ribbon('chest',sun,0,.208,1.298,.013,.008,.084,a)
ribbon('chest',cream,0,.223,1.298,.041,.008,.041,45)
ribbon('chest',aqua,0,.234,1.298,.03,.011,.03,45)

# Arms. The left bracer carries the golden rescue signal.
for side,s in [('L',1),('R',-1)]:
    x=s*.227
    armBone,fore='sleeve'+side,'gauntlet'+side
    lathe(blend(armBone,fore,1.127,.048),leather,(x,0,0),[
         (.887,.044,.048),(.997,.062,.066),(1.089,.061,.063),
         (1.126,.054,.059),(1.169,.058,.064),(1.295,.074,.079),(1.423,.081,.08)],12)
    oval(armBone,cream,x,0,1.356,.092,.105,.141)
    band(armBone,gold,x,0,1.272,.091,.09,.02,(0,s*6,0))
    band(armBone,jade,x,0,1.250,.085,.086,.019,(0,s*6,0))
    band(armBone,skin,x,0,1.192,.067,.071,.048)
    band(armBone,red,x,0,1.192,.072,.075,.023,(0,s*9,0))
    band(fore,ink,x,0,1.012,.071,.076,.096)
    band(fore,gold,x,0,1.078,.075,.078,.019)
    band(fore,strap,x,0,1.024,.074,.078,.011,(0,s*17,0))
    if s>0:
        ribbon(fore,sun,x+s*.061,0,1.008,.023,.045,.058)
        oval(fore,aqua,x+s*.08,0,1.014,.017,.039,.033)
    band(fore,aqua,x,0,.932,.065,.069,.02)
    oval(fore,leather,x,0,.863,.067,.071,.075)
    oval(fore,cheek,x-.035*s,-.042,.881,.031,.042,.036)
    for k in range(3):
        oval(fore,skin,x-.031*s,-.04+.037*k,.837,.034,.026,.046,n=8)

# Warm brown skin, wind-swept hair and a turquoise aviator visor.
head='neck'
lathe(head,[skin,cheek,cheek,cheek,'cf6044',leather],(0,0,0),[
    (1.509,.052,.046,-.055),(1.53,.093,.111,-.021),
    (1.584,.134,.143,-.021),(1.678,.144,.146,-.012),
    (1.728,.142,.132),(1.812,.07,.077)],20)
oval(head,cheek,0,-.159,1.602,.026,.022,.025)
oval(head,sienna,0,-.154,1.568,.03,.008,.004)
for s in [-1,1]:
    oval(head,cheek,.144*s,0,1.626,.032,.026,.045)
    oval(head,gold,.152*s,0,1.598,.014,.016,.015)
    for i,c in enumerate([dusk,sun,jade]):
        oval(head,c,s*.066,-.141-.012*i,1.657,.085-i*.011,.029,.066-i*.01,(0,-s*9,s*17),n=14)
    oval(head,aqua,s*.056,-.19,1.675,.042,.006,.019,(0,-s*7,s*18))
    oval(head,cream,s*.046,-.198,1.677,.011,.005,.013)
oval(head,dusk,0,.04,1.727,.166,.163,.151,n=18)
band(head,ink,0,.025,1.668,.167,.165,.023,(5,0,0),20)
band(head,gold,0,.025,1.674,.17,.168,.007,(5,0,0),20)
for s in [-1,1]:
    oval(head,leather,s*.157,-.019,1.681,.022,.057,.052)
    oval(head,sun,s*.169,-.019,1.681,.018,.042,.04)
    oval(head,jade,s*.177,-.019,1.681,.017,.027,.027)
    oval(head,ink,s*.129,.061,1.728,.043,.127,.086,(31,0,6*s))
for k in range(-3,4):
    oval(head,ink if k%2 else '351e2f',k*.042,-.019,1.778-.006*k*k,.06,.148,.09,
         (26,-k*7,k*5))
band(head,gold,0,.176,1.745,.065,.065,.034,(-72,0,0))
for s in [-1,0,1]:
    oval('tail',ink if s else '442238',s*.034,.246,1.774,.051,.127,.058,
         (-21,0,-15*s))
# Soft scarf over the jacket, carried by six joints below the collar.
for k,c in enumerate([rubine,red,flame]):
    band('chest',c,0,.016,1.451+k*.026,.163-k*.006,.144,.036,
         (3,k*6-5,0),20)
oval('chest',red,.063,.143,1.471,.069,.054,.058)
# Double-sided, subdivided tapered tail with two tips and woven gold trim.
def scarfWeight(t):
    i=min(4,int(t))
    a=min(1,t-i)
    return {'silk'+str(i):1-a,'silk'+str(i+1):a}
for side in [-1,1]:
    for direction in [1,-1]:
        for j in range(23):
            start=len(verts)
            t=j/4
            for i in range(5):
                u=i/4
                x=.057+side*(u*(.073-.002*t)+.011*max(0,t-3))
                y=.134+.127*t-(.072*(1-u)*max(0,t-4.5))
                z=1.474+.013*sin(pi*u)+.003*direction
                c=(sun if j in [17,18] else red if i<3 else flame if i==3 else gold)
                vert((x,y,z),c,scarfWeight(t))
                if i and j:
                    k=start+i
                    face=(k-6,k-5,k,k-1)
                    faces.append(face if side*direction==1 else tuple(reversed(face)))

mesh=bpy.data.meshes.new('Sun courier')
mesh.from_pydata(verts,[],faces)
mesh.update()
for p in mesh.polygons:
    p.use_smooth=True
attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
for i,c in enumerate(colors):
    attr.data[i].color_srgb=c
body=bpy.data.objects.new('Courier',mesh)
bpy.context.collection.objects.link(body)
body.parent=arm
groups={b.name:body.vertex_groups.new(name=b.name) for b in rig.bones}
for i,weight in enumerate(weights):
    for name,value in weight.items():
        if value>0:
            groups[name].add([i],value,'REPLACE')
modifier=body.modifiers.new('Courier skin','ARMATURE')
modifier.object=arm

# Keep glTF data minimal; vertex colors drive the shared runtime material.
bpy.ops.export_scene.gltf(filepath=str(assets/'runner.glb'), export_format='GLB',
    export_animations=False, export_skins=True, export_materials='NONE',
    export_vertex_color='ACTIVE', export_all_vertex_colors=False,
    export_unused_images=False, export_texcoords=False, export_normals=True)
mat=bpy.data.materials.new('Painted fabric')
mat.use_nodes=True
tree=mat.node_tree
node=tree.nodes.new('ShaderNodeVertexColor')
node.layer_name='Color'
tree.links.new(node.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
mesh.materials.append(mat)
arm.show_in_front=False
rig.display_type='STICK'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='VERTEX'
        area.spaces.active.region_3d.view_distance=3.7
        area.spaces.active.region_3d.view_location=(0,0,.95)
bpy.ops.wm.save_as_mainfile(filepath=str(source/'runner.blend'))
