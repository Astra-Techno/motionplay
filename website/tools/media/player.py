"""Rendered films of an invented player alone, for what the tracker sees and for Dance Twin's studio.

    python player.py tracking OUT [a] [b]     moves of the games, seen from the front, slightly turned
    python player.py swing    OUT [a] [b]     the cricket shot of the first screen, seen by the camera above the screen
    python player.py dance    OUT [a] [b]     a dance, seen by a camera that stands on a shelf
Writes OUT/<nnnn>.png. track.mjs then finds the body in them with the games' own tracker."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import kit  # noqa: E402
from hero import developed, enlarged, part, raw  # noqa: E402
from kit import *  # noqa: E402,F403
from kit import setup  # noqa: E402

W, H, FPS = 1280, 720, 30
PART, SAMPLES = 0.75, 26  # the player is traced a little smaller, then enlarged


def tracking_place():
    from configs import studio

    studio(4.6, power=190, height=1.7)
    mark(2.4, 1.6, (0, 0, 0), glow=3, line=0.016)
    area((-1.6, -4.2, 3.6), (0, 0, 1), 210, (2.2, 1.6), '#f3f7ff', spread=110)
    area((2.9, 1.8, 2.7), (0, 0, 1.1), 190, (0.3, 2.4), '#8fc2ff', spread=120)
    area((-3.0, 1.7, 2.5), (0, 0, 1.1), 90, (0.3, 2.4), '#dbe8ff', spread=90)
    camera((1.2, -5.6, 1.25), (0.0, 0, 1.05), 50)


def dance_place():
    """A dance room: wood floor, a pale wall with a curtain, daylight from the side."""
    plane(9, 7, (0, -0.8, 0), wood('#b48e62', '#8d6b45', 0.3, (1.9, 0.16)))
    box((9, 0.1, 3.4), (0, 1.9, 0), mat('#5b6675', 0.85, bump=0.05, scale=30), 0)
    box((9, 0.02, 0.1), (0, 1.84, 0), mat('#d9dde3', 0.5), 0.003)
    strip((-4.5, 1.83, 2.72), (4.5, 1.83, 2.72), '#cfe2ff', 7, 0.012)
    made(plant, 1.6, '#d9dde3', 'tree', 5, 84, at=(-2.55, 1.2, 0))
    made(floor_lamp, 1.65, 30, at=(2.75, 1.25, 0))
    world('studio', 0.35, 60)
    area((-4.4, -2.6, 2.9), (0, 0, 1), 420, (2.4, 1.8), '#fff4e4')
    area((3.6, -3.2, 2.6), (0, 0, 1), 130, (1.6, 1.6), '#cfe1ff')
    camera((0, -4.6, 1.35), (0, 0, 0.98), 30)


TRACK = [(0.9, 'left'), (2.1, 'right'), (3.3, 'jump'), (4.6, 'slide'), (5.9, 'punch-left'), (6.45, 'punch-right'), (7.5, 'up'), (8.6, 'left')]


def steps(t, beat=0.5):
    """A dance in counts of eight, the same again after four seconds."""
    from motion import ease, flight, hands_up, idle, mixed, side  # noqa: F401
    from people import deg

    def groove(k):
        p = idle(0, 16)
        p.update(pelvis=deg(6, k * 10, k * 7), spine=deg(3, -k * 6, -k * 6), chest=deg(2, -k * 10, -k * 5), neck=deg(-3), head=deg(-5, k * 8, -k * 4))
        p.update(armL=deg(-38 - 16 * k, 0, 40 + 14 * k), foreL=deg(-74 + 20 * k), armR=deg(-38 + 16 * k, 0, -40 + 14 * k), foreR=deg(-74 - 20 * k))
        return p

    def star(k):
        p = idle(0, 10)
        p.update(pelvis=deg(2, 0, k * 6), spine=deg(0, 0, -k * 6), chest=deg(-4, 0, -k * 6), head=deg(-6, 0, k * 8))
        p.update(armL=deg(-16, 0, 128 if k > 0 else 70), foreL=deg(-24), armR=deg(-16, 0, -70 if k > 0 else -128), foreR=deg(-24))
        p.update(thighL=deg(-10, 0, 22), shinL=deg(16), footL=deg(-4, 0, -14), thighR=deg(-10, 0, -22), shinR=deg(16), footR=deg(-4, 0, 14))
        return p

    seq = [groove(1), groove(-1), groove(1), groove(-1), star(1), star(-1), hands_up(), star(1)]
    n = t / beat
    i = int(n)
    k = ease(min(1, (n - i) * 1.55))
    a, b = seq[i % 8], seq[(i + 1) % 8]
    # a small bounce on every count
    b_ = abs(math.sin(math.pi * n))
    p = mixed(a, b, k)
    for s in 'LR':
        p['thigh' + s] = p['thigh' + s] @ deg(-9 * b_)
        p['shin' + s] = p['shin' + s] @ deg(17 * b_)
        p['foot' + s] = p['foot' + s] @ deg(-8 * b_)
    return p, 0.0, 0.0


def make(name, out, a, b, seconds):
    from bpy_extras.object_utils import world_to_camera_view
    from motion import at
    from people import cast

    fresh()
    (dance_place if name == 'dance' else tracking_place)()
    sc = bpy.context.scene
    cam = sc.camera
    bg = out / 'place.exr'
    if not bg.exists():
        raw(bg, W, H, 260)
    if name == 'tracking':
        p = cast('navy_man', top='#d5dbe4', legs='#222b3a', hair='short04', tone=0.5, fine=2)
        turn, place = 0, 0.0
        move = lambda t: at(t, TRACK, high=0.27)
    elif name == 'swing':
        from configs import bat_in_hands, bat_object
        from moves import cricket_move

        p = cast('navy_man', top='#e6ebf2', legs='#1a2130', hair='short04', fine=2)
        turn, place, bat = 56, 0.0, bat_object()
        move = cricket_move
    else:
        p = cast('teal_woman', top='#2b6f86', legs='#1d2533', hair='ponytail01', fine=2)
        turn = 0
        move = steps
        place = 0.75  # the twin stands on the other side
    if name == 'tracking':
        p.hold_shirt()
    if name == 'swing':
        p.hold_shirt(0.3)
    lead = 12
    sc.render.fps = FPS
    sc.frame_start, sc.frame_end = 1, lead + b
    c = p.cloth.modifiers['cloth'].point_cache
    c.frame_start, c.frame_end = 1, lead + b
    qs = []
    for f in range(1, lead + b + 1):
        pose, up, step, *d = move(max(0, (f - lead) / FPS))
        if name == 'swing':
            pose = p.both_feet(pose)
        p.set(pose, f, at=(place + step, 0, 0), turn=turn, up=up)
        pts = [V(v) for v in p.where.values()]
        if name == 'swing':
            pts.append(bat_in_hands(bat, p, d[0], turn))
            bat.keyframe_insert('location', frame=f)
            bat.keyframe_insert('rotation_quaternion', frame=f)
        q = [world_to_camera_view(sc, cam, v) for v in pts]
        qs.append((min(v.x for v in q), 1 - max(v.y for v in q), max(v.x for v in q), 1 - min(v.y for v in q)))
    setup(W, H, 40, exposure=0.35)
    q = np.array(qs)
    # the shadow falls to the left in the dance room
    x0, y0 = (q[:, 0].min() - (0.2 if name == 'dance' else 0.09)) * W, (q[:, 1].min() - 0.13) * H
    x1, y1 = (q[:, 2].max() + 0.09) * W, (q[:, 3].max() + (0.2 if name == 'dance' else 0.13)) * H
    border = [int(max(0, x0) // 8 * 8), int(max(0, y0) // 8 * 8), int(min(W, x1) // 8 * 8), int(min(H, y1) // 8 * 8)]
    print(name, 'place', border, flush=True)
    from scipy.ndimage import gaussian_filter

    m = np.zeros((H, W), np.float32)
    x0, y0, x1, y1 = border
    m[y0 + (10 if y0 else 0) : y1 - (10 if y1 < H - 8 else -20), x0 + 10 : x1 - 10] = 1
    m = gaussian_filter(m, 4, mode='nearest')[..., None]
    # the light around the player fades into the empty place
    k = np.clip(np.minimum(np.arange(W) - x0 - 8, x1 - 8 - np.arange(W)) / 84, 0, 1)
    m = m * (k * k * (3 - 2 * k))[None, :, None].astype(np.float32)
    base = part(bg)['all']
    for f in range(1, lead + a):
        sc.frame_set(f)
    for i in range(a, b):
        sc.frame_set(lead + i)
        raw(out / 'one.exr', round(W * PART), round(H * PART), SAMPLES, [v * PART for v in border])
        full = np.zeros_like(base)
        full[y0:y1, x0:x1] = enlarged(part(out / 'one.exr')['all'], x1 - x0, y1 - y0)
        setup(W, H, 48, exposure=0.15 if name == 'dance' else 0.35)
        v = developed(base * (1 - m) + full * m, out / 'tmp.png')
        z = np.zeros((H, W, 3), np.float32)
        r = kit.finish(v, z, z[..., :1], bloom=0.08, grain=0.004, seed=i)
        Image.fromarray((r * 255 + 0.5).astype('u1')).save(out / f'{i:04d}.png', compress_level=1)
        if i % 20 == 0:
            print(name, i, flush=True)


if __name__ == '__main__':
    name, out = sys.argv[1], Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    # shown at 24 pictures a second, a little slower than life; the dance is the same again after 4 s
    seconds = {'tracking': 9.8, 'swing': 2.8, 'dance': 4}[name]
    a = int(sys.argv[3]) if len(sys.argv) > 3 else 0
    b = int(sys.argv[4]) if len(sys.argv) > 4 else round(seconds * FPS)
    make(name, out, a, b, seconds)
