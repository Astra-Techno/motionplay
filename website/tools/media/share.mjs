// The pictures that chats and social networks show when somebody passes on a page: 1200 x 630, one for every page
// and language, with the page's name on it. They come from the finished website, so build it first, and build it
// again afterwards, because the pages then know their pictures (src/media.ts, shareImage).
//
//   npm run build && node tools/media/share.mjs && npm run build       (from website/)
//   ... --all            makes every picture, not only what is missing or has changed
//   ... --only games     pages with this in their name only
//   ... --sheet a.jpg    all of them on one sheet, to look at
//   ... --dist, --out    another finished website, another folder
//
// Needs Playwright's Chromium and Python with Pillow. A page that is not in `looks` gets a plain picture with its
// name: a new guide only needs a line here if it should show a picture. Words come from og:title without the brand;
// what stands behind a colon becomes the second line. `words` has shorter ones where a title is too long.
import { chromium } from '@playwright/test';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const option = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const out = path.resolve(option('--out') ?? path.join(root, 'media/share'));
/** What each picture was made from, so that only what has changed is made again. */
const made = path.join(out, 'made.json');

/**
 * Where a picture comes from decides what has to be said about it (media/README.md). `game`: recorded in the game.
 * `concept`: rendered rooms and people, which the picture says itself.
 */
const game = (pic, at = '50% 50%') => ({ form: 'foot', pics: [pic], at });
const concept = (pic, at = '50% 50%', more = {}) => ({
  form: 'side',
  pics: [pic],
  at,
  concept: true,
  ...more,
});
const guide = (pic, at, drawn = true) => ({ form: 'text', pics: [pic], at, concept: drawn });
const plain = { form: 'text', pics: [] };
const every = [
  'skybound',
  'cricket',
  'wall-volley',
  'ring-rivals',
  'motion-warriors',
  'brain-jump',
  'dance-twin',
  'paint-world',
];

/** By the English address. Every picture is a file in media/, `at` the place in it that has to stay in sight. */
const looks = {
  home: concept('hero', '80% 50%', { form: 'home' }),

  experiences: { form: 'foot', pics: every },
  'experiences--skybound': game('skybound', '50% 100%'),
  'experiences--cricket': game('cricket', '50% 20%'),
  'experiences--wall-volley': game('wall-volley', '50% 90%'),
  'experiences--ring-rivals': game('ring-rivals', '50% 30%'),
  'experiences--motion-warriors': game('motion-warriors', '50% 70%'),
  'experiences--brain-jump': game('brain-jump', '50% 0%'),
  'experiences--dance-twin': game('dance-twin', '50% 12%'),
  'experiences--dance-studio': concept('play-dance-studio', '60% 50%'),
  'experiences--paint-your-world': game('paint-world', '50% 60%'),

  solutions: concept('play-cricket', '60% 50%'),
  'solutions--schools': concept('scene-schools', '50% 50%'),
  'solutions--play-areas': concept('scene-play-areas', '60% 50%'),
  'solutions--malls': concept('scene-malls', '50% 50%'),
  'solutions--events': concept('scene-events', '50% 50%'),
  'solutions--corporate': concept('scene-corporate', '60% 50%'),
  'solutions--home': concept('scene-home', '70% 50%'),

  business: concept('business', '70% 50%'),
  'business--event-partner': concept('play-dance-twin', '50% 50%'),
  'business--operator': concept('play-skybound', '50% 50%'),
  'business--distributor': concept('config-arena', '50% 50%'),
  'business--installation': concept('config-mega', '50% 50%'),
  'business--international': concept('play-wall-volley', '50% 50%'),
  'business--calculator': concept('config-station', '50% 50%'),
  hardware: concept('config-arena', '72% 50%', { pics: ['config-station', 'config-arena'] }),

  technology: concept('tracking', '50% 50%'),
  download: { form: 'side', pics: ['skybound', 'ring-rivals', 'cricket'], at: '50% 38%' },

  'demos--dance': concept('live', '75% 50%'),
  'demos--gestures': concept('step-gesture', '50% 30%'),
  'demos--challenge': concept('step-points', '50% 30%'),
  'demos--room': concept('scene-home', '50% 50%'),
  'demos--planner': concept('scene-events', '60% 50%'),
  'demos--class': concept('play-brain-jump', '50% 50%'),

  'camera-privacy': guide('step-camera', '50% 20%'),
  safety: guide('config-station', '72% 50%'),

  // Guides: the name carries them, a picture stands beside it where there is a fitting one.
  'guides--what-is-motion-gaming': guide('play-wall-volley', '72% 50%'),
  'guides--how-motion-gaming-works': guide('step-points', '50% 20%'),
  'guides--motion-gaming-vs-controllers': guide('play-cricket', '70% 50%'),
  'guides--how-to-play-motion-games-on-tv': guide('scene-home', '60% 50%'),
  'guides--android-tv-motion-gaming-setup': guide('config-station', '70% 50%'),
  'guides--use-your-phone-as-a-gaming-camera': guide('step-camera', '50% 20%'),
  'guides--motion-gaming-hardware-requirements': guide('config-arena', '90% 50%'),
  'guides--camera-tracking-troubleshooting': guide('tracking', '50% 50%'),
  'guides--active-indoor-games-for-kids': guide('dance-twin', '50% 50%', false),
  'guides--movement-based-learning': guide('play-brain-jump', '50% 50%'),
  'guides--motion-gaming-for-schools': guide('scene-schools', '55% 50%'),
  'guides--start-a-motion-gaming-business': guide('business', '60% 50%'),
  'guides--motion-gaming-for-events': guide('scene-events', '55% 50%'),
};

/** Shorter words for the picture: [large] or [large, second line], by address and language. */
const words = {
  home: {
    // The tagline (site.config.ts).
    en: ['Every Move.\nA Wow Moment.', 'Motion gaming for TV, kids and families'],
    ta: ['ஒவ்வோர் அசைவும்\nஒரு வாவ் தருணம்.', 'டிவியில் உடல் அசைவால் விளையாடும் விளையாட்டுகள்'],
  },
};

const logo = '/media/logo.svg';
const mark = '/media/logo-mark.svg';
/** Runs in the browser: puts one page's words and pictures into the sheet and makes the name as large as it fits. */
async function draw(d) {
  document.documentElement.lang = d.lang;
  document.body.className = d.form + (d.pics.length ? '' : ' bare');
  const pics = document.querySelector('.pics');
  pics.className = `pics n${d.pics.length}${d.pics.length > 4 ? ' many' : ''}`;
  pics.replaceChildren(
    ...d.pics.map((src) => {
      const i = new Image();
      i.src = src;
      i.style.objectPosition = d.at ?? '50% 50%';
      return i;
    }),
  );
  const name = document.querySelector('.name');
  const more = document.querySelector('.more');
  name.textContent = d.name;
  more.textContent = d.more ?? '';
  more.hidden = !d.more;
  const label = document.querySelector('.label');
  label.textContent = d.label ?? '';
  label.hidden = !d.label;
  await Promise.all([...document.images].map((i) => i.decode()));
  await Promise.all(
    ['500 80px "Space Grotesk"', '600 30px Inter', '600 80px "Anek Tamil"'].map((f) =>
      document.fonts.load(f, 'Aaஅ'),
    ),
  );
  const box = document.querySelector('.words');
  const most = { foot: 96, side: 84, text: 92, home: 88 }[d.form] * (d.lang === 'ta' ? 0.86 : 1);
  const lines = { foot: 2, side: 5, text: 4, home: 2 }[d.form];
  const room = { foot: 270, side: 385, text: 385, home: 360 }[d.form];
  for (let size = most; size > 30; size -= 2) {
    name.style.fontSize = `${size}px`;
    const high = parseFloat(getComputedStyle(name).lineHeight);
    if (
      name.scrollWidth <= name.clientWidth &&
      name.offsetHeight <= high * lines + 2 &&
      box.offsetHeight <= room
    )
      return size;
  }
  return 0;
}

const sheet = `<!doctype html><html lang="en"><meta charset="utf-8"><style>
@font-face { font-family: 'Space Grotesk'; src: url('/src/assets/fonts/SpaceGrotesk-latin.woff2'); font-weight: 300 700 }
@font-face { font-family: 'Inter'; src: url('/src/assets/fonts/Inter-latin.woff2'); font-weight: 400 700 }
@font-face { font-family: 'Anek Tamil'; src: url('/src/assets/fonts/AnekTamil-tamil.woff2'); font-weight: 400 800;
  unicode-range: U+0B82-0BFA, U+200C-200D, U+25CC }
* { box-sizing: border-box; margin: 0 }
.mark { display: none }
body { position: relative; width: 1200px; height: 630px; overflow: hidden; color: #fff; background: #172033;
  font-family: Inter, 'Anek Tamil'; --at: 64px }
.pics { position: absolute; inset: 0; display: grid; grid-auto-rows: 1fr; gap: 4px }
.pics img { width: 100%; height: 100%; object-fit: cover; min-height: 0; min-width: 0 }
.shade { position: absolute; inset: 0 }
.words { position: absolute; left: var(--at) }
.words::before { content: ''; display: block; width: 88px; height: 10px; margin-bottom: 22px; background: #ffe7a3 }
.name { font: 600 80px/1.04 'Space Grotesk', 'Anek Tamil'; letter-spacing: -0.02em; text-wrap: balance;
  white-space: pre-line }
.more { margin-top: 14px; font: 500 36px/1.25 Inter, 'Anek Tamil'; color: #e6eaf2; text-wrap: balance }
:lang(ta) .name { line-height: 1.22; letter-spacing: 0 }
:lang(ta) .more { font-size: 33px; line-height: 1.35 }
.brand { position: absolute; display: flex; gap: 24px }
.brand img { display: block; width: 270px; height: 48px }
.site { font: 600 28px/1 Inter; color: #fff }
.label { position: absolute; right: 0; bottom: 0; padding: 10px 18px 11px; font: 500 21px/1.2 Inter, 'Anek Tamil';
  color: #fff; background: rgb(23 32 51 / 88%) }

/* Games: their own picture over the whole width, the name at its foot. */
.foot .pics { height: 520px }
.foot .pics.many { grid-template: 1fr 1fr / repeat(4, 1fr); height: 430px }
.foot .shade { height: 521px; background: radial-gradient(ellipse 980px 300px at 240px 540px, rgb(23 32 51 / 92%) 30%,
  rgb(23 32 51 / 80%) 55%, transparent), linear-gradient(0deg, #172033 0, rgb(23 32 51 / 86%) 12%, transparent 36%) }
.foot .pics.many + .shade { height: 431px; background: linear-gradient(0deg, #172033, transparent 30%) }
.foot .words { bottom: 48px; width: 780px }
.foot .brand { right: 56px; bottom: 52px; flex-direction: column; gap: 18px; align-items: flex-end }

/* Places, business, equipment: the words on navy at the left, the picture comes out of it. */
.side .pics, .home .pics { left: 400px }
.side .shade, .home .shade { background: linear-gradient(90deg, #172033 400px, rgb(23 32 51 / 90%) 520px,
  rgb(23 32 51 / 52%) 640px, transparent 800px) }
.side .words, .home .words { top: 325px; width: 560px; transform: translateY(-50%) }
.side .brand, .home .brand { left: var(--at); top: 52px }
.side .site, .home .site { position: fixed; left: var(--at); bottom: 50px }
.side .words::before { background: #ff8a80 }
.home .brand img { width: 330px; height: 58.7px }

/* Guides, questions, rules: the name alone, or with a picture as a strip at the right. */
.text { background: #202c45 }
.text .pics { left: 820px }
.text .shade { display: none }
.text .words { top: 272px; width: 700px; transform: translateY(-50%) }
.text.bare .mark { display: block; position: absolute; right: 84px; top: 290px; width: 300px; transform: translateY(-50%) }
.text .brand { left: var(--at); right: 0; bottom: 50px; align-items: center; gap: 28px }
</style><body><div class="pics"></div><div class="shade"></div><div class="words"><div class="name"></div>
<div class="more"></div></div><div class="brand"><img src="${logo}" alt=""><div class="site">movenwow.com</div></div>
<img class="mark" src="${mark}" alt=""><div class="label"></div></body></html>`;

const unsafe = (s) =>
  s
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
const meta = (html, name) =>
  unsafe(new RegExp(`<meta property="${name}" content="([^"]*)"`).exec(html)?.[1] ?? '');

/** The pages that may be found: only they name a picture (src/head.ts). */
async function pagesOf(dist) {
  const files = (await readdir(dist, { recursive: true })).filter((f) =>
    /(^|\/)index\.html$/.test(f),
  );
  const list = [];
  for (const file of files) {
    const html = await readFile(path.join(dist, file), 'utf8');
    if (!html.includes('property="og:image"')) continue;
    const parts = path
      .dirname(file)
      .split(path.sep)
      .filter((p) => p !== '.');
    const lang = parts[0] === 'ta' ? parts.shift() : 'en';
    const brand = meta(html, 'og:site_name');
    const title = meta(html, 'og:title');
    list.push({ name: parts.join('--') || 'home', lang, title, brand });
  }
  return list;
}
/** "Name: what it is | Brand" in two parts. */
function spoken({ name, lang, title, brand }) {
  const own = words[name]?.[lang];
  if (own) return own;
  const bare = title.replace(new RegExp(`\\s*[|–]\\s*${brand}$|^${brand}\\s*[|–:]\\s*`), '');
  const [first, ...rest] = bare.split(/:\s+(.+)$/).filter(Boolean);
  return [first, rest[0] && rest[0][0].toUpperCase() + rest[0].slice(1)];
}

const began = Date.now();
const dist = path.resolve(option('--dist') ?? path.join(root, 'dist'));
const old = JSON.parse(await readFile(made, 'utf8').catch(() => '{}'));
const there = new Set(await readdir(out).catch(() => []));
await mkdir(out, { recursive: true });
const pictures = new Map();
const bytes = async (pic) => {
  const file = `/media/${pic}.webp`;
  if (!pictures.has(pic))
    pictures.set(
      pic,
      readFile(path.join(root, file)).catch(() => null),
    );
  return [file, await pictures.get(pic)];
};
const design = [
  sheet,
  draw.toString(),
  ...(await Promise.all([logo, mark].map((f) => readFile(path.join(root, f))))),
];
const now = {};
const jobs = [];
for (const page of await pagesOf(dist)) {
  const look = looks[page.name] ?? plain;
  const [name, more] = spoken(page);
  const pics = (await Promise.all(look.pics.map(bytes))).filter(([file, data]) => {
    if (!data) console.warn(`${page.name}: ${file} is missing, the picture goes without it`);
    return data;
  });
  const label = { en: 'Concept picture', ta: 'கருத்துப் படம்' }[page.lang];
  const d = {
    ...look,
    lang: page.lang,
    name,
    more,
    label: look.concept && pics.length ? label : undefined,
    pics: pics.map(([file]) => file),
  };
  const hash = createHash('sha256').update(JSON.stringify(d));
  for (const part of [...design, ...pics.map(([, data]) => data)]) hash.update(part);
  const file = `${page.name}-${page.lang}.jpg`;
  now[file] = hash.digest('hex').slice(0, 16);
  const wanted = !option('--only') || file.includes(option('--only'));
  const fresh = old[file] === now[file] && there.has(file);
  if (wanted && (process.argv.includes('--all') || !fresh)) jobs.push({ file, d });
  else if (!fresh) now[file] = old[file];
}
const gone = [...there].filter((f) => f.endsWith('.jpg') && !(f in now));
for (const file of gone) await rm(path.join(out, file));
console.log(
  `${Object.keys(now).length} pages, ${jobs.length} pictures to make, ${gone.length} removed`,
);

const raw = await mkdtemp(path.join(tmpdir(), 'share-'));
if (jobs.length) {
  const browser = await chromium.launch();
  const todo = [...jobs];
  const work = async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.route('**/*', async (route) => {
      const at = new URL(route.request().url()).pathname;
      if (at === '/')
        return route.fulfill({ body: sheet, contentType: 'text/html; charset=utf-8' });
      return route.fulfill({ path: path.join(root, at) });
    });
    await page.goto('http://share.test/');
    for (let job = todo.shift(); job; job = todo.shift()) {
      const size = await page.evaluate(draw, job.d);
      if (!size) console.warn(`${job.file}: the name is too long, give it shorter words`);
      await page.screenshot({ path: path.join(raw, job.file.replace('.jpg', '.png')) });
    }
    await page.close();
  };
  await Promise.all([work(), work(), work()]);
  await browser.close();
}
// Chromium writes larger files: Pillow's are progressive, with tables made for each picture.
const press = `
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw
raw, out, sheet = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
def one(p):
    im, q = Image.open(p).convert('RGB'), 80
    to = out / (p.stem + '.jpg')
    while True:
        im.save(to, quality=q, optimize=True, progressive=True, subsampling='4:2:0')
        if to.stat().st_size <= 130_000 or q <= 64: break
        q -= 4
with ThreadPoolExecutor(3) as pool: list(pool.map(one, sorted(raw.glob('*.png'))))
if sheet:
    names = sorted(out.glob('*.jpg')); wide, w, h = 5, 400, 210
    all = Image.new('RGB', (wide * w, (h + 18) * -(-len(names) // wide)), '#888')
    pen = ImageDraw.Draw(all)
    for i, n in enumerate(names):
        x, y = i % wide * w, i // wide * (h + 18)
        all.paste(Image.open(n).resize((w - 4, h)), (x, y + 16)); pen.text((x + 2, y + 2), n.stem, fill='black')
    all.save(sheet, quality=85)
sizes = [n.stat().st_size // 1024 for n in out.glob('*.jpg')]
print(f'{len(sizes)} pictures, {min(sizes)} to {max(sizes)} KB, {sum(sizes) / 1024:.1f} MB together')
`;
const { stdout } = await promisify(execFile)('python3', [
  '-c',
  press,
  raw,
  out,
  option('--sheet') ?? '',
]);
await rm(raw, { recursive: true });
await writeFile(made, `${JSON.stringify(now, null, 2)}\n`);
console.log(stdout.trim(), `in ${Math.round((Date.now() - began) / 1000)} s`);
