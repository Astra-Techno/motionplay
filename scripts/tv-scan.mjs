// Checks the TV build (apps/web/dist-tv) against the support floor: 2023 LG
// webOS and Samsung Tizen TVs run Chromium 94, so nothing in the payload may
// need a newer engine, and the MediaPipe tracking assets must not be in it
// (the paired phone tracks). Also prints sizes, and compares with the normal
// build (apps/web/dist) when that exists.
//
// Usage: node scripts/tv-scan.mjs [dir]   (default apps/web/dist-tv)
//
// Fails (exit 1) when: the dir is missing, wasm/ or models/ are present, or a
// JS file does not parse as ES2022 (the syntax Chromium 94 understands).
// Runtime APIs and CSS features newer than Chrome 94 are reported as warnings
// with file and context, not failures: libraries feature-detect some of them,
// so a person has to judge each hit. Keep the warning list at zero if you can.
import { readdir, readFile, stat } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = process.argv[2] ?? join(root, 'apps/web/dist-tv');

let acorn;
try {
  acorn = await import('acorn');
} catch {
  console.error('tv-scan: acorn is not installed, so JS syntax cannot be checked. Run npm ci.');
  process.exit(2);
}

const fmt = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(2)} MB`
    : `${(bytes / 1024).toFixed(1)} kB`;

async function walk(path) {
  const out = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const full = join(path, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (entry.isFile()) out.push({ path: full, size: (await stat(full)).size });
  }
  return out;
}

async function summarise(path) {
  try {
    const files = await walk(path);
    const total = files.reduce((sum, f) => sum + f.size, 0);
    const byExt = (ext) =>
      files.filter((f) => extname(f.path) === ext).reduce((sum, f) => sum + f.size, 0);
    return { files, total, js: byExt('.js'), css: byExt('.css') };
  } catch {
    return null;
  }
}

// Runtime APIs newer than Chrome 94 (esbuild/rolldown target lowering does not
// polyfill these). `.with(` and the Set methods can false-positive on library
// methods with the same name; the context line is there to judge.
const JS_APIS = [
  [/\bstructuredClone\s*\(/, 'structuredClone (Chrome 98)'],
  [/\.findLast(?:Index)?\s*\(/, 'findLast/findLastIndex (Chrome 97)'],
  [/\.(?:toSorted|toReversed|toSpliced)\s*\(/, 'toSorted/toReversed/toSpliced (Chrome 110)'],
  [/\.with\s*\(/, 'Array.prototype.with (Chrome 110) — check it is not a library method'],
  [/\b(?:Object|Map)\.groupBy\s*\(/, 'groupBy (Chrome 117)'],
  [/\bPromise\.withResolvers\s*\(/, 'Promise.withResolvers (Chrome 119)'],
  [/\bArray\.fromAsync\s*\(/, 'Array.fromAsync (Chrome 121)'],
  [
    /\.(?:union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\s*\(/,
    'Set methods (Chrome 122) — check it is not a library method',
  ],
  [/\bIntl\.DurationFormat\b/, 'Intl.DurationFormat (Chrome 129)'],
  [/\bRegExp\.escape\s*\(/, 'RegExp.escape (Chrome 136)'],
  [/\bTemporal\b/, 'Temporal (Chrome 144)'],
  [/\bwith\s*\{\s*type\s*:/, 'import attributes (Chrome 123)'],
];

// CSS newer than Chrome 94 (cssTarget lowering cannot invent these).
const CSS_FEATURES = [
  [/:has\s*\(/, ':has() (Chrome 105)'],
  [/@container\b/, '@container (Chrome 105)'],
  [/\bcolor-mix\s*\(/, 'color-mix() (Chrome 111)'],
  [/\bokl(?:ch|ab)\s*\(/, 'oklch()/oklab() (Chrome 111)'],
  [/@layer\b/, '@layer (Chrome 99)'],
  [/\d(?:\.\d+)?(?:dvh|svh|lvh|dvw|svw|lvw)\b/, 'dvh/svh/lvh units (Chrome 108)'],
  [/\btext-wrap\s*:\s*(?:balance|pretty)\b/, 'text-wrap: balance/pretty (Chrome 114)'],
  [/@scope\b/, '@scope (Chrome 118)'],
  [/\banchor-name\s*:/, 'anchor positioning (Chrome 125)'],
  [/\bfield-sizing\s*:/, 'field-sizing (Chrome 123)'],
];

const tv = await summarise(dir);
if (!tv) {
  console.error(`tv-scan: ${dir} does not exist. Build it first: npm run build:tv -w @mp/web`);
  process.exit(1);
}

console.log(`TV build: ${relative(root, dir) || dir}`);
console.log(
  `  total ${fmt(tv.total)}  JS ${fmt(tv.js)}  CSS ${fmt(tv.css)}  (${tv.files.length} files)`,
);
console.log('  largest files:');
for (const f of [...tv.files].sort((a, b) => b.size - a.size).slice(0, 10))
  console.log(`    ${fmt(f.size).padStart(9)}  ${relative(dir, f.path)}`);

const normal = await summarise(join(root, 'apps/web/dist'));
if (normal)
  console.log(
    `Normal build: total ${fmt(normal.total)}  JS ${fmt(normal.js)}  CSS ${fmt(normal.css)}` +
      `  (TV saves ${fmt(normal.total - tv.total)})`,
  );

let failures = 0;
let warnings = 0;
const fail = (msg) => {
  failures++;
  console.error(`  FAIL ${msg}`);
};
const warn = (msg) => {
  warnings++;
  console.log(`  warn ${msg}`);
};

for (const top of ['wasm', 'models'])
  if (tv.files.some((f) => relative(dir, f.path).split(/[\\/]/)[0] === top))
    fail(`${top}/ is in the TV build; the phone tracks, so it must not ship to the TV`);

for (const f of tv.files) {
  const name = relative(dir, f.path);
  const ext = extname(f.path);
  if (ext === '.js') {
    const code = await readFile(f.path, 'utf8');
    try {
      // ES2022 is the syntax floor Chromium 94 parses (class fields, static
      // blocks, logical assignment, top-level await are all in).
      acorn.parse(code, { ecmaVersion: 2022, sourceType: 'module' });
    } catch (err) {
      fail(`${name} does not parse as ES2022: ${err.message}`);
    }
    for (const [pattern, label] of JS_APIS) {
      const match = pattern.exec(code);
      if (match)
        warn(
          `${name}: ${label} — …${code.slice(Math.max(0, match.index - 40), match.index + 40).replace(/\s+/g, ' ')}…`,
        );
    }
  } else if (ext === '.css') {
    const code = await readFile(f.path, 'utf8');
    for (const [pattern, label] of CSS_FEATURES) if (pattern.test(code)) warn(`${name}: ${label}`);
  } else if (name === 'index.html') {
    const html = await readFile(f.path, 'utf8');
    // rel=modulepreload is Chrome 115; older engines ignore the hint, so this
    // is only worth knowing, not failing.
    if (html.includes('modulepreload'))
      console.log('  note index.html uses modulepreload (ignored below Chrome 115, harmless)');
  }
}

console.log(
  failures > 0
    ? `tv-scan: ${failures} failure(s), ${warnings} warning(s)`
    : `tv-scan: OK (${warnings} warning(s) to review)`,
);
process.exit(failures > 0 ? 1 : 0);
