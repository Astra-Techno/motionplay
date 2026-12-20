"""Original MotionPlay animal meshes. Run from project root with Blender 5.3 -b -P scripts/jungle_cast.py."""
from pathlib import Path
import bpy
from math import sin, cos, pi

out = Path("apps/web/src/games/jungle-guardians/assets").resolve()
out.mkdir(exist_ok=True)
dark, cream, white = '271933', 'ffdfae', 'fffbee'

def build(name, fur, face):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    verts, faces, colors, groups = [], [], [], {}
    bones = {'body': (0,0,.42), 'head': (0,0,1.2), 'blink':(0,-.6,1.67)}
    def ball(c,x,y,z,a,b,d,bone='head',angle=0,n=12,shape=1):
        def rounded(v):
            return (1 if v>=0 else -1)*abs(v)**shape
        start=len(verts)
        rgb=tuple((v/255)**2.2 for v in bytes.fromhex(c))+(1.,)
        if name=='momo' and n==12:
            n=10
        rows=n//2
        for j in range(rows+1):
            t=pi*j/rows
            for i in range(n):
                u=i*2*pi/n
                X,Z=a*rounded(sin(t)*cos(u)),d*rounded(cos(t))
                verts.append((x+X*cos(angle)-Z*sin(angle),y+b*rounded(sin(t)*sin(u)),z+Z*cos(angle)+X*sin(angle)))
                light=1+.34*cos(t)+.06*cos(u*3)*sin(t) if name=='momo' else 1
                colors.append(tuple(min(1,v*light) for v in rgb[:3])+(1.,))
                if j:
                    k=start+j*n+i
                    l=start+j*n+(i+1)%n
                    faces.append((k-n,k,l,l-n))
        groups.setdefault(bone,[]).extend(range(start,len(verts)))
    elephant=name=='ellie'
    bird=name=='rio'
    ball(fur,0,0,.79,.55,.44,.64,'body',n=20)
    ball(face,0,-.3,.74,.41,.19,.45,'body')
    ball(fur,0,-.03,1.64,.77,.62,.7,n=24)
    for s in [-1,1]:
        arm,leg='arm'+str(s),'leg'+str(s)
        bones[arm]=(s*.46,0,1.13)
        bones[leg]=(s*.26,0,.45)
        limb=dark if name=='bamboo' else fur
        ball('1974bb' if bird else limb,.57*s,0,.85,.19,.22,.43,arm,.28*s)
        if name=='momo':
            ball('da3421',.28*s,-.074,.215,.245,.376,.192,leg,shape=.69)
            ball('492022',.28*s,-.074,.072,.258,.388,.072,leg,shape=.55)
            ball('ffda71',.28*s,.282,.234,.163,.045,.045,leg,n=8)
            ball('ffbc68',s*.695,-.025,.477,.154,.185,.165,arm,n=10)
            ball('654723',s*.34,.18,.845,.12,.21,.355,'body',s*.19,n=10)
        else:
            ball('ffb229' if bird else limb,.28*s,-.05,.3,.235,.33,.31,leg)
            ball(face,.28*s,-.32,.24,.18,.09,.14,leg)
        if elephant:
            ball(fur,s*.76,.03,1.66,.53,.2,.65)
            ball('d98fa6',s*.86,-.09,1.64,.36,.14,.47)
        elif name in ('tara','bamboo','momo'):
            h=1.8 if name=='momo' else 2.14
            ball(limb,.63*s,0,h,.31,.18,.32)
            ball('e39481',.65*s,-.13,h,.19,.09,.2)
        if name=='momo' or bird:
            ball(face,s*.236,-.47,1.7,.39,.18,.45)
        if name=='bamboo':
            ball(dark,s*.31,-.5,1.68,.245,.15,.3,angle=-s*.4)
        if name=='tara':
            for j in range(2):
                ball(dark,s*.59,-.39,1.45+j*.23,.165,.055,.045,angle=s*.3)
        ball(white,s*.276,-.608,1.67,.146,.099,.19,'blink')
        ball(dark,s*.263,-.68,1.67,.109,.075,.153,'blink')
        ball(white,s*.263-.03,-.749,1.735,.036,.023,.044,'blink',n=8)
        ball('ee8e81',s*.46,-.534,1.45,.107,.048,.055)
    if elephant:
        for i in range(8):
            ball(fur,.18*(i/7)**3,-.62-i*.05,1.48-i*.087+.17*(i/7)**5,.17-i*.006,.16,.18)
        ball('634470',.18,-1.106,1.07,.085,.03,.068)
    elif bird:
        ball('ffb51b',0,-.65,1.43,.23,.28,.24)
    else:
        ball(face,0,-.54,1.38,.39,.235,.25)
        ball(dark,0,-.755,1.47,.115,.055,.073)
        for i in range(-3,4):
            ball(dark,i*.043,-.765,1.295+.005*i*i,.032,.02,.018,n=8)
    if name in ('tara','rio','dino','momo'):
        for s in range(-1,2):
            ball({'tara':dark,'rio':'ffbe24','dino':'ef7330','momo':fur}[name],s*.16,-.235,2.21,.063 if name=='tara' else .114,.128,.2-abs(s)*.04,angle=-.28*s)
    if name=='momo':
        # Aviator goggles, headband, scarf and a leather field pack.
        ball('432120',0,0,1.926,.767,.623,.128,n=22)
        ball('cb7328',0,0,1.934,.771,.627,.072,n=22)
        for s in [-1,1]:
            ball('ffbd42',.287*s,-.51,2.023,.294,.153,.237,n=14)
            ball('1d3439',.287*s,-.569,2.024,.247,.147,.196)
            ball('4bc9cc',.287*s,-.6,2.035,.206,.132,.144)
            ball('edffff',.287*s-.05,-.722,2.092,.073,.021,.028,n=8)
            ball('ffca52',.279*s,.574,1.93,.058,.039,.061,n=8)
        ball('ed3411',0,0,1.152,.614,.582,.172,'body',n=16)
        ball('ad1915',0,0,1.078,.589,.539,.103,'body')
        ball('64261b',0,.478,.792,.448,.205,.367,'body',shape=.4)
        ball('bf5224',0,.532,.783,.407,.207,.321,'body',shape=.39)
        ball('ff9831',0,.602,.928,.424,.173,.158,'body',shape=.46)
        for s in [-1,1]:
            ball('793418',s*.252,.729,.76,.044,.043,.241,'body',n=8,shape=.45)
        ball('ffdb58',0,.778,.815,.108,.051,.108,'body',pi/4,n=8,shape=.44)
        ball('02aaa5',0,.817,.815,.068,.032,.068,'body',pi/4,n=8,shape=.45)
        bones['tail']=(0,.29,.432)
        # Continuous curved tube with a lighter tip.
        start=len(verts)
        for j in range(21):
            t=j/20
            a=t*4.42
            r=.107-.042*t
            for k in range(8):
                u=k*pi/4
                verts.append((.73*(1-cos(a))*.58+r*cos(u)*cos(a),.31+.47*sin(a)+t*.78-r*cos(u)*sin(a),.42+.11*sin(2*a)+t**3*.52+r*sin(u)))
                colors.append((.96,.46,.106,1) if j>16 else (.388,.096,.026,1))
                if j:
                    l=start+j*8+k
                    m=start+j*8+(k+1)%8
                    faces.append((l-8,l,m,m-8))
        groups['tail']=list(range(start,len(verts)))
    if name=='dino':
        for i in range(6):
            ball(fur,.13*i,.3+i*.09,.52+i*.03,.31-i*.043,.32-i*.04,.3-i*.04,'body')
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth=True
    col=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    for p,c in zip(col.data,colors):
        p.color=c
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mat=bpy.data.materials.new('satin')
    mat.use_nodes=True
    tree=mat.node_tree
    attr=tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Color'
    tree.links.new(attr.outputs[0],tree.nodes.get('Principled BSDF').inputs['Base Color'])
    mesh.materials.append(mat)
    rig=bpy.data.armatures.new('rig')
    actor=bpy.data.objects.new('skeleton',rig)
    bpy.context.collection.objects.link(actor)
    bpy.context.view_layer.objects.active=actor
    bpy.ops.object.mode_set(mode='EDIT')
    for key,pos in bones.items():
        bone=rig.edit_bones.new(key)
        bone.head=pos
        bone.tail=(pos[0],pos[1],pos[2]+.2)
        if key!='body':
            bone.parent=rig.edit_bones['head' if key=='blink' else 'body']
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.parent=actor
    obj.modifiers.new('skin','ARMATURE').object=actor
    for key,indices in groups.items():
        obj.vertex_groups.new(name=key).add(indices,1,'REPLACE')
    clips=['Idle','Walk','Celebrate','DemoMove']
    if name=='momo':
        clips+=['Leap','Slide','Strike','Kick']
    for clip in clips:
        actor.animation_data_create()
        actor.animation_data.action=bpy.data.actions.new(clip)
        for i in range(9):
            t=i*pi/4
            for key,p in actor.pose.bones.items():
                p.rotation_mode='XYZ'
                p.rotation_euler=(0,0,0)
                p.scale=(1,1,1)
                if key=='head':
                    p.rotation_euler.y=.35*sin(t/2) if clip=='DemoMove' else .09*sin(t)
                    p.rotation_euler.x=.07*sin(t)
                if key=='body':
                    p.scale.y=1+.026*sin(t)
                    if clip=='Walk' and name=='momo':
                        p.rotation_euler.y=.16*sin(t)
                        p.rotation_euler.x=.12
                if key=='tail':
                    p.rotation_euler.y=.39*sin(t)
                    p.rotation_euler.x=.21*cos(t*2)
                if key=='blink' and i==5:
                    p.scale.y=.05
                if key.startswith(('arm','leg')):
                    side=-1 if '-' in key else 1
                    if clip=='Walk':
                        stride=.98 if name=='momo' else .55
                        p.rotation_euler.x=side*sin(t)*(stride if key.startswith('leg') else -stride*.84)
                    if clip=='Celebrate' and key.startswith('arm'):
                        p.rotation_euler.z=side*(1.65+.4*sin(t))
                if clip in ('Leap','Slide','Strike','Kick'):
                    side=-1 if '-' in key else 1
                    if key.startswith('arm'):
                        p.rotation_euler.z=side*dict(Leap=1.2,Slide=.24,Strike=.32,Kick=1.1)[clip]
                        p.rotation_euler.x=dict(Leap=.46*side,Slide=1.05,Strike=-1.64 if side>0 else .8,Kick=.63*side)[clip]
                    elif key.startswith('leg'):
                        p.rotation_euler.x=dict(Leap=-1.24*side,Slide=.22,Strike=.46*side,Kick=-1.87 if side>0 else .14)[clip]
                    elif key=='head':
                        p.rotation_euler.x=-.55 if clip=='Slide' else -.09
                    elif key=='body':
                        p.rotation_euler.y=.48 if clip=='Strike' else .12*side
                for prop in ['scale','rotation_euler']:
                    p.keyframe_insert(data_path=prop,frame=1+i*6)
        actor.animation_data.action=None
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),export_format='GLB',export_animation_mode='ACTIONS',export_def_bones=True,export_force_sampling=True)

for args in [('ellie','7c98dc','becffb'),('momo','a25430','ffcb89'),('tara','ff9226',cream),('rio','e83536',cream),('bamboo',white,white),('dino','52bf78','d8ed87')]:
    build(*args)
