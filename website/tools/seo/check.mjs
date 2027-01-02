// Reads every finished page as a search engine does, without running a script, and lists what is wrong. No outside
// service is asked. It ends with an error when something is, so that a check on GitHub turns red.
//   npm run build && node website/tools/seo/check.mjs [folder]
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(
  process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../dist'),
);
const wrong = [];
const notes = [];
const bad = (where, what) => wrong.push(`${where}: ${what}`);
const files = (await readdir(dist, { recursive: true })).filter((f) => f.endsWith('.html'));
const exists = new Map();
const there = async (p) => {
  if (!exists.has(p))
    exists.set(
      p,
      await stat(path.join(dist, p)).then(
        (s) => s.isFile(),
        () => false,
      ),
    );
  return exists.get(p);
};
const plainText = (s) =>
  s
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replace(/\s+/g, ' ')
    .trim();
const attribute = (tag, name) => {
  const v = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
  return v?.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&lt;', '<');
};

/** Everything that matters on one page. */
function read(file, html) {
  const head = html.slice(0, html.indexOf('</head>'));
  const body = html.slice(html.indexOf('<body'));
  const meta = {};
  for (const [tag] of head.matchAll(/<meta [^>]+>/g)) {
    const name = attribute(tag, 'name') ?? attribute(tag, 'property');
    if (name) (meta[name] ??= []).push(attribute(tag, 'content') ?? '');
  }
  const links = [...head.matchAll(/<link [^>]+>/g)].map(([tag]) => tag);
  return {
    file,
    path: file === '404.html' ? '/404.html' : `/${file.replace(/index\.html$/, '')}`,
    html,
    head,
    body,
    main: /<main[^>]*>([\s\S]*)<\/main>/.exec(body)?.[1] ?? '',
    lang: /<html lang="([^"]*)"/.exec(html)?.[1],
    titles: [...head.matchAll(/<title>([^<]*)<\/title>/g)].map((m) => plainText(m[1])),
    meta,
    canonical: links
      .filter((l) => attribute(l, 'rel') === 'canonical')
      .map((l) => attribute(l, 'href')),
    others: Object.fromEntries(
      links
        .filter((l) => attribute(l, 'hreflang'))
        .map((l) => [attribute(l, 'hreflang'), attribute(l, 'href')]),
    ),
    data: [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (m) => m[1],
    ),
    open: !/noindex/.test(meta.robots?.[0] ?? ''),
  };
}
const pages = [];
for (const f of files.sort()) pages.push(read(f, await readFile(path.join(dist, f), 'utf8')));
const open = pages.filter((p) => p.open);
const map = await readFile(path.join(dist, 'sitemap.xml'), 'utf8');
const robots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
const site = /Sitemap: (https:\/\/[^/]+)\//.exec(robots)?.[1];
if (!site) bad('robots.txt', 'names no site map');
const byUrl = new Map(pages.map((p) => [site + p.path, p]));

// Each page by itself.
const seen = { title: new Map(), about: new Map() };
for (const p of pages) {
  const say = (what) => bad(p.path, what);
  if (p.titles.length !== 1 || !p.titles[0]) say(`${p.titles.length} titles`);
  for (const name of [
    'description',
    'robots',
    'og:title',
    'og:description',
    'og:type',
    'og:locale',
    'twitter:card',
  ])
    if (p.meta[name]?.length !== 1 || !p.meta[name][0])
      say(`${p.meta[name]?.length ?? 0} times ${name}`);
  if (p.meta.keywords) say('has the obsolete keywords');
  if (p.lang !== (p.path.startsWith('/ta/') ? 'ta' : 'en')) say(`is marked as ${p.lang}`);
  if (
    /\{(brand|company|app|games|Games|founder|place)\}|undefined|\bNaN\b|\[object/.test(
      plainText(p.html),
    )
  )
    say(
      `has an unfilled word: ${/.{0,30}(\{\w+\}|undefined|NaN|\[object).{0,20}/.exec(plainText(p.html))?.[0]}`,
    );
  // The name of the code's home belongs on no page (the owner's wish), and neither do old or unconfirmed names.
  for (const word of ['github.com', 'Astra-Techno', 'PrimeAxis', 'MoveNWow Labs'])
    if (p.html.toLowerCase().includes(word.toLowerCase())) say(`names ${word}`);
  if (!p.open) {
    if (p.canonical.length) say('is hidden and still names a canonical address');
    continue;
  }
  const title = p.titles[0];
  const about = p.meta.description?.[0] ?? '';
  for (const [kind, text] of [
    ['title', title],
    ['about', about],
  ]) {
    if (seen[kind].has(text)) say(`has the same ${kind} as ${seen[kind].get(text)}`);
    seen[kind].set(text, p.path);
  }
  if (title.length > 75)
    notes.push(`${p.path}: a long title (${title.length} letters), search engines may cut it`);
  if (p.meta['og:title']?.[0] !== title || p.meta['twitter:title']?.[0] !== title)
    say('shares another title than its own');
  if (p.canonical.length !== 1 || p.canonical[0] !== site + p.path)
    say(`canonical is ${p.canonical}`);
  if (p.meta['og:url']?.[0] !== site + p.path) say(`og:url is ${p.meta['og:url']}`);

  // Languages: each page names itself and the others, and they name it back.
  const code = p.path.startsWith('/ta/') ? 'ta' : 'en';
  if (p.others[code] !== site + p.path) say('does not name itself among its languages');
  if (p.others['x-default'] !== p.others.en) say('x-default is not the English page');
  for (const [lang, to] of Object.entries(p.others)) {
    const other = byUrl.get(to);
    if (!other) say(`names a ${lang} page that is not there: ${to}`);
    else if (!other.open) say(`names a hidden ${lang} page`);
    else if (other.others[code] !== site + p.path) say(`is not named back by ${to}`);
  }
  // Tamil pages hold Tamil.
  if (code === 'ta') {
    const words = plainText(p.main);
    const tamil = (words.match(/[\u0B80-\u0BFF]/g) ?? []).length;
    const latin = (words.match(/[A-Za-z]/g) ?? []).length;
    if (tamil < latin * 1.5)
      say(`is mostly not Tamil (${tamil} Tamil letters, ${latin} Latin ones)`);
    for (const t of [title, about])
      if (!/[\u0B80-\u0BFF]/.test(t)) say('has an English title or description');
  }

  // Headings and pictures.
  const heads = [...p.main.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
  if (heads.filter((h) => h === 1).length !== 1)
    say(`${heads.filter((h) => h === 1).length} main headings`);
  heads.forEach(
    (h, i) => i && h > heads[i - 1] + 1 && say(`a heading jumps from h${heads[i - 1]} to h${h}`),
  );
  for (const [tag] of p.body.matchAll(/<img [^>]*>/g))
    if (!/\salt(=|\s|>)/.test(tag)) say(`a picture without alt: ${tag.slice(0, 80)}`);
  if (plainText(p.main).split(' ').length < (code === 'ta' ? 60 : 90))
    say('has hardly any words without script');

  // The picture for chats.
  const image = p.meta['og:image']?.[0];
  if (!image) say('has no picture for chats');
  else {
    const file = image.replace(site, '');
    if (!(await there(file))) say(`its picture for chats is not there: ${file}`);
    else {
      const size = (await stat(path.join(dist, file))).size;
      if (size > 600 * 1024)
        say(`its picture for chats is too heavy for WhatsApp (${Math.round(size / 1024)} KB)`);
    }
  }

  // Structured data: it can be read, its parts are joined, and it says nothing that the page does not.
  if (p.data.length !== 1) say(`${p.data.length} blocks of structured data`);
  let graph = [];
  try {
    graph = JSON.parse(p.data[0]).graph ?? JSON.parse(p.data[0])['@graph'] ?? [];
  } catch {
    say('structured data cannot be read');
  }
  const defined = new Set();
  const used = [];
  const text = plainText(p.main);
  const close = (s) => s.replace(/[\s\u00a0]+/g, ' ').trim();
  (function walk(n) {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    const keys = Object.keys(n);
    if (n['@id'] && keys.length === 1) used.push(n['@id']);
    else if (n['@id']) defined.add(n['@id']);
    for (const k of ['aggregateRating', 'review', 'award', 'interactionStatistic'])
      if (k in n) say(`structured data holds ${k}, which nobody has given`);
    if (n['@type'] === 'LocalBusiness') say('there is no place of business to visit');
    for (const k of [
      'url',
      'image',
      'logo',
      'contentUrl',
      'thumbnailUrl',
      'downloadUrl',
      'item',
      'screenshot',
    ])
      if (typeof n[k] === 'string' && !n[k].startsWith('https://'))
        say(`structured data: ${k} is no whole address`);
    if (n['@type'] === 'VideoObject')
      for (const k of ['name', 'description', 'thumbnailUrl', 'uploadDate', 'contentUrl'])
        if (!n[k]) say(`a film without ${k}`);
    if (n['@type'] === 'Question') {
      if (!text.includes(close(n.name)))
        say(`a question that does not stand on the page: ${n.name}`);
      if (!text.includes(close(n.acceptedAnswer?.text ?? ' -').slice(0, 60)))
        say(`an answer that does not stand on the page: ${n.name}`);
    }
    Object.values(n).forEach(walk);
  })(graph);
  for (const id of used)
    if (!defined.has(id) && !id.endsWith('/#app')) say(`structured data points to nothing: ${id}`);
  for (const t of ['Organization', 'WebSite'])
    if (!graph.some((n) => n['@type'] === t)) say(`no ${t} in the structured data`);

  // Files of the page itself.
  for (const [, to] of p.html.matchAll(/(?:href|src|poster)="(\/[^"#?]*)/g)) {
    if (/^\/(api|admin|v1)\//.test(to) || /^\/(app|movenwow\.apk)$/.test(to)) continue;
    const file = to.endsWith('/') ? `${to}index.html` : to;
    if (!(await there(file))) say(`a link to nothing: ${to}`);
  }
}

// The ways between the pages: everything that may be found can be reached by links.
const reached = new Map(open.map((p) => [p.path, 0]));
const inMain = new Map(open.map((p) => [p.path, 0]));
for (const p of pages.filter((x) => x.path !== '/404.html')) {
  const to = (html) => new Set([...html.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map((m) => m[1]));
  for (const t of to(p.body))
    if (t !== p.path && reached.has(t)) reached.set(t, reached.get(t) + 1);
  for (const t of to(p.main)) if (t !== p.path && inMain.has(t)) inMain.set(t, inMain.get(t) + 1);
}
for (const [p, n] of reached) if (!n) bad(p, 'no page links to it');
for (const [p, n] of inMain)
  if (!n && reached.get(p)) notes.push(`${p}: linked only from the menu or the foot`);

// The site map holds these pages and no others.
const listed = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (new Set(listed).size !== listed.length) bad('sitemap.xml', 'has an address twice');
for (const p of open) if (!listed.includes(site + p.path)) bad('sitemap.xml', `misses ${p.path}`);
for (const u of listed)
  if (!byUrl.get(u)?.open) bad('sitemap.xml', `lists ${u}, which is hidden or not there`);
for (const row of map.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const loc = /<loc>([^<]+)/.exec(row[1])[1];
  for (const [, lang, to] of row[1].matchAll(/hreflang="([^"]+)" href="([^"]+)"/g))
    if (byUrl.get(loc)?.others[lang] !== to)
      bad('sitemap.xml', `${loc}: says something else about ${lang} than the page`);
  const day = /<lastmod>([^<]+)/.exec(row[1])?.[1];
  if (day && (!/^\d{4}-\d\d-\d\d$/.test(day) || new Date(day) > new Date(Date.now() + 864e5)))
    bad('sitemap.xml', `${loc}: the day ${day}`);
}
// robots.txt shuts nothing that a page needs, and every named group repeats the closed places.
const groups = robots.split(/\n\s*\n/).filter((g) => /^User-agent/im.test(g));
for (const g of groups) {
  const all = /^User-agent: \*$/im.test(g);
  for (const [, shut] of g.matchAll(/^Disallow: (\S+)$/gim))
    if (all && !/^\/(admin|api|v1)\/$/.test(shut)) bad('robots.txt', `shuts ${shut} for everybody`);
}
for (const f of ['favicon.ico', 'icon-96.png', 'icon-512.png', '404.html'])
  if (!(await there(f))) bad(f, 'is missing');

console.log(`${pages.length} pages read, ${open.length} of them may be found.`);
if (notes.length) console.log(`\nTo look at (no fault):\n${[...new Set(notes)].join('\n')}`);
if (wrong.length) {
  console.log(`\n${wrong.length} faults:\n${[...new Set(wrong)].join('\n')}`);
  process.exitCode = 1;
} else console.log('\nNothing wrong.');
