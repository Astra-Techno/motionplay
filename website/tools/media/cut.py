"""Cuts the raw pictures into the website's films and pictures (sizes and names: CONTRACTS.md, 5).

    python cut.py film   <name> <folder> <first> <count> [poster] [x y [zoom]]     1280x720 film, poster, small poster
    python cut.py hero   <folder>                                     hero and hero-tall
    python cut.py reel   <folder> [<folder> ...]                      hero.mp4 and hero-tall.mp4 out of several scenes
    python cut.py first  <picture>                                    hero.webp and hero-tall.webp
    python cut.py still  <name> <picture> [x y zoom]                  name.webp and name-800.webp; with a cut 1600x900
    python cut.py answer <name> <folder> [poster]                 a film in its own size, two pictures side by side
    python cut.py share  <name> <picture> [x y]                       1200x630, x y: middle of the cut
Films loop: the last pictures melt into the first ones."""

import os
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

MEDIA = Path(__file__).resolve().parents[2] / 'media'
FPS = int(os.environ.get('FPS', 30))


def fit(im, w, h, cx=0.5, cy=0.5, zoom=1.0):
    """The largest cut of that shape round (cx, cy), or a closer one, then sized."""
    k = min(im.width / w, im.height / h) / zoom
    cw, ch = w * k, h * k
    x = min(max(im.width * cx - cw / 2, 0), im.width - cw)
    y = min(max(im.height * cy - ch / 2, 0), im.height - ch)
    return im.convert('RGB').resize((w, h), Image.LANCZOS, (x, y, x + cw, y + ch))


def webp(im, path, quality=82, most=None):
    while True:
        im.save(path, quality=quality, method=6)
        if not most or path.stat().st_size <= most or quality < 50:
            break
        quality -= 4
    print(path.name, im.size, path.stat().st_size // 1024, 'KB, quality', quality)


def no_gaps(frames):
    """A picture that failed to draw is black and makes the film flicker: better no film than that one."""
    light = np.array([np.asarray(f.convert('L').resize((32, 18))).mean() for f in frames])
    black = np.nonzero(light < 0.25 * np.median(light))[0]
    if len(black):
        sys.exit(f'{len(black)} black pictures, the first at {black[0]}: film them again')


def encode(frames, path, w, h, most, fps=FPS):
    """Two passes, to a size: the best picture that stays below it."""
    no_gaps(frames)
    n = len(frames)
    rate = min(most * 8 * 0.94 / (n / fps), 6.5e6 if h > 720 else 3.4e6)
    raw = b''.join(np.asarray(f).tobytes() for f in frames) if n * w * h * 3 < 1.2e9 else None
    for k in (1, 2):
        cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(fps), '-i', '-',
               '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
               '-c:v', 'libx264', '-preset', 'veryslow', '-profile:v', 'high', '-b:v', str(int(rate)), '-maxrate', str(int(rate * 1.8)), '-bufsize', str(int(rate * 3)),
               '-g', str(fps * 2), '-pass', str(k), '-passlogfile', '/tmp/mp-pass', '-an', '-movflags', '+faststart']
        p = subprocess.Popen(cmd + (['-f', 'null', '/dev/null'] if k == 1 else [str(path)]), stdin=subprocess.PIPE)
        if raw is not None:
            p.stdin.write(raw)
        else:
            for f in frames:
                p.stdin.write(np.asarray(f).tobytes())
        p.stdin.close()
        if p.wait():
            sys.exit('ffmpeg failed')
    print(path.name, f'{w}x{h}', round(n / fps, 1), 's', path.stat().st_size // 1024, 'KB')


def looped(files, melt, prepare):
    """The film's own end runs under its beginning, so that it can go round for ever."""
    n = len(files) - melt
    out = []
    for i in range(n):
        im = prepare(Image.open(files[i]))
        if i < melt:
            t = (i + 1) / (melt + 1)
            t = t * t * (3 - 2 * t)
            im = Image.blend(prepare(Image.open(files[n + i])), im, t)
        out.append(im)
    return out


def pictures(folder):
    return sorted(p for p in Path(folder).iterdir() if p.stem.isdigit())


def film(name, folder, first, count, poster=None, cx=0.5, cy=0.5, zoom=1.0, melt=18):
    files = pictures(folder)
    encode(looped(files[first : first + count + melt], melt, lambda im: fit(im, 1280, 720, cx, cy, zoom)), MEDIA / f'{name}.mp4', 1280, 720, 2.4e6)
    im = Image.open(files[poster if poster is not None else first + count // 2])
    still(name, im, (1600, 900), cx, cy, zoom)


def still(name, im, size=None, cx=0.5, cy=0.5, zoom=1.0):
    im = im if isinstance(im, Image.Image) else Image.open(im)
    w, h = size or im.size
    webp(fit(im, w, h, cx, cy, zoom), MEDIA / f'{name}.webp', 88, 330_000)
    webp(fit(im, 800, round(800 * h / w), cx, cy, zoom), MEDIA / f'{name}-800.webp', 84, 90_000)


WIDE = lambda im: im.convert('RGB').crop((0, 0, 1920, 1080))  # noqa: E731
HIGH = lambda im: im.convert('RGB').crop(TALL).resize((900, 1200), Image.LANCZOS)  # noqa: E731


def calm(cut, w, right=0.92):
    """A bright room, or a screen on the left, gets darker where the page's white words stand: the left of the wide film."""
    x = np.clip((np.arange(w) / w - 0.28) / 0.38, 0, 1)
    x = (x * x * (3 - 2 * x))[:, None]
    k = (np.array([0.34, 0.40, 0.52]) * (1 - x) + right * x).astype(np.float32)[None] if w == 1920 else right
    return lambda im: Image.fromarray((np.asarray(cut(im)).astype(np.float32) * k + 0.5).astype('u1'))


def reel(folders, melt=9, start=41):
    """The scenes one after another; each melts into the next, and the last one into the first. The film begins at
    the picture that `first` made the poster of (the six), so that nothing jumps when it starts."""
    scenes = [pictures(f) for f in folders]
    for name, cut, w, h, most in (('hero', WIDE, 1920, 1080, 4.8e6), ('hero-tall', HIGH, 900, 1200, 2.4e6)):
        out = []
        cuts = [calm(cut, w, 0.92 if 'school' in str(f) else 1.0) if 'school' in str(f) or 'centre' in str(f) else cut for f in folders]
        for i, files in enumerate(scenes):
            before = scenes[i - 1]
            for k, f in enumerate(files[: len(files) - melt]):
                im = cuts[i](Image.open(f))
                if k < melt:
                    t = (k + 1) / (melt + 1)
                    im = Image.blend(cuts[i - 1](Image.open(before[len(before) - melt + k])), im, t * t * (3 - 2 * t))
                out.append(im)
        encode(out[start:] + out[:start], MEDIA / f'{name}.mp4', w, h, most)


def first(picture):
    im = Image.open(picture)
    webp(WIDE(im), MEDIA / 'hero.webp', 86, 380_000)
    webp(HIGH(im), MEDIA / 'hero-tall.webp', 84, 220_000)


def hero(folder, melt=30, poster=None):
    files = pictures(folder)
    wide = lambda im: im.convert('RGB').crop((0, 0, 1920, 1080))
    tall = lambda im: im.convert('RGB').crop(TALL).resize((900, 1200), Image.LANCZOS)
    encode(looped(files, melt, wide), MEDIA / 'hero.mp4', 1920, 1080, 4.8e6)
    encode(looped(files, melt, tall), MEDIA / 'hero-tall.mp4', 900, 1200, 2.4e6)
    p = Image.open(files[poster if poster is not None else melt])
    webp(wide(p), MEDIA / 'hero.webp', 82, 380_000)
    webp(tall(p), MEDIA / 'hero-tall.webp', 80, 220_000)


TALL = (880, 140, 1900, 1500)


def answer(name, folder, poster=0, melt=9):
    """In the size it was drawn in; it begins with the poster."""
    frames = looped(pictures(folder), melt, lambda im: im.convert('RGB'))
    frames = frames[poster:] + frames[:poster]
    encode(frames, MEDIA / f'{name}.mp4', *frames[0].size, 1.6e6)
    still(name, frames[0])


def share(name, im, cx=0.5, cy=0.5):
    p = MEDIA / f'{name}.jpg'
    a = fit(Image.open(im), 1200, 630, cx, cy)
    q = 88
    while True:
        a.save(p, quality=q, optimize=True, progressive=True)
        if p.stat().st_size < 290_000 or q < 50:
            break
        q -= 4
    print(p.name, p.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    MEDIA.mkdir(exist_ok=True)
    what, *a = sys.argv[1:]
    if what == 'film':
        film(a[0], a[1], int(a[2]), int(a[3]), int(a[4]) if len(a) > 4 else None, *(float(q) for q in a[5:8]))
    elif what == 'hero':
        hero(a[0], poster=int(a[1]) if len(a) > 1 else None)
    elif what == 'reel':
        reel(a)
    elif what == 'first':
        first(a[0])
    elif what == 'still':
        cut = [float(q) for q in a[2:5]]
        still(a[0], a[1], (1600, 900) if cut else (1600, 1200) if a[0].startswith('config') else (2000, 1250) if a[0].startswith(('scene', 'business')) else None, *cut)
    elif what == 'answer':
        answer(a[0], a[1], *(int(q) for q in a[2:3]))
    elif what == 'share':
        share(a[0], a[1], *(float(q) for q in a[2:4]))
