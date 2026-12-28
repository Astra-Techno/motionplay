"""One picture that shows everything in website/media, with what each one is.

python sheet.py OUT.jpg [title]"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

MEDIA = Path(__file__).resolve().parents[2] / 'media'
FONT = '/usr/share/fonts/opentype/inter/Inter-{}.otf'
W, PAD, GAP = 2400, 70, 28
parts = [
    ('Homepage film', 'Five scenes; concept pictures, real games on the screens', 1, (16, 9), [('hero', 'First screen')]),
    ('Experience gallery', 'Concept pictures of people playing, real games on the screens', 3, (16, 10), [
        ('play-cricket', 'Cricket'), ('play-wall-volley', 'Wall Volley'), ('play-skybound', 'Skybound'),
        ('play-brain-jump', 'Brain Jump'), ('play-dance-twin', 'Dance Twin'), ('play-dance-studio', 'Dance Twin, Studio')]),
    ('The games', 'Recorded from the real games, films of 10 to 13 seconds', 3, (16, 9), [
        ('skybound', 'Skybound'), ('cricket', 'Cricket'), ('wall-volley', 'Wall Volley'),
        ('brain-jump', 'Brain Jump'), ('dance-twin', 'Dance Twin'), ('dance-studio', 'Dance Twin, Studio')]),
    ('The three set-ups', 'Concept pictures, not real installations', 3, (4, 3), [
        ('config-station', 'Station'), ('config-arena', 'Arena'), ('config-mega', 'Mega')]),
    ('Places', 'Concept pictures with invented people, real game pictures on the screens', 3, (16, 10), [
        ('scene-schools', 'Schools'), ('scene-play-areas', 'Play areas'), ('scene-malls', 'Malls'),
        ('scene-events', 'Events'), ('scene-corporate', 'Companies'), ('scene-home', 'Home'), ('business', 'Running a gaming corner')]),
    ('Technology', 'A rendered player with the real game and the real tracker', 3, (16, 9), [
        ('tracking', 'What the camera follows'), ('live', 'Live demonstration')]),
    ('Player, points and game', 'Film for the Technology page', 1, (2, 1), [('technology', 'Player, tracked points and the game at the same moment')]),
    ('The steps', 'The same player in the same pose', 3, (4, 5), [
        ('step-camera', 'The camera sees a player'), ('step-points', 'The body is found'), ('step-gesture', 'The way of the hand')]),
]


def font(size, cut='Medium'):
    return ImageFont.truetype(FONT.format(cut), size)


def main(out, title='Films and pictures of the website'):
    rows, y = [], 190
    for name, line, cols, (a, b), items in parts:
        items = [(f, n) for f, n in items if (MEDIA / f'{f}.webp').exists()]
        if not items:
            continue
        w = (W - 2 * PAD - (cols - 1) * GAP) // cols
        h = w * b // a
        rows.append(('head', y, name, line))
        y += 110
        for i in range(0, len(items), cols):
            for k, (f, n) in enumerate(items[i : i + cols]):
                rows.append(('pic', y, PAD + k * (w + GAP), w, h, f, n))
            y += h + 74
        y += 34
    s = Image.new('RGB', (W, y + 20), '#090D17')
    d = ImageDraw.Draw(s)
    d.text((PAD, 66), title, font=font(62, 'SemiBold'), fill='#F5F7FA')
    for r in rows:
        if r[0] == 'head':
            _, y, name, line = r
            d.rectangle((PAD, y + 4, PAD + 6, y + 74), fill='#38BDF8')
            d.text((PAD + 26, y - 2), name, font=font(42, 'SemiBold'), fill='#F5F7FA')
            d.text((PAD + 26, y + 48), line, font=font(26, 'Regular'), fill='#94A3B8')
        else:
            _, y, x, w, h, f, n = r
            im = Image.open(MEDIA / f'{f}.webp').convert('RGB')
            k = min(im.width / w, im.height / h) * 0.9999
            cw, ch = w * k, h * k
            s.paste(im.resize((w, h), Image.LANCZOS, ((im.width - cw) / 2, (im.height - ch) / 2, (im.width + cw) / 2, (im.height + ch) / 2)), (x, y))
            film = '  (film)' if (MEDIA / f'{f}.mp4').exists() else ''
            d.text((x, y + h + 14), n + film, font=font(28), fill='#F5F7FA')
    s.save(out, quality=88, optimize=True)
    print(out, s.size, Path(out).stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main(*sys.argv[1:3])
