"""Rooms for the six industries and the business pages: concept pictures with real game pictures on
their screens. No such place exists; the people are invented (MakeHuman).

Run: MAKEHUMAN=... HDRI=... GAMES=folder of game pictures python scenes.py OUT [home schools ...]"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from configs import led_wall  # noqa: E402
from kit import *  # noqa: E402,F403
from people import *  # noqa: E402,F403

GAMES = Path(os.environ.get('GAMES', '/tmp/mp-game'))
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/mp-render')
SIZE = (2000, 1250)


def room(x0, x1, y0, h, floor, wall, ceiling='#e9ebee', back=None, left=True, right=True):
    """The far wall is y = 0; y0 < 0 is behind the camera."""
    d = -y0
    plane(x1 - x0, d, ((x0 + x1) / 2, y0 / 2, 0), floor)
    if ceiling:
        c = plane(x1 - x0, d, ((x0 + x1) / 2, y0 / 2, h), mat(ceiling, 0.8), rot=(180, 0, 0))
    w = mat(wall, 0.75, bump=0.05, scale=40) if isinstance(wall, str) else wall
    back = mat(back, 0.75, bump=0.05, scale=40) if isinstance(back, str) else back
    box((x1 - x0, 0.1, h), ((x0 + x1) / 2, 0.05, 0), back or w, 0)
    if left:
        box((0.1, d, h), (x0 - 0.05, y0 / 2, 0), w, 0)
    if right:
        box((0.1, d, h), (x1 + 0.05, y0 / 2, 0), w, 0)
    sk = mat('#f2f3f5', 0.5)
    box((x1 - x0, 0.015, 0.08), ((x0 + x1) / 2, -0.0075, 0), sk, 0.002)


def slat_wall(x0, x1, z0, z1, y=0.0, step=0.045, m=None):
    m = m or slats()
    box((x1 - x0, 0.01, z1 - z0), ((x0 + x1) / 2, y - 0.006, z0), mat('#15110d', 0.9), 0)
    n = int((x1 - x0) / step)
    for i in range(n):
        box((step * 0.6, 0.024, z1 - z0), (x0 + step * (i + 0.5), y - 0.022, z0), m, 0.002, seg=1)


def curtain(x0, x1, z0, z1, y, m, fold=0.14, depth=0.045, turn=0, seed=0):
    r = np.random.default_rng(seed)
    n = max(12, int((x1 - x0) / fold * 10))
    t = np.linspace(0, 1, n)
    ph = np.cumsum(r.uniform(0.7, 1.3, n)) * (x1 - x0) / fold / n * 2 * math.pi
    vs, fs = [], []
    for k, z in enumerate((z0, (z0 + z1) / 2, z1)):
        for i in range(n):
            vs.append((x0 + (x1 - x0) * t[i], y + depth * math.sin(ph[i]) * (1.1 - 0.15 * k), z))
    for k in range(2):
        for i in range(n - 1):
            fs.append((k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i))
    o = solid('curtain', vs, fs, m, smooth=True)
    return o


def side_window(x, y0, y1, z0, z1, bars=3, frame='#20242b'):
    """An opening in the right or left wall is not cut: the wall is left out and built round it."""
    m = mat(frame, 0.4, 0.4)
    for y in np.linspace(y0, y1, bars + 1):
        box((0.07, 0.05, z1 - z0), (x, y, z0), m, 0.004)
    for z in (z0, z1 - 0.05):
        box((0.07, y1 - y0, 0.05), (x, (y0 + y1) / 2, z), m, 0.004)
    p = plane(z1 - z0, y1 - y0, (x + 0.02, (y0 + y1) / 2, (z0 + z1) / 2), mat('#ffffff', 0.0, clear=1.0), rot=(0, 90, 0))
    p.visible_shadow = False


def books(at, n=9, seed=0, h=0.24, turn=0):
    r = np.random.default_rng(seed)

    def go():
        x = 0
        for _ in range(n):
            w = r.uniform(0.018, 0.045)
            c = ['#d9d3c7', '#33475b', '#8a5a44', '#20262e', '#b9b2a4', '#5d6f7f'][r.integers(6)]
            box((w, 0.15, h * r.uniform(0.75, 1)), (x + w / 2, 0, 0), mat(c, 0.7), 0.002)
            x += w + 0.002

    made(go, at=at, turn=turn)


def vase(at, h=0.3, c='#d8d2c6'):
    lathe([(h * 0.18, 0), (h * 0.3, h * 0.25), (h * 0.27, h * 0.55), (h * 0.12, h * 0.82), (h * 0.15, h)], at, mat(c, 0.35))


def pendant(x, y, z, top, power=40, r=0.16, c='#1a1d23', warm='#ffd9ad'):
    rod((x, y, z + 0.2), (x, y, top), 0.004, BLACK(), 8)
    n = 40
    v = [(q * math.cos(2 * math.pi * i / n), q * math.sin(2 * math.pi * i / n), k) for q, k in ((r, 0), (r * 0.75, 0.13), (r * 0.2, 0.2)) for i in range(n)]
    f = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(2) for i in range(n)]
    o = solid('shade', v, f, mat(c, 0.4, 0.4), smooth=True)
    o.location = (x, y, z)
    o = lathe([(0.045, 0), (0.055, 0.03), (0.03, 0.08)], (x, y, z + 0.03), mat(warm, glow=12), 24)
    spot((x, y, z + 0.02), (x, y, 0), power, 110, 0.8, warm, 0.06)


# ---- at home ---------------------------------------------------------------------------------------
def home():
    x0, x1, y0, h = -3.6, 3.7, -7.2, 2.75
    room(x0, x1, y0, h, wood('#a5825a', '#75553a', 0.36, (1.9, 0.18), 90), '#c9c6c0', '#efeeec', back='#8f9299', right=False)
    slat_wall(-1.75, 2.35, 0.0, h, 0.0, m=wood('#9c7a56', '#6d5038', 0.5, (3, 0.5)))
    # window side: wall below and beside, evening outside
    w = mat('#c9c6c0', 0.75)
    box((0.1, -y0, 0.25), (x1 + 0.05, y0 / 2, 0), w, 0)
    box((0.1, -y0, 0.3), (x1 + 0.05, y0 / 2, h - 0.3), w, 0)
    box((0.1, 0.7, h), (x1 + 0.05, -0.35, 0), w, 0)
    side_window(x1, -6.6, -0.7, 0.25, h - 0.3, 4)
    curtain(0, 0.9, 0.02, h - 0.05, 0, mat('#d9d6cf', 0.9, sheen=0.3), 0.12, 0.05).matrix_world = __import__('mathutils').Matrix.Translation((x1 - 0.14, -0.15, 0)) @ __import__('mathutils').Matrix.Rotation(math.radians(-90), 4, 'Z')
    # console and television
    box((3.1, 0.42, 0.34), (0.3, -0.25, 0.18), mat('#23262c', 0.5), 0.006)
    for k in range(1, 4):
        box((0.004, 0.01, 0.33), (0.3 - 1.55 + 3.1 * k / 4, -0.459, 0.185), mat('#0b0d10', 0.8), 0)
    box((3.1, 0.44, 0.02), (0.3, -0.25, 0.52), wood('#b58757', '#8a6239', 0.4), 0.003)
    made(television, GAMES / 'skybound.jpg', 2.2, 1.40, at=(0.3, -0.04, 0))
    for a, b in (((-0.75, -0.045, 0.81), (1.35, -0.045, 0.81)), ((-0.75, -0.045, 2.0), (1.35, -0.045, 2.0))):
        strip(a, b, '#4b8dff', 9, 0.006)
    camera_bar((0.3, -0.07, 1.40 + 2.2 * 9 / 32 + 0.013))
    player_box((-0.65, -0.25, 0.54))
    vase((1.65, -0.24, 0.54), 0.34)
    books((-1.15, -0.25, 0.54), 7, 3)
    # soft things
    plane(3.3, 2.5, (0.35, -2.75, 0.008), carpet('#8d9097', '#a6a8ad'))
    made(sofa, 2.25, mat('#59626f', 0.95, sheen=0.5, bump=0.3, scale=320), at=(-2.55, -2.35, 0), turn=78)
    made(lambda: cushion((0.42, 0.14, 0.42), (0, 0, 0), mat('#b9763f', 0.9, sheen=0.4), round_=0.05), at=(-2.7, -1.62, 0.47), turn=60)
    made(plant, 1.75, '#dfe1e5', 'tree', 3, 84, at=(2.95, -0.62, 0))
    made(floor_lamp, 1.6, 45, at=(-3.1, -1.05, 0))
    for i, (z, k) in enumerate(((1.35, 0.55), (1.35, 0.55))):
        y = -2.1 - i * 0.85
        box((0.03, k * 0.75, k), (x0 + 0.02, y, z - 0.05), mat('#1a1c20', 0.4), 0.003)
        box((0.004, k * 0.66, k * 0.9), (x0 + 0.037, y, z), mat(('#7f94a8', '#c4a77f')[i], 0.8), 0)
    mark(1.5, 1.1, (0.35, -2.75, 0.012), glow=1.6, line=0.012)
    world('sunset', 0.55, 150)
    area((x1 + 0.6, -3.4, 1.6), (0, -3, 0.9), 170, (5.5, 2.2), '#ffe3c8')
    area((-1.2, -6.4, 2.5), (0.2, -2.4, 0.9), 45, (2.4, 1.0), '#eef3ff')
    for x, y in ((-1.8, -1.5), (0.3, -1.3), (2.2, -1.5), (-1.8, -4.4), (0.9, -4.4)):
        downlight(x, y, h, 30, '#fff0df', 80)
    a = cast('teal_woman')
    b = cast('grey_man', top='#a7aeb8', legs='#2b3a52')
    settle_all([(a, lean(1, 20), dict(at=(0.45, -2.75, 0), turn=183)), (b, sit(4, (18, -4)), dict(at=(-2.38, -2.55, 0), turn=70, hips=0.53))])
    camera((-0.7, -6.7, 1.42), (-0.02, -0.3, 1.12), 28)
    shot(OUT / 'scene-home.png', *SIZE, 220, exposure=0.35)


# ---- a school --------------------------------------------------------------------------------------
def desk(w=1.1):
    t = wood('#c9ab80', '#b08f63', 0.45, (2, 0.6))
    box((w, 0.48, 0.022), (0, 0, 0.62), t, 0.004)
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        for y in (-0.18, 0.18):
            rod((x, y, 0), (x, y, 0.62), 0.012, mat('#c4c9d1', 0.35, 0.9))


def school_chair(c='#33506f'):
    m = mat(c, 0.5)
    cushion((0.34, 0.32, 0.02), (0, 0, 0.36), m, round_=0.01)
    cushion((0.33, 0.02, 0.2), (0, 0.17, 0.52), m, tilt=-8, round_=0.01)
    g = mat('#c4c9d1', 0.35, 0.9)
    for x in (-0.15, 0.15):
        rod((x, -0.13, 0), (x, -0.12, 0.36), 0.009, g)
        tube([(x, 0.17, 0), (x, 0.13, 0.36), (x, 0.19, 0.68)], 0.009, g)


def rolling_stand(picture, w=1.9, z=1.32, glow=2.0, m=None):
    m = m or mat('#d7dbe1', 0.35, 0.4)
    television(picture, w, z, glow)
    for x in (-0.42, 0.42):
        box((0.06, 0.04, z + 0.25), (x, 0.03, 0.08), m, 0.008)
        box((0.07, 0.72, 0.05), (x, 0.0, 0.055), m, 0.01)
        for y in (-0.32, 0.32):
            o = lathe([(0.03, 0), (0.03, 0.025)], (x - 0.0125, y, 0.03), mat('#16181c', 0.6), 20)
            o.rotation_euler = (0, math.radians(90), 0)
    box((0.9, 0.3, 0.02), (0, 0.0, 0.52), m, 0.006)
    camera_bar((0, -0.03, z + w * 9 / 32 + 0.013))
    player_box((-0.2, 0, 0.54))


def schools():
    x0, x1, y0, h = -4.6, 4.6, -9.0, 3.1
    room(x0, x1, y0, h, wood('#cdb18a', '#b79a72', 0.34, (2.2, 0.2), 90), '#e4e6e8', '#f4f5f6', back='#dfe3e6', left=False)
    # windows all along the left
    w = mat('#e4e6e8', 0.7)
    box((0.12, -y0, 0.85), (x0 - 0.06, y0 / 2, 0), w, 0)
    box((0.12, -y0, 0.35), (x0 - 0.06, y0 / 2, h - 0.35), w, 0)
    box((0.12, 0.7, h), (x0 - 0.06, -0.35, 0), w, 0)
    side_window(x0, -8.4, -0.7, 0.85, h - 0.35, 6, '#eef0f2')
    box((0.26, 7.7, 0.03), (x0 + 0.1, -4.55, 0.84), mat('#f2f3f4', 0.4), 0.005)
    # back wall: board, shelves
    box((2.6, 0.03, 1.2), (-2.75, -0.02, 0.95), mat('#f7f8fa', 0.12, coat=0.5), 0.006)
    box((2.7, 0.02, 1.3), (-2.75, -0.008, 0.90), mat('#aab1ba', 0.35, 0.8), 0.006)
    t = wood('#d2b78f', '#bd9d72', 0.45, (2, 0.5))
    for x in (2.55, 3.65):
        box((1.06, 0.34, 0.03), (x, -0.18, 0.0), t, 0.003)
        for z in (0.4, 0.8, 1.2):
            box((1.06, 0.34, 0.025), (x, -0.18, z), t, 0.003)
        for q in (-0.53, 0.53):
            box((0.025, 0.34, 1.22), (x + q, -0.18, 0), t, 0.003)
        for k, z in enumerate((0.03, 0.425, 0.825)):
            books((x - 0.45, -0.2, z), 12 + k * 3, int(x * 10) + k, 0.3)
        vase((x + 0.3, -0.18, 1.225), 0.22, '#5d7f8f')
    # paper pictures on the right wall
    r = np.random.default_rng(5)
    for i in range(7):
        for k in range(2):
            c = ['#5b88a8', '#d49a4a', '#6f9c7c', '#b5636a', '#dfe4e8', '#3c5a7d'][r.integers(6)]
            box((0.006, 0.42, 0.3), (x1 - 0.004, -1.2 - i * 0.55, 1.25 + k * 0.42), mat('#ffffff', 0.8), 0)
            box((0.006, 0.36, 0.24), (x1 - 0.008, -1.2 - i * 0.55, 1.28 + k * 0.42), mat(c, 0.8), 0)
    made(rolling_stand, GAMES / 'brain-jump.jpg', 2.15, 1.45, at=(0.35, -0.75, 0))
    for i in range(4):
        made(desk, at=(3.75, -2.1 - i * 1.35, 0), turn=90)
        made(school_chair, at=(3.25, -2.1 - i * 1.35, 0), turn=-90)
    for i in range(2):
        made(desk, at=(-3.9, -4.6 - i * 1.4, 0), turn=90)
        made(school_chair, at=(-3.4, -4.6 - i * 1.4, 0), turn=90)
    plane(4.6, 3.4, (0.35, -3.6, 0.006), carpet('#3d5a78', '#46658a'))
    mark(2.6, 1.3, (0.35, -2.75, 0.01), '#dff1ff', glow=1.3, line=0.016)
    made(plant, 1.3, '#dfe1e5', 'tree', 8, 66, at=(-4.0, -0.75, 0))
    for x in (-2.4, 0.4, 3.0):
        for y in (-2.0, -5.0):
            box((1.5, 0.3, 0.05), (x, y, h - 0.06), mat('#ffffff', glow=2.4), 0.004)
            area((x, y, h - 0.09), (x, y, 0), 34, (1.5, 0.3), '#fff8ee')
    world('park', 0.5, 60)
    area((x0 - 0.8, -4.5, 2.1), (1.5, -3.2, 0.4), 760, (7.6, 2.0), '#fff3df')
    out = [
        # one plays at a time; the next one waits beside the marked floor
        (cast('boy'), jump(58, 60), dict(at=(0.15, -2.75, 0), turn=184, up=0.17)),
        (cast('girl'), stand(3, (-6, -2)), dict(at=(-1.5, -2.35, 0), turn=128)),
        (cast('girl', hair='rehmanpolanski_hair_bun_brown'), floor_sit((10, 0), 'clap'), dict(at=(-0.95, -4.25, 0), turn=172, hips=0.115)),
        (cast('boy', hair='short03'), floor_sit((-8, 0)), dict(at=(0.0, -4.55, 0), turn=184, hips=0.115)),
        (cast('girl', hair='bob01'), floor_sit((6, -4), 'up'), dict(at=(0.95, -4.35, 0), turn=190, hips=0.115)),
        (cast('boy', hair='short04'), floor_sit((-14, 0)), dict(at=(1.85, -4.15, 0), turn=196, hips=0.115)),
        (cast('cream_woman', top='#40607a', legs='#20262f', hair='rehmanpolanski_hair_bun_brown'), tablet((-10, 4)), dict(at=(2.55, -1.75, 0), turn=-52)),
    ]
    settle_all(out)
    camera((-1.25, -7.6, 1.55), (0.5, -1.0, 1.05), 31)
    shot(OUT / 'scene-schools.png', *SIZE, 200, exposure=-0.75)


# ---- a play area -----------------------------------------------------------------------------------
def bay(picture, w=2.0, c='#3b82f6'):
    """One place to play: a panelled wall with a screen, side walls with a lit edge."""
    p = mat('#1b222e', 0.55, bump=0.05, scale=30)
    box((3.1, 0.12, 2.7), (0, 0.06, 0), p, 0.01)
    for x in (-1.6, 1.6):
        box((0.1, 1.7, 2.7), (x, -0.73, 0), p, 0.01)
        strip((x, -1.585, 0.03), (x, -1.585, 2.68), c, 9, 0.011)
    strip((-1.6, -1.585, 2.7), (1.6, -1.585, 2.7), c, 9, 0.011)
    box((2.35, 0.05, 1.65), (0, -0.025, 0.78), mat('#242d3b', 0.4), 0.01)
    made(television, picture, w, 1.6, 2.4, at=(0, -0.05, 0))
    camera_bar((0, -0.08, 1.6 + w * 9 / 32 + 0.013))
    box((3.1, 1.6, 0.012), (0, -0.8, 0), mat('#202836', 0.6), 0)
    mark(1.9, 1.2, (0, -1.6 - 0.75, 0), c, 3.5)
    area((0, -1.2, 2.6), (0, -1.9, 0), 32, (1.6, 0.3), '#dbe8ff')


def play_areas():
    x0, x1, y0, h = -7.5, 7.5, -13, 4.2
    room(x0, x1, y0, h, stone('#4b525e', 0.10, 0.30, scale=0.9), '#1a212d', None, left=False)
    for k in range(5):  # panels on the end wall
        box((0.06, 2.3, 3.4), (x1 - 0.03, -1.3 - k * 2.4, 0.1), mat('#202938', 0.5), 0.015)
    strip((x1 - 0.08, -12, 0.05), (x1 - 0.08, 0, 0.05), '#3b82f6', 5, 0.01)
    box((15, 13, 0.1), (0, -6.5, h), mat('#0c0f15', 0.9), 0)
    pics = ['wall-volley', 'skybound', 'cricket', 'dance-twin']
    for i, x in enumerate((-4.95, -1.65, 1.65, 4.95)):
        made(bay, GAMES / f'{pics[i]}.jpg', c=('#3b82f6', '#38bdf8', '#3b82f6', '#38bdf8')[i], at=(x, 0, 0))
    # ceiling: dark, with long lamps and pipes
    for x in np.arange(-6.5, 7, 2.6):
        box((0.07, 9, 0.05), (x, -5.5, h - 0.55), mat('#f4f8ff', glow=5), 0.004)
        for y in (-2.5, -8.5):
            rod((x, y, h - 0.5), (x, y, h), 0.004, BLACK(), 6)
        area((x, -5.5, h - 0.6), (x, -5.5, 0), 55, (0.1, 9), '#eaf2ff')
    for y in (-2.0, -6.0):
        rod((-7.5, y, h - 0.25), (7.5, y, h - 0.25), 0.11, mat('#232a35', 0.5, 0.6))
    # a place to wait: bench, tables, plants
    def bench(w=2.4):
        box((w, 0.5, 0.36), (0, 0, 0), wood('#b58757', '#8a6239', 0.45), 0.01)
        cushion((w, 0.52, 0.1), (0, 0, 0.36), mat('#2f4a6d', 0.9, sheen=0.3), round_=0.03)
    made(bench, at=(-4.6, -5.6, 0), turn=0)
    made(bench, 2.0, at=(4.4, -6.2, 0), turn=20)
    for q in ((-6.6, -4.4), (6.7, -3.6)):
        made(plant, 1.5, '#39424f', 'palm', int(q[1] * -3), 46, at=(*q, 0))
    world('warehouse', 0.12, 20)
    area((-6, -11, 3.6), (0, -2, 1), 180, (3, 2), '#dfe9ff')
    out = [
        (cast('navy_man', top='#d7dee8'), spike('R'), dict(at=(-4.95, -2.3, 0), turn=176, up=0.12)),
        (cast('sport_woman', top='#2f6f83'), jump(60, 60), dict(at=(-1.6, -2.3, 0), turn=182, up=0.22)),
        (cast('white_man', top='#31486b'), __import__('configs').bat(), dict(at=(1.55, -2.35, 0), turn=236)),
        (cast('wine_woman'), dance(1), dict(at=(4.95, -2.3, 0), turn=184)),
        (cast('grey_man'), stand(4, (-14, 0), True), dict(at=(0.15, -4.35, 0), turn=172)),
        (cast('cream_woman'), pocket((16, 0)), dict(at=(-0.75, -4.55, 0), turn=196)),
        (cast('boy', top='#5a7fa0', height=1.4), cheer(1), dict(at=(2.75, -4.05, 0), turn=164)),
    ]
    settle_all(out)
    camera((-5.0, -8.8, 1.72), (0.35, -1.4, 1.28), 29)
    shot(OUT / 'scene-play-areas.png', *SIZE, 220, exposure=0.55)


# ---- a shopping mall -------------------------------------------------------------------------------
def shopfront(w=5.0, h=3.6, c='#f0e4d2', seed=0):
    """A lit shop behind glass, without any name."""
    r = np.random.default_rng(seed)
    box((w, 0.1, h), (0, 3.0, 0), mat(c, 0.8), 0)
    box((w, 3.0, 0.05), (0, 1.5, 0), stone('#c9c5bd', 0.05, 0.3), 0)
    box((w, 3.0, 0.05), (0, 1.5, h - 0.05), mat('#f5f1ea', 0.8), 0)
    for x in (-w / 2, w / 2):
        box((0.25, 3.0, h), (x, 1.5, 0), mat('#e9e6e0', 0.6), 0.004)
    box((w, 0.3, 0.55), (0, 0.1, h - 0.55), mat('#1d2128', 0.4, 0.3), 0.004)
    strip((-w / 2 + 0.2, -0.055, h - 0.5), (w / 2 - 0.2, -0.055, h - 0.5), '#ffe3bd', 6, 0.008)
    g = plane(w - 0.3, h - 0.6, (0, 0.05, (h - 0.6) / 2), mat('#ffffff', 0.0, clear=1.0), rot=(90, 0, 0))
    g.visible_shadow = False
    for z in (0.7, 1.35, 2.0):
        box((w - 0.8, 0.4, 0.03), (0, 2.75, z), wood('#c6a273', '#a98253', 0.4), 0.003)
        for i in range(int((w - 1) / 0.3)):
            q = r.uniform(0.1, 0.22)
            box((q, 0.2, r.uniform(0.12, 0.36)), (-w / 2 + 0.6 + i * 0.3, 2.72, z + 0.03), mat(['#c9d2dc', '#a8553f', '#2f4a66', '#e4dccb', '#7b8b6f'][r.integers(5)], 0.6), 0.01)
    box((1.6, 0.7, 0.8), (r.uniform(-0.6, 0.6), 1.5, 0), wood('#c6a273', '#a98253', 0.4), 0.006)
    area((0, 1.4, h - 0.1), (0, 1.4, 0), 170, (w - 1, 2), '#ffe6c6')


def malls():
    f = stone('#cfccc6', 0.05, 0.10, (1.2, 1.2), '#a5a29b', 1.1, 0.6)
    plane(30, 30, (0, -6, 0), f)
    # far wall with the screen between two storeys of shops
    white = mat('#eef0f2', 0.5)
    H = 4.4
    for z, k in ((0, 0), (H, 5)):
        for x in (-9.2, 9.2):
            made(shopfront, 5.6, 3.7, seed=int(abs(x) + z + (x > 0)), at=(x, 0.6, z))
    for x in (-9.4, 9.4):  # floor edges of the upper storey, at both sides
        box((6.4, 14, 0.55), (x, -5.6, H - 0.55), white, 0.01)
        made(rail, (0, 0, 0), (0, 13.6, 0), at=(x - np.sign(x) * 3.1, -12.4, H))
        for y in (-1.5, -6.5, -11.5):
            lathe([(0.32, 0), (0.32, H - 0.55)], (x - np.sign(x) * 2.6, y, 0), white, 64)
        for y in (-3.6, -8.8):
            made(shopfront, 4.6, 3.6, '#efe7da', seed=int(-y * 3 + (x > 0)), at=(x + np.sign(x) * 1.6, y, 0), turn=-90 * np.sign(x))
    box((12.6, 0.4, 9.4), (0, 0.8, 0), mat('#3a4250', 0.55), 0.01)
    slat_wall(-6.2, -3.7, 0, 9, 0.62, 0.12)
    slat_wall(3.7, 6.2, 0, 9, 0.62, 0.12)
    box((7.3, 0.8, 0.32), (0, 0.15, 0), mat('#1b2029', 0.4, 0.3), 0.01)
    strip((-3.6, -0.27, 0.03), (3.6, -0.27, 0.03), '#38bdf8', 8, 0.01)
    led_wall(GAMES / 'cricket-wide.jpg', 6.0, 3.5, (0, -0.02, 0.4), glow=2.0)
    box((6.5, 0.2, 0.14), (0, 0.06, 3.92), mat('#1b2029', 0.4, 0.3), 0.01)
    box((0.14, 0.2, 3.62), (-3.1, 0.06, 0.35), mat('#1b2029', 0.4, 0.3), 0.01)
    box((0.14, 0.2, 3.62), (3.1, 0.06, 0.35), mat('#1b2029', 0.4, 0.3), 0.01)
    camera_bar((0, -0.09, 4.06))
    plane(6.4, 4.0, (0, -2.4, 0.006), mat('#223044', 0.55))
    mark(3.4, 2.0, (0, -2.5, 0.01), glow=4, line=0.022)
    # rope posts round the place to play
    for a, b in (((-3.5, -4.6), (-1.2, -4.9)), ((1.2, -4.9), (3.5, -4.6)), ((-3.5, -4.6), (-3.7, -1.6)), ((3.5, -4.6), (3.7, -1.6))):
        for p in (a, b):
            lathe([(0.16, 0), (0.16, 0.015), (0.025, 0.03), (0.022, 0.92), (0.035, 0.95), (0.02, 1.0)], (*p, 0), METAL(), 32)
        m = V((*a, 0.9)).lerp(V((*b, 0.9)), 0.5) - V((0, 0, 0.2))
        tube([(*a, 0.9), m, (*b, 0.9)], 0.014, mat('#1e3a6e', 0.8, sheen=0.4))
    for q, k in (((-5.2, -2.0), 2.6), ((5.2, -2.0), 2.6), ((-5.4, -8.5), 2.2)):
        made(plant, k, '#e9ebee', 'tree', int(k * 9 + q[0]), 110, at=(*q, 0))
    # daylight from the roof
    world('sky', 0.55, 30)
    for y in (-2, -7, -12):
        box((12, 0.25, 0.5), (0, y, 10.4), white, 0.01)
    area((0, -6, 10.8), (0, -5, 0), 2600, (11, 12), '#f3f8ff')
    out = [
        (cast('navy_man', top='#e6ebf2'), __import__('configs').bat(), dict(at=(0.95, -2.6, 0), turn=236)),
        (cast('grey_man', drape=False), stand(3, (-10, -4), True), dict(at=(-2.95, -5.7, 0), turn=164)),
        (cast('cream_woman', hair='bob01'), stand(3, (10, -4)), dict(at=(-2.2, -5.95, 0), turn=180)),
        (cast('boy', top='#4f7ea1', drape=False), point((0, -8)), dict(at=(-1.5, -5.6, 0), turn=172)),
        (cast('teal_woman'), cheer(-1), dict(at=(2.2, -5.65, 0), turn=190)),
        (cast('shirt_man'), pocket((12, -4)), dict(at=(2.95, -5.9, 0), turn=202)),
        (cast('wine_woman', drape=False), stand(3, (-14, 0)), dict(at=(3.8, -6.6, 0), turn=196)),
        (cast('suit_man'), stand(-2, (24, 0)), dict(at=(-6.3, -4.1, 0), turn=120)),
        (cast('suit_woman'), stand(2, (-20, 0)), dict(at=(5.9, -4.6, 0), turn=230)),
    ]
    settle_all(out)
    camera((-3.0, -12.4, 1.8), (0.35, 0, 2.05), 31)
    shot(OUT / 'scene-malls.png', *SIZE, 200, exposure=-0.65)


# ---- an event --------------------------------------------------------------------------------------
def centrepiece(seed=0):
    r = np.random.default_rng(seed)
    lathe([(0.06, 0), (0.045, 0.02), (0.02, 0.1), (0.02, 0.28), (0.09, 0.36)], (0, 0, 0), mat('#d9b36c', 0.25, 1.0), 32)
    for i in range(46):
        a, b = r.uniform(0, 6.28), r.uniform(0, 1)
        q = 0.15 * math.sqrt(b)
        o = lathe([(0.01, 0), (0.032, 0.012), (0.036, 0.03), (0.016, 0.046)], (q * math.cos(a), q * math.sin(a), 0.36 + 0.11 * (1 - b) + r.uniform(0, 0.02)), mat(['#f4efe8', '#eacfc7', '#dfe6ee', '#f7f3ea'][i % 4], 0.7), 10)
    for a in range(5):
        x, y = 0.3 * math.cos(a * 1.256), 0.3 * math.sin(a * 1.256)
        lathe([(0.03, 0), (0.032, 0.07)], (x, y, 0), mat('#ffe2b8', 0.2, clear=0.6), 20)
        lathe([(0.004, 0), (0.007, 0.012), (0.002, 0.03)], (x, y, 0.045), mat('#ffc37a', glow=60), 10)


def events():
    x0, x1, y0, h = -8.5, 8.5, -16, 5.4
    room(x0, x1, y0, h, carpet('#1b2745', '#2c3d66', patch=2.2), '#5a5757', '#8d8882')
    c = mat('#e7e2da', 0.85, sheen=0.4)
    curtain(x0 + 0.1, x1 - 0.1, 0.02, h - 0.3, -0.25, c, 0.22, 0.07)
    box((17, 0.5, 0.35), (0, -0.25, h - 0.35), mat('#efeae2', 0.7), 0.02)
    # uplights on the curtain and the side walls
    for i, x in enumerate(np.linspace(x0 + 0.9, x1 - 0.9, 8)):
        lathe([(0.09, 0), (0.09, 0.16)], (x, -0.75, 0), BLACK(), 24)
        spot((x, -0.72, 0.2), (x, -0.22, 3.6), 900 if i % 2 else 520, 66, 0.9, '#2f6bff' if i % 2 else '#ffa650', 0.06)
    for y in (-3.5, -7, -10.5):
        for x in (x0 + 0.25, x1 - 0.25):
            spot((x, y, 0.2), (x - np.sign(x) * -0.2, y, 3.8), 190, 60, 0.8, '#ffb469', 0.06)
            box((0.12, 1.1, 4.6), (x + np.sign(x) * 0.2, y + 1.7, 0.2), mat('#d9d4cc', 0.6), 0.02)
    # stage and screen
    box((8.6, 2.3, 0.35), (0, -1.75, 0), mat('#151a24', 0.35), 0.01)
    strip((-4.3, -2.91, 0.33), (4.3, -2.91, 0.33), '#38bdf8', 6, 0.008)
    w = 4.8
    screen(GAMES / 'wall-volley.jpg', w, (0, -1.0, 0.75 + w * 9 / 32 + 0.3), glow=2.2, gloss=0.8)
    a = mat('#1a1e25', 0.4, 0.5)
    hh = w * 9 / 16
    for x in (-w / 2 - 0.05, w / 2 + 0.05):
        box((0.1, 0.06, hh + 0.2), (x, -0.98, 0.95), a, 0.006)
        box((0.07, 0.9, 0.05), (x, -0.95, 0.35), a, 0.006)
        rod((x, -0.98, 0.35), (x, -0.98, 1.0), 0.025, a)
    for z in (0.95, 0.75 + hh + 0.3):
        box((w + 0.2, 0.06, 0.1), (0, -0.98, z), a, 0.006)
    camera_bar((0, -1.03, 0.75 + hh + 0.4))
    for x in (-1, 1):
        truss((x * 5.2, -1.5, 0), (x * 5.2, -1.5, 4.5), 0.26)
        for z in (3.4, 4.1):
            o = lathe([(0.09, 0), (0.11, 0.24)], (x * 5.2, -1.75, z), BLACK(), 28)
            o.rotation_euler = (math.radians(60), 0, math.radians(-x * 40))
        spot((x * 5.2, -1.9, 4.1), (x * 0.4, -4.4, 0.5), 420, 34, 0.6, '#dbe7ff')
        spot((x * 5.2, -1.9, 3.4), (x * -1.6, -4.6, 0.5), 240, 34, 0.6, '#7fb0ff')
    mark(3.2, 2.0, (0, -4.5, 0.008), glow=4, line=0.02)
    # chandeliers: rings of small lights
    for x, y in ((-3.9, -6.6), (3.9, -6.6), (0, -9.8)):
        for r_, z in ((0.85, h - 1.35), (0.5, h - 1.05)):
            tube([(x + r_ * math.cos(t), y + r_ * math.sin(t), z) for t in np.linspace(0, 2 * math.pi, 13)[:-1]], 0.014, mat('#d9b36c', 0.25, 1.0), True)
            for t in np.linspace(0, 2 * math.pi, int(r_ * 28))[:-1]:
                lathe([(0.012, 0), (0.02, 0.03), (0.006, 0.075)], (x + r_ * math.cos(t), y + r_ * math.sin(t), z + 0.012), mat('#ffdba8', glow=26), 10)
        for t in (0, 2.09, 4.19):
            rod((x + 0.85 * math.cos(t), y + 0.85 * math.sin(t), h - 1.35), (x, y, h), 0.004, BLACK(), 6)
        d = bpy.data.lights.new('ring', 'POINT')
        d.energy, d.color, d.shadow_soft_size = 110, rgb('#ffd2a0')[:3], 0.7
        link(bpy.data.objects.new('ring', d)).location = (x, y, h - 1.7)
    for i, (x, y) in enumerate(((-4.6, -6.3), (4.6, -6.3), (-5.6, -9.3), (5.4, -9.4), (2.9, -11.2))):
        made(round_table, 0.8, at=(x, y, 0))
        made(centrepiece, i, at=(x, y, 0.752))
        for t in range(6):
            q = math.radians(t * 60 + 20 * i)
            made(banquet_chair, at=(x + 1.2 * math.cos(q), y + 1.2 * math.sin(q), 0), turn=math.degrees(q) - 90)
    world('hall', 0.05)
    area((0, -12, 5), (0, -5, 0), 110, (6, 3), '#ffe6c8')
    out = [
        (cast('shirt_man', legs=None), spike('R'), dict(at=(-0.55, -4.5, 0), turn=178, up=0.14)),
        (cast('dress_woman'), cheer(1), dict(at=(0.95, -4.45, 0), turn=190)),
        (cast('suit_man'), drink((-12, 0)), dict(at=(-2.5, -6.0, 0), turn=158)),
        (cast('dress_woman', hair='bob02', tone=0.4), stand(3, (14, 0)), dict(at=(-1.75, -6.35, 0), turn=182)),
        (cast('suit_old'), stand(-3, (8, 0), True), dict(at=(2.35, -5.95, 0), turn=200)),
        (cast('suit_man', hair='short02', tone=0.6, height=1.72), cheer(-1), dict(at=(3.05, -6.6, 0), turn=196)),
        (cast('suit_woman'), pocket((-10, 0)), dict(at=(1.55, -6.75, 0), turn=188)),
    ]
    settle_all(out)
    camera((-2.9, -13.6, 1.85), (0.1, -1.5, 1.95), 30)
    shot(OUT / 'scene-events.png', *SIZE, 240, exposure=0.45)


# ---- a company -------------------------------------------------------------------------------------
def corporate():
    x0, x1, y0, h = -6.2, 6.2, -12, 3.5
    room(x0, x1, y0, h, stone('#5c626c', 0.08, 0.26, scale=0.8), '#d6d9dd', None, back='#232a36', left=False)
    # open ceiling with lines of light
    box((13, 12.5, 0.1), (0, -6, h), mat('#1a1e26', 0.9), 0)
    for x in np.arange(-5.2, 5.6, 1.3):
        box((0.05, 11, 0.12), (x, -6, h - 0.32), mat('#2a303b', 0.6), 0.004)
    for x in (-3.25, 0.65, 4.55):
        box((0.06, 9, 0.03), (x, -5.6, h - 0.36), mat('#f6f9ff', glow=7), 0.003)
        area((x, -5.6, h - 0.4), (x, -5.6, 0), 95, (0.12, 9), '#f0f5ff')
    # windows on the left: a town in the evening
    m = mat('#1f242d', 0.4, 0.5)
    side_window(x0, -11.6, -0.1, 0.05, h, 7, '#1f242d')
    # screen wall with wood beside it
    slat_wall(-6.1, -3.0, 0.0, h, 0.0, 0.07)
    slat_wall(3.0, 6.1, 0.0, h, 0.0, 0.07)
    led_wall(GAMES / 'skybound-2.jpg', 5.0, 2.8125, (0, -0.12, 0.35), cell=0.625, glow=2.0)
    camera_bar((0, -0.2, 3.18))
    plane(6.2, 4.6, (0, -3.2, 0.006), carpet('#28374f', '#334561'))
    mark(2.8, 1.7, (0, -2.7, 0.012), glow=3, line=0.018)
    # a glass room at the right
    def meeting():
        for a, b in (((0, 0), (0, -4.2)),):
            for i in range(3):
                g = plane(1.38, 2.7, (0, -0.7 - i * 1.4, 1.35), mat('#ffffff', 0.0, clear=1.0), rot=(90, 0, 90))
                g.visible_shadow = False
            for i in range(4):
                box((0.05, 0.05, 2.75), (0, -i * 1.4, 0), m, 0.004)
            box((0.06, 4.25, 0.06), (0, -2.1, 2.7), m, 0.004)
    made(meeting, at=(4.2, -4.6, 0))
    # lounge
    s = mat('#38465c', 0.95, sheen=0.5, bump=0.3, scale=320)
    made(sofa, 1.9, s, at=(-4.4, -4.6, 0), turn=70)
    made(lambda: (lathe([(0.3, 0), (0.3, 0.025)], (0, 0, 0.42), mat('#e4e7ec', 0.3)), rod((0, 0, 0), (0, 0, 0.42), 0.02, BLACK()), lathe([(0.18, 0), (0.18, 0.012)], (0, 0, 0), BLACK())), at=(-3.1, -5.3, 0))
    for q in ((-5.5, -1.1), (5.4, -1.0)):
        made(plant, 1.7, '#39424f', 'tree', int(q[0] * -4 + 40), 84, at=(*q, 0))
    for k, x in enumerate((2.1, 2.9, 3.7)):
        made(stool, 0.72, at=(x + 0.3, -7.4 + 0.1 * k, 0))
    world('city', 0.4, 130)
    area((x0 - 1, -5.5, 2.2), (0, -4, 0.8), 330, (9, 2.6), '#cfe0ff')
    out = [
        # one plays at a time, the colleagues watch
        (cast('shirt_man'), lean(-1, 20), dict(at=(0.05, -2.7, 0), turn=182)),
        (cast('teal_woman', top='#dfe5ec', legs='#1d2430'), stand(3, (-6, -2)), dict(at=(-2.0, -2.75, 0), turn=122)),
        (cast('suit_man', hair='short01'), stand(3, (-8, 0), True), dict(at=(-2.2, -4.9, 0), turn=160)),
        (cast('suit_woman'), cheer(1), dict(at=(2.05, -4.75, 0), turn=196)),
        (cast('grey_man', top='#e5e8ed', legs='#1b222d', drape=False), pocket((8, 0)), dict(at=(2.85, -5.1, 0), turn=205)),
        (cast('cream_woman', top='#8fa3b8', legs='#232a36', drape=False), sit(6, (-14, 0), 'clap'), dict(at=(-4.2, -4.75, 0), turn=60, hips=0.53)),
    ]
    settle_all(out)
    camera((1.9, -9.6, 1.6), (-0.75, -0.6, 1.52), 26)
    shot(OUT / 'scene-corporate.png', *SIZE, 220, exposure=0.3)


# ---- somebody's business ---------------------------------------------------------------------------
def business():
    """A headline stands on the left: there is only a dark wall and the low counter."""
    x0, x1, y0, h = -6.5, 8, -10, 3.6
    room(x0, x1, y0, h, stone('#565d69', 0.08, 0.28, scale=0.8), '#1c2330', None, right=False)
    box((14.5, 10, 0.1), (0.75, -5, h), mat('#0d1117', 0.9), 0)
    slat_wall(-6.4, 0.55, 0.0, h, 0.0, 0.07, wood('#4d3a29', '#33261b', 0.6, (3, 0.5)))
    for i, x in enumerate((2.35, 5.65)):
        made(bay, GAMES / ('cricket.jpg', 'wall-volley.jpg')[i], 2.05, c='#38bdf8', at=(x, 0, 0))
    for x in (-3.2, -0.4, 2.4, 5.2):
        box((0.06, 7, 0.04), (x, -5.2, h - 0.4), mat('#f4f8ff', glow=5), 0.004)
        area((x, -5.2, h - 0.45), (x, -5.2, 0), 18 if x < 0 else 60, (0.1, 7), '#eaf2ff')
    # the counter
    def counter():
        box((1.7, 0.62, 1.02), (0, 0, 0), mat('#222b39', 0.45), 0.02)
        box((1.8, 0.72, 0.04), (0, 0, 1.02), wood('#b58757', '#8a6239', 0.35), 0.006)
        strip((-0.82, -0.32, 0.06), (0.82, -0.32, 0.06), '#38bdf8', 8, 0.008)
        box((0.24, 0.02, 0.17), (-0.45, 0.02, 1.07), mat('#0c0f14', 0.2, coat=1), 0.01, tilt=-18)
        vase((0.62, 0.05, 1.06), 0.2, '#dfe3e8')
    made(counter, at=(-1.75, -4.6, 0), turn=40)
    made(plant, 1.5, '#39424f', 'tree', 21, 78, at=(-3.4, -1.0, 0))
    world('warehouse', 0.12, 20)
    area((-1.0, -8.6, 3.0), (0.45, -5.35, 1.3), 170, (1.6, 1.2), '#fff2e2')
    area((3.6, -7.0, 2.8), (0.45, -5.35, 1.3), 80, (0.6, 2.0), '#8fbcff')
    configs = __import__('configs')
    batter = cast('navy_man', top='#d7dee8')
    out = [
        (cast('shirt_man', height=1.77), tablet((-16, 2)), dict(at=(0.55, -5.35, 0), turn=-14)),
        (batter, batter.both_feet(configs.bat()), dict(at=(2.75, -2.35, 0), turn=236)),
    ]
    settle_all(out)
    configs.bat_in_hands(configs.bat_object(), batter, (0.30, 0.55, 0.80), 236)
    hand = out[0][0].where
    at = (V(hand['handL']) + V(hand['handR'])) / 2 + V((0.02, -0.09, 0.05))
    o = box((0.25, 0.008, 0.18), at - V((0, 0, 0.05)), mat('#0d1015', 0.25, 0.4), 0.004, turn=-14, tilt=-52)
    camera((0.1, -9.3, 1.6), (0.1, -2.0, 1.22), 34, focus=(0.55, -5.3, 1.4), stop=3.2)
    shot(OUT / 'business.png', *SIZE, 240, exposure=0.5)


# ---- the demonstration on this website: an ordinary laptop ----------------------------------------
def laptop(picture, w=0.46):
    m = mat('#9aa1ab', 0.35, 0.85)
    d, h = w * 0.68, w * 9 / 16
    box((w + 0.012, d, 0.014), (0, -d / 2, 0), m, 0.006)
    box((w * 0.86, d * 0.42, 0.002), (0, -d * 0.36, 0.0135), mat('#14171c', 0.6), 0.002)
    box((w * 0.32, d * 0.3, 0.001), (0, -d * 0.78, 0.0142), mat('#868d97', 0.3, 0.8), 0.002)
    c, k = math.cos(math.radians(14)), math.sin(math.radians(14))
    z = 0.016 + (h / 2 + 0.012) * c
    box((w + 0.012, 0.006, h + 0.02), (0, k * 0.01 + 0.004, 0.014), m, 0.004, tilt=-14)
    screen(picture, w, (0, (h / 2 + 0.012) * k - 0.0035, z), glow=1.6, gloss=0.2, tilt=-14)


def live():
    """A grown-up at home or in a small office, moving in front of a laptop; the twin does the same."""
    from people import deg, sides  # noqa: F401
    from motion import idle

    x0, x1, y0, h = -3.4, 3.6, -7, 2.8
    room(x0, x1, y0, h, wood('#b48e62', '#8d6b45', 0.36, (1.9, 0.18), 90), '#d8d9d8', '#f2f2f0', back='#c3cad2', left=False)
    w = mat('#d8d9d8', 0.75)
    box((0.1, 7, 0.4), (x0 - 0.05, -3.5, 0), w, 0)
    box((0.1, 7, 0.3), (x0 - 0.05, -3.5, h - 0.3), w, 0)
    side_window(x0, -6.4, -0.5, 0.4, h - 0.3, 4, '#e6e8ea')
    curtain(0, 0.8, 0.02, h - 0.05, 0, mat('#eceae4', 0.9, sheen=0.3), 0.12, 0.05).matrix_world = __import__('mathutils').Matrix.Translation((x0 + 0.14, -0.2, 0)) @ __import__('mathutils').Matrix.Rotation(math.radians(-90), 4, 'Z')
    # a desk against the wall, the laptop on two books
    box((1.9, 0.72, 0.035), (-0.1, -0.42, 0.74), wood('#c39c6c', '#9c7748', 0.4, (2, 0.6)), 0.006)
    for x in (-0.98, 0.78):
        for y in (-0.72, -0.12):
            rod((x, y, 0), (x, y, 0.74), 0.018, mat('#1d2128', 0.4, 0.5))
    for q, (a, c) in enumerate(((0.34, '#31475e'), (0.31, '#d9d3c7'), (0.33, '#8a5a44'))):
        box((a, 0.25, 0.045), (-0.1, -0.40, 0.775 + 0.046 * q), mat(c, 0.7), 0.003, turn=3 * q - 3)
    made(laptop, GAMES / 'dance-twin-up.jpg', at=(-0.1, -0.30, 0.914), turn=-4)
    vase((0.60, -0.3, 0.775), 0.24, '#e8e4dc')
    box((0.09, 0.09, 0.095), (-0.70, -0.5, 0.775), mat('#eef0f2', 0.3), 0.03)
    box((1.5, 0.2, 0.03), (0.9, -0.1, 1.78), wood('#c39c6c', '#9c7748', 0.4), 0.004)
    books((0.3, -0.1, 1.81), 12, 5)
    vase((1.35, -0.1, 1.81), 0.2, '#6f879c')
    for x, c in ((-1.62, '#8fa3b5'), (-1.0, '#d0b48c')):
        box((0.5, 0.025, 0.66), (x, -0.015, 1.42), mat('#f5f5f3', 0.5), 0.003)
        box((0.36, 0.006, 0.5), (x, -0.03, 1.5), mat(c, 0.8), 0)
    made(plant, 1.75, '#eceff2', 'tree', 9, 84, at=(1.75, -0.62, 0))
    plane(2.8, 2.2, (0.35, -2.1, 0.008), carpet('#b8bfc7', '#cdd2d8'))
    world('studio', 0.55, 60)
    area((x0 - 0.7, -3.2, 1.7), (0, -2.2, 1.0), 260, (5.4, 2.1), '#fff6ea')
    area((2.6, -5.6, 2.5), (0.3, -1.9, 1.1), 45, (1.6, 1.2), '#dfe9f6')
    p = idle(0, 12)
    p.update(chest=deg(-5), head=deg(-4), armL=deg(-14, 0, 122), foreL=deg(-26), armR=deg(-14, 0, -122), foreR=deg(-26))
    p.update(thighL=deg(-10, 0, 20), shinL=deg(16), footL=deg(-4, 0, -14), thighR=deg(-10, 0, -20), shinR=deg(16), footR=deg(-4, 0, 14))
    a = cast('grey_man', top='#3f6f8f', legs='#273142', drape=True)
    settle_all([(a, p, dict(at=(0.55, -1.95, 0), turn=176))])
    camera((-1.28, -4.2, 1.5), (0.10, -0.9, 1.13), 39)
    shot(OUT / 'live.png', 1600, 900, 220, exposure=0.1)


if __name__ == '__main__':
    for n in sys.argv[2:] or ['home', 'schools', 'play_areas', 'malls', 'events', 'corporate', 'business', 'live']:
        fresh()
        globals()[n]()
