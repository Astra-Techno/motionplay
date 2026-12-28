"""The second runner: an invented woman, a blend of MakeHuman's sample bodies, not a likeness of
anyone. T-shirt, jeans, trail shoes and a ponytail. Built by build.py like the man."""

import numpy as np

from paint import im, outfit

MIX = {
    'macrodetails/caucasian-female-young': 0.45,
    'macrodetails/african-female-young': 0.2,
    'macrodetails/asian-female-young': 0.35,
    'macrodetails/universal-female-young-averagemuscle-averageweight': 0.55,
    'macrodetails/universal-female-young-maxmuscle-averageweight': 0.25,
    'macrodetails/universal-female-young-averagemuscle-minweight': 0.2,
    'macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions': 0.55,
    'chin/chin-prominent-incr': 0.1,
    'nose/nose-width1-decr': 0.25,
    'mouth/mouth-angles-up': 0.3,
    'eyebrows/eyebrows-angle-up': 0.35,
}
FIGURE = dict(
    shoes='shoes02', hairdo='ponytail01', brow='002', mix=MIX, height=1.69
)


def tone(k=0.42):
    a, b = im('skin_young_asian_female_bare.jpg'), im('skin_young_african_female_bare.jpg')
    c = im('skin_young_caucasian_female_bare.jpg')
    m = a * 0.45 + c * 0.55
    return np.clip(m ** (1 - k) * b**k * np.array([1.12, 1.03, 0.97]), 0, 1)


def coat():
    return outfit(tee=(0.56, 0.12, 0.2), leg=(0.2, 0.235, 0.33), trim=(0.88, 0.78, 0.62))


def swing(p, head):
    """The ponytail swings more towards its end."""
    behind = np.clip((head[2] - 0.03 - p[:, 2]) / 0.05, 0, 1)
    return 3.2 * behind * np.clip((head[1] + 0.1 - p[:, 1]) / 0.25, 0, 1) ** 1.2


LOOK = dict(shoes='shoes02', hairdo='ponytail01', brow='002', tone=tone, coat=coat, boots=(0.95, 0.95, 1.0))
CUT = dict(loose=1.27, soften=14)
