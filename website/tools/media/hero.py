"""The film on the home page: a player in a dark hall in front of a large screen, moving with a real
recording of a game. The hall is rendered (a concept picture), the game on the screen is not.

The hall stands still, so it is rendered once for every part of the screen that lights it, and mixed
for each picture by what the game shows. Only the place round the player is rendered for every picture.

    python hero.py basis   OUT            the hall, 19 pictures
    python hero.py player  OUT [a] [b]    the player, picture a to b
    python hero.py join    OUT            the finished pictures
Needs MAKEHUMAN, HDRI, FILM=/tmp/mp-film/skybound (pictures and ../skybound.moves.json), FROM (first)."""

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F403
from kit import layers, oetf, setup  # noqa: E402
import kit  # noqa: E402

FILM = Path(os.environ.get('FILM', '/tmp/mp-film/skybound'))
FROM = int(os.environ.get('FROM', 0))
FPS = 30  # as the game was filmed; the film itself runs at 24, a little slower than life
COUNT = int(os.environ.get('COUNT', 366))
PART = float(os.environ.get('PART', 0.75))  # the player is traced at this part of the size, then enlarged
W, H = 1920, 1500  # the wide film is the upper 1080 rows; the tall one is cut from the right
NX, NZ = 6, 3
SW, SH = 5.6, 3.15
PLAYER = (-0.45, -4.1)
GLOW = 2.6


def hall(picture):
    from configs import led_wall

    f = stone('#3b424e', 0.12, 0.24, (2.4, 2.4), '#20252e', 0.8)
    plane(40, 40, (0, -6, 0), f)
    dark = mat('#1a212d', 0.6, bump=0.05, scale=20)
    box((40, 0.2, 7), (0, 0.9, 0), dark, 0)
    # tall panels with thin lines of light, going off to the left
    for i, x in enumerate(np.arange(-15.5, 9, 1.55)):
        if abs(x) < SW / 2 + 0.6:
            continue
        box((1.48, 0.10, 5.6), (x, 0.74, 0.1), mat('#1e2735', 0.5), 0.015)
    for x in (-4.55, -7.65, -10.75, 4.75):
        strip((x, 0.70, 0.12), (x, 0.70, 5.6), '#2f7bff', 5, 0.012)
    strip((-16, 0.64, 0.03), (-SW / 2 - 0.4, 0.64, 0.03), '#2f7bff', 4, 0.012)
    box((SW + 0.24, 0.5, 0.30), (0, 0.30, 0), mat('#10141b', 0.4, 0.3), 0.01)
    led_wall(picture, SW, SH, (0, 0, 0.42), cell=0.7, glow=GLOW)
    e = mat('#10141b', 0.35, 0.4)
    for x in (-SW / 2 - 0.06, SW / 2 + 0.06):
        box((0.11, 0.3, SH + 0.22), (x, 0.10, 0.31), e, 0.008)
    box((SW + 0.23, 0.3, 0.11), (0, 0.10, 0.42 + SH), e, 0.008)
    camera_bar((0, -0.03, 0.42 + SH + 0.11))
    mark(2.6, 1.7, (PLAYER[0], PLAYER[1], 0.0), glow=3.2, line=0.018)
    world('night', 0.05, 40)
    for x in (-11, -7, -3.4):
        spot((x, -1.2, 6.2), (x, 0.7, 1.2), 420, 58, 1.0, '#2b62e0', 0.3)
    area((-5.2, -2.0, 4.6), (-0.45, -4.1, 1.2), 230, (0.5, 2.4), '#7fb4ff', spread=90)
    area((4.0, -2.8, 4.2), (-0.45, -4.1, 1.2), 200, (0.4, 2.2), '#cfe1ff', spread=90)
    area((-4.0, -8.4, 3.6), (-0.45, -4.1, 1.2), 60, (1.2, 1.2), '#ffe9d2', spread=50)  # a little light on the player's back
    o = camera((-3.45, -9.4, 1.55), (-1.62, 0, 1.22), 30.5, shift=(-0.062, 0))
    # the picture grows downwards only
    o.data.sensor_fit = 'HORIZONTAL'
    o.data.shift_y = -(H - 1080) / 2 / W
    return o


def tent(i, k):
    """One soft part of the screen as a picture; all together they are plain white."""
    x = np.linspace(0, NX - 1, 240)
    y = np.linspace(0, NZ - 1, 135)
    a = np.clip(1 - np.abs(x - i), 0, 1)[None] * np.clip(1 - np.abs(y - k), 0, 1)[:, None]
    p = Path(f'/tmp/mp-tent-{i}-{k}.png')
    Image.fromarray((oetf(a) * 255 + 0.5).astype('u1')).save(p)
    return p


def light(path):
    """The game picture as linear light, and how much of it falls to each part of the screen."""
    a = np.asarray(Image.open(path).convert('RGB').resize((240, 135), Image.BOX)).astype(np.float32) / 255
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    out = np.zeros((NX, NZ, 3))
    x, y = np.linspace(0, NX - 1, 240), np.linspace(0, NZ - 1, 135)
    for i in range(NX):
        for k in range(NZ):
            t = np.clip(1 - np.abs(x - i), 0, 1)[None] * np.clip(1 - np.abs(y - k), 0, 1)[:, None]
            out[i, k] = (a * t[..., None]).sum((0, 1)) / t.sum()
    return out


def screen_material():
    return next(m for m in bpy.data.materials if m.name.startswith('screen'))


def set_picture(path, uv=False):
    m = screen_material()
    n = next(q for q in m.node_tree.nodes if q.type == 'TEX_IMAGE')
    old = n.image
    n.image = bpy.data.images.load(str(path))
    if old:
        bpy.data.images.remove(old)


def show_places():
    """The screen's extra picture tells which dot of the game is seen where."""
    t = screen_material().node_tree
    a = next(q for q in t.nodes if q.type == 'OUTPUT_AOV' and q.aov_name == 'screen')
    c = t.nodes.new('ShaderNodeTexCoord')
    t.links.new(c.outputs['UV'], a.inputs['Color'])


def raw(path, w, h, samples, border=None):
    sc = setup(w, h, samples)
    vl = sc.view_layers[0]
    if 'screen' not in [a.name for a in vl.aovs]:
        for n in ('screen', 'glass'):
            a = vl.aovs.add()
            a.name, a.type = n, 'COLOR'
    f = sc.render.image_settings
    f.media_type = 'MULTI_LAYER_IMAGE'
    f.file_format, f.color_depth = 'OPEN_EXR_MULTILAYER', '16'
    if border:
        x0, y0, x1, y1 = border  # from the top left, in dots
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x = x0 / w, x1 / w
        sc.render.border_min_y, sc.render.border_max_y = 1 - y1 / h, 1 - y0 / h
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def pictures():
    n = len(list(FILM.glob('*.jpg')))
    return [FILM / f'{min(FROM + i, n - 1):04d}.jpg' for i in range(COUNT)]


def basis(out):
    fresh()
    first = pictures()[0]
    hall(first)
    show_places()
    for l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        l.data['own'] = l.data.energy
    if not (out / 'places.exr').exists():
        raw(out / 'places.exr', W, H, 24)
    # everything but the screen
    black = Path('/tmp/mp-black.png')
    Image.new('RGB', (8, 8)).save(black)
    set_picture(black)
    raw(out / 'base.exr', W, H, 80)
    for l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        l.data.energy = 0
    for m in bpy.data.materials:
        if m.name.startswith('screen') or not m.use_nodes:
            continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if b and not b.inputs['Emission Strength'].is_linked:
            b.inputs['Emission Strength'].default_value = 0
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0
    for i in range(NX):
        for k in range(NZ):
            set_picture(tent(i, k))
            raw(out / f'part-{i}-{k}.exr', W * 3 // 5, H * 3 // 5, 44)  # light alone is soft
            print('part', i, k, flush=True)


def beats():
    d = json.loads((FILM.parent / (FILM.name + '.moves.json')).read_text())
    k = d['fps']
    return [((i - FROM) / k, m) for i, m in d['moves']]


def box_of(o_cam, step, up):
    return None


def player(out, a, b):
    from motion import at
    from people import cast, settle_all  # noqa: F401
    from bpy_extras.object_utils import world_to_camera_view

    fresh()
    pics = pictures()
    cam = hall(pics[0])
    show_places()
    p = cast('navy_man', top='#cfd6df', legs='#1a2130', hair='short04', tone=0.55, fine=2)
    p.hold_shirt()
    for m in bpy.data.materials:  # the lamps behind must not make a white cap of the hair
        if m.name.startswith('hair'):
            knobs = m.node_tree.nodes['Principled BSDF'].inputs
            knobs['Roughness'].default_value, knobs['Specular IOR Level'].default_value = 0.8, 0.12
    moves = beats()
    sc = bpy.context.scene
    lead = 12
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, lead + b
    c = p.cloth.modifiers['cloth'].point_cache
    c.frame_start, c.frame_end = 1, lead + b
    boxes = []
    for f in range(1 - 0, lead + b + 1):
        t = (f - lead) / FPS
        pose, up, step = at(max(t, 0), moves)
        # standing with the back to us, their left is our left
        where = dict(at=(PLAYER[0] - step, PLAYER[1], 0), turn=180, up=up)
        p.set(pose, f, **where)
        q = [world_to_camera_view(sc, cam, V(v)) for v in p.where.values()]
        boxes.append((min(v.x for v in q), 1 - max(v.y for v in q), max(v.x for v in q), 1 - min(v.y for v in q)))
    print('moves set', flush=True)
    setup(W, H, 40)
    # the place that holds the player at all times, with room for the shadow
    q = np.array(boxes)
    x0, y0 = (q[:, 0].min() - 0.045) * W, (q[:, 1].min() - 0.06) * H
    x1, y1 = (q[:, 2].max() + 0.045) * W, (q[:, 3].max() + 0.05) * H
    border = [int(max(0, x0) // 8 * 8), int(max(0, y0) // 8 * 8), int(min(W, x1) // 8 * 8), int(min(H, y1) // 8 * 8)]
    (out / 'border.json').write_text(json.dumps(border))
    print('place', border, flush=True)
    for f in range(1, lead + a):
        sc.frame_set(f)
    for i in range(a, b):
        sc.frame_set(lead + i)
        set_picture(pics[i])
        raw(out / f'player-{i:04d}.exr', round(W * PART), round(H * PART), int(os.environ.get('SAMPLES', 28)), [v * PART for v in border])
        if i % 20 == 0:
            print('player', i, flush=True)


def part(path):
    d = layers(path, ('screen', 'glass'))
    import OpenEXR

    with OpenEXR.File(str(path), separate_channels=True) as f:
        ch = f.parts[0].channels if len(f.parts) == 1 else {k: v for q in f.parts for k, v in q.channels.items()}
        c = {k.split('.')[-1]: v.pixels for k, v in ch.items() if '.Combined.' in k or k in ('R', 'G', 'B')}
    d['all'] = np.stack([c[q] for q in 'RGB'], -1).astype(np.float32)
    return d


def developed(a, tmp):
    """The same tone curve as the still pictures."""
    h, w = a.shape[:2]
    im = bpy.data.images.new('x', w, h, alpha=False, float_buffer=True)
    b = np.ones((h, w, 4), np.float32)
    b[..., :3] = a[::-1]
    im.pixels.foreach_set(b.ravel())
    sc = bpy.context.scene
    f = sc.render.image_settings
    f.media_type = 'IMAGE'
    f.file_format, f.color_mode, f.color_depth = 'PNG', 'RGB', '16'
    im.save_render(str(tmp), scene=sc)
    bpy.data.images.remove(im)
    return kit.pixels(tmp)


def enlarged(a, w, h):
    if a.shape[:2] == (h, w):
        return a
    # through a logarithm, so that bright spots get no dark rim
    b = np.log1p(np.clip(a, 0, None))
    b = np.stack([np.asarray(Image.fromarray(b[..., c].astype(np.float32)).resize((w, h), Image.BICUBIC)) for c in range(b.shape[2])], -1)
    return np.expm1(np.clip(b, 0, None))


def join(out):
    from scipy.ndimage import gaussian_filter, map_coordinates

    fresh()
    setup(W, H, 8, exposure=float(os.environ.get('EXPOSURE', 0.5)))
    pl = part(out / 'places.exr')
    base = part(out / 'base.exr')['all']
    P = np.stack([[enlarged(part(out / f'part-{i}-{k}.exr')['all'], W, H) for k in range(NZ)] for i in range(NX)])
    g0 = np.clip(pl['glass'][..., :1], 0, 1)
    uv = np.where(g0 > 0.02, pl['screen'][..., :2] / np.maximum(g0, 0.02), 0)
    x0, y0, x1, y1 = json.loads((out / 'border.json').read_text())
    m = np.zeros((H, W), np.float32)
    m[y0 + 14 : y1 - 14, x0 + 14 : x1 - 14] = 1
    m = gaussian_filter(m, 5)[..., None]
    # the shadow is longer than the place that was traced: it fades out sideways
    k = np.clip(np.minimum(np.arange(W) - x0 - 8, x1 - 8 - np.arange(W)) / 74, 0, 1)
    m = m * (k * k * (3 - 2 * k))[None, :, None].astype(np.float32)
    done = out / 'done'
    done.mkdir(exist_ok=True)
    for i, pic in enumerate(pictures()):
        f = out / f'player-{i:04d}.exr'
        if not f.exists():
            break
        L = light(pic)
        a = base + np.einsum('ikc,ikhwc->hwc', L, P, optimize=True).astype(np.float32)
        q = {n: enlarged(v, x1 - x0, y1 - y0) for n, v in part(f).items()}
        full = np.zeros_like(a)
        full[y0:y1, x0:x1] = q['all']
        a = a * (1 - m) + full * m
        glass = g0.copy()
        glass[y0:y1, x0:x1] = np.clip(q['glass'][..., :1], 0, 1)
        game = np.asarray(Image.open(pic).convert('RGB').resize((1200, 675), Image.LANCZOS)).astype(np.float32) / 255
        at_ = [(1 - uv[..., 1]) * 675 - 0.5, uv[..., 0] * 1200 - 0.5]
        s = np.stack([map_coordinates(game[..., c], at_, order=1, mode='nearest') for c in range(3)], -1)
        s = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
        v = developed(a, out / 'tmp.png')
        r = kit.finish(v, s * glass, glass, bloom=0.09, grain=0.004, seed=i)
        Image.fromarray((r * 255 + 0.5).astype('u1')).save(done / f'{i:04d}.png', compress_level=1)
        if i % 30 == 0:
            print('joined', i, flush=True)


if __name__ == '__main__':
    out = Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    if sys.argv[1] == 'basis':
        basis(out)
    elif sys.argv[1] == 'player':
        player(out, int(sys.argv[3]) if len(sys.argv) > 3 else 0, int(sys.argv[4]) if len(sys.argv) > 4 else COUNT)
    elif sys.argv[1] == 'join':
        join(out)
    elif sys.argv[1] == 'try':  # one small picture of the hall with the player
        from motion import MOVES, at
        from people import cast, settle_all

        fresh()
        hall(pictures()[0])
        p = cast('navy_man', top='#cfd6df', legs='#1a2130', hair='short02', tone=0.55)
        pose, up, step = at(1.0, [(0.98, sys.argv[3] if len(sys.argv) > 3 else 'left')])
        settle_all([(p, pose, dict(at=(PLAYER[0] - step, PLAYER[1], 0), turn=180, up=up))])
        shot(out / 'hero-try.png', W, H, 120, exposure=0.5, bloom=0.09)
