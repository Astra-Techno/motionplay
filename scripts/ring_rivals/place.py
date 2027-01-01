"""Ring Rivals: the hall as pictures. `hall` is everything round the ring as one wide picture, `floor` the
canvas with its light on it, `shine` what polished paint mirrors.
Run: RING_CROWD=folder of crowd.py's files python scripts/ring_rivals/place.py hall"""
import math, sys
from pathlib import Path
import bpy, numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, str(Path(__file__).parent))
import bots, arena
from arena import *
from bots import *

OUT = Path(__file__).resolve().parents[2] / 'apps/web/src/games/ring-rivals/art'
LOOK = 'AgX - High Contrast'
# The wide picture: taken from EYE, degrees to each side, down and up.
EYE = (0.25, -1.2, 1.45); SIDE = 78; LOW = -20; HIGH = 38


def draw(name, w, h, n):
    sc = kit.setup(w, h, n, 0.0, look=LOOK); f = sc.render.image_settings
    p = Path(arena.T) / (name + '.png'); f.file_format, f.color_mode, f.color_depth = 'PNG', 'RGB', '8'
    sc.render.filepath = str(p); bpy.ops.render.render(write_still=True); return Image.open(p).convert('RGB')


def hall(k=1.0):
    arena.ropes = lambda *a, **b: None
    ringside(cube=False, front=False)
    for o in list(bpy.data.objects):
        if o.type in ('MESH', 'CURVE') and o.visible_camera:
            c = [o.matrix_world @ V(p) for p in o.bound_box]
            if max(abs(p.x) for p in c) < 3.9 and max(abs(p.y) for p in c) < 3.9 and max(p.z for p in c) < 0.4: o.visible_camera = False
    c = bpy.data.cameras.new('eye'); o = link(bpy.data.objects.new('eye', c)); o.location = EYE; o.rotation_euler = (math.pi / 2, 0, 0)
    c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; r = math.radians
    c.longitude_min, c.longitude_max, c.latitude_min, c.latitude_max = r(-SIDE), r(SIDE), r(LOW), r(HIGH)
    bpy.context.scene.camera = o
    w = round(3072 * k); im = draw('hall', w, round(w * (HIGH - LOW) / (2 * SIDE)), 40)
    if k == 1:
        im.save(OUT / 'hall.webp', quality=82, method=6); im.resize((1536, round(1536 * im.height / im.width)), Image.LANCZOS).save(OUT / 'hall-small.webp', quality=82, method=6)
    return im


def floor():
    arena.ropes = lambda *a, **b: None; arena.beam = lambda *a, **b: None; arena.crowd = lambda *a, **b: None
    ringside(cube=False)
    c = bpy.data.cameras.new('top'); o = link(bpy.data.objects.new('top', c)); o.location = (0, 0, 3); c.type = 'ORTHO'; c.ortho_scale = 7.3
    bpy.context.scene.camera = o; im = draw('floor', 1536, 1536, 40)
    im.save(OUT / 'floor.webp', quality=84, method=6); im.resize((768, 768), Image.LANCZOS).save(OUT / 'floor-small.webp', quality=84, method=6); return im


def shine():
    ringside(cube=False, front=False, step=0.9)
    ball(0.3, (0.1, 0.5, 1.2), mat('#000000', 0.16, 0.0, coat=1.0), seg=64)
    c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c)); o.location = (0.1, -2.4, 1.2); o.rotation_euler = (math.pi / 2, 0, 0); c.type = 'ORTHO'; c.ortho_scale = 0.6
    bpy.context.scene.camera = o; im = draw('shine', 256, 256, 64)
    a = np.asarray(im).astype(float); y, x = np.mgrid[:256, :256]; q = np.hypot(x - 127.5, y - 127.5) < 124
    # Past the ball's rim the picture goes on with the rim's colour.
    s = 124 / np.maximum(124, np.hypot(x - 127.5, y - 127.5)); a = a[np.clip(np.round(127.5 + (y - 127.5) * s), 0, 255).astype(int), np.clip(np.round(127.5 + (x - 127.5) * s), 0, 255).astype(int)]
    im = Image.fromarray(a.astype('u1')); im.save(OUT / 'shine.webp', quality=88, method=6); return im


if __name__ == '__main__':
    kit.fresh(); im = {'hall': hall, 'floor': floor, 'shine': shine}[sys.argv[1]](*map(float, sys.argv[2:])); print(im.size)
    im.save('/tmp/ring-' + sys.argv[1] + '.png')
