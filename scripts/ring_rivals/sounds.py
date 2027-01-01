"""Ring Rivals' own sounds, made from sums of tones and noise. Run: python scripts/ring_rivals/sounds.py"""
import wave
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'apps/web/src/games/ring-rivals/sounds'
R = 22050
r = np.random.default_rng(5)
T = lambda s: np.arange(int(s * R)) / R


def save(name, a, peak=0.85):
    OUT.mkdir(exist_ok=True)
    a = a / np.abs(a).max() * peak
    n = 200
    a[-n:] *= np.linspace(1, 0, n)
    with wave.open(str(OUT / f'{name}.wav'), 'wb') as w:
        w.setparams((1, 2, R, len(a), 'NONE', ''))
        w.writeframes((a * 32767).astype('<i2').tobytes())


def low(a, k):
    out = np.zeros_like(a); y = 0.0
    for i, x in enumerate(a):
        y += k * (x - y); out[i] = y
    return out


# The ring's bell, struck twice.
def strike(t):
    return sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, g, d in ((622, 1, 2.4), (1244, 0.5, 3.2), (1710, 0.6, 3.6), (2490, 0.35, 5), (3380, 0.25, 7), (5010, 0.12, 12)))
t = T(1.5); bell = strike(t); k = int(0.22 * R); bell[k:] += strike(t)[:-k]
bell += np.exp(-t * 300) * r.normal(0, 0.5, len(t)); save('bell', bell)
# A glove on a tin chest: a thud, a short clank.
t = T(0.42)
hit = 1.5 * np.sin(2 * np.pi * (62 * t + 46 * (1 - np.exp(-t * 26)) / 26 * 1.6)) * np.exp(-t * 13)
hit += low(r.normal(0, 1, len(t)), 0.35) * np.exp(-t * 60) * 1.6
hit += sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, g, d in ((431, 0.30, 16), (688, 0.22, 20), (1130, 0.14, 26), (1893, 0.10, 34)))
save('hit', hit)
# On its guard: duller and shorter.
t = T(0.2); save('guard', low(r.normal(0, 1, len(t)), 0.12) * np.exp(-t * 38) * 2 + np.sin(2 * np.pi * 120 * t) * np.exp(-t * 30), 0.6)
# The glove heats up: a tone that climbs.
t = T(0.8); f = 210 + 420 * (t / 0.8) ** 1.6; p = 2 * np.pi * np.cumsum(f) / R
save('windup', (np.sin(p) + 0.35 * np.sin(2 * p) + 0.12 * np.sin(3 * p)) * np.minimum(1, t * 12) * (0.35 + 0.65 * t / 0.8), 0.6)
# The robot switches itself off.
t = T(1.5); f = 440 * np.exp(-t * 1.9) + 38; p = 2 * np.pi * np.cumsum(f) / R
save('off', (np.sin(p) + 0.4 * np.sin(2.01 * p) + 0.2 * np.sign(np.sin(p))) * np.exp(-t * 1.1) * np.minimum(1, t * 60), 0.7)
# The meter is full.
t = T(0.6); a = np.zeros(len(t))
for i, f in enumerate((660, 880, 1320)):
    k = int(i * 0.09 * R); a[k:] += (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t))[: len(t) - k] * np.exp(-t * 7)[: len(t) - k]
save('charged', a, 0.6)
# Out of the way in time.
t = T(0.34); save('dodge', (low(r.normal(0, 1, len(t)), 0.25) - low(r.normal(0, 1, len(t)), 0.03)) * np.sin(np.pi * t / 0.34) ** 2 + 0.25 * np.sin(2 * np.pi * (500 + 900 * t) * t) * np.exp(-t * 9), 0.6)
