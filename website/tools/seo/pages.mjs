// What the finished website says about itself, for the dashboard (server/app/Seo): dist/seo-pages.json. Nobody types
// an address there: this is the list. The mark of each file is that of the build's own version, so that the server
// knows whether it has that one before it. Written by tools/build.mjs, never public: server/bin/package.mjs moves
// it into the private folder.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { textOf } from './files.mjs';

export const pagesFile = 'seo-pages.json';
const mark = (text) => createHash('sha256').update(text).digest('hex');
const plain = (s) =>
  s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
    .trim();
const linksOf = (html) =>
  new Set([...html.matchAll(/<a [^>]*href="(\/[^"#?]*)/g)].map((m) => m[1]));

/** What can be read from one finished page. */
function read(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  const body = html.slice(html.indexOf('<body'));
  const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(body)?.[1] ?? '';
  const graph = JSON.parse(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(head)?.[1] ?? '{}',
  )['@graph'];
  const questions = (graph ?? [])
    .flatMap((n) => n.mainEntity ?? [])
    .filter((n) => n['@type'] === 'Question');
  return {
    title: plain(/<title>([^<]*)<\/title>/.exec(head)[1]),
    about: plain(/<meta name="description" content="([^"]*)"/.exec(head)[1]),
    h1: [...main.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => plain(m[1])),
    words: plain(main).split(' ').filter(Boolean).length,
    bare: [...body.matchAll(/<img [^>]*>/g)].filter(([tag]) => !/\salt(=|\s|>)/.test(tag)).length,
    text: textOf(html),
    ...(questions.length ? { questions: questions.map((q) => q.name) } : {}),
    links: linksOf(body),
  };
}

export async function writePages({ dist, site, pages, pictures, training, robots }) {
  const out = {};
  const linked = {};
  for (const { path: at, ...given } of pages) {
    const file = `${at.slice(1)}index.html`;
    const html = await readFile(path.join(dist, file), 'utf8');
    const { links, ...seen } = read(html);
    for (const to of links) if (to !== at) linked[to] = (linked[to] ?? 0) + 1;
    out[at] = { file, mark: mark(html), ...given, ...seen };
  }
  for (const at of Object.keys(out)) out[at].linked = linked[at] ?? 0;
  const files = {};
  for (const file of ['robots.txt', 'sitemap.xml'])
    files[file] = mark(await readFile(path.join(dist, file), 'utf8'));
  const all = { site, files, training, robots, pictures, pages: out };
  await writeFile(
    path.join(dist, pagesFile),
    `${JSON.stringify({ build: mark(JSON.stringify(all)).slice(0, 16), made: new Date().toISOString().slice(0, 19) + 'Z', ...all }, null, 1)}\n`,
  );
}
