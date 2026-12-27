"""The bat, the stumps with bails and the ball, in one small file with one small picture."""

import bpy
import numpy as np
from PIL import Image

import paint
from export import extract, occlusion, plain_glb, to_blender
from paint import cloud, mix, places, printed, rgb, words
from shapes import grid, merge, outward, smooth, tube

SIZE = 512
# x, y, width, height of each thing's place in the picture, from the top left
AT = dict(face=(0, 0, 0.26, 1), spine=(0.26, 0, 0.26, 1), grip=(0.52, 0, 0.12, 0.5), wood=(0.52, 0.5, 0.12, 0.5),
          stump=(0.64, 0, 0.14, 0.6), bail=(0.64, 0.6, 0.14, 0.4), ball=(0.78, 0, 0.22, 0.44), knob=(0.78, 0.5, 0.2, 0.2))


def box(name, inset=0.004):
    x, y, w, h = AT[name]
    return (x + inset, 1 - y - h + inset, x + w - inset, 1 - y - inset)


def bat():
    """0.86 m long. The hands' middle is 0.115 m under the top of the handle."""
    top, shoulder, toe = 0.115, -0.185, -0.745
    # blade: cross-sections from the shoulders to the toe
    s = np.linspace(0, 1, 15)
    y = shoulder + (toe - shoulder) * s
    half = 0.054 * np.minimum(1, 0.36 + 0.64 * smooth(0, 0.10, s)) * (1 - 0.55 * smooth(0.955, 1.0, s) ** 2)
    thick = np.interp(s, [0, 0.12, 0.45, 0.68, 0.86, 0.97, 1], [0.026, 0.034, 0.050, 0.062, 0.044, 0.024, 0.017])
    edge = np.interp(s, [0, 0.1, 0.5, 0.75, 1], [0.012, 0.022, 0.032, 0.036, 0.014])
    front = 0.017
    cols = np.linspace(-1, 1, 9)
    F = np.stack([np.stack([-cols * h, np.full(9, yy), front - 0.0018 * cols**2 - 0.003 * (abs(cols) > 0.97)], 1) for yy, h in zip(y, half)])
    B = []
    for yy, h, t, e in zip(y, half, thick, edge):
        c = cols
        ridge = (1 - abs(c)) ** 0.9
        z = front - e - (t - e) * ridge * (0.72 + 0.28 * ridge)
        B.append(np.stack([c * h, np.full(9, yy), z], 1))
    B = np.stack(B)
    fb, sb = box('face'), box('spine')
    flip = lambda b: (b[0], b[3], b[2], b[1])
    parts = [grid(F, 'pelvis', flip(fb)), grid(B, 'pelvis', flip(sb))]
    mid = np.array([0, (shoulder + toe) / 2, front - 0.02])
    for a, b in ((F[:, 0], B[:, -1]), (F[:, -1], B[:, 0])):
        r = lambda q, k: q + (b - a) * k
        parts.append(grid(np.stack([r(a, 0), r(a, 0.12) + (a - mid * [0, 0, 1]) * [0.02, 0, 0], r(a, 0.88) + (a - mid * [0, 0, 1]) * [0.02, 0, 0], b]), 'pelvis', box('wood')))
    parts.append(grid(np.stack([F[-1], B[-1][::-1]]), 'pelvis', box('wood')))
    parts.append(grid(np.stack([F[0], B[0][::-1]]), 'pelvis', box('wood')))
    parts = [outward(q, mid) for q in parts]
    # handle with ridged rubber, a flared collar and a rounded top
    ys, rs = [shoulder - 0.03, shoulder + 0.004], [0.0125, 0.0155]
    for k in range(26):
        yy = shoulder + 0.010 + k * (top - shoulder - 0.022) / 25
        ys.append(yy)
        rs.append((0.0166 + 0.0010 * (k % 2)) * (1 + 0.10 * smooth(0.93, 1, k / 25)))
    ys += [top - 0.005, top]
    rs += [0.0165, 0.010]
    path = np.stack([np.zeros(len(ys)), ys, np.zeros(len(ys))], 1)
    h = tube(path, np.array(rs), 'pelvis', 9, box('grip'), up=[0, 0, 1])
    parts.append(outward(h, np.array([0, 0, 0])))
    return merge(*parts)


def wickets():
    parts = []
    for x in (-0.0952, 0, 0.0952):
        prof = [(0.0, 0.019), (0.62, 0.019), (0.635, 0.0165), (0.645, 0.019), (0.662, 0.019), (0.672, 0.0165), (0.682, 0.019), (0.700, 0.0185), (0.71, 0.013)]
        p = np.array([[x, y, 0] for y, _ in prof])
        parts.append(outward(tube(p, np.array([r for _, r in prof]), 'pelvis', 10, box('stump'), up=[0, 0, 1]), np.array([x, 0.35, 0])))
    for sg in (-1, 1):
        c = sg * 0.0476
        prof = [(-0.055, 0.004), (-0.053, 0.0055), (-0.036, 0.0055), (-0.034, 0.0085), (-0.012, 0.0095), (0, 0.0078), (0.012, 0.0095), (0.034, 0.0085), (0.036, 0.0055), (0.053, 0.0055), (0.055, 0.004)]
        p = np.array([[c + a, 0.7165, 0] for a, _ in prof])
        parts.append(outward(tube(p, np.array([r for _, r in prof]), 'pelvis', 8, box('bail')), np.array([c, 0.7165, 0])))
    return merge(*parts)


def ball(rows=12, cols=20):
    """Radius 1, the seam round the middle (y = 0), raised a little."""
    a = np.concatenate([np.linspace(-np.pi / 2, -0.12, rows // 2), [-0.10, 0, 0.10], np.linspace(0.12, np.pi / 2, rows // 2)])
    k = np.linspace(0, 2 * np.pi, cols, endpoint=False)
    r = 1 + 0.022 * (abs(a) < 0.11)
    P = np.stack([np.stack([rr * np.cos(t) * np.cos(k), np.full(cols, rr * np.sin(t)), rr * np.cos(t) * np.sin(k)], 1) for t, rr in zip(a, r)])
    return outward(grid(P, 'pelvis', box('ball'), wrap=True), np.zeros(3))


def picture():
    A = np.zeros((SIZE, SIZE, 3), np.float32) + rgb('#cdb58a')
    px = lambda n: tuple(int(round(v * SIZE)) for v in AT[n])

    def willow(size, seed, sticker):
        u, v = places(size)
        w, h = size
        line = np.sin((u * 13 + 0.12 * cloud(u.shape, seed, 40)) * 2 * np.pi)
        c = mix(rgb('#d9be8e') + np.zeros((h, w, 3), np.float32), rgb('#b98f58'), 0.30 * smooth(0.45, 1, line))
        c = c * (1 + 0.035 * cloud(u.shape, seed + 1, 1, 9))[..., None]
        c = mix(c, rgb('#ece0c4'), 0.35 * smooth(0.6, 1.8, cloud(u.shape, seed + 2, 18)))
        # stickers
        if sticker == 'face':
            c = mix(c, rgb('#4a24a8'), smooth(0.80, 0.805, v) * (np.abs(u - 0.5) < 0.40) * (v < 0.93))
            c = mix(c, rgb('#12c66a'), (v > 0.785) & (v < 0.80) & (np.abs(u - 0.5) < 0.40))
            # ball marks where the bat meets it
            c = mix(c, rgb('#8d3f34'), 0.55 * smooth(1.6, 2.6, cloud(u.shape, 7, 4) + 1.7 * np.exp(-(((v - 0.30) / 0.14) ** 2) - ((u - 0.5) / 0.35) ** 2)))
        else:
            c = mix(c, rgb('#4a24a8'), (np.abs(u - 0.5) < 0.30) & (v > 0.34) & (v < 0.86))
            c = mix(c, rgb('#12c66a'), (np.abs(u - 0.5) < 0.30) & (((v > 0.31) & (v < 0.34)) | ((v > 0.86) & (v < 0.88))))
            ink, _ = words('MOTIONPLAY', 200)
            m = printed(ink, (v - 0.38) / 0.44, 0.5 + (0.5 - u) / 0.42 * -1)
            c = mix(c, rgb('#f6f6fb'), m)
        c = mix(c, rgb('#e9e4d6'), 0.5 * (v < 0.02))
        return c

    for n, k in (('face', 3), ('spine', 11)):
        x, y, w, h = px(n)
        A[y : y + h, x : x + w] = willow((w, h), k, n)
    x, y, w, h = px('wood')
    A[y : y + h, x : x + w] = rgb('#cfb381') * (1 + 0.05 * cloud((h, w), 5, 1, 7))[..., None]
    x, y, w, h = px('grip')
    u, v = places((w, h))
    c = np.where((v > 0.62)[..., None], rgb('#12b562'), rgb('#1a9b58')) * (1 + 0.06 * cloud(u.shape, 6, 0.7))[..., None]
    c = c * (0.86 + 0.14 * np.abs(np.sin(v * 13.4 * np.pi)))[..., None]
    A[y : y + h, x : x + w] = c
    x, y, w, h = px('stump')
    u, v = places((w, h))
    c = np.broadcast_to(rgb('#dcdad2'), (h, w, 3)) * (1 + 0.04 * cloud(u.shape, 8, 0.8) + 0.03 * np.sin(u * 40 + cloud(u.shape, 9, 12)))[..., None]
    c = mix(c, rgb('#4a24a8'), (v > 0.30) & (v < 0.42))
    c = mix(c, rgb('#8f8468'), 0.7 * smooth(0.10, 0.0, v))
    A[y : y + h, x : x + w] = c
    x, y, w, h = px('bail')
    u, v = places((w, h))
    c = np.where((np.abs(v - 0.5) < 0.22)[..., None], rgb('#f2f3ee'), rgb('#cfcdc6'))
    A[y : y + h, x : x + w] = c
    x, y, w, h = px('ball')
    u, v = places((w, h))
    c = np.broadcast_to(rgb('#f1efe8'), (h, w, 3)) * (1 + 0.025 * cloud(u.shape, 12, 1, 8))[..., None]
    d = np.abs(v - 0.5)
    stitch = (np.sin(u * w * 1.1) > 0.1) & (((d > 0.035) & (d < 0.055)) | ((d > 0.075) & (d < 0.095)))
    c = mix(c, rgb('#1f6b45'), stitch * 0.85)
    c = mix(c, rgb('#8d8a80'), (d < 0.012) * 0.6)
    c = mix(c, rgb('#b9a37c'), 0.4 * smooth(0.9, 2.2, cloud(u.shape, 13, 3, 8)))
    A[y : y + h, x : x + w] = c
    return np.clip(A, 0, 1)


def build(out):
    Image.fromarray((picture() * 255 + 0.5).astype('u1')).save(out / 'gear.webp', quality=88, method=6)
    print('gear.webp', (out / 'gear.webp').stat().st_size // 1024, 'KB')
    things = []
    for name, q in (('Bat', bat()), ('Stumps', wickets()), ('Ball', ball())):
        m = extract([to_blender(name, q)])
        m['ao'] = np.ones(len(m['p'])) if name == 'Ball' else occlusion(m, reach=0.12)
        things.append((name, m))
    plain_glb(out / 'gear.glb', things)
