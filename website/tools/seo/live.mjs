// Reads the website as it stands online and prints what search engines meet there. It only reads: no form is
// sent and no account is touched.
//   node website/tools/seo/live.mjs [https://movenwow.com]
import { request as plain } from 'node:http';
import { request as secure } from 'node:https';

const site = (process.argv[2] ?? 'https://movenwow.com').replace(/\/$/, '');
const host = new URL(site).host;
const agent = 'Mozilla/5.0 (compatible; MoveNWow-site-check/1.0)';

/** One answer, without following it anywhere. */
function ask(url, { as = agent, method = 'GET' } = {}) {
  return new Promise((done) => {
    const start = performance.now();
    const call = (url.startsWith('https') ? secure : plain)(
      url,
      { method, headers: { 'User-Agent': as, 'Accept-Encoding': 'gzip, br' }, timeout: 20_000 },
      (answer) => {
        const first = Math.round(performance.now() - start);
        const parts = [];
        answer.on('data', (d) => parts.push(d));
        answer.on('end', () =>
          done({
            url,
            status: answer.statusCode,
            head: answer.headers,
            first,
            body: Buffer.concat(parts),
          }),
        );
      },
    );
    call.on('timeout', () => call.destroy(new Error('timeout')));
    call.on('error', (e) =>
      done({ url, status: 0, head: {}, first: 0, body: Buffer.alloc(0), error: e.message }),
    );
    call.end();
  });
}
async function text(answer) {
  const { gunzipSync, brotliDecompressSync } = await import('node:zlib');
  const how = answer.head['content-encoding'];
  try {
    return (
      how === 'gzip'
        ? gunzipSync(answer.body)
        : how === 'br'
          ? brotliDecompressSync(answer.body)
          : answer.body
    ).toString();
  } catch {
    return '';
  }
}
const line = (...parts) => console.log(parts.join(' | '));
const title = (name) => console.log(`\n## ${name}`);

title('One address for each page');
for (const url of [
  `http://${host}/`,
  `http://www.${host}/`,
  `https://www.${host}/`,
  `https://www.${host}/technology/`,
  `${site}/index.html`,
  `${site}/technology`,
  `${site}/technology/index.html`,
  `${site}/Technology/`,
  `${site}//technology/`,
  `${site}/technology/?utm_source=check`,
  `${site}/ta`,
  `${site}/ta/`,
  `${site}/en/`,
  `${site}/app`,
]) {
  const a = await ask(url, { method: url.endsWith('/app') ? 'HEAD' : 'GET' });
  line(url, a.status, a.head.location ?? '', a.head['content-type'] ?? a.error ?? '');
}
title('Pages that are not there, and places that must stay shut');
for (const path of [
  '/no-such-page/',
  '/experiences/no-such-game/',
  '/ta/no-such-page/',
  '/favicon.ico',
  '/robots.txt',
  '/sitemap.xml',
  '/llms.txt',
  '/README.md',
  '/.env',
  '/.git/config',
  '/find.php',
  '/site-private/config.php',
  '/admin/',
  '/api/settings',
  '/api/app',
  '/movenwow-version.txt',
]) {
  const a = await ask(site + path);
  line(
    path,
    a.status,
    a.head['content-type'] ?? '',
    `robots: ${a.head['x-robots-tag'] ?? 'none'}`,
    `cache: ${a.head['cache-control'] ?? 'none'}`,
  );
}
title('Headers of the front page');
const front = await ask(`${site}/`);
for (const [k, v] of Object.entries(front.head)) line(k, v);

title('The same page for search engines and AI services');
for (const as of [
  'Googlebot/2.1',
  'bingbot/2.0',
  'OAI-SearchBot/1.0',
  'ChatGPT-User/1.0',
  'GPTBot/1.1',
  'PerplexityBot/1.0',
  'ClaudeBot/1.0',
  'Claude-SearchBot/1.0',
  'Applebot/0.1',
]) {
  const a = await ask(`${site}/`, { as: `Mozilla/5.0 (compatible; ${as})` });
  line(as, a.status, `${a.body.length} bytes`);
}
title('robots.txt');
console.log(await text(await ask(`${site}/robots.txt`)));

title('Every address of the sitemap');
const map = await text(await ask(`${site}/sitemap.xml`));
const all = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1])
  .filter((u) => u.startsWith(site));
line(`${all.length} addresses`);
const firsts = [];
const wrong = [];
const queue = [...all];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let url; (url = queue.shift());) {
      const a = await ask(url);
      const html = await text(a);
      firsts.push(a.first);
      const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
      const problem = [
        a.status !== 200 && `status ${a.status}`,
        canonical !== url && `canonical ${canonical}`,
        /noindex/.test(html) && 'noindex',
        !/<title>[^<]+<\/title>/.test(html) && 'no title',
        !/<h1/.test(html) && 'no h1',
      ].filter(Boolean);
      if (problem.length) wrong.push(`${url}: ${problem.join(', ')}`);
    }
  }),
);
firsts.sort((a, b) => a - b);
line(`first byte, ms: middle ${firsts[firsts.length >> 1]}, slowest ${firsts.at(-1)}`);
console.log(
  wrong.length
    ? wrong.join('\n')
    : 'Every one answers 200, names itself as canonical and may be indexed.',
);
