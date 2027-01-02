// Builds the website into website/dist: plain files for any web server, one folder for each page.
//   node tools/build.mjs            the public website
//   node tools/build.mjs private    one page for the owner to look at first, into dist-private
//   ... --settings settings.json    with the settings exported from the admin
import { build } from 'vite';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { robots, siteMap, textOf, dateOf } from './seo/files.mjs';
import { writePages } from './seo/pages.mjs';
import { copyTracking } from './tracking.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configFile = path.join(root, 'vite.config.ts');
const mine = process.argv[2] === 'private';
// Both halves of the build get them, so that a page and its script say the same.
const given = process.argv.indexOf('--settings');
if (given > 0)
  process.env.SITE_SETTINGS = JSON.stringify(
    JSON.parse(await readFile(process.argv[given + 1], 'utf8')),
  );
if (mine) {
  // No server will tell this copy which build of the app is the newest: it keeps today's.
  const { about } = JSON.parse(await readFile(path.join(root, 'contracts/app.json'), 'utf8'));
  const text = await fetch(about).then(
    (r) => (r.ok ? r.text() : ''),
    () => '',
  );
  const [build, size] = ['build', 'size'].map((n) =>
    Number(new RegExp(`^${n}=(\\d+)`, 'm').exec(text)?.[1]),
  );
  const version = /^version=(\d+\.\d+)\s*$/m.exec(text)?.[1] ?? null;
  if (build && size) process.env.SITE_APP_BUILD = JSON.stringify({ build, size, version });
  else console.warn('The version of the app could not be read: this copy shows none.');
}
await copyTracking();
await build({
  configFile,
  mode: mine ? 'private' : 'production',
  logLevel: 'warn',
  build: { ssrManifest: !mine },
});

if (!mine) {
  await build({
    configFile,
    logLevel: 'warn',
    build: { ssr: 'src/entry-server.ts' },
  });
  const server = path.join(root, '.prerender/entry-server.js');
  const {
    address,
    addresses,
    closed,
    colours,
    describe,
    llms,
    indexed,
    inLang,
    langOf,
    langs,
    render,
    sharePictures,
    training,
  } = await import(pathToFileURL(server).href);
  const dates = JSON.parse(await readFile(path.join(root, 'contracts/pages.json'), 'utf8')).pages;
  const known = {};
  const dist = path.join(root, 'dist');
  const frame = await readFile(path.join(dist, 'index.html'), 'utf8');
  const all = addresses.flatMap((a) => langs.map((l) => inLang(a, l)));
  // The fonts a page is written in come with it: otherwise its lines move when they arrive.
  const fonts = (await readdir(path.join(dist, 'assets'))).filter((f) => f.endsWith('.woff2'));
  const early = (lang) =>
    ['SpaceGrotesk-latin', 'Inter-latin', ...(lang === 'ta' ? ['AnekTamil-tamil'] : [])]
      .map((name) => fonts.find((f) => new RegExp(`^${name}-.{8}\\.woff2$`).test(f)))
      .filter(Boolean)
      .map(
        (f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`,
      )
      .join('\n    ');
  // Each page brings the styles and scripts of its own parts, not only when its script asks for them.
  const manifest = JSON.parse(await readFile(path.join(dist, '.vite/ssr-manifest.json'), 'utf8'));
  await rm(path.join(dist, '.vite'), { recursive: true });
  const own = (parts) =>
    [...new Set(parts.flatMap((p) => manifest[p] ?? []))]
      .filter((f) => !frame.includes(f))
      .map((f) =>
        f.endsWith('.css')
          ? `<link rel="stylesheet" crossorigin href="${f}" />`
          : f.endsWith('.js')
            ? `<link rel="modulepreload" crossorigin href="${f}" />`
            : '',
      )
      .filter(Boolean)
      .join('\n    ');
  async function write(where, file) {
    const { page, head, lang, parts } = await render(where);
    // A date only while the words are still those it was written down for.
    known[where] = dateOf(dates[where], textOf(page));
    const html = frame
      .replace('<html lang="en">', `<html lang="${lang}">`)
      .replace('<!--head-->', () => `${head(known[where])}\n    ${early(lang)}`)
      .replace('</head>', () => `  ${own(parts)}\n    ${colours()}\n  </head>`)
      .replace('<!--page-->', () => page);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, html);
  }
  for (const a of all) await write(a, path.join(dist, a, 'index.html'));
  await write('/missing/', path.join(dist, '404.html'));
  await writeFile(
    path.join(dist, 'robots.txt'),
    robots({ site: address(), closed, training: training() }),
  );
  if (address())
    await writeFile(
      path.join(dist, 'sitemap.xml'),
      siteMap({ site: address(), pages: all.filter(indexed), langs, inLang, dates: known }),
    );
  if (address()) await writeFile(path.join(dist, 'llms.txt'), llms());
  // For the dashboard: server/bin/package.mjs takes it out of what becomes public.
  if (address())
    await writePages({
      dist,
      site: address(),
      pages: all.map((path) => ({
        ...describe(path),
        path,
        lang: langOf(path),
        group: inLang(path, 'en'),
        open: indexed(path),
        modified: known[path]?.modified,
      })),
      pictures: sharePictures(),
      training: training(),
      robots: Object.fromEntries(
        ['allow', 'block'].map((t) => [t, robots({ site: address(), closed, training: t })]),
      ),
    });
  const undated = all.filter((a) => indexed(a) && !known[a]);
  if (undated.length)
    console.log(
      `${undated.length} pages have new words: "node tools/seo/dates.mjs" writes today's date for them, until then they carry none.`,
    );
  await rm(path.join(root, '.prerender'), { recursive: true, force: true });
  console.log(`${all.length} pages in website/dist`);
} else {
  const file = path.join(root, 'dist-private/index.html');
  const html = await readFile(file, 'utf8');
  const about =
    'A business website for a camera-based motion gaming platform, to look at before it goes online: solutions for schools, play areas, malls, events, companies and homes, business opportunities, hardware, technology and an enquiry form, in English and Tamil.';
  await writeFile(
    file,
    html.replace(
      '<!--head-->',
      `<title>MoveNWow website</title>\n    <meta name="claude:search" content="${about}" />\n    <meta name="robots" content="noindex" />`,
    ),
  );
}
if (mine) console.log('The private copy is in website/dist-private');
