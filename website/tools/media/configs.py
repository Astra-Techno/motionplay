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


def station():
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
    camera_bar((0, -0.03, 1.50 + 1.88 * 9 / 32 + 0.013))
    player_box((0, 0.0, 0.642))
    tube([(0.06, 0.1, 0.66), (0.1, 0.2, 0.8), (0.12, 0.17, 1.2)], 0.005, mat('#07080a', 0.6))
    mark(1.7, 1.3, (0, -1.85, 0), glow=4)
    lights(power=260)
    camera((-2.6, -5.0, 1.5), (0.06, -0.45, 1.0), 48)
    shot(OUT / 'config-station.png', 1600, 1200, 200)


def arena():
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
    # camera on a tripod at the side of the screen's foot
    made(lambda: (tripod(0.86), camera_bar((0, 0, 0.86))), at=(-1.32, -0.42, 0), turn=-14)
    # loudspeakers
    for x in (-1, 1):
        def tower():
            rod((0, 0, 0.02), (0, 0, 1.35), 0.017, mat('#14171c', 0.4, 0.5))
            lathe([(0.2, 0), (0.2, 0.015), (0.03, 0.022)], (0, 0, 0), mat('#14171c', 0.4, 0.5))
            box((0.27, 0.25, 0.46), (0, 0, 1.32), mat('#101318', 0.7), 0.02)
            box((0.24, 0.01, 0.42), (0, -0.125, 1.34), mat('#1c212a', 0.55, 0.6, bump=0.8, scale=900), 0.008)
        made(tower, at=(x * 2.22, 0.15, 0), turn=x * 12)
    mark(2.6, 1.7, (0, -2.75, 0), glow=4)
    lights((-4.5, -4.2, 4.8), (0, 0, 1.2), 330)
    camera((-4.1, -7.6, 2.05), (0.1, -0.55, 1.12), 40)
    shot(OUT / 'config-arena.png', 1600, 1200, 200)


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
    from people import Person, settle_all, spike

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
    camera_bar((0, -0.12, 0.2 + h + 0.06))
    # rack of equipment at the side
    def rack():
        box((0.6, 0.7, 1.15), (0, 0, 0.08), mat('#12151b', 0.5, 0.3), 0.015)
        for i in range(6):
            box((0.5, 0.01, 0.13), (0, -0.353, 0.2 + i * 0.165), mat('#1d222b', 0.4, 0.6), 0.004)
            box((0.012, 0.004, 0.012), (0.2, -0.361, 0.26 + i * 0.165), mat('#38bdf8', glow=12), 0)
    made(rack, at=(w / 2 + 1.15, 0.5, 0), turn=-10)
    mark(3.2, 2.0, (0, -2.7, 0), glow=4, line=0.02)
    p = Person('player', 'male', 0.5, outfit='male_casualsuit04', top='#dfe5ee', legs='#1a2230', shoes='shoes02', hair='short02', height=1.76)
    settle_all([(p, bat(), dict(at=(0.1, -2.7, 0), turn=180 + 62))])
    lights((-6, -5.5, 5.8), (0, 0, 1.6), 620)
    camera((-5.9, -10.4, 2.2), (0.35, -0.5, 1.86), 38)
    shot(OUT / 'config-mega.png', 1600, 1200, 200)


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
