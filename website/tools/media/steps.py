"""Three upright stills for the steps on the Technology page: the player as the camera sees them, the same with the
points the games' own tracker found, and only the points with the way the hand went.

    python steps.py film OUT      the hand going up: small pictures 0000.png ... and the last one large, step.png
    node track.mjs OUT 30         finds the body in them
    python steps.py draw OUT      step-camera.png, step-points.png, step-gesture.png"""

import json
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
W, H, N = 1000, 1250, 26
WHAT, OUT = sys.argv[1], Path(sys.argv[2])
LINES = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24), (23, 25), (25, 27), (24, 26), (26, 28), (27, 29), (29, 31), (27, 31), (28, 30), (30, 32), (28, 32), (15, 17), (15, 19), (17, 19), (16, 18), (16, 20), (18, 20), (9, 10), (0, 2), (2, 7), (0, 5), (5, 8)]
SKY, WHITE = np.array([56, 189, 248]) / 255, np.array([240, 249, 255]) / 255


def film():
    sys.argv = ['steps.py', str(OUT)]
    import kit
    from kit import V, area, bpy, camera, fresh, mark  # noqa: F401
    from configs import studio
    from motion import ease, idle, mixed
    from people import cast, deg

    fresh()
    studio(4.6, power=190, height=1.7)
    mark(2.0, 1.4, (0, 0, 0), glow=3, line=0.014)
    area((-1.6, -4.2, 3.6), (0, 0, 1), 200, (2.2, 1.6), '#f3f7ff', spread=110)
    area((2.9, 1.8, 2.7), (0, 0, 1.1), 190, (0.3, 2.4), '#8fc2ff', spread=120)
    area((-3.0, 1.7, 2.5), (0, 0, 1.1), 90, (0.3, 2.4), '#dbe8ff', spread=90)
    camera((0.9, -5.6, 1.35), (0.02, 0, 1.09), 80)
    p = cast('navy_man', top='#d5dbe4', legs='#222b3a', hair='short04', tone=0.5, fine=2)
    p.hold_shirt(0.6)  # or it tears at the raised arm
    p.calm_shirt()
    low = idle(0, 6)
    low.update(chest=deg(-1, 6))
    high = dict(low, armL=deg(-24, 0, 128), foreL=deg(-18, 0, 20), clavicleL=deg(0, 0, 14), chest=deg(-3, 4, -4), spine=deg(1, 0, -3), head=deg(-5, 0, 3))
    side = dict(low, armL=deg(-30, 0, 72), foreL=deg(-18), clavicleL=deg(0, 0, 4))
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, 12 + N
    if p.cloth:
        c = p.cloth.modifiers['cloth'].point_cache
        c.frame_start, c.frame_end = 1, 12 + N
    for f in range(1, 13 + N):
        t = max(0, min(1, (f - 13) / (N - 6)))
        pose = mixed(low, side, ease(t * 2)) if t < 0.5 else mixed(side, high, ease(t * 2 - 1))
        p.set(p.both_feet(pose), f, at=(0, 0, 0), turn=0)
    trying = 'TRY' in os.environ  # only the last pose, small
    for f in range(1, 13 + N):
        sc.frame_set(f)
        if trying and f == 12 + N:
            return kit.shot(OUT / 'try.png', 640, 800, 20, exposure=0.35, bloom=0)
        if f >= 13 and not trying:
            kit.shot(OUT / 'one.png', 400, 500, 14, exposure=0.35, bloom=0)
            (OUT / 'one.png').rename(OUT / f'{f - 13:04d}.png')
    kit.shot(OUT / 'step.png', W, H, 220, exposure=0.35, bloom=0.08)
    Image.open(OUT / 'step.png').convert('RGB').resize((800, 1000), Image.LANCZOS).save(OUT / f'{N - 1:04d}.png')


def points(im, q, way, S=3):
    """The lines, the points and the way of the hand (each with its own strength) over a picture."""
    big = (W * S, H * S)
    small = lambda m: np.asarray(m.resize((W, H), Image.LANCZOS)).astype(np.float32)[..., None] / 255
    line, path, ring, core = (Image.new('L', big, 0) for _ in range(4))
    n, t, r, c = (ImageDraw.Draw(m) for m in (line, path, ring, core))
    face = set(range(11))
    for a, b in LINES:
        n.line([tuple(q[a] * S), tuple(q[b] * S)], fill=170 if a in face else 240, width=round((2 if a in face else 4.2) * S))
    n.line([tuple(q[0] * S), tuple((q[11] + q[12]) / 2 * S)], fill=190, width=round(3 * S))
    if way is not None:
        for i in range(len(way) - 1):
            k = (i + 1) / len(way)
            t.line([tuple(way[i] * S), tuple(way[i + 1] * S)], fill=int(60 + 195 * k), width=round((2 + 7 * k) * S))
            t.ellipse([*(way[i + 1] * S - (1 + 3.5 * k) * S), *(way[i + 1] * S + (1 + 3.5 * k) * S)], fill=int(60 + 195 * k))
    for j in range(33):
        k = (4 if j in face else 5 if j in (17, 18, 19, 20, 21, 22, 29, 30) else 9.5 if j in (15, 16) else 8) * S
        r.ellipse([*(q[j] * S - k), *(q[j] * S + k)], fill=255)
        c.ellipse([*(q[j] * S - k * 0.52), *(q[j] * S + k * 0.52)], fill=255)
    glow = np.asarray(Image.fromarray((np.maximum(small(line), small(path))[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(13))).astype(np.float32)[..., None] / 255
    a = im + glow * SKY * 0.6
    warm = np.array([251, 191, 36]) / 255
    for m, col, k in ((small(line), SKY, 0.92), (small(path), warm, 0.95), (small(ring), SKY, 1), (small(core), WHITE, 1)):
        a = a * (1 - m * k) + col * m * k
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1'))


def draw():
    d = json.loads((OUT / 'pose.json').read_text())['frames']
    assert all(f['p'] for f in d), 'the tracker missed the body in a picture'
    P = np.array([np.array(f['p'][0]).reshape(33, 4)[:, :2] for f in d]) * [W, H]
    im = np.asarray(Image.open(OUT / 'step.png').convert('RGB')).astype(np.float32) / 255
    Image.open(OUT / 'step.png').convert('RGB').save(OUT / 'step-camera.png')
    points(im * 0.86, P[-1], None).save(OUT / 'step-points.png')
    from scipy.ndimage import gaussian_filter1d

    hand = 15 if P[-1, 15, 1] < P[-1, 16, 1] else 16
    way = gaussian_filter1d(P[:, hand], 1.2, axis=0, mode='nearest')
    way[-1] = P[-1, hand]
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    ground = np.array([7, 11, 20]) / 255 + np.exp(-(((x - W / 2) / 560) ** 2) - ((y - 560) / 620) ** 2)[..., None] * np.array([9, 24, 54]) / 255
    points(ground + np.random.default_rng(1).normal(0, 0.003, (H, W, 1)), P[-1], way).save(OUT / 'step-gesture.png')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    film() if WHAT == 'film' else draw()
