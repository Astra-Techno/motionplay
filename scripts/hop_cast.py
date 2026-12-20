"""Build Hop Kingdom's articulated cast from the supplied Stitch turnaround.
Run Blender in background from the repository root with --python scripts/hop_cast.py.
The separate joints let the runtime layer reactions over the run cycle.
"""
import bpy
import os
from math import sin, cos, pi, radians
from mathutils import Vector, Euler

bpy.ops.wm.read_factory_settings(use_empty=True)
teal, blue, yellow, gold = '16aeb6','126271','ffba30','f09012'
hair, dark, skin, palm = '352931','232033','cd7244','ffb77c'
brown, cream, white = '925136','ffdea2','fff7e5'

def start(name, origin=(0,0,0)):
    global label, pivot, verts, faces, colors
    label, pivot, verts, faces, colors = name, Vector(origin), [], [], []

def finish():
    m = bpy.data.meshes.new(label)
    m.from_pydata(verts, [], faces)
    m.update()
    attr = m.color_attributes.new(name='Color', type='BYTE_COLOR', domain='POINT')
    for i,c in enumerate(colors):
        attr.data[i].color_srgb = tuple(int(c[k:k+2],16)/255 for k in (0,2,4))+(1,)
    for p in m.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(label,m)
    bpy.context.collection.objects.link(o)
    o.location = pivot

def lathe(c, pos, rows, n=16, rot=(0,0,0)):
    matrix = Euler(tuple(radians(x) for x in rot)).to_matrix()
    for j,row in enumerate(rows):
        z,rx,ry,*offset = row
        base=len(verts)
        for i in range(n):
            a=2*pi*i/n
            p = Vector((rx*cos(a),ry*sin(a),z))
            if offset:
                p+=Vector((offset[0],offset[1],0))
            verts.append(tuple(matrix@p+Vector(pos)-pivot))
            colors.append(c)
            if j:
                x=base+i
                y=base+(i+1)%n
                faces.append((x-n,y-n,y,x))
        if not j:
            faces.append(tuple(reversed(range(base,base+n))))
    faces.append(tuple(range(base,base+n)))

def ball(c,x,y,z,a,b,d,rot=(0,0,0),n=14):
    lathe(c,(x,y,z),[(d*sin(k*pi/10),a*cos(k*pi/10),b*cos(k*pi/10)) for k in range(-5,6)],n,rot)

def band(c,x,y,z,a,b,h,rot=(0,0,0)):
    lathe(c,(x,y,z),[(-h,.93*a,.93*b),(-h*.7,a,b),(h*.7,a,b),(h,.93*a,.93*b)],18,rot)

start('jacket')
ball(dark,0,0,.89,.27,.18,.16)
lathe(teal,(0,0,0),[(.92,.26,.18),(.99,.29,.19),(1.08,.27,.17),(1.32,.23,.16),(1.46,.29,.19),(1.54,.21,.14),(1.58,.12,.11)],24)
band(yellow,0,0,.97,.289,.19,.044)
ball(yellow,0,-.154,1.11,.19,.043,.102)
ball(skin,0,0,1.59,.117,.119,.156)
for side in (-1,1):
    ball(brown,0,.176*side,1.28,.044,.025,.41,(0,36,0))
    ball(cream,side*.078,-.183,1.405,.009,.009,.103)
ball('653422',-.29,.045,.953,.145,.159,.198)
ball(brown,-.30,.065,.974,.133,.16,.179)
band('b87145',-.30,.072,1.025,.144,.169,.066,(0,9,0))
ball(gold,-.30,.238,1,.032,.019,.031)
ball(gold,0,.108,1.526,.277,.19,.138)
ball(yellow,0,.127,1.494,.25,.168,.142)
ball(yellow,0,0,1.566,.251,.207,.086)
finish()

start('head',(0,0,1.62))
ball(palm,0,-.045,1.887,.335,.313,.342,n=22)
ball(hair,0,.052,2.003,.367,.324,.349,n=22)
for s in (-1,1):
    ball(palm,s*.322,-.019,1.864,.074,.049,.096)
    ball(skin,s*.346,-.049,1.864,.036,.022,.058)
    ball(white,s*.134,-.323,1.89,.078,.043,.097)
    ball('583528',s*.134,-.361,1.89,.05,.022,.067)
    ball(dark,s*.134,-.378,1.89,.036,.012,.052)
    ball(white,s*.125,-.389,1.92,.014,.009,.016)
    ball(hair,s*.14,-.317,2.01,.093,.021,.024,(0,s*8,0))
    for j in range(4):
        ball(hair,s*(.18+j*.041),.14-j*.044,1.91,.074,.103,.165,(12,s*18,0))
ball(palm,0,-.356,1.823,.037,.025,.029)
for j in range(-5,6):
    ball('923f31',j*.017,-.324+.0006*j*j,1.73+.00087*j*j,.015,.01,.009)
lathe(blue,(0,.035,2.02),[(0,.366,.335),(.13,.36,.327),(.225,.31,.29),(.309,.236,.2),(.357,.12,.11),(.366,.01,.01)],26)
band(yellow,0,.037,2.046,.379,.348,.041)
ball(gold,0,.353,2.007,.359,.29,.037,(-12,0,0),22)
ball('241d25',0,.372,2.105,.135,.019,.09)
band(teal,0,.377,2.082,.144,.021,.023)
ball(yellow,0,.036,2.39,.047,.047,.028)
for j in range(-3,4):
    s=1 if j>0 else -1
    lathe('403239' if j%2 else hair,(j*.095,-.27+.009*j*j,2.08),[(-.145,.008,.008,.072*s,-.03),(.01,.104,.091),(.16,.094,.08,-.035*s,0),(.29-.012*j*j,.002,.002,-.17*s,.028)],12)
for s in (-1,1):
    ball(hair,s*.334,-.12,2.114,.07,.178,.07,(24,0,0))
finish()

for s,suffix in [(-1,'L'),(1,'R')]:
    x=s*.278
    start('arm'+suffix,(x,0,1.425))
    ball(teal,x,0,1.286,.099,.099,.228,(0,-s*10,0))
    finish()
    x=s*.308
    start('fore'+suffix,(x,0,1.13))
    ball(teal,x,-.027,1.027,.104,.106,.188,(-11,0,0))
    band(yellow,x,-.058,.898,.102,.102,.037,(-11,0,0))
    ball(palm,x,-.079,.80,.084,.078,.115)
    ball(palm,x-s*.054,-.136,.834,.046,.046,.069)
    finish()
    x=s*.139
    start('thigh'+suffix,(x,0,.898))
    ball('343044',x,0,.72,.128,.135,.269)
    ball('585060',x+s*.112,0,.704,.015,.035,.139)
    finish()
    start('shin'+suffix,(x,0,.527))
    ball(dark,x,.007,.405,.108,.107,.215)
    band('363043',x,.01,.252,.11,.111,.043)
    band(yellow,x,0,.189,.089,.09,.037)
    ball(white,x,-.062,.059,.125,.205,.058)
    ball(blue,x,-.056,.11,.122,.19,.086)
    band(teal,x,0,.144,.111,.119,.042)
    ball(yellow,x,.11,.117,.096,.02,.034)
    for k in range(3):
        ball(cream,x,-.098-.035*k,.188-.008*k,.08,.014,.012)
    finish()

# The enemies face the camera.
def eyes(dx,y,z,r):
    for s in [-1,1]:
        ball('211a29',s*dx,y,z,r,.65*r,r)
        ball(white,s*dx-.03,y+.61*r,z+.04,r*.32,.02,r*.32)
start('beetle')
ball('8d1628',0,0,.5,.71,.617,.51)
ball('e43939',0,-.065,.574,.696,.58,.517)
ball('99212d',0,.38,.49,.558,.39,.462)
ball(cream,0,.47,.46,.498,.36,.39)
eyes(.22,.792,.49,.125)
for s in [-1,1]:
    ball(brown,s*.255,.48,.975,.026,.026,.229,(15,s*31,0))
    ball('bc262e',s*.385,.422,1.16,.065,.067,.064)
    for j in [-1,0,1]:
        ball(gold,s*.48,.31*j,.144,.132,.125,.146)
        ball('ffe060',s*.66,.226*j,.46,.055,.055,.055)
finish()
start('owl')
ball('6686b1',0,0,0,.514,.439,.627)
ball(cream,0,.27,-.103,.425,.255,.467)
for s in [-1,1]:
    ball(white,s*.23,.295,.16,.286,.205,.301)
    ball(gold,s*.22,.48,.17,.194,.079,.199)
    ball('5076ac',s*.299,.391,.4,.259,.108,.077,(0,-s*27,0))
    ball(yellow,s*.17,.117,-.553,.097,.12,.071)
eyes(.22,.535,.17,.146)
ball(gold,0,.531,-.05,.083,.096,.125)
finish()
for s,name in [(-1,'L'),(1,'R')]:
    start('wing'+name,(s*.416,0,0))
    for j in range(5):
        ball('557eac',s*(.72-.046*j),0,.195-.101*j,.44-.041*j,.093,.103,(0,-s*(35-9*j),0))
        ball(cream,s*(.629-.04*j),.064,.144-.093*j,.314-.036*j,.082,.071,(0,-s*(35-9*j),0))
    finish()
start('acorn')
lathe('749028',(0,0,0),[(.05,.025,.025),(.185,.255,.255),(.455,.411,.411),(.728,.416,.416),(.86,.264,.264)],20)
ball('965731',0,0,.821,.461,.46,.213)
band(brown,0,0,.73,.471,.47,.057)
ball('79452a',.049,0,1.093,.056,.056,.146,(0,26,0))
for k in range(14):
    a=2*pi*k/14
    ball('b07643',.393*cos(a),.393*sin(a),.865,.072,.071,.084)
finish()
bpy.ops.export_scene.gltf(filepath=os.path.abspath('apps/web/src/games/hop-kingdom/art/cast.glb'),export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_yup=True)

# Editable preview: the engine performs this same parenting after loading.
objects = bpy.data.objects
for side in ('L','R'):
    for child, parent in [('shin','thigh'),('fore','arm')]:
        o = objects[child+side]
        o.parent = objects[parent+side]
        o.location -= o.parent.location
    objects['wing'+side].parent = objects['owl']
objects['beetle'].location.x = -2
objects['owl'].location = (2,0,1.72)
objects['acorn'].location.x = 2
for name in ('beetle','owl','acorn'):
    objects[name].rotation_euler.z = pi
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='VERTEX'
        area.spaces.active.region_3d.view_distance=5
        area.spaces.active.region_3d.view_location=(0,0,1.2)
        area.spaces.active.region_3d.view_rotation=Euler((pi/2,0,0)).to_quaternion()
        area.spaces.active.overlay.show_overlays=False
bpy.context.preferences.filepaths.save_version=0
os.makedirs('art/hop-kingdom',exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/hop-kingdom/Hop-Cast.blend'))
