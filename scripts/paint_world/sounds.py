"""Every sound of Paint Your World, computed here: no samples, recordings or existing tunes.

    python3 scripts/paint_world/sounds.py [only this name ...]

Needs numpy and ffmpeg (libvorbis). Writes small mono .ogg files to
apps/web/src/games/paint-your-world/audio/files/. Notes are tuned to D, the studio's key; the game
plays the notes between them by changing the speed (audio/notes.ts knows which pitch each file has).
Everything starts and ends at silence, so nothing can click and long sounds can overlap.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 32000
OUT = Path(__file__).resolve().parents[2] / 'apps/web/src/games/paint-your-world/audio/files'
only = set(sys.argv[1:])
rng = np.random.default_rng(7)


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def clock(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def ramp(t, attack):
    """From 0 to 1, soft at both ends."""
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(t / attack, 0, 1))


def band(x, low=None, high=None, soft=0.35):
    """Keeps what is between two frequencies, with soft edges (in octaves)."""
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    octave = np.log2(np.maximum(f, 1e-3))
    gain = np.ones(len(f))
    if low:
        gain *= 1 / (1 + np.exp(-(octave - np.log2(low)) / soft * 2))
    if high:
        gain *= 1 / (1 + np.exp((octave - np.log2(high)) / soft * 2))
    return np.fft.irfft(np.fft.rfft(x) * gain, len(x))


def noise(n):
    return rng.standard_normal(n)


def pink(n):
    f = np.fft.rfftfreq(n, 1 / RATE)
    x = np.fft.irfft(np.fft.rfft(noise(n)) / np.sqrt(np.maximum(f, 20)), n)
    return x / np.std(x)


def slowly(n, seconds, low=0.0, high=1.0):
    """A random curve that changes over about so many seconds."""
    points = max(4, int(n / RATE / seconds) + 3)
    y = rng.random(points)
    x = np.linspace(0, points - 1, n)
    i = np.minimum(x.astype(int), points - 2)
    u = x - i
    u = u * u * (3 - 2 * u)
    return low + (high - low) * (y[i] * (1 - u) + y[i + 1] * u)


def room(x, seconds=1.6, wet=0.25, dark=4200, longer=0.0):
    """The studio's own hall: a soft, even tail."""
    n = int(RATE * seconds)
    t = np.arange(n) / RATE
    tail = band(noise(n), 180, dark) * np.exp(-t * 6.9 / seconds) * ramp(t, 0.03)
    tail /= np.sqrt(np.sum(tail**2))
    dry = np.concatenate([x, np.zeros(int(RATE * longer))])
    size = 1 << int(np.ceil(np.log2(len(dry) + n)))
    back = np.fft.irfft(np.fft.rfft(dry, size) * np.fft.rfft(tail, size), size)[: len(dry)]
    return dry + wet * back


def save(name, x, peak=0.8, loud=None, fade=0.05, quality=2):
    """`loud`: the loudest twentieth of a second, so that instruments answer each other evenly."""
    if only and not any(name.startswith(o) for o in only):
        return
    x = np.asarray(x, dtype=float)
    x = x - np.mean(x)
    n = len(x)
    edge = min(n, int(RATE * fade))
    x[-edge:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(edge) / edge)
    first = int(RATE * 0.0015)
    x[:first] *= np.arange(first) / first
    top = np.max(np.abs(x))
    if loud:
        w = int(RATE * 0.05)
        level = np.sqrt(np.max(np.convolve(x**2, np.ones(w) / w, 'valid')))
        x = x * min(loud / level, peak / top)
    else:
        x = x * peak / top
    x[0] = x[-1] = 0
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1']
        + ['-i', '-', '-c:a', 'libvorbis', '-q:a', str(quality)]
        + ['-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact']
        + ['-serial_offset', '1', str(OUT / f'{name}.ogg')],
        input=x.astype('<f4').tobytes(),
        check=True,
    )


# ---- What the hands play


def chime(f, seconds=2.4):
    """Glass: a pure tone, a trace of higher ones, two of them a hair apart."""
    t = clock(seconds)
    x = np.zeros(len(t))
    for ratio, gain, life in [(1, 1, 0.75), (2, 0.22, 0.5), (2.756, 0.16, 0.24), (5.404, 0.05, 0.1)]:
        if f * ratio > RATE * 0.45:
            continue
        for off in (-0.0007, 0.0007):
            x += gain * np.sin(2 * np.pi * f * ratio * (1 + off) * t) * np.exp(-t / life)
    return room(x * ramp(t, 0.006), 1.8, 0.5, 6000)


def piano(f, seconds=2.6):
    """A felt piano: soft hammer, two strings a little apart, high tones gone first."""
    t = clock(seconds)
    x = np.zeros(len(t))
    life = 1.15 * (220 / f) ** 0.35
    for n in range(1, 13):
        g = f * n * np.sqrt(1 + 0.00035 * n * n)
        if g > RATE * 0.42:
            break
        gain = n**-1.35 * (0.55 if n == 7 else 1) * np.exp(-g / 5200)
        two = np.sin(2 * np.pi * g * 0.9997 * t) + np.sin(2 * np.pi * g * 1.0004 * t + 0.4)
        x += gain * two * (0.75 * np.exp(-t * n**0.6 / life) + 0.25 * np.exp(-t / (life * 1.9)))
    felt = band(noise(len(t)), 90, 520) * np.exp(-t / 0.018) * 0.1
    return room((x + felt) * ramp(t, 0.007), 1.5, 0.35, 3600)


def harp(f, seconds=2.2):
    t = clock(seconds)
    x = np.zeros(len(t))
    for n in range(1, 16):
        g = f * n
        if g > RATE * 0.42:
            break
        pluck = np.abs(np.sin(np.pi * n * 0.37)) * n**-1.05
        x += pluck * np.sin(2 * np.pi * g * t) * np.exp(-t * (0.9 + 0.75 * n) * (f / 330) ** 0.25)
    return room(x * ramp(t, 0.004), 1.6, 0.4, 5200)


def cloud(chord, seconds, bright=0.9, wide=22, top=5200, breath=0.0):
    """Many voices as one: every harmonic spread over a few cents with its own chance phases."""
    n = int(RATE * seconds)
    size = 1 << int(np.ceil(np.log2(n)))
    f = np.fft.rfftfreq(size, 1 / RATE)
    amount = np.zeros(len(f))
    for base, gain in chord:
        for k in range(1, 40):
            g = base * k
            if g > top:
                break
            spread = g * (2 ** (wide / 1200) - 1) * k**0.15 + 0.12
            shape = np.exp(-(((f - g) / spread) ** 2)) / np.sqrt(spread)
            amount += gain * shape * k ** (-1 / bright - 0.45) * np.exp(-g / (top * 0.55))
    if breath:
        amount += breath * np.max(amount) * np.exp(-((np.log2(np.maximum(f, 1) / 1400)) ** 2))
    phase = np.exp(2j * np.pi * rng.random(len(f)))
    x = np.fft.irfft(amount * phase, size)[:n]
    return x / np.std(x)


def swell(x, attack, release):
    t = np.arange(len(x)) / RATE
    end = len(x) / RATE
    return x * np.sin(np.pi / 2 * np.clip(t / attack, 0, 1)) ** 2 * (
        np.sin(np.pi / 2 * np.clip((end - t) / release, 0, 1)) ** 2
    )


def wood(f, seconds=1.1):
    """A kalimba: a warm tongue and a short knock."""
    t = clock(seconds)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.36)
    x += 0.2 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.16)
    x += 0.1 * np.sin(2 * np.pi * min(5.9 * f, 11000) * t) * np.exp(-t / 0.035)
    return room(x * ramp(t, 0.004), 1.1, 0.35, 4000)


def drop(f, seconds=0.9):
    """A drop that falls into still water: the tone slides up to its pitch and rings."""
    t = clock(seconds)
    pitch = f * (1 - 0.32 * np.exp(-t / 0.022))
    x = np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t / 0.16)
    late = t - 0.085
    small = np.where(late > 0, np.exp(-np.maximum(late, 0) / 0.06), 0) * ramp(late, 0.004)
    x += 0.3 * small * np.sin(2 * np.pi * 1.5 * f * np.maximum(late, 0))
    return room(x * ramp(t, 0.005), 1.3, 0.55, 4500)


def drum(kind):
    """Tuned hand drum: a loaded skin has nearly harmonic tones."""
    t = clock({'low': 0.8, 'mid': 0.7, 'high': 0.45}[kind])
    if kind == 'low':
        f = hz(38) * (1 + 0.22 * np.exp(-t / 0.05))
        x = np.sin(2 * np.pi * np.cumsum(f) / RATE) * np.exp(-t / 0.22)
        x += band(noise(len(t)), 120, 700) * np.exp(-t / 0.012) * 0.2
    else:
        f, life = (hz(50), 0.2) if kind == 'mid' else (hz(57), 0.11)
        x = np.zeros(len(t))
        for n, gain in [(1, 0.5), (2, 1), (3, 0.6), (4, 0.3), (5, 0.12)]:
            x += gain * np.sin(2 * np.pi * f * n * t + n) * np.exp(-t * (0.7 + 0.3 * n) / life)
        x += band(noise(len(t)), 500, 3000) * np.exp(-t / 0.008) * 0.25
    return room(x * ramp(t, 0.004), 0.9, 0.22, 3000)


for m in (74, 83, 92):
    save(f'chime{m}', chime(hz(m)), loud=0.2)
for m in (50, 60, 70, 82):
    save(f'piano{m}', piano(hz(m)), loud=0.2)
for m in (50, 60, 70, 82):
    save(f'harp{m}', harp(hz(m)), loud=0.2)
for m in (50, 62, 74):
    save(f'air{m}', swell(cloud([(hz(m), 1)], 3.0, 1.3, 14, 4200), 0.22, 2.2), loud=0.13, fade=0.2)
for m in (62, 74, 86):
    save(f'wood{m}', wood(hz(m)), loud=0.2)
for m in (74, 86):
    save(f'drop{m}', drop(hz(m)), loud=0.17)
for k in ('low', 'mid', 'high'):
    save(f'drum_{k}', drum(k), loud=0.22)
t = clock(0.22)
save('shaker', band(noise(len(t)), 3800, 9000) * ramp(t, 0.035) * np.exp(-t / 0.05), loud=0.09)

# ---- What the music is made of: long tones that overlap

for m in (50, 62):
    save(f'pad{m}', swell(cloud([(hz(m), 1)], 11, 1.7, 20, 3800), 3.2, 4.2), loud=0.15, fade=0.5)
for m in (50, 62):
    x = cloud([(hz(m), 1), (hz(m + 12), 0.35)], 12, 1.25, 38, 5200, breath=0.05)
    save(f'space{m}', swell(x, 4, 5), loud=0.15, fade=0.5)
t = clock(9)
f = hz(38)
deep = sum(g * np.sin(2 * np.pi * f * n * t + n) for n, g in [(1, 1), (2, 0.5), (3, 0.14), (4, 0.04)])
save('deep38', swell(deep * (1 + 0.08 * np.sin(2 * np.pi * 0.23 * t)), 1.6, 4), loud=0.22, fade=0.5)


def tanpura(f, seconds=5.5):
    """A drone string: its bright part wanders down the harmonics while it rings."""
    t = clock(seconds)
    x = np.zeros(len(t))
    centre = 2.4 + 9 * np.exp(-t / 1.1)
    for n in range(1, 30):
        g = f * n
        if g > 5000:
            break
        wander = np.exp(-((np.log2(n / centre) / 0.75) ** 2))
        x += (0.75 * wander + 0.5 / n) * n**-0.35 * np.sin(2 * np.pi * g * t + n * n) * (
            np.exp(-t * (0.5 + 0.02 * n))
        )
    return room(x * ramp(t, 0.03), 1.6, 0.3, 3000)


for m in (45, 50):
    save(f'string{m}', tanpura(hz(m)), loud=0.15, fade=0.8)

# ---- Places. Beds are ten seconds, the first and last two of them a crossfade.
BED = 10


def bed(name, x, quality=1, loud=0.1):
    t = np.arange(len(x)) / RATE
    x = x / np.std(x)
    edge = np.sin(np.pi / 2 * np.clip(t / 2, 0, 1)) * np.sin(np.pi / 2 * np.clip((BED - t) / 2, 0, 1))
    save(name, x * edge, loud=loud, quality=quality, fade=0.01, peak=0.7)


def scatter(n, count, make, low, high):
    """Drops many small sounds at chance moments; `make(size)` gives one."""
    out = np.zeros(n)
    for _ in range(count):
        one = make(rng.random())
        at = rng.integers(0, max(1, n - len(one)))
        out[at : at + len(one)] += one * rng.uniform(low, high)
    return out


def bubble(size):
    t = clock(0.03 + 0.07 * size)
    f = 420 + 1500 * (1 - size) ** 1.5
    pitch = f * (1 + 0.5 * t / t[-1])
    return np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t / (0.008 + 0.02 * size)) * (
        ramp(t, 0.003)
    )


n = BED * RATE
wind = band(pink(n), 160, 900) * slowly(n, 1.6, 0.45, 1)
leaves = band(noise(n), 2200, 6000) * slowly(n, 0.35, 0, 1) ** 2 * slowly(n, 2, 0.2, 1) * 0.35
bed('bed_wind', wind / np.std(wind) + 0.4 * leaves / np.std(leaves), loud=0.09)
stream = band(pink(n), 250, 1700) * slowly(n, 0.7, 0.8, 1)
stream = stream / np.std(stream) * 0.5 + scatter(n, 1500, bubble, 0.4, 1.3)
bed('bed_stream', room(stream, 0.7, 0.25, 3500), loud=0.09)
under = band(pink(n), 45, 260, 0.6) * slowly(n, 1.8, 0.5, 1)
rising = scatter(n, 46, lambda s: bubble(0.5 + s * 0.5), 0.3, 1)
bed('bed_under', under / np.std(under) + band(room(rising, 1.8, 1.0, 1500), 200, 1300) * 2.4, loud=0.11)


def tick(size):
    t = clock(0.012 + 0.02 * size)
    f = 1500 + 3800 * (1 - size)
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.004) * ramp(t, 0.0012)


rain = band(noise(n), 700, 5200) * slowly(n, 1.5, 0.75, 1)
rain = rain / np.std(rain) * 0.5 + scatter(n, 2600, tick, 0.4, 1.8)
bed('bed_rain', rain, loud=0.075)

t = clock(BED)
night = np.zeros(n)
for f, beat, gain in [(3900, 2.1, 1.0), (4350, 1.7, 0.6), (3350, 2.7, 0.35)]:
    chirp = np.clip(np.sin(2 * np.pi * beat * t + f), 0, 1) ** 2
    pulses = (0.5 - 0.5 * np.cos(2 * np.pi * (27 + beat) * t)) ** 2
    night += gain * np.sin(2 * np.pi * f * t) * chirp * pulses * slowly(n, 2.5, 0.35, 1)
night = night / np.std(night) + 0.5 * wind / np.std(wind)
bed('bed_night', night, loud=0.05)


def call(kind):
    """Birds of nobody's forest."""
    t = clock({0: 0.9, 1: 0.7, 2: 1.1}[kind])
    if kind == 0:  # two falling whistles
        f = np.where(t < 0.3, 2500 - 900 * t, 2150 - 700 * (t - 0.38))
        on = ramp(t, 0.03) * ramp(0.3 - t, 0.06) + ramp(t - 0.38, 0.03) * ramp(0.86 - t, 0.25)
    elif kind == 1:  # a short trill
        f = 3000 + 260 * np.sin(2 * np.pi * 17 * t) + 500 * t
        on = ramp(t, 0.05) * ramp(0.62 - t, 0.25) * (0.7 + 0.3 * np.sin(2 * np.pi * 17 * t))
    else:  # a cuckoo-like answer, low and far
        f = np.where(t < 0.4, 760, 610)
        on = ramp(t, 0.04) * ramp(0.32 - t, 0.12) + ramp(t - 0.42, 0.04) * ramp(0.95 - t, 0.3)
    x = np.sin(2 * np.pi * np.cumsum(f) / RATE) + 0.08 * np.sin(4 * np.pi * np.cumsum(f) / RATE)
    return room(x * on, 1.8, 0.9, 3800, 0.7)


for k in range(3):
    save(f'bird{k}', call(k), loud=0.1, fade=0.3)

# ---- The studio's own moments: open tones (D, E, A), so they fit every scale


def together(seconds, notes):
    """(when, sound, gain) laid over each other."""
    out = np.zeros(int(RATE * seconds))
    for at, x, gain in notes:
        i = int(RATE * at)
        part = x[: max(0, len(out) - i)]
        out[i : i + len(part)] += gain * part
    return out


def glass(m, seconds=1.6):
    x = chime(hz(m), seconds)
    return x / np.max(np.abs(x))


def breeze(seconds, low, high, up=True):
    """Air that moves: a soft brush over the canvas."""
    n = int(RATE * seconds)
    t = np.arange(n) / n
    a, b = band(noise(n), low, low * 2.4), band(noise(n), high / 2.4, high)
    u = t if up else 1 - t
    x = a / np.std(a) * (1 - u) + b / np.std(b) * u * 0.6
    return x * np.sin(np.pi * t**0.7) ** 2 / 4


save('m_start', together(2.6, [
    (0.0, swell(cloud([(hz(50), 1), (hz(57), 0.8), (hz(64), 0.6)], 2.6, 0.9), 0.7, 1.7) / 4, 0.55),
    (0.05, glass(62), 0.35), (0.2, glass(69), 0.35), (0.35, glass(74), 0.4), (0.52, glass(81), 0.35),
]), loud=0.17, fade=0.4)
save('m_open', together(1.1, [(0, glass(74, 1), 0.7), (0.075, glass(81, 1), 0.6)]), loud=0.13, fade=0.3)
save('m_close', together(1.0, [(0, glass(81, 1), 0.5), (0.075, glass(74, 1), 0.7)]), loud=0.12, fade=0.3)
save('m_pick', together(0.6, [(0, glass(86, 0.6), 0.6), (0, wood(hz(74), 0.5), 0.35)]), loud=0.12, fade=0.25)
back = together(0.75, [(0, glass(74, 0.75), 0.8), (0, glass(69, 0.75), 0.5)])[::-1]
u = np.arange(len(back)) / len(back)
save('m_undo', back * np.clip(u * 1.5, 0, 1) ** 2 + 0.25 * breeze(0.75, 400, 2600, False), loud=0.11, fade=0.12)
save('m_redo', together(0.95, [
    (0, breeze(0.5, 400, 3200), 0.25), (0.1, glass(74, 0.8), 0.5), (0.2, glass(81, 0.8), 0.55),
]), loud=0.12, fade=0.25)
save('m_clear', together(1.8, [
    (0, breeze(1.3, 260, 4200, False), 1.0), (0.1, glass(86), 0.22), (0.28, glass(81), 0.22),
    (0.46, glass(76), 0.22), (0.66, glass(74), 0.26),
]), loud=0.13, fade=0.4)
save('m_circle', together(1.7, [
    (i * 0.055, glass(m), 0.3 + 0.03 * i) for i, m in enumerate([69, 74, 76, 81, 86, 88, 93])
]), loud=0.12, fade=0.4)
save('m_save', together(2.0, [
    (0, glass(69), 0.5), (0.09, glass(74), 0.5), (0.18, glass(81), 0.5),
    (0.0, swell(cloud([(hz(62), 1), (hz(69), 0.7)], 1.9, 0.8), 0.25, 1.5) / 4, 0.4),
]), loud=0.15, fade=0.4)

# The reveal: three seconds of rising light, then it opens and rings out.
length = 6.6
t = clock(length)
rise = np.where(t < 3, (np.clip(t / 3, 0, 1)) ** 2.2, np.exp(-(t - 3) / 1.5))
low = cloud([(hz(38), 0.9), (hz(50), 1), (hz(57), 0.8)], length, 0.75, 16, 1800)
warm = cloud([(hz(62), 1), (hz(66), 0.8), (hz(69), 0.8), (hz(76), 0.4)], length, 0.9, 20, 3600)
light = cloud([(hz(74), 1), (hz(78), 0.6), (hz(81), 0.8), (hz(88), 0.4)], length, 1.3, 26, 7600)
u = np.clip(t / 3, 0, 1)
body = (low * 0.7 + warm * (0.35 + 0.65 * u) + light * 0.75 * u**2.5) * rise / 5
stars = [(2.95 + i * 0.085, glass(m, 2.2), 0.3 - 0.018 * i) for i, m in enumerate([74, 78, 81, 86, 90, 93, 98])]
lead = [(0.5 + i * 0.4, glass(m, 1.8), 0.08 + 0.03 * i) for i, m in enumerate([62, 69, 74, 78, 81, 86])]
save('m_reveal', room(body + together(length, lead + stars), 2.2, 0.35, 5200), peak=0.85, loud=0.2, fade=1.2)
