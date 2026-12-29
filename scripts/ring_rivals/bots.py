"""Boxing robots of our own design, built in code and posed by where their hands and feet should be."""
import math, sys
import bpy, numpy as np
from mathutils import Matrix, Vector as V
from pathlib import Path; sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'website/tools/media'))
import kit
from kit import mat, link, rgb, lathe, tube, box, rod

def frame(o,z,front):
    Z=V(z).normalized(); F=V(front); Y=-(F-Z*F.dot(Z))
    if Y.length<1e-4: Y=V((1,0,0))-Z*Z.x
    Y.normalize(); X=Y.cross(Z)
    m=Matrix((X,Y,Z)).transposed().to_4x4(); m.translation=V(o); return m

def put(M,fn,*a,**k):
    before=set(bpy.data.objects); r=fn(*a,**k)
    e=link(bpy.data.objects.new('part',None)); e.matrix_world=M; e.hide_render=True
    for o in bpy.data.objects:
        if o not in before and o is not e and o.parent is None: o.parent=e
    return r

def loft(secs,m,n=28,sub=2,bevel=0,thick=0,crease=0.0,arc=None):
    """secs: (z, half width, half depth, shift y, roundness) from one end to the other."""
    v=[];f=[]
    arc=arc or (0,360); full=arc[1]-arc[0]>=360; k=n if full else n+1
    for z,hw,hd,cy,e in secs:
        for i in range(k):
            a=math.radians(arc[0]+(arc[1]-arc[0])*i/n); c,s=math.cos(a),math.sin(a)
            v.append((hw*math.copysign(abs(c)**(2/e),c), cy+hd*math.copysign(abs(s)**(2/e),s), z))
    for a in range(len(secs)-1):
        for i in range(n):
            j=(i+1)%k
            f.append((a*k+i,a*k+j,(a+1)*k+j,(a+1)*k+i))
    if full and not thick:
        f+= [tuple(range(k))[::-1], tuple((len(secs)-1)*k+i for i in range(k))]
    me=bpy.data.meshes.new('loft'); me.from_pydata(v,[],f); me.validate(); me.materials.append(m)
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=link(bpy.data.objects.new('loft',me))
    if thick:
        q=o.modifiers.new('t','SOLIDIFY'); q.thickness=thick; q.offset=1
        b=o.modifiers.new('b','BEVEL'); b.width=min(thick*0.35,0.006); b.segments=2; b.limit_method='ANGLE'; b.angle_limit=0.8
    if sub:
        if not thick:
            b=o.modifiers.new('b','BEVEL'); b.width=0.007; b.segments=2; b.limit_method='ANGLE'; b.angle_limit=0.9
        s=o.modifiers.new('s','SUBSURF'); s.levels=1; s.render_levels=sub
    return o

def ball(r,at,m,squash=(1,1,1),seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=at,segments=seg,ring_count=seg//2)
    o=bpy.context.object; o.scale=squash; o.data.materials.append(m)
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o

def disc(r,h,at,axis,m,n=40,rim=0.2):
    o=lathe([(r*(1-rim*0.5),0),(r,h*0.18),(r,h*0.82),(r*(1-rim*0.5),h)],(0,0,0),m,n)
    q=V(axis).to_track_quat('Z','Y'); o.rotation_euler=q.to_euler(); o.location=V(at)-q@V((0,0,h/2)); return o

def ring(r,t,at,axis,m,seg=48):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=seg,minor_segments=12,location=at)
    o=bpy.context.object; o.rotation_euler=V(axis).to_track_quat('Z','Y').to_euler(); o.data.materials.append(m)
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o

PAINT={}
def paint(c,wear=0.5,rough=0.26,metal=0.35):
    """Car paint over steel: worn at the edges, fine scratches, a clear coat."""
    key=(c,wear,rough,metal)
    if key in PAINT: return PAINT[key]
    m,t,b=kit.new('paint '+c); N,L=t.nodes,t.links
    co=N.new('ShaderNodeTexCoord')
    big=N.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value=9; big.inputs['Detail'].default_value=8; big.inputs['Roughness'].default_value=0.7
    L.new(co.outputs['Object'],big.inputs['Vector'])
    bev=N.new('ShaderNodeBevel'); bev.samples=6; bev.inputs['Radius'].default_value=0.007
    g=N.new('ShaderNodeNewGeometry')
    dot=N.new('ShaderNodeVectorMath'); dot.operation='DOT_PRODUCT'
    L.new(bev.outputs[0],dot.inputs[0]); L.new(g.outputs['Normal'],dot.inputs[1])
    e=N.new('ShaderNodeMapRange'); e.inputs['From Min'].default_value=0.995; e.inputs['From Max'].default_value=0.93
    L.new(dot.outputs['Value'],e.inputs['Value'])
    nm=N.new('ShaderNodeMapRange'); nm.inputs['From Min'].default_value=0.47; nm.inputs['From Max'].default_value=0.6
    L.new(big.outputs['Fac'],nm.inputs['Value'])
    mul=N.new('ShaderNodeMath'); mul.operation='MULTIPLY'; L.new(e.outputs[0],mul.inputs[0]); L.new(nm.outputs[0],mul.inputs[1])
    chips=N.new('ShaderNodeMapRange'); chips.inputs['From Min'].default_value=0.71-0.05*wear; chips.inputs['From Max'].default_value=0.725-0.05*wear
    L.new(big.outputs['Fac'],chips.inputs['Value'])
    add=N.new('ShaderNodeMath'); add.operation='MAXIMUM'; L.new(mul.outputs[0],add.inputs[0]); L.new(chips.outputs[0],add.inputs[1])
    k=N.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.use_clamp=True; k.inputs[1].default_value=wear*1.6; L.new(add.outputs[0],k.inputs[0])
    x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L.new(k.outputs[0],x.inputs[0]); x.inputs[6].default_value=rgb(c); x.inputs[7].default_value=rgb('#8f959c')
    L.new(x.outputs[2],b.inputs['Base Color'])
    mm=N.new('ShaderNodeMapRange'); mm.inputs['To Min'].default_value=metal; mm.inputs['To Max'].default_value=1; L.new(k.outputs[0],mm.inputs['Value']); L.new(mm.outputs[0],b.inputs['Metallic'])
    r=N.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value=rough*0.7; r.inputs['To Max'].default_value=rough*1.7; L.new(big.outputs['Fac'],r.inputs['Value']); L.new(r.outputs[0],b.inputs['Roughness'])
    b.inputs['Coat Weight'].default_value=0.7; b.inputs['Coat Roughness'].default_value=0.12
    PAINT[key]=m; return m

STEEL=lambda: paint('#7c838c',0.2,0.3,1.0)
DARK=lambda: mat('#15181d',0.38,0.75)
RUBBER=lambda: mat('#0c0d10',0.7,0.0,bump=0.1,scale=200)
def leather(c): return mat(c,0.34,0.0,coat=0.35,bump=0.16,scale=260)
def light(c,g=9): return mat(c,0.4,glow=g)

def bolt(at,axis,r=0.008): disc(r,0.007,at,axis,STEEL(),6,0.2)

def glove(colour,cuff='#f2f2ee',s=1.0,glow=None,side=1,trim='#f2f2ee'):
    """Along +z from the wrist; the thumb towards x*side, the palm to +y."""
    L=leather(colour)
    if glow:
        L=mat('#ff8a1e',0.35,coat=0.4,bump=0.12,scale=260,glow=glow)
    loft([(-0.075*s,0.050*s,0.050*s,0,2.2),(-0.06*s,0.057*s,0.057*s,0,2.2),(0.0*s,0.052*s,0.050*s,0,2.2),(0.035*s,0.056*s,0.052*s,-0.004*s,2.3),
          (0.08*s,0.076*s,0.066*s,-0.012*s,2.5),(0.14*s,0.090*s,0.080*s,-0.018*s,2.6),(0.19*s,0.089*s,0.084*s,-0.010*s,2.5),(0.235*s,0.074*s,0.070*s,0.004*s,2.3),(0.258*s,0.038*s,0.036*s,0.012*s,2)],L,24,2)
    # curled fingers: a second soft roll on the palm side
    ball(0.062*s,(0,0.045*s,0.165*s),L,(1.2,0.72,1.05))
    # thumb
    ball(0.036*s,(side*0.083*s,0.030*s,0.112*s),L,(0.95,1.0,1.75)).rotation_euler=(0.25,side*0.32,0)
    # cuff
    c=leather(cuff)
    loft([(-0.082*s,0.055*s,0.055*s,0,2.2),(-0.078*s,0.0625*s,0.0625*s,0,2.2),(-0.02*s,0.060*s,0.059*s,0,2.2),(-0.014*s,0.054*s,0.054*s,0,2.2)],c,24,2)
    ring(0.0565*s,0.0045*s,(0,0,0.004*s),(0,0,1),leather(trim))
    # seam across the knuckles
    pts=[(math.cos(a)*0.088*s,-0.018*s-0.0815*s*math.sin(a)*1.02,(0.150+0.030*math.sin(a))*s) for a in np.linspace(0.05,math.pi-0.05,12)]
    tube(pts,0.0022*s,mat('#0d0d0f' if not glow else '#fff2c0',0.6))

def ik(a,t,l1,l2,hint):
    a,t=V(a),V(t); d=t-a; D=min(d.length,(l1+l2)*0.998); u=d.normalized(); t=a+u*D
    x=(l1*l1-l2*l2+D*D)/(2*D); h=math.sqrt(max(0,l1*l1-x*x))
    p=V(hint); p=p-u*p.dot(u); p.normalize()
    return a+u*x+p*h, t

R3=lambda ax,d: Matrix.Rotation(math.radians(d),3,ax)

SPECS=dict(
 tinker=dict(s=0.93,w=0.95,bulk=1.0,legs=1.0,paint='#1c8f86',second='#d98a3a',trim='#e9dfc8',glow='#ffc15a',glove='#e0a63a',head='tinker',num='1',wear=0.95),
 volt=dict(s=1.0,w=0.98,bulk=0.92,legs=0.95,paint='#8fd61a',second='#20242c',trim='#eef2f5',glow='#5cf2ff',glove='#f2f4f0',head='volt',num='2',wear=0.45),
 anvil=dict(s=1.13,w=1.28,bulk=1.42,legs=1.3,paint='#d9541a',second='#3a4049',trim='#d7dade',glow='#ffb03a',glove='#16181d',head='anvil',num='3',wear=0.75),
 crown=dict(s=1.09,w=1.08,bulk=1.1,legs=1.08,paint='#e9ebf1',second='#c79a3a',trim='#6b3df0',glow='#a77bff',glove='#5a2be0',head='crown',num='4',wear=0.2),
)

def torso(q,num=True,core=1.0):
    w,b=q['w'],q['bulk']; P,S,T=paint(q['paint'],q['wear']),paint(q['second'],q['wear']*0.8),paint(q['trim'],q['wear']*0.5)
    G=light(q['glow'],9*core) if core>0 else mat('#1a1d22',0.2,0.2,coat=1)
    d=(0.6+0.4*b)
    # waist bellows
    prof=[]
    for i in range(9):
        z=-0.06+i*0.02; prof+=[(0.098*w,z),(0.112*w,z+0.01)]
    lathe(prof,(0,0,0),RUBBER(),40).scale=(1.15,0.85,1)
    for x in (-1,1): rod((x*0.085*w,-0.075*d,-0.03),(x*0.12*w,-0.085*d,0.16),0.013,STEEL(),16); rod((x*0.09*w,0.07*d,-0.03),(x*0.12*w,0.085*d,0.16),0.013,STEEL(),16)
    # belly plates
    loft([(0.085,0.10*w,0.075*d,-0.01,2.8),(0.10,0.135*w,0.105*d,-0.012,2.8),(0.165,0.158*w,0.122*d,-0.012,2.8),(0.18,0.140*w,0.108*d,-0.012,2.8)],S)
    # chest shell
    loft([(0.190,0.130*w,0.100*d,-0.008,3),(0.200,0.170*w,0.128*d,-0.010,3),(0.29,0.222*w,0.158*d,-0.016,3.2),(0.39,0.245*w,0.168*d,-0.014,3.2),(0.46,0.225*w,0.150*d,0,3),(0.505,0.150*w,0.112*d,0.008,2.6),(0.515,0.11*w,0.09*d,0.01,2.4)],P)
    # breast plates, a little proud, leaving a gap down the middle
    for x in (-1,1):
        loft([(0.265,0.070*w,0.022,0,3.2),(0.275,0.088*w,0.030,0,3.2),(0.36,0.103*w,0.036,0,3.4),(0.435,0.092*w,0.030,0,3.2),(0.447,0.075*w,0.022,0,3)],S if q['head']!='crown' else T,24).location=(x*0.118*w,-0.152*d,0)
        for z in (0.29,0.42): bolt((x*0.185*w,-0.188*d,z),(0,-1,0.0))
    # the core
    y=-0.176*d
    disc(0.060,0.030,(0,y,0.335),(0,-1,0.03),DARK(),48); ring(0.056,0.008,(0,y-0.015,0.335),(0,-1,0.03),STEEL())
    disc(0.043,0.010,(0,y-0.017,0.335),(0,-1,0.03),G,40)
    for i in (-1,0,1): rod((-0.040,y-0.024,0.335+i*0.020),(0.040,y-0.024,0.335+i*0.020),0.0042,DARK(),8)
    # collar, back pack, side vents
    ring(0.088*w,0.022,(0,0.01,0.515),(0,0.05,1),S)
    lathe([(0.052,0),(0.058,0.02),(0.050,0.04),(0.056,0.06),(0.048,0.1)],(0,0.01,0.50),RUBBER(),32)
    loft([(0.21,0.08*w,0.04,0,3),(0.22,0.115*w,0.055,0,3),(0.42,0.125*w,0.06,0,3),(0.44,0.09*w,0.045,0,3)],S,24).location=(0,0.165*d,0)
    for x in (-1,1):
        for i in range(4):
            o=box((0.012,0.085*d,0.010),(x*(0.200+0.012*i)*w,-0.005,0.235+i*0.026),DARK(),0.003)
        disc(0.036,0.05,(x*0.06*w,0.215*d,0.33),(0,1,0),DARK(),32); disc(0.024,0.052,(x*0.06*w,0.216*d,0.33),(0,1,0),light(q['glow'],3*max(core,0.05)),24)

def head(q,on=1.0):
    k=q['head']; P,S,T=paint(q['paint'],q['wear']),paint(q['second'],q['wear']*0.8),paint(q['trim'],q['wear']*0.5)
    E=light(q['glow'],14*on) if on>0.02 else mat('#23272e',0.12,0.3,coat=1)
    D=mat('#07080b',0.12,0.4,coat=1)
    if k=='tinker':
        loft([(0.0,0.07,0.07,0,3),(0.012,0.108,0.10,0,3),(0.09,0.125,0.112,0,3),(0.15,0.118,0.106,0,2.8),(0.195,0.085,0.08,0,2.4),(0.21,0.04,0.04,0,2)],P)
        loft([(0.05,0.088,0.02,0,3),(0.057,0.099,0.027,0,3.2),(0.128,0.099,0.027,0,3.2),(0.135,0.088,0.02,0,3)],D,24).location=(0,-0.095,0)
        for x in (-1,1):
            disc(0.030,0.018,(x*0.047,-0.122,0.094),(0,-1,0),STEEL(),36); disc(0.023,0.020,(x*0.047,-0.123,0.094),(0,-1,0),E,32)
            disc(0.040,0.035,(x*0.132,0,0.09),(1,0,0),S,32); bolt((x*0.153,0,0.09),(x,0,0),0.012)
        for i in range(5): box((0.008,0.02,0.018),((i-2)*0.018,-0.108,0.020),DARK(),0.002)
        rod((0.05,0.02,0.19),(0.06,0.03,0.30),0.004,STEEL(),10); ball(0.012,(0.06,0.03,0.305),light('#ff5a3c',6*max(on,0.1)))
        ring(0.121,0.008,(0,0,0.155),(0,0,1),S).scale=(1.0,0.9,1)
    elif k=='volt':
        loft([(0.0,0.045,0.05,-0.02,2.6),(0.012,0.068,0.078,-0.022,2.6),(0.07,0.088,0.106,-0.008,2.7),(0.13,0.096,0.118,0.004,2.6),(0.185,0.080,0.105,0.012,2.4),(0.215,0.045,0.07,0.02,2.2),(0.222,0.02,0.04,0.024,2)],P)
        loft([(0.095,0.080,0.060,0,2.6),(0.102,0.093,0.070,0,2.6),(0.137,0.097,0.074,0,2.6),(0.145,0.085,0.064,0,2.6)],D,28).location=(0,-0.052,0)
        loft([(0.112,0.090,0.062,0,2.6),(0.115,0.096,0.067,0,2.6),(0.125,0.097,0.068,0,2.6),(0.128,0.09,0.062,0,2.6)],E,28,1).location=(0,-0.0605,0)
        loft([(0.0,0.030,0.02,0,3),(0.008,0.044,0.03,0,3),(0.06,0.054,0.034,0,3),(0.068,0.044,0.026,0,3)],S,20).location=(0,-0.092,0.012)
        for x in (-1,1):
            disc(0.034,0.03,(x*0.100,0.015,0.112),(1,0,0),S,32); ring(0.022,0.003,(x*0.116,0.015,0.112),(1,0,0),E)
            o=loft([(0,0.006,0.035,0,2),(0.06,0.005,0.028,0.02,2),(0.115,0.003,0.010,0.045,2)],S,16); o.location=(x*0.108,0.02,0.14); o.rotation_euler=(0,x*0.12,0)
        o=loft([(0.15,0.009,0.075,0,2),(0.21,0.008,0.07,0.015,2),(0.25,0.004,0.035,0.045,2)],S,20); o.location=(0,0.01,0)
    elif k=='anvil':
        loft([(-0.02,0.09,0.09,0,3.4),(-0.008,0.125,0.115,0,3.4),(0.05,0.138,0.125,-0.005,3.6),(0.10,0.130,0.118,0,3.6),(0.135,0.105,0.095,0.005,3.4),(0.145,0.08,0.07,0.005,3)],S)
        loft([(0.075,0.112,0.03,0,3.6),(0.082,0.126,0.04,0,3.6),(0.118,0.122,0.045,0,3.6),(0.128,0.105,0.035,0,3.6)],P,24).location=(0,-0.098,0)
        for i in (-1,1):
            o=box((0.052,0.02,0.013),(i*0.050,-0.126,0.050),E,0.004); o.rotation_euler=(0,i*0.22,0)
        for i in range(6): box((0.011,0.03,0.040),((i-2.5)*0.026,-0.115,-0.004),DARK(),0.003)
        for x in (-1,1): disc(0.042,0.05,(x*0.140,0.0,0.05),(1,0,0),P,8); bolt((x*0.168,0,0.05),(x,0,0),0.014)
        loft([(0.13,0.026,0.09,0,3),(0.16,0.022,0.08,0.005,3),(0.168,0.014,0.06,0.005,3)],P,20)
    else:
        loft([(0.0,0.05,0.055,-0.015,2.5),(0.012,0.074,0.084,-0.015,2.5),(0.08,0.094,0.108,-0.004,2.5),(0.15,0.098,0.112,0.004,2.4),(0.21,0.080,0.095,0.01,2.3),(0.24,0.045,0.055,0.012,2.1)],P)
        loft([(0.07,0.070,0.05,0,2.4),(0.078,0.084,0.062,0,2.4),(0.15,0.092,0.070,0,2.4),(0.16,0.082,0.06,0,2.4)],D,28).location=(0,-0.050,0)
        for x in (-1,1):
            o=loft([(0,0.022,0.012,0,2.6),(0.003,0.028,0.016,0,2.6),(0.014,0.026,0.016,0,2.6),(0.017,0.02,0.012,0,2.6)],E,20,1); o.location=(x*0.041,-0.108,0.110); o.rotation_euler=(0,-x*0.25,0)
            disc(0.030,0.026,(x*0.101,0.01,0.115),(1,0,0),S,32)
        n=7
        for i in range(n):
            a=math.radians(-90+(i-(n-1)/2)*30); h=0.085 if i==n//2 else 0.06 if i%2==0 else 0.045
            o=loft([(0,0.021,0.006,0,2.4),(h*0.5,0.015,0.006,0,2.4),(h,0.003,0.003,0,2)],S,14); o.location=(0.094*math.cos(a),0.102*math.sin(a)+0.004,0.172); o.rotation_euler=(-0.12,0,a+math.pi/2)
        o=loft([(0.160,0.099,0.112,0.004,2.4),(0.163,0.104,0.117,0.004,2.4),(0.178,0.103,0.116,0.005,2.4),(0.181,0.098,0.111,0.005,2.4)],S,28,1)

def limb_upper(q,l,k=1.0):
    b=q['bulk']*k; P,S=paint(q['paint'],q['wear']),paint(q['second'],q['wear']*0.8)
    rod((0,0,0),(0,0,l),0.026*b**0.5,STEEL(),20)
    loft([(0.055,0.036*b,0.036*b,0,2.4),(0.065,0.050*b,0.050*b,0,2.5),(l*0.62,0.056*b,0.055*b,0,2.5),(l-0.06,0.046*b,0.046*b,0,2.4),(l-0.05,0.036*b,0.036*b,0,2.4)],S)
    rod((0.040*b,0.03*b,l*0.25),(0.034*b,0.03*b,l*0.98),0.008,STEEL(),12)
def limb_lower(q,l,k=1.0,leg=False):
    b=(q['legs'] if leg else q['bulk'])*k; P,S,T=paint(q['paint'],q['wear']),paint(q['second'],q['wear']*0.8),paint(q['trim'],q['wear']*0.5)
    rod((0,0,0),(0,0,l),0.024*b**0.5,STEEL(),20)
    loft([(0.035,0.040*b,0.042*b,0,2.6),(0.047,0.056*b,0.058*b,0,2.7),(l*0.42,0.064*b,0.066*b,0.0,2.7),(l*0.80,0.050*b,0.052*b,0,2.6),(l*0.84,0.040*b,0.042*b,0,2.5)],P)
    loft([(l*0.55,0.0585*b,0.061*b,0,2.7),(l*0.555,0.0635*b,0.066*b,0,2.7),(l*0.62,0.0605*b,0.063*b,0,2.7),(l*0.625,0.055*b,0.057*b,0,2.7)],T,28,1)
    for z in (0.09,): bolt((0,-0.066*b,z),(0,-1,0),0.007)
def joint(r,w,ax,q):
    disc(r,w,(0,0,0),ax,DARK(),40); disc(r*0.72,w*1.18,(0,0,0),ax,paint(q['second'],q['wear']*0.8),36); disc(r*0.30,w*1.28,(0,0,0),ax,STEEL(),6)

def boot(q):
    """At the ankle, z up, toes to -y; the sole at z = -0.09."""
    b=q['legs']; P,S,T=paint(q['paint'],q['wear']),paint(q['second'],q['wear']*0.8),paint(q['trim'],q['wear']*0.5)
    loft([(-0.088,0.058*b,0.135,-0.045,2.8),(-0.074,0.066*b,0.145,-0.047,2.8),(-0.060,0.064*b,0.142,-0.045,2.8)],RUBBER(),28,1)
    loft([(-0.060,0.060*b,0.135,-0.043,2.8),(-0.05,0.062*b,0.136,-0.042,2.8),(-0.015,0.056*b,0.105,-0.018,2.6),(0.03,0.050*b,0.066,0.008,2.4),(0.055,0.046*b,0.056,0.008,2.3),(0.06,0.036*b,0.046,0.008,2.3)],P)
    loft([(-0.062,0.045*b,0.03,0,2.4),(-0.05,0.057*b,0.045,0,2.4),(-0.028,0.052*b,0.040,0,2.4),(-0.018,0.036*b,0.026,0,2.4)],S,24).location=(0,-0.132,0)

GUARD=dict(hip=(0,0,0.86),lean=(12,0,-14),head=(4,10),L=(0.24,-0.36,0.47),R=(-0.20,-0.25,0.43),fL=(0.17,-0.20,-12),fR=(-0.19,0.17,-40))

def robot(kind,at=(0,0,0),turn=0,pose=None,glow=None,on=1.0,change=None,core=None):
    """pose: hands are given from the middle of the hips (x to its left, -y forward, z up)."""
    q={**SPECS[kind],**(change or {})}; p={**GUARD,**(pose or {})}; s=q['s']; w=q['w']
    W=Matrix.Translation(V(at))@Matrix.Rotation(math.radians(turn),4,'Z')@Matrix.Scale(s,4)
    hip=V(p['hip']); f,side,tw=p['lean']
    B=R3('Z',p.get('turn',0))@R3('Y',p.get('roll',0))@R3('X',p.get('pitch',0))
    C=B@R3('Z',tw)@R3('X',f)@R3('Y',side)
    put(W@Matrix.Translation(hip+B@V((0,0,0.06)))@C.to_4x4(),torso,q,core=on if core is None else core)
    # pelvis
    def pel():
        loft([(-0.085,0.05,0.05,0,3),(-0.07,0.085*w,0.075,0,3),(-0.01,0.145*w,0.095,0,3),(0.035,0.150*w,0.098,0,3),(0.045,0.13*w,0.08,0,3)],paint(q['second'],q['wear']*0.8))
        loft([(0.0,0.05,0.02,0,3),(0.006,0.062,0.028,0,3),(0.045,0.062,0.028,0,3),(0.051,0.05,0.02,0,3)],paint(q['trim'],q['wear']*0.5),24).location=(0,-0.092,-0.012)
    put(W@Matrix.Translation(hip)@(B@R3('Z',tw*0.4)).to_4x4(),pel)
    base=hip+B@V((0,0,0.06))
    # head
    H=C@R3('Z',p['head'][1])@R3('X',p['head'][0]-f*0.7)
    neck=base+C@V((0,0.0,0.575 if q['head']!='anvil' else 0.535))
    put(W@Matrix.Translation(neck)@H.to_4x4(),head,q,on)
    out=dict(head=W@(neck+H@V((0,-0.05,0.1))))
    l1,l2=0.30,0.27
    for S_,k in (('L',1),('R',-1)):
        sh=base+C@V((k*0.262*w,0.0,0.415)); t=hip+B@V(p[S_])
        hint=B@V(p.get('e'+S_,(k*0.55,0.25,-1)))
        e,h=ik(sh,t,l1,l2,hint); fr=B@V((0,-1,0))
        b=q['bulk']
        def shoulder():
            ball(0.068*b**0.6,(0,0,0),DARK())
            o=loft([(-0.045,0.090*b**0.8,0.088*b**0.8,0,2.5),(-0.036,0.099*b**0.8,0.097*b**0.8,0,2.5),(0.02,0.096*b**0.8,0.095*b**0.8,0,2.4),(0.065,0.070*b**0.8,0.070*b**0.8,0,2.3),(0.085,0.03*b**0.8,0.03*b**0.8,0,2)],paint(q['paint'],q['wear']))
            loft([(-0.030,0.0985*b**0.8,0.0965*b**0.8,0,2.5),(-0.028,0.103*b**0.8,0.101*b**0.8,0,2.5),(-0.012,0.103*b**0.8,0.101*b**0.8,0,2.5),(-0.010,0.098*b**0.8,0.096*b**0.8,0,2.5)],paint(q['trim'],q['wear']*0.5),28,1)
        up=(sh-e).normalized()*0.55+C@V((k*0.6,0,0.75))
        put(W@frame(sh,up,C@V((0,-1,0))),shoulder)
        put(W@frame(sh,e-sh,fr),limb_upper,q,(e-sh).length)
        ax=(e-sh).cross(h-e); ax=ax.normalized() if ax.length>1e-3 else V((1,0,0))
        put(W@Matrix.Translation(e),joint,0.050*b**0.7,0.085*b**0.7,ax,q)
        put(W@frame(e,h-e,(e-sh)),limb_lower,q,(h-e).length)
        g=glow if glow and p.get('hot')==S_ else None
        wd=B@V(p['w'+S_]) if 'w'+S_ in p else (h-e)
        palm=V(p['palm'+S_]) if 'palm'+S_ in p else V((-k*0.55,0.55,-0.4))
        put(W@frame(h-wd.normalized()*0.0,wd,-(B@palm)),glove,g[0] if g else q['glove'],q['trim'],1.12*b**0.35,g[1] if g else None,side=(-1 if k>0 else 1),trim=q['trim'])
        out['hand'+S_]=W@(h+wd.normalized()*0.15)
        # legs
        fx=p['f'+S_]; an=V((fx[0],fx[1],0.09+(fx[3] if len(fx)>3 else 0))); hp=hip+B@V((k*0.095*w,0,-0.03))
        kn,an2=ik(hp,an,0.41,0.41,V(p.get('k'+S_,(k*0.25,-1,0.1))))
        lb=dict(q,bulk=q['legs']*1.18)
        put(W@frame(hp,kn-hp,(0,-1,0)),limb_upper,lb,(kn-hp).length)
        put(W@Matrix.Translation(hp),ball,0.066,(0,0,0),DARK())
        ax=(kn-hp).cross(an2-kn); ax=ax.normalized() if ax.length>1e-3 else V((1,0,0))
        put(W@Matrix.Translation(kn),joint,0.058*q['legs']**0.6,0.10*q['legs']**0.6,ax,q)
        kf=(kn-(hp+an2)/2); kf=kf if kf.length>0.02 else V((0,-1,0))
        def cap(): loft([(-0.055,0.03,0.018,0,2.6),(-0.045,0.046,0.026,0,2.6),(0.035,0.050,0.028,0,2.6),(0.05,0.034,0.018,0,2.6)],paint(q['trim'],q['wear']*0.5),22).location=(0,-0.058*q['legs']**0.6,0)
        put(W@frame(kn,(hp-an2),kf),cap)
        put(W@frame(kn,an2-kn,kf),limb_lower,q,(an2-kn).length,1.12,True)
        ft=R3('Z',fx[2])
        M=Matrix.Translation(an2)@ft.to_4x4()@(R3('X',fx[4]) if len(fx)>4 else Matrix.Identity(3)).to_4x4()
        put(W@M,boot,q)
    return out
