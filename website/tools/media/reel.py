"""The first screen's film: five rooms, in each somebody plays while the real game runs on the screen.

    python reel.py try   SCENE OUT k [k ...]    small pictures of the moments k, to look at
    python reel.py room  SCENE OUT              the room without the player, at full size
    python reel.py play  SCENE OUT [a b]        the player, picture by picture
    python reel.py join  SCENE OUT              room, player and game film together
    python reel.py still SCENE OUT k            one moment at the highest quality
    python reel.py cover GAME  OUT              1600x1000, close behind the player: the experience gallery
Scenes: cricket sport school dance centre. Every picture is 1920x1500: the wide film is its upper 1080
rows, the tall one for phones is cut from the right. No such place exists; the people are invented."""

import json
import math
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
MODE, NAME, OUT = sys.argv[1], sys.argv[2], Path(sys.argv[3])
MORE, sys_name = sys.argv[4:], sys.argv[2]
sys.argv = [sys.argv[0], str(OUT)]
import hero  # noqa: E402,F401
import kit  # noqa: E402
import scenes  # noqa: E402
from configs import bat_in_hands, bat_object, eye  # noqa: E402
from hero import developed, enlarged, part, raw  # noqa: E402
from kit import *  # noqa: E402,F403
from moves import centre_move, cricket_move, dance_move, school_move, sport_move  # noqa: E402
from people import cast, stand  # noqa: E402

FILMS = Path(os.environ.get('FILMS', '/tmp/mp-film'))
W, H, FPS = 1920, 1500, 30
COUNT, LEAD = 84, 14
PART = 0.75
settle, shoot = scenes.settle_all, kit.shot


# ---- the five rooms --------------------------------------------------------------------------------
def dance_room():
    """A studio for dance: wood on the floor, a dark wall with one big screen."""
    x0, x1, y0, h = -8.5, 5.4, -12, 3.6
    room = scenes.room
    room(x0, x1, y0, h, wood('#9c754b', '#7a5836', 0.26, (2.0, 0.17), 90), '#252d3a', None, back='#1c2432', left=False)
    box((14, 12.5, 0.1), (-1.5, -6, h), mat('#10141b', 0.9), 0)
    scenes.slat_wall(2.75, 5.3, 0, h, 0.0, 0.07)
    scenes.slat_wall(-8.4, -2.75, 0, h, 0.0, 0.07)
    scenes.led_wall(scenes.GAMES / 'studio.jpg', 5.0, 2.8125, (0, -0.10, 0.34), cell=0.625, glow=1.7)
    eye((0, -0.18, 3.17))
    strip((-8.4, -0.09, 0.05), (-2.8, -0.09, 0.05), '#38bdf8', 5, 0.01)
    strip((2.8, -0.09, 0.05), (5.3, -0.09, 0.05), '#38bdf8', 5, 0.01)
    mark(2.6, 1.6, (0.2, -2.9, 0.008), glow=3.4, line=0.018)
    for x in (-6.2, -2.6, 1.0, 4.4):
        box((0.06, 8, 0.03), (x, -5.4, h - 0.05), mat('#f6f9ff', glow=4), 0.003)
        area((x, -5.4, h - 0.1), (x, -5.4, 0), 60, (0.12, 8), '#eef4ff')
    made(plant, 1.8, '#39424f', 'tree', 31, 84, at=(4.6, -0.9, 0))
    made(plant, 1.5, '#39424f', 'palm', 12, 46, at=(-4.4, -0.9, 0))
    world('studio', 0.10, 20)
    out = [
        (cast('teal_woman', top='#2b6f86', legs='#1d2533', hair='ponytail01'), stand(0), dict(at=(0.2, -2.9, 0), turn=180)),
        (cast('grey_man', drape=False), stand(3, (-10, 0), True), dict(at=(3.1, -3.4, 0), turn=196)),
        (cast('cream_woman', hair='bob01'), stand(-3, (8, 0)), dict(at=(3.75, -3.9, 0), turn=204)),
    ]
    scenes.settle_all(out)
    scenes.camera((-2.9, -9.4, 1.6), (0, 0, 1.6), 31)
    scenes.shot(None, exposure=0.1)


def hide(test):
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.hide_render:
            q = [o.matrix_world @ V(v) for v in o.bound_box]
            a, b = V([min(v[i] for v in q) for i in range(3)]), V([max(v[i] for v in q) for i in range(3)])
            if test(o, a, b):
                o.hide_render = o.hide_viewport = True


def lamps(to, front, a, behind, b):
    """A soft lamp in front of the player and a cool one behind; neither is mirrored in the floor."""
    for o in (area(front, to, a, (1.4, 1.4), '#ffeedd', spread=60), area(behind, to, b, (0.5, 1.6), '#9cc8ff', spread=70)):
        o.visible_glossy = False


def mall_extra():
    # no ropes between us and the player; the shops at the far left are half dark
    hide(lambda o, a, b: a.y > -5.2 and b.y < -4.0 and b.z < 1.3 and b.x - a.x < 3.2 and not o.name.startswith('person'))
    hide(lambda o, a, b: a.z < 0.95 and b.z < 1.05 and -4.8 < a.y and b.y < -1.4 and 3.3 < abs((a.x + b.x) / 2) < 3.9 and a.z >= -0.01)
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and abs(o.matrix_world.translation.x) > 5.2 and o.data.energy < 900:
            o.data.energy *= 0.3
    plane(30, 30, (0, -6, 0.003), stone('#39414e', 0.06, 0.16, (1.2, 1.2), '#232933', 1.0, 0.6))
    eye((0, -0.10, 4.05))
    for o in bpy.data.objects:
        if o.type == 'CURVE' and 0.4 < o.matrix_world.translation.z + max(v[2] for v in o.bound_box) < 1.1:
            o.hide_render = o.hide_viewport = True
    lamps((0.75, -2.7, 1.1), (-3.6, -6.6, 3.6), 95, (3.6, -0.9, 4.2), 150)


def corporate_extra():
    hide(lambda o, a, b: -3.6 < a.x and b.x < -2.6 and a.y > -5.8 and b.y < -4.8 and b.z < 0.6)  # the small table
    eye((0, -0.24, 3.17))
    lamps((0.35, -2.7, 1.3), (-3.4, -6.4, 3.0), 60, (3.4, -0.9, 3.1), 90)


def dance_extra():
    lamps((0.2, -2.9, 1.2), (-3.2, -6.4, 3.2), 70, (3.6, -1.0, 3.2), 120)


def school_extra():
    eye((0.35, -0.80, 2.07))


def centre_extra():
    hide(lambda o, a, b: a.y > -7.5 and b.y < -3.4 and b.z < 0.7 and 0.2 < b.z and b.x - a.x > 1.0 and not o.name.startswith('person'))  # the bench
    lamps((-1.6, -2.35, 1.2), (-4.4, -6.4, 3.2), 70, (-0.2, -0.9, 2.5), 30)


# room: the function that builds it. keep: who stays beside the player (the first one). eye, to, lens,
# shift: the camera of the film. game: folder, first picture, and the picture that stands in the room.
SCENES = {
    'cricket': dict(
        room=scenes.malls, who=lambda: cast('navy_man', top='#e6ebf2', legs='#1a2130', hair='short04', fine=2), move=cricket_move,
        where=dict(at=(0.75, -2.7, 0.012), turn=236), keep=(1, 2, 5),
        moved={1: (None, dict(at=(-2.75, -2.3, 0), turn=128)), 2: (None, dict(at=(-3.25, -2.75, 0), turn=138)), 5: (None, dict(at=(3.05, -2.2, 0), turn=236))},
        eye=(-2.6, -8.7, 1.45), to=(0.25, 0, 1.95), lens=25, shift=-0.175, exposure=0.8, evening=(0.10, 0.10, '#a9c4ff'), extra=mall_extra,
        game=[('cricket', 262)], bat=True,
    ),
    'sport': dict(
        room=scenes.corporate, who=lambda: cast('navy_man', top='#cf6a2c', legs='#1a2130', hair='short04', fine=2), move=sport_move,
        where=dict(at=(0.35, -2.7, 0), turn=182), keep=(3, 4), moved={3: (None, dict(at=(-2.95, -1.9, 0), turn=140)), 4: (None, dict(at=(3.05, -1.5, 0), turn=236))}, extra=corporate_extra, eye=(-2.4, -9.6, 1.6), to=(0.0, 0, 1.75), lens=31, shift=-0.185, exposure=0.3,
        game=[('wall-volley', 766)],
    ),
    'school': dict(
        room=scenes.schools, who=lambda: cast('boy', fine=2), move=school_move,
        where=dict(at=(0.45, -2.6, 0), turn=182), keep=(2, 3, 4, 5, 6), extra=school_extra, eye=(-1.9, -7.6, 1.55), to=(0.35, -0.75, 1.40), lens=40, shift=-0.18, exposure=-0.75,
        game=[('brain-jump', 44)],
    ),
    'dance': dict(
        room=dance_room, who=lambda: cast('teal_woman', top='#2b6f86', legs='#1d2533', hair='ponytail01', fine=2), move=dance_move,
        where=dict(at=(0.2, -2.9, 0), turn=180), keep=(1, 2), extra=dance_extra,
        moved={1: (None, dict(at=(-2.45, -1.7, 0), turn=136)), 2: (None, dict(at=(-2.95, -2.05, 0), turn=146))}, eye=(-2.9, -9.4, 1.6), to=(0, 0, 1.6), lens=31, shift=-0.185, exposure=0.1,
        game=[('dance-studio', 0)],
    ),
    'centre': dict(
        room=scenes.play_areas, who=lambda: cast('sport_woman', top='#2f6f83', shoes='shoes02', fine=2), move=centre_move,
        where=dict(at=(-1.6, -2.35, 0), turn=182), keep=(4, 5), moved={4: (None, dict(at=(0.75, -3.0, 0), turn=238)), 5: (None, dict(at=(0.30, -3.45, 0), turn=228))}, extra=centre_extra, eye=(-5.6, -8.6, 1.7), to=(-1.0, -1.4, 1.45), lens=27, shift=-0.21, exposure=0.55,
        game=[('wall-volley', 480), ('skybound', 20), ('cricket', 60), ('dance-twin', 60)],
    ),
}
# The gallery's pictures: the same rooms from close behind the player, one for each game.
COVERS = {
    'cricket': ('cricket', 41, dict(eye=(-1.75, -6.5, 1.25), to=(0.42, 0, 1.98), lens=25, keep=(5,))),
    'wall-volley': ('sport', 36, dict(eye=(-1.55, -6.3, 1.25), to=(0.3, 0, 1.78), lens=28, keep=())),
    'brain-jump': ('school', 48, dict(eye=(-1.35, -5.9, 1.3), to=(0.42, -0.75, 1.22), lens=32, keep=())),
    'dance-studio': ('dance', 20, dict(eye=(-1.7, -6.5, 1.25), to=(0.2, 0, 1.72), lens=28, keep=())),
    'skybound': ('centre', 34, dict(eye=(-3.15, -5.7, 1.3), to=(-1.62, -0.8, 1.38), lens=33, keep=())),
    'dance-twin': ('party', 20, dict()),
}
if MODE == 'cover':
    W, H = 1600, 1000
    NAME, moment, change = COVERS[NAME]
    SCENES['party'] = dict(
        room=scenes.events, who=lambda: cast('wine_woman', fine=2), move=dance_move, where=dict(at=(0.55, -4.5, 0.008), turn=182), keep=(),
        extra=lambda: eye((0, -1.14, 0.75 + 4.8 * 9 / 16 + 0.36)) or lamps((0.55, -4.5, 1.2), (-2.4, -8.0, 3.2), 70, (3.2, -2.6, 3.4), 110), eye=(-1.5, -8.6, 1.4), to=(0.25, -1.0, 1.78), lens=28, exposure=0.1,
        game=[('dance-twin', 60)],
    )
    SCENES[NAME].update(shift=0, up=(H - 1080) / 2 / W, **change)
S = SCENES[NAME]


def game(i, k):
    """Picture k of the film on screen i."""
    name, first = S['game'][i]
    files = sorted(p for p in (FILMS / name).iterdir() if p.stem.isdigit())
    return files[min(first + k, len(files) - 1)]


# ---- building --------------------------------------------------------------------------------------
def evening(sun, sky, tint):
    """The same room after dark: the great lamps low and cool, so that the screen lights the place."""
    for o in bpy.data.objects:
        if o.type == 'LIGHT' and o.data.energy > 900 and sun != 1:
            o.data.energy *= sun
            o.data.color = rgb(tint)[:3]
    b = bpy.context.scene.world.node_tree.nodes['Background'].inputs[1]
    b.default_value *= sky


class Built(Exception):
    pass


def build(player=True, others=True):
    """Builds the room with the film's camera; gives the player back."""
    fresh()
    kit.setup(W, H, 8, exposure=S['exposure'])
    kept = {}

    def take(out):
        rest = [(out[i][0], S.get('moved', {}).get(i, (0,))[0] or out[i][1], {**out[i][2], **(S['moved'][i][1] if i in S.get('moved', {}) else {})}) for i in S['keep']]
        for i, o in enumerate(out):
            if i not in S['keep']:
                for q in o[0].objects.values():
                    q.hide_render = q.hide_viewport = True
                    if 'hit' in q.modifiers:
                        q.modifiers.remove(q.modifiers['hit'])
                    if 'cloth' in q.modifiers:
                        q.modifiers.remove(q.modifiers['cloth'])
        if others and rest:
            settle(rest)

    def done(*a, **k):
        raise Built

    scenes.settle_all = take
    scenes.camera = lambda *a, **k: None
    scenes.shot = done
    try:
        S['room']()
    except Built:
        pass
    bpy.context.view_layer.update()
    if 'extra' in S:
        S['extra']()
    evening(*S.get('evening', (1, 1, '#ffffff')))
    o = camera(S['eye'], S['to'], S['lens'], shift=(S['shift'], 0))
    o.data.sensor_fit = 'HORIZONTAL'
    o.data.shift_y = -(H - 1080) / 2 / W + S.get('up', 0)
    # what is seen on the screens: the place on it and which one it is
    ms = []
    for q in bpy.data.objects:
        for m in q.data.materials if q.type == 'MESH' else ():
            if m and m.name.startswith('screen') and m not in ms:
                ms.append(m)
    ms.sort(key=lambda m: next(q for q in bpy.data.objects if q.type == 'MESH' and m.name in [n.name for n in q.data.materials if n]).matrix_world.translation.x)
    bpy.context.view_layer.update()
    ms.sort(key=lambda m: next(q for q in bpy.data.objects if q.type == 'MESH' and m.name in [n.name for n in q.data.materials if n]).matrix_world.translation.x)
    for i, m in enumerate(ms):
        t = m.node_tree
        pic = next(q for q in t.nodes if q.type == 'TEX_IMAGE')
        pic.image = bpy.data.images.load(str(game(i, 40)), check_existing=True)
        if MODE in ('try', 'still', 'cover'):
            continue
        a = next(q for q in t.nodes if q.type == 'OUTPUT_AOV' and q.aov_name == 'screen')
        c, s, j = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeSeparateXYZ'), t.nodes.new('ShaderNodeCombineXYZ')
        t.links.new(c.outputs['UV'], s.inputs[0])
        t.links.new(s.outputs[0], j.inputs[0])
        t.links.new(s.outputs[1], j.inputs[1])
        j.inputs[2].default_value = (i + 1) / 8
        t.links.new(j.outputs[0], a.inputs['Color'])
    return who(COUNT) if player else None


def who(b):
    """The player with every move of the film, and the shirt that follows."""
    from bpy_extras.object_utils import world_to_camera_view

    p = S['who']()
    for m in bpy.data.materials:
        if m.name.startswith('hair'):
            k = m.node_tree.nodes['Principled BSDF'].inputs
            k['Roughness'].default_value, k['Specular IOR Level'].default_value = 0.8, 0.12
    if NAME in ('sport', 'centre', 'cricket') and p.cloth:
        p.hold_shirt(0.3)
    if NAME == 'school' and p.cloth:
        p.hold_shirt(0.6)  # or it tears at the raised arm
        p.calm_shirt()
    thing = bat_object() if S.get('bat') else None
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, LEAD + b
    if p.cloth:
        c = p.cloth.modifiers['cloth'].point_cache
        c.frame_start, c.frame_end = 1, LEAD + b
    turn = S['where']['turn']
    a = math.radians(turn)
    left = np.array([math.cos(a), math.sin(a), 0])  # their left when they face -y turned by `turn`
    boxes = []
    for f in range(1, LEAD + b + 1):
        pose, up, step, d = S['move'](max(0, (f - LEAD) / FPS))
        if NAME == 'cricket':
            pose = p.both_feet(pose)
        place = np.array(S['where']['at'], float) + left * step
        p.set(pose, f, at=tuple(place), turn=turn, up=up)
        pts = [V(v) for v in p.where.values()]
        if thing:
            tip = bat_in_hands(thing, p, d, turn)
            thing.keyframe_insert('location', frame=f)
            thing.keyframe_insert('rotation_quaternion', frame=f)
            pts.append(tip)
        q = [world_to_camera_view(sc, sc.camera, v) for v in pts]
        boxes.append((min(v.x for v in q), 1 - max(v.y for v in q), max(v.x for v in q), 1 - min(v.y for v in q)))
    q = np.array(boxes)
    x0, y0, x1, y1 = (q[:, 0].min() - 0.055) * W, (q[:, 1].min() - 0.06) * H, (q[:, 2].max() + 0.055) * W, (q[:, 3].max() + 0.05) * H
    p.border = [int(max(0, x0) // 8 * 8), int(max(0, y0) // 8 * 8), int(min(W, x1) // 8 * 8), int(min(H, y1) // 8 * 8)]
    return p


def to_frame(k):
    for f in range(1, LEAD + k + 1):
        bpy.context.scene.frame_set(f)


# ---- drawing ---------------------------------------------------------------------------------------
def join():
    from scipy.ndimage import gaussian_filter, map_coordinates

    fresh()
    kit.setup(W, H, 8, exposure=S['exposure'])
    room = part(OUT / 'room.exr')
    x0, y0, x1, y1 = json.loads((OUT / 'border.json').read_text())
    m = np.zeros((H, W), np.float32)
    m[y0 + 14 : y1 - 14, x0 + 14 : x1 - 14] = 1
    m = gaussian_filter(m, 5)
    k = np.clip(np.minimum(np.arange(W) - x0 - 8, x1 - 8 - np.arange(W)) / 74, 0, 1)
    m = (m * (k * k * (3 - 2 * k))[None]).astype(np.float32)[..., None]
    g0 = np.clip(room['glass'][..., :1], 0, 1)
    seen = np.where(g0 > 0.02, room['screen'] / np.maximum(g0, 0.02), 0)
    which = np.rint(seen[..., 2] * 8).astype(int) - 1
    (OUT / 'done').mkdir(exist_ok=True)
    for i in range(COUNT):
        f = OUT / f'player-{i:04d}.exr'
        if not f.exists():
            break
        q = {n: enlarged(v, x1 - x0, y1 - y0) for n, v in part(f).items()}
        full = np.zeros_like(room['all'])
        full[y0:y1, x0:x1] = q['all']
        a = room['all'] * (1 - m) + full * m
        glass = g0.copy()
        glass[y0:y1, x0:x1] = np.clip(q['glass'][..., :1], 0, 1)
        # behind the player the place on the screen is that of the empty room
        s = np.zeros((H, W, 3), np.float32)
        for j in range(len(S['game'])):
            on = which == j
            if not on.any():
                continue
            pic = Image.open(game(j, i)).convert('RGB')
            pw = min(pic.width, max(320, int(1.25 * (np.where(on.any(0))[0].max() - np.where(on.any(0))[0].min()))))
            ph = round(pw * pic.height / pic.width)
            g = np.asarray(pic.resize((pw, ph), Image.LANCZOS)).astype(np.float32) / 255
            at_ = [(1 - seen[..., 1][on]) * ph - 0.5, seen[..., 0][on] * pw - 0.5]
            for c in range(3):
                s[..., c][on] = map_coordinates(g[..., c], at_, order=1, mode='nearest')
        s = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
        v = developed(a, OUT / 'tmp.png')
        r = kit.finish(v, s * glass, glass, bloom=0.09, grain=0.004, seed=i)
        Image.fromarray((r * 255 + 0.5).astype('u1')).save(OUT / 'done' / f'{i:04d}.png', compress_level=1)
        if i % 20 == 0:
            print('joined', NAME, i, flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    if MODE in ('try', 'still', 'cover'):
        if MODE == 'cover':
            MORE = [moment]
        build()
        last = 0
        for k in [int(v) for v in MORE]:
            for f in range(last + 1, LEAD + k + 1):
                bpy.context.scene.frame_set(f)
            last = LEAD + k
            for m in bpy.data.materials:
                if m.name.startswith('screen') and m.users:
                    n = next((q for q in m.node_tree.nodes if q.type == 'TEX_IMAGE'), None)
            ms = [m for m in bpy.data.materials if m.name.startswith('screen') and m.users]
            if len(ms) == 1:
                next(q for q in ms[0].node_tree.nodes if q.type == 'TEX_IMAGE').image = bpy.data.images.load(str(game(0, k)), check_existing=True)
            shoot(OUT / (f'play-{sys_name}.png' if MODE == 'cover' else f'{NAME}-{k:04d}.png'), W, H, 200, exposure=S['exposure'], bloom=0.09)
    elif MODE == 'room':
        build(player=False)
        raw(OUT / 'room.exr', W, H, int(os.environ.get('SAMPLES', 72)))
    elif MODE == 'play':
        p = build()
        (OUT / 'border.json').write_text(json.dumps(p.border))
        print('place', p.border, flush=True)
        a, b = (int(MORE[0]), int(MORE[1])) if MORE else (0, COUNT)
        to_frame(a)
        for i in range(a, b):
            bpy.context.scene.frame_set(LEAD + i)
            raw(OUT / f'player-{i:04d}.exr', round(W * PART), round(H * PART), int(os.environ.get('SAMPLES', 20)), [v * PART for v in p.border])
            if i % 10 == 0:
                print(NAME, i, flush=True)
    elif MODE == 'join':
        join()
