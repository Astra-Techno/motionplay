// Looks at finished pages in the test browser and lists what is hard to read or to press (WCAG 2.2 AA): words with
// too little contrast against the colour that really lies behind them (4.5, large words 3), focus rings that can
// hardly be seen (3), and links or buttons smaller than 24 x 24. What lies behind the words is read from a picture
// of the page without its words, so shades, panels and pictures count as they are seen. Words on a picture or a film
// are listed apart: look at them yourself. It ends with an error when something on a plain colour is wrong.
//   node website/tools/seo/serve.mjs website/dist 4190 &
//   BASE=http://127.0.0.1:4190 node website/tools/seo/contrast.mjs [widths, e.g. 1440,390] [addresses, e.g. /,/ta/]
import { chromium } from '@playwright/test';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [widths = '1440,390', asked = ''] = process.argv.slice(2);
const base = process.env.BASE ?? 'http://127.0.0.1:4190';
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../dist');
const pages = asked
  ? asked.split(',')
  : (await readdir(dist, { recursive: true }))
      .filter((f) => f.endsWith('index.html') && !/^(api|admin|v1)\//.test(f))
      .map((f) => `/${f.replace(/index\.html$/, '')}`)
      .sort();

/** In the page: every line of words with its colour, every target with its size and its ring. */
function look() {
  const round = (r) => [r.left + scrollX, r.top + scrollY, r.right + scrollX, r.bottom + scrollY];
  const seen = (e) => {
    let fade = 1;
    for (let n = e; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.visibility === 'hidden' || s.display === 'none' || s.clipPath !== 'none') return 0;
      fade *= Number(s.opacity);
    }
    return fade;
  };
  const colour = (c) => {
    const v = (c.match(/[\d.]+/g) ?? []).map(Number);
    return c.startsWith('color(srgb')
      ? [v[0] * 255, v[1] * 255, v[2] * 255, v[3] ?? 1]
      : [v[0], v[1], v[2], v[3] ?? 1];
  };
  const name = (e) =>
    `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.split(' ').join('.')}` : ''}`;
  const words = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const e = t.parentElement;
    if (!t.data.trim() || !e || e.closest('script, style, noscript, svg, option, [disabled]'))
      continue;
    const range = document.createRange();
    range.selectNodeContents(t);
    const fade = seen(e);
    if (fade < 0.05) continue;
    const s = getComputedStyle(e);
    const px = parseFloat(s.fontSize);
    const c = colour(s.color);
    for (const r of [...range.getClientRects()].slice(0, 3))
      if (r.width > 3 && r.height > 3)
        words.push({
          at: round(r),
          colour: [c[0], c[1], c[2], c[3] * fade],
          large: px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700),
          px,
          text: t.data.trim().slice(0, 44),
          name: `${name(e.parentElement ?? e)} > ${name(e)}`,
        });
  }
  for (const e of document.querySelectorAll('input, select, textarea')) {
    if (/range|checkbox|radio|hidden|file/.test(e.type) || seen(e) < 0.05 || e.disabled) continue;
    const s = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    if (r.width > 20)
      words.push({
        at: round({ left: r.left + 8, right: r.right - 8, top: r.top + 8, bottom: r.bottom - 8 }),
        colour: colour(s.color),
        large: false,
        px: parseFloat(s.fontSize),
        text: `(field) ${e.value || e.name || e.id}`.slice(0, 44),
        name: name(e),
      });
  }
  const small = [];
  const rings = [];
  for (const e of document.querySelectorAll(
    'a[href], button, input, select, textarea, summary, [tabindex="0"]',
  )) {
    if (seen(e) < 0.05 || e.type === 'hidden' || e.disabled) continue;
    const r = (
      e.closest('label') && /checkbox|radio/.test(e.type) ? e.closest('label') : e
    ).getBoundingClientRect();
    if (!r.width) continue;
    // A link in a sentence may be as small as its line.
    const sentence =
      getComputedStyle(e).display.startsWith('inline') &&
      e.parentElement.textContent.trim().length > e.textContent.trim().length + 2 &&
      /^(P|SPAN|DD|LI|TD|FIGCAPTION|EM|B|STRONG|LABEL)$/.test(e.parentElement.tagName);
    const label = (e.getAttribute('aria-label') ?? e.textContent.trim()).slice(0, 40);
    if ((r.width < 24 || r.height < 24) && !sentence)
      small.push(`${Math.round(r.width)} x ${Math.round(r.height)} ${name(e)} "${label}"`);
    e.focus({ focusVisible: true, preventScroll: true });
    if (document.activeElement !== e) continue;
    const s = getComputedStyle(e);
    const b = e.getBoundingClientRect();
    const out = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth) / 2;
    rings.push({
      at: round({
        left: b.left - out,
        top: b.top - out,
        right: b.right + out,
        bottom: b.bottom + out,
      }),
      none: s.outlineStyle === 'none' || parseFloat(s.outlineWidth) < 1,
      colour: colour(s.outlineColor),
      // A dark band inside a light ring (style.css): one of the two has to be seen.
      band: s.boxShadow === 'none' ? null : colour(/^[a-z]+\([^)]*\)/.exec(s.boxShadow)?.[0] ?? ''),
      text: label,
      name: name(e),
    });
  }
  document.activeElement?.blur();
  return { words, small, rings, height: document.documentElement.scrollHeight };
}

/** In an empty page: what lies under each place, and how it stands against its colour. */
async function measure({ picture, words, rings, top }) {
  const img = new Image();
  img.src = `data:image/png;base64,${picture}`;
  await img.decode();
  const canvas = new OffscreenCanvas(img.width, img.height);
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const light = (c) => {
    const [r, gr, b] = c.map((v) => {
      const x = v / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * gr + 0.0722 * b;
  };
  const ratio = (front, back) => {
    const mixed = [0, 1, 2].map((i) => front[i] * front[3] + back[i] * (1 - front[3]));
    const [a, b] = [light(mixed), light(back)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  };
  const dots = (x, y, w, h) => {
    const [l, t] = [Math.max(0, Math.round(x)), Math.max(0, Math.round(y))];
    const [r, b] = [
      Math.min(img.width, Math.round(x + w)),
      Math.min(img.height, Math.round(y + h)),
    ];
    if (r - l < 1 || b - t < 1) return [];
    const d = g.getImageData(l, t, r - l, b - t).data;
    const out = [];
    const step = Math.max(1, Math.floor(d.length / 4 / 900));
    for (let i = 0; i < d.length / 4; i += step) out.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    return out;
  };
  /** The colour that most of the place has, and how much of it. */
  const ground = (all) => {
    const count = new Map();
    for (const c of all) {
      const key = c.map((v) => v >> 2).join();
      const e = count.get(key) ?? { n: 0, c };
      e.n++;
      count.set(key, e);
    }
    const most = [...count.values()].sort((a, b) => b.n - a.n)[0];
    return { c: most.c, part: most.n / all.length };
  };
  const hex = (c) =>
    '#' +
    c
      .slice(0, 3)
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('');
  const out = [];
  for (const w of words) {
    const all = dots(w.at[0], w.at[1] - top, w.at[2] - w.at[0], w.at[3] - w.at[1]);
    if (all.length < 4) continue;
    const need = w.large ? 3 : 4.5;
    const { c, part } = ground(all);
    const on = `${Math.round(w.px)} px ${w.name} "${w.text}"`;
    if (part > 0.8) {
      const r = ratio(w.colour, c);
      if (r < need - 0.005)
        out.push(['words', `${r.toFixed(2)} ${hex(w.colour)} on ${hex(c)}, ${on}`]);
    } else {
      // On a picture: what a tenth of the place is worse than.
      const each = all.map((a) => ratio(w.colour, a)).sort((a, b) => a - b);
      const r = each[Math.floor(each.length * 0.1)];
      if (r < need) out.push(['picture', `about ${r.toFixed(1)} ${hex(w.colour)}, ${on}`]);
    }
  }
  for (const k of rings) {
    if (k.none) {
      out.push(['ring', `no ring: ${k.name} "${k.text}"`]);
      continue;
    }
    const [l, t, r, b] = [k.at[0], k.at[1] - top, k.at[2], k.at[3] - top];
    if (t < 0 || b > img.height) continue;
    const all = [...dots(l, t - 1, r - l, 2), ...dots(l, b - 1, r - l, 2)];
    if (all.length < 4) continue;
    const { c, part } = ground(all);
    const v = Math.max(ratio(k.colour, c), k.band ? ratio(k.band, c) : 0);
    if (part > 0.6 && v < 2.995)
      out.push([
        'ring',
        `ring ${v.toFixed(2)} ${hex(k.colour)} on ${hex(c)}, ${k.name} "${k.text}"`,
      ]);
  }
  return out;
}

const browser = await chromium.launch();
const found = new Map();
const note = (kind, what, where) => {
  const key = `${kind}|${what}`;
  found.set(key, [...(found.get(key) ?? []), where]);
};
const jobs = pages.flatMap((p) => widths.split(',').map((w) => [p, Number(w)]));
async function work() {
  const bench = await (await browser.newContext()).newPage();
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [address, width] = job;
    const where = `${address} ${width}`;
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
      isMobile: width < 700,
      hasTouch: width < 700,
    });
    const page = await context.newPage();
    await page.goto(base + address, { waitUntil: 'load' });
    await page.waitForTimeout(250);
    await page.evaluate(async () => {
      for (const d of document.querySelectorAll('details')) d.open = true;
      for (const i of document.images) i.loading = 'eager';
      for (const e of document.querySelectorAll('.wait')) e.classList.remove('wait');
      await Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)));
    });
    await page.addStyleTag({
      content:
        '*, *::before, *::after { transition: none !important; animation: none !important; }',
    });
    const all = await page.evaluate(look);
    for (const s of all.small) note('small', s, where);
    await page.addStyleTag({
      content: `body * { color: transparent !important; text-decoration-color: transparent !important; }
        body *::placeholder { color: transparent !important; }`,
    });
    const step = 4000;
    for (let top = 0; top < all.height; top += step) {
      const height = Math.min(step, all.height - top);
      const inside = (at) => (at[1] + at[3]) / 2 >= top && (at[1] + at[3]) / 2 < top + height;
      const picture = await page.screenshot({
        fullPage: true,
        clip: { x: 0, y: top, width, height },
      });
      for (const [kind, what] of await bench.evaluate(measure, {
        picture: picture.toString('base64'),
        words: all.words.filter((w) => inside(w.at)),
        rings: all.rings.filter((k) => inside(k.at)),
        top,
      }))
        note(kind, what, where);
    }
    await context.close();
  }
}
await Promise.all(Array.from({ length: Number(process.env.SIDE ?? 4) }, work));
await browser.close();

const titles = {
  words: 'Words with too little contrast',
  ring: 'Focus rings that can hardly be seen',
  small: 'Links and buttons under 24 x 24',
  picture: 'Words on a picture, to be looked at',
};
let wrong = 0;
for (const [kind, title] of Object.entries(titles)) {
  const list = [...found].filter(([key]) => key.startsWith(`${kind}|`));
  if (!list.length) continue;
  if (kind !== 'picture') wrong += list.length;
  console.log(`\n${title}: ${list.length}`);
  for (const [key, where] of list)
    console.log(
      `  ${key.slice(kind.length + 1)}\n      ${where.slice(0, 3).join(', ')}${where.length > 3 ? ` and ${where.length - 3} more` : ''}`,
    );
}
console.log(
  `\n${pages.length} pages at ${widths}. ${wrong ? `${wrong} things to put right.` : 'Nothing wrong.'}`,
);
process.exitCode = wrong ? 1 : 0;
