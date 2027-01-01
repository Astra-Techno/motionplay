"""Twelve people of the crowd, posed once and kept as plain meshes."""
import os, sys; from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'website/tools/media'))
import bpy, kit, people
from people import cast, cheer, stand, sit, deg, sides
kit.fresh()
which=int(sys.argv[1]); K=['navy_man','teal_woman','grey_man','cream_woman','shirt_man','wine_woman','suit_man','sport_woman','white_man','boy','girl','suit_old']
def clap():
    p=stand(); p.update(sides(lambda k:dict(arm=deg(-52,0,k*8),fore=deg(-78,k*-34)))); return p
P=[cheer(1),clap(),cheer(-1),stand(3,(10,0)),clap(),cheer(1),stand(-2,(-8,0)),cheer(-1),clap(),cheer(1),cheer(1),clap()]
for i in range(which,12,4):
    p=cast(K[i],drape=False); p.set(P[i])
    for o in p.objects.values():
        for m in o.modifiers:
            if m.type=='SUBSURF': m.show_viewport=m.show_render=False
    dg=bpy.context.evaluated_depsgraph_get(); parts=[]
    for k_,o in list(p.objects.items()):
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); [setattr(v,'co',v.co+v.normal*0.016) for v in me.vertices] if k_=='outfit' else None; q=bpy.data.objects.new('c',me); q.matrix_world=o.matrix_world; bpy.context.scene.collection.objects.link(q); parts.append(q)
        o.hide_render=True
    for o in bpy.data.objects: o.select_set(False)
    for q in parts: q.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.join(); parts[0].name=parts[0].data.name=f'crowd{i:02d}'
    for im in bpy.data.images:
        if im.size[0]>512: im.scale(256,256)
        if not im.packed_file: im.pack()
bpy.data.libraries.write(os.environ.get('RING_CROWD','.')+f'/crowd{which}.blend',{o for o in bpy.data.objects if o.name.startswith('crowd')},compress=True)
print('ok',which)
