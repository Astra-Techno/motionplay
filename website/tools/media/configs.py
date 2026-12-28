"""The three installations on a dark studio ground: concept pictures, nothing of this has been built.

Run: MAKEHUMAN=... HDRI=... GAMES=folder of game pictures python configs.py OUT [station arena mega]"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kit import *  # noqa: E402,F403

GAMES = Path(os.environ.get('GAMES', '/tmp/mp-game'))
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/mp-render')


def studio(depth=5.5, glow='#1d4ed8', power=260, at=0.0, height=1.6):
    """A dark floor that runs up into a dark wall, with one soft pool of blue light behind."""
    r, w = 1.6, 16
    pts = [(-14, 0)] + [(depth - r, 0)] + [(depth - r + r * math.sin(a), r - r * math.cos(a)) for a in np.linspace(0, math.pi / 2, 14)[1:]] + [(depth, 9)]
    v = [(x, y, z) for y, z in pts for x in (-w, w)]
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(pts) - 1)]
    c = stone('#3a4250', 0.05, 0.42, scale=0.7)
    c.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.25
    solid('cove', v, f, c, smooth=True)
    # a round pool of light on the wall, brightest behind the thing itself
    for k, a, c in ((1.0, 105, glow), (0.35, 60, '#38bdf8')):
        s = spot((at, depth - 4.2, height + 2.2), (at, depth, height), power * k * 5, a, 1.0, c, 0.4)
        s.visible_glossy = False
    world(None, 0.6, colour='#0b1220')


def lights(key=(-3.6, -3.4, 4.2), to=(0, 0, 1), power=260):
    """A wide lamp above and in front, and two narrow ones from behind that draw the edges."""
    area((key[0] * 0.4, key[1], key[2] + 0.6), to, power, (3.0, 1.4), '#f2f6ff', spread=110)
    k = key[2] / 4.2
    area((3.4 * k, 1.9 * k, 2.6 * k), to, power * 0.55, (0.3, 2.6 * k), '#a9ceff', spread=100)
    area((-3.6 * k, 1.9 * k, 2.4 * k), to, power * 0.7, (0.3, 2.6 * k), '#dbe8ff', spread=120)


def eye(at):
    """The camera that follows the player, large enough to be seen: a bar with a lens and a line of light."""
    x, y, z = at
    box((0.46, 0.10, 0.095), at, mat('#12151b', 0.32, 0.4), 0.03)
    for prof, m in (([(0.040, 0), (0.040, 0.012), (0.030, 0.014)], mat('#05070a', 0.05, 0.2, coat=1)), ([(0.046, 0), (0.046, 0.006), (0.041, 0.006), (0.041, 0)], mat('#38bdf8', glow=9))):
        o = lathe(prof, (x, y - 0.05, z + 0.048), m, 48)
        o.rotation_euler = (math.radians(90), 0, 0)
    for k in (-0.15, 0.15):
        box((0.09, 0.004, 0.008), (x + k, y - 0.052, z + 0.044), mat('#38bdf8', glow=9), 0)


def seen(name, size, middle, player):
    """The same view for all three: one lens, one angle, the eye at a standing person's height, lamps in the same
    places. size: metres the picture is wide at the installation."""
    d = size * 40 / 36
    a = math.radians(27)
    x, y, z = middle
    lights((-0.42 * size, -0.42 * size, 0.42 * size + 1.0), (x, y, z), 19 * size ** 1.45)
    px, py = player
    for at, to, w, dim, c, sp in (((px - 2.6, py - 3.2, 3.0), 1.2, 42, (1.2, 1.2), '#ffeedd', 55), ((px + 2.4, py + 1.2, 3.2), 1.2, 95, (0.5, 1.6), '#9cc8ff', 70)):
        area(at, (px, py, to), w, dim, c, spread=sp).visible_glossy = False
    camera((x - d * math.sin(a), y - d * math.cos(a), 1.6), (x, y, z), 40)
    shot(OUT / f'{name}.png', 1600, 1200, 200)


def player(who, pose, at, turn, up=0.0):
    from people import settle_all

    settle_all([(who, pose, dict(at=(*at, up), turn=turn))])


def station():
    from motion import at as moved
    from people import cast

    studio(4.2, power=230)
    # stand
    m = mat('#171b22', 0.36, 0.55)
    box((1.05, 0.62, 0.028), (0, 0.06, 0.03), m, 0.012)
    for x in (-0.46, 0.46):
        for y in (-0.18, 0.30):
            lathe([(0.026, 0), (0.026, 0.03)], (x, y, 0), mat('#090a0c', 0.7), 20)
    for x in (-0.17, 0.17):
        box((0.07, 0.045, 1.72), (x, 0.13, 0.05), m, 0.01)
    box((0.62, 0.40, 0.022), (0, 0.02, 0.62), m, 0.01)
    box((0.66, 0.04, 0.42), (0, 0.10, 1.30), m, 0.008)
    television(GAMES / 'skybound.jpg', 1.88, 1.50)
    eye((0, -0.03, 1.50 + 1.88 * 9 / 32 + 0.013))
    player_box((0, 0.0, 0.642))
    tube([(0.06, 0.1, 0.66), (0.1, 0.2, 0.8), (0.12, 0.17, 1.2)], 0.005, mat('#07080a', 0.6))
    mark(1.7, 1.3, (0.35, -1.85, 0), glow=4)
    pose, up, _ = moved(0.95 + 0.62, [(0.95, 'jump')], high=0.30)
    player(cast('sport_woman', top='#2f6f83', shoes='shoes02', fine=2), pose, (0.45, -1.8), 182, up)
    seen('config-station', 4.3, (0.12, -0.75, 1.02), (0.45, -1.8))


def arena():
    from people import cast, spike

    studio(5.2, power=300)
    a = mat('#b9bfc8', 0.3, 1.0)
    w, h, z = 3.3, 3.3 * 9 / 16, 0.95
    y = 0.4
    # folding frame with a stretched screen
    b = 0.09
    for x in (-1, 1):
        box((0.045, 0.045, h + 2 * b), (x * (w / 2 + b - 0.02), y + 0.03, z - b), a, 0.006)
        rod((x * (w / 2 + b - 0.02), y + 0.03, 0.03), (x * (w / 2 + b - 0.02), y + 0.03, z), 0.02, a)
        box((0.05, 1.15, 0.035), (x * (w / 2 + b - 0.02), y + 0.05, 0), a, 0.008)
        rod((x * (w / 2 + b - 0.02), y + 0.55, 0.03), (x * (w / 2 + b - 0.02), y + 0.05, z + 0.5), 0.014, a)
    for q in (z - b, z + h + b - 0.045):
        box((w + 2 * b, 0.045, 0.045), (0, y + 0.03, q), a, 0.006)
    box((w + 2 * b - 0.05, 0.006, h + 2 * b - 0.05), (0, y + 0.002, z - b + 0.025), mat('#08090b', 0.9), 0.001)
    screen(GAMES / 'wall-volley.jpg', w, (0, y - 0.004, z + h / 2), glow=1.7, gloss=0.8)
    # short-throw projector on its case, in front and low
    c = mat('#11141a', 0.6, 0.1, bump=0.2, scale=200)
    box((0.62, 0.46, 0.36), (0, -0.95, 0), c, 0.012)
    for x in (-0.31, 0.31):
        for s in (-0.23, 0.23):
            rod((x, -0.95 + s, 0.01), (x, -0.95 + s, 0.35), 0.013, a)
    for q in (0.005, 0.355):
        for s in (-0.23, 0.23):
            rod((-0.31, -0.95 + s, q), (0.31, -0.95 + s, q), 0.013, a)
    box((0.42, 0.34, 0.13), (0, -0.95, 0.375), mat('#e7eaf0', 0.35), 0.03)
    o = lathe([(0.045, 0), (0.05, 0.01), (0.036, 0.018)], (0.09, -0.86, 0.505), mat('#0a0d14', 0.05, coat=1), 32)
    area((0.09, -0.86, 0.53), (0, y, 1.6), 2.0, (0.03, 0.03), '#bcd8ff')
    # the camera sits in the middle of the frame's upper edge
    eye((0, y - 0.02, z + h + b))
    # loudspeakers
    for x in (-1, 1):
        def tower():
            rod((0, 0, 0.02), (0, 0, 1.35), 0.017, mat('#14171c', 0.4, 0.5))
            lathe([(0.2, 0), (0.2, 0.015), (0.03, 0.022)], (0, 0, 0), mat('#14171c', 0.4, 0.5))
            box((0.27, 0.25, 0.46), (0, 0, 1.32), mat('#101318', 0.7), 0.02)
            box((0.24, 0.01, 0.42), (0, -0.125, 1.34), mat('#1c212a', 0.55, 0.6, bump=0.8, scale=900), 0.008)
        made(tower, at=(x * 2.22, 0.15, 0), turn=x * 12)
    mark(2.6, 1.7, (0.5, -2.75, 0), glow=4)
    player(cast('navy_man', top='#cf6a2c', legs='#1a2130', hair='short04', fine=2), spike('R'), (0.75, -2.7), 182, 0.28)
    seen('config-arena', 6.6, (0.2, -1.0, 1.32), (0.75, -2.7))


def led_wall(picture, w, h, at=(0, 0, 0), cell=0.5, glow=2.2, back=True):
    """Cabinets of half a metre on a frame; thin seams show between them."""
    x0, y0, z0 = at
    nx, nz = round(w / cell), round(h / cell)
    screen(picture, w, (x0, y0 - 0.001, z0 + h / 2), h=h, glow=glow, gloss=0.55)
    m = mat('#1a1e26', 0.45, 0.5)
    for i in range(nx):
        for k in range(nz):
            box((cell - 0.004, 0.075, cell - 0.004), (x0 - w / 2 + cell * (i + 0.5), y0 + 0.0385, z0 + cell * k + 0.002), m, 0.004, seg=1)
    s = mat('#05070a', 0.6)
    for i in range(1, nx):
        box((0.0028, 0.002, h), (x0 - w / 2 + cell * i, y0 - 0.0025, z0), s, 0)
    for k in range(1, nz):
        box((w, 0.002, 0.0028), (x0, y0 - 0.0025, z0 + cell * k - 0.0014), s, 0)


def mega():
    from people import cast

    studio(7.5, power=420, height=2.4)
    w, h = 6.0, 3.5
    box((w + 0.3, 0.9, 0.2), (0, 0.25, 0), mat('#10131a', 0.5), 0.01)
    box((w + 0.26, 0.004, 0.012), (0, -0.203, 0.16), mat('#38bdf8', glow=10), 0)
    led_wall(GAMES / 'cricket-wide.jpg', w, h, (0, 0, 0.2), glow=1.5)
    for x in (-w / 2 - 0.22, w / 2 + 0.22):
        truss((x, 0.12, 0), (x, 0.12, h + 0.55), 0.24)
    truss((-w / 2 - 0.22, 0.12, h + 0.6), (w / 2 + 0.22, 0.12, h + 0.6), 0.24)
    for x in (-2.4, -0.8, 0.8, 2.4):
        rod((x, -0.05, h + 0.36), (x, -0.05, h + 0.48), 0.016, BLACK())
        o = lathe([(0.075, 0), (0.09, 0.2), (0.06, 0.24)], (x, -0.12, h + 0.18), BLACK(), 28)
        o.rotation_euler = (math.radians(28), 0, 0)
        spot((x, -0.2, h + 0.3), (x * 0.9, -2.6, 0), 130, 46, 0.7, '#cfe3ff')
    eye((0, -0.12, 0.2 + h + 0.03))
    # rack of equipment at the side
    def rack():
        box((0.6, 0.7, 1.15), (0, 0, 0.08), mat('#12151b', 0.5, 0.3), 0.015)
        for i in range(6):
            box((0.5, 0.01, 0.13), (0, -0.353, 0.2 + i * 0.165), mat('#1d222b', 0.4, 0.6), 0.004)
            box((0.012, 0.004, 0.012), (0.2, -0.361, 0.26 + i * 0.165), mat('#38bdf8', glow=12), 0)
    made(rack, at=(w / 2 + 1.15, 0.5, 0), turn=-10)
    mark(3.2, 2.0, (0.6, -2.7, 0), glow=4, line=0.02)
    p = cast('navy_man', top='#e6ebf2', legs='#1a2130', hair='short04', fine=2)
    player(p, bat(), (0.95, -2.7), 236)
    bat_in_hands(bat_object(), p, (0.30, 0.55, 0.80), 236)
    seen('config-mega', 9.6, (0.35, -0.9, 1.92), (0.95, -2.7))


def bat_object():
    """A plain bat without any sign on it; its handle's middle is the origin, the blade goes along +z."""
    wood_ = wood('#e0c08c', '#c79f66', 0.42, (0.3, 0.05))
    grip = mat('#1f2937', 0.7)
    e = link(bpy.data.objects.new('bat', None))
    parts = [box((0.104, 0.042, 0.53), (0, 0, 0.17), wood_, 0.014), rod((0, 0, -0.13), (0, 0, 0.18), 0.0155, grip)]
    for o in parts:
        o.parent = e
    return e


def bat_in_hands(thing, p, d, turn):
    """Lays the bat into both hands; d: where the blade points, seen from the player. Gives the blade's end."""
    from mathutils import Matrix

    a = math.radians(turn)
    c, s_ = math.cos(a), math.sin(a)
    h = [np.array(p.where['hand' + s]) + 0.30 * (np.array(p.where['hand' + s]) - np.array(p.where['fore' + s])) for s in 'LR']
    mid = V((h[0] + h[1]) / 2)
    z = V((d[0] * c - d[1] * s_, d[0] * s_ + d[1] * c, d[2])).normalized()
    y = V((s_, -c, 0.2))
    x = y.cross(z).normalized()
    y = z.cross(x)
    thing.rotation_mode = 'QUATERNION'
    thing.matrix_world = Matrix(((x.x, y.x, z.x, mid.x), (x.y, y.y, z.y, mid.y), (x.z, y.z, z.z, mid.z), (0, 0, 0, 1)))
    return mid + z * 0.72


def bat():
    """A cricket swing without a bat: both hands together, high in the follow-through."""
    from people import deg

    return dict(
        pelvis=deg(10, -30), spine=deg(4, -10), chest=deg(4, -26), neck=deg(-6, 22), head=deg(-8, 30),
        clavicleL=deg(0, 0, 10), clavicleR=deg(0, 0, -6), armL=deg(-104, -34, 26), foreL=deg(-52, 0, 0), armR=deg(-86, 34, 10), foreR=deg(-74, 0, 0),
        thighL=deg(-40, 0, 16), shinL=deg(40), footL=deg(-4, 0, -14), thighR=deg(-6, 0, -22), shinR=deg(26), footR=deg(6, 0, 12),
    )


if __name__ == '__main__':
    for n in sys.argv[2:] or ['station', 'arena', 'mega']:
        fresh()
        globals()[n]()
