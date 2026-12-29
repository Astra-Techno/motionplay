import math, sys, colorsys
import bpy, numpy as np
from mathutils import Matrix, Vector as V
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import kit
from kit import mat, link, box, rod, tube, lathe, area, spot, plane, rgb
from bots import leather, light, STEEL, DARK, glove, frame, put, loft, ring, ball
import os; from pathlib import Path
HERE=str(Path(__file__).resolve().parent)+'/'; F=os.environ.get('RING_CROWD',HERE)+'/'  # where crowd.py wrote crowd0-3.blend
import tempfile; T=tempfile.mkdtemp(prefix='ring-')+'/'
FONT=lambda s: ImageFont.truetype(os.environ.get('RING_FONT','AnekWide.ttf'),s)
NAME='RING RIVALS'

def pic_mat(path,rough=0.6,glow=0,name='pic',coat=0,bump=0):
    m,t,b=kit.new(name); i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(path,check_existing=True)
    t.links.new(i.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat
    if glow: t.links.new(i.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=glow; b.inputs['Base Color'].default_value=(0,0,0,1)
    if bump:
        n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=350; u=t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=0.004
        c=t.nodes.new('ShaderNodeTexCoord'); t.links.new(c.outputs['Object'],n.inputs['Vector']); t.links.new(n.outputs['Fac'],u.inputs['Height']); t.links.new(u.outputs[0],b.inputs['Normal'])
    return m

def uvplane(w,h,m):
    me=bpy.data.meshes.new('p'); me.from_pydata([(-w/2,-h/2,0),(w/2,-h/2,0),(w/2,h/2,0),(-w/2,h/2,0)],[],[(0,1,2,3)])
    me.uv_layers.new().data.foreach_set('uv',[0,0,1,0,1,1,0,1]); me.materials.append(m); return link(bpy.data.objects.new('p',me))

def mark(d,cx,cy,r,fg,bg=None,w=1.0):
    """Our sign: two gloves meeting, drawn as two rounded blocks and a spark."""
    lw=int(r*0.09)
    d.ellipse([cx-r,cy-r,cx+r,cy+r],outline=fg,width=lw)
    for k in (-1,1):
        x0,x1=sorted((cx+k*r*0.10,cx+k*r*0.56)); d.rounded_rectangle([x0,cy-r*0.26,x1,cy+r*0.22],radius=r*0.2,fill=fg)
        x0,x1=sorted((cx+k*r*0.60,cx+k*r*0.76)); d.rounded_rectangle([x0,cy-r*0.18,x1,cy+r*0.18],radius=r*0.04,fill=fg)
    for a in (-50,-90,-130):
        c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); d.line([cx+c*r*0.40,cy+s*r*0.40,cx+c*r*0.68,cy+s*r*0.68],fill=fg,width=lw)

def canvas():
    n=2048; a=Image.new('RGB',(n,n),'#13224f'); d=ImageDraw.Draw(a)
    d.rectangle([0,0,n,n],fill='#16285c'); d.rectangle([110,110,n-110,n-110],outline='#dfe8ff',width=12)
    d.ellipse([n/2-560,n/2-560,n/2+560,n/2+560],fill='#0f1c45',outline='#dfe8ff',width=16)
    f=FONT(150)
    for i,w in enumerate(NAME.split()):
        b=d.textbbox((0,0),w,font=f); d.text((n/2-(b[2]-b[0])/2-b[0],n/2+(120 if i==0 else 270)-b[1]),w,font=f,fill='#ffffff')
    mark(d,n/2,n/2-190,210,'#ffc531')
    r=np.random.default_rng(3); g=np.asarray(a).astype(float); z=np.asarray(Image.fromarray((r.random((64,64))*255).astype('u1')).resize((n,n),Image.BICUBIC)).astype(float)/255
    g*= (0.90+0.16*z)[...,None]; Image.fromarray(np.clip(g,0,255).astype('u1')).save(T+'canvas.png')

def board(path,text,sub=None,w=1600,h=300,bg='#0b1330',fg='#ffc531',big=170):
    a=Image.new('RGB',(w,h),bg); d=ImageDraw.Draw(a); f=FONT(big); b=d.textbbox((0,0),text,font=f)
    y=h/2 if not sub else h*0.42
    d.text((w/2-(b[2]+b[0])/2,y-(b[3]+b[1])/2),text,font=f,fill=fg)
    if sub: f=FONT(big//3); b=d.textbbox((0,0),sub,font=f); d.text((w/2-(b[2]+b[0])/2,h*0.78-(b[3]+b[1])/2),sub,font=f,fill='#ffffff')
    a.save(path); return path

def beam(at,to,r0,r1,colour,power=0.5):
    """A visible shaft of light: a cone that glows softly in the middle and fades along its way."""
    m,t,b=kit.new('beam'); N,L=t.nodes,t.links; N.remove(b)
    tr=N.new('ShaderNodeBsdfTransparent'); e=N.new('ShaderNodeEmission'); ad=N.new('ShaderNodeAddShader')
    lw=N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=0.5
    inv=N.new('ShaderNodeMath'); inv.operation='SUBTRACT'; inv.inputs[0].default_value=1; L.new(lw.outputs['Facing'],inv.inputs[1])
    pw=N.new('ShaderNodeMath'); pw.operation='POWER'; pw.inputs[1].default_value=2.6; L.new(inv.outputs[0],pw.inputs[0])
    c=N.new('ShaderNodeTexCoord'); sp=N.new('ShaderNodeSeparateXYZ'); L.new(c.outputs['Generated'],sp.inputs[0])
    fa=N.new('ShaderNodeMath'); fa.operation='SUBTRACT'; fa.inputs[0].default_value=1; L.new(sp.outputs['Z'],fa.inputs[1])
    f2=N.new('ShaderNodeMath'); f2.operation='POWER'; f2.inputs[1].default_value=1.7; L.new(fa.outputs[0],f2.inputs[0])
    mu=N.new('ShaderNodeMath'); mu.operation='MULTIPLY'; L.new(pw.outputs[0],mu.inputs[0]); L.new(f2.outputs[0],mu.inputs[1])
    m2=N.new('ShaderNodeMath'); m2.operation='MULTIPLY'; m2.inputs[1].default_value=power; L.new(mu.outputs[0],m2.inputs[0])
    e.inputs[0].default_value=rgb(colour); L.new(m2.outputs[0],e.inputs[1]); L.new(tr.outputs[0],ad.inputs[0]); L.new(e.outputs[0],ad.inputs[1]); L.new(ad.outputs[0],N['Material Output'].inputs[0])
    a,q=V(at),V(to); d=q-a; n=48; h=d.length
    v=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for r,z in ((r0,0),(r1,h)) for i in range(n)]
    o=kit.solid('beam',v,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],m,smooth=True)
    o.location=a; o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    o.visible_shadow=o.visible_diffuse=o.visible_glossy=False; return o

def fan(name): return [o for o in bpy.data.objects if o.name.startswith(name)]

def crowd(seed=2,sides=('far','left','right'),rows=9,step=0.62):
    base=[]
    for i in range(4):
        with bpy.data.libraries.load(F+f'crowd{i}.blend') as (a,b): b.meshes=[m for m in a.meshes if m.startswith('crowd')]
        base+=b.meshes
    r=np.random.default_rng(seed)
    def seat(x,y,z,t):
        o=link(bpy.data.objects.new('fan',base[r.integers(len(base))])); o.location=(x+r.normal(0,0.05),y+r.normal(0,0.05),z); s=r.uniform(0.95,1.05); o.scale=(s*r.choice((-1,1)),s,s); o.rotation_euler=(0,0,t+r.normal(0,0.2))
    st=mat('#0d1220',0.8)
    for side in sides:
        for k in range(rows):
            y=5.4+k*0.92; z=-1.0+k*0.40; w=6.5+k*0.9
            for x in np.arange(-w,w,step):
                if r.random()<0.05: continue
                if side=='far': seat(x,y,z,0)
                elif side=='left': seat(-y-0.8,x,z,math.pi/2)
                else: seat(y+0.8,x,z,-math.pi/2)
            if side=='far': box((2*w+2,0.92,0.40),(0,y,z-0.40),st,0.01)
            elif side=='left': box((0.92,2*w+2,0.40),(-y-0.8,0,z-0.40),st,0.01)
            else: box((0.92,2*w+2,0.40),(y+0.8,0,z-0.40),st,0.01)

def ropes(front=True,sag=0.0):
    H=3.0; cols=['#e33b3b','#f4f5f7','#2f7bff']
    corner={(-1,-1):'#2f7bff',(1,1):'#e33b3b',(-1,1):'#f4f5f7',(1,-1):'#f4f5f7'}
    for (x,y),c in corner.items():
        if not front and y<0: continue
        rod((x*(H+0.12),y*(H+0.12),-1.0),(x*(H+0.12),y*(H+0.12),1.42),0.055,mat('#22262e',0.3,0.9),28); ball(0.07,(x*(H+0.12),y*(H+0.12),1.44),mat('#22262e',0.3,0.9))
        o=box((0.30,0.17,1.12),(x*(H-0.02),y*(H-0.02),0.20),leather(c),0.06,turn=-45 if x*y>0 else 45)
    for i,z in enumerate((0.46,0.84,1.22)):
        m=mat(cols[i],0.42,coat=0.2,bump=0.25,scale=160)
        for a,b in (((-H,H),(H,H)),((-H,-H),(-H,H)),((H,-H),(H,H)),((-H,-H),(H,-H))):
            if not front and a[1]<0 and b[1]<0: continue
            mid=((a[0]+b[0])/2,(a[1]+b[1])/2,z-0.02); tube([(*a,z),mid,(*b,z)],0.020,m)
    for x in (-1,1):   # ties between the ropes
        for q in (-1,1):
            rod((x*1.0,H,0.46),(x*1.0,H,1.22),0.008,mat('#f4f5f7',0.6),8); 
        for s in (-1,1): rod((x*H,s*1.0,0.46),(x*H,s*1.0,1.22),0.008,mat('#f4f5f7',0.6),8)

def ringside(title='ROUND 2',sub='RING RIVALS',front=True,seed=2,sides=('far','left','right'),key=1.0,rows=9,cube=True,step=0.62,accent=('#2f6bff','#ff3d6e')):
    canvas()
    o=uvplane(7.2,7.2,pic_mat(T+'canvas.png',0.62,name='canvas',bump=0.35)); 
    box((7.3,7.3,0.06),(0,0,-0.064),mat('#101c44',0.6),0.03)
    board(T+'apron.png','RING RIVALS    •    RING RIVALS',w=3000,h=340,big=190)
    m=pic_mat(T+'apron.png',0.5,2.2,'apron')
    for a in range(4):
        q=uvplane(7.0,0.80,m); q.rotation_euler=(math.pi/2,0,a*math.pi/2); R=Matrix.Rotation(a*math.pi/2,3,'Z'); q.location=R@V((0,-3.66,-0.52))
        kit.strip(R@V((-3.65,-3.67,-0.07)),R@V((3.65,-3.67,-0.07)),'#5aa8ff',16,0.012)
    plane(60,60,(0,0,-1.0),mat('#0a0e18',0.25))
    ropes(front)
    crowd(seed,sides,rows,step)
    # boards round the hall
    board(T+'ribbon.png','PUNCH   DUCK   DODGE   KICK   PUNCH   DUCK   DODGE   KICK',w=5200,h=200,big=100,bg='#081338',fg='#6fb8ff')
    rb=pic_mat(T+'ribbon.png',0.5,0.9,'ribbon')
    q=uvplane(26,1.1,rb); q.rotation_euler=(math.pi/2,0,0); q.location=(0,14.2,4.6)
    q=uvplane(26,1.1,rb); q.rotation_euler=(math.pi/2,0,math.pi/2); q.location=(-15,0,4.6)
    q=uvplane(26,1.1,rb); q.rotation_euler=(math.pi/2,0,-math.pi/2); q.location=(15,0,4.6)
    if cube:
        board(T+'cube.png',title,sub,w=1600,h=800,big=270,bg='#0c1740')
        c=pic_mat(T+'cube.png',0.4,2.4,'cube')
        for a in range(4):
            q=uvplane(4.4,2.2,c); q.rotation_euler=(math.pi/2,0,a*math.pi/2); q.location=V((0,10.4,6.4))+Matrix.Rotation(a*math.pi/2,3,'Z')@V((0,-2.2,0))
        for z in (5.27,7.53): kit.strip((-2.25,8.19,z),(2.25,8.19,z),'#ffc531',14,0.02)
    # the lighting rig
    kit.truss((-4,2.5,5.2),(4,2.5,5.2),0.3); kit.truss((-4,-2.5,5.2),(4,-2.5,5.2),0.3)
    for x in (-3.4,-2.0,-0.7,0.7,2.0,3.4):
        for y in (2.5,-2.5):
            lathe([(0.10,0),(0.13,0.02),(0.13,0.22),(0.09,0.26)],(x,y,4.76),DARK(),24); lathe([(0.105,0),(0.105,0.01)],(x,y,4.745),light('#fff4e0',22),24)
    for i,(x,c) in enumerate(((-7,accent[0]),(-4.2,'#8fb8ff'),(4.2,'#ffc2d0'),(7,accent[1]))):
        beam((x,9.5,8.4),(x*0.35,1.0,-0.6),0.12,1.5,c,1.1)
        lathe([(0.2,0),(0.2,0.05)],(x,9.5,8.4),light(c,30),20)
    for x,c in ((-10.5,accent[0]),(10.5,accent[1])): beam((x,12.5,8.8),(x*0.2,4,0),0.15,2.0,c,0.9)
    # light
    kit.world('hall',0.05,0,seen='#05070f')
    area((0,-1.2,5.0),(0,0.2,0.6),230*key,(3.4,1.6),'#fff3e2',spread=95); area((0,2.4,5.0),(0,0.3,0.8),170*key,(3.4,1.2),'#eef3ff',spread=95)
    area((-4.6,2.6,3.4),(0,0,1.1),300*key,(1.2,2.0),accent[0]); area((4.6,2.6,3.4),(0,0,1.1),300*key,(1.2,2.0),accent[1])
    area((0,12,9.0),(0,8,0),130,(18,2),'#4a68ff',spread=120); area((0,4.6,0.2),(0,9,0.8),30,(12,0.4),'#8fb0ff')
    for x in (-1,1): area((x*13,0,8.5),(x*9.5,0,0),90,(3,14),accent[0] if x<0 else accent[1])

def confetti(n=500,seed=4,box_=((-3,3),(-2.5,3),(0.0,4.0)),colours=('#ffc531','#ff4d6d','#35c8ff','#7be04a','#ffffff','#b67bff')):
    r=np.random.default_rng(seed); ms=[mat(c,0.35,0.0,coat=0.3,glow=0.25) for c in colours]
    base=[]
    for m in ms:
        me=bpy.data.meshes.new('cf'); a,b=0.016,0.026
        me.from_pydata([(-a,-b,0),(a,-b,0.004),(a,0,0.010),(-a,0,0.008),(a,b,0),(-a,b,-0.003)],[],[(0,1,2,3),(3,2,4,5)]); me.materials.append(m); base.append(me)
    for i in range(n):
        o=link(bpy.data.objects.new('cf',base[r.integers(len(base))])); o.location=[r.uniform(*q) for q in box_]; o.rotation_euler=r.uniform(0,6.28,3); s=r.uniform(0.7,1.5); o.scale=(s,s,s)

def sparks(at,n=90,seed=1,speed=0.8,colours=('#ffd36a','#fff3c4','#ff9b3d'),toward=(0,0,0.3)):
    r=np.random.default_rng(seed); at=V(at)
    for i in range(n):
        d=V(r.normal(0,1,3)).normalized()+V(toward); d.normalize(); a=speed*r.uniform(0.12,1.0)**1.3; l=r.uniform(0.03,0.16)*speed
        p=at+d*a+V((0,0,-0.25*a*a)); q=p+d*l+V((0,0,-0.5*a*l))
        rod(p,q,r.uniform(0.0015,0.0042),light(colours[r.integers(len(colours))],r.choice((18,30,45))),6)
