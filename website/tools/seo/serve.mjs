// The finished website as the hosting gives it, for the checks: folders with a slash, 404.html with its status,
// compressed texts. No PHP: /api answers 404, as on a hosting that is not set up.
//   node website/tools/seo/serve.mjs [folder] [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const kinds = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  xml: 'application/xml',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  avif: 'image/avif',
  jpg: 'image/jpeg',
  png: 'image/png',
  ico: 'image/x-icon',
  mp4: 'video/mp4',
  vtt: 'text/vtt; charset=utf-8',
  woff2: 'font/woff2',
  wasm: 'application/wasm',
};
const squeezed = new Map();

export function serve(folder, port = 0) {
  const server = createServer(async (ask, answer) => {
    try {
      let at = decodeURIComponent(new URL(ask.url, 'http://x').pathname);
      if (at.includes('..')) at = '/404.html';
      let file = path.join(folder, at);
      let status = 200;
      const there = await stat(file).catch(() => null);
      if (there?.isDirectory()) {
        if (!at.endsWith('/')) return void answer.writeHead(301, { Location: `${at}/` }).end();
        file = path.join(file, 'index.html');
      }
      if (/^\/(api|v1|admin)(\/|$)/.test(at) || !(await stat(file).catch(() => null))?.isFile()) {
        status = 404;
        file = path.join(folder, '404.html');
      }
      const end = file.split('.').pop();
      const head = {
        'Content-Type': kinds[end] ?? 'application/octet-stream',
        'Accept-Ranges': 'bytes',
      };
      head['Cache-Control'] = at.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache';
      const all = await readFile(file);
      const range = /^bytes=(\d+)-(\d*)$/.exec(ask.headers.range ?? '');
      if (range && status === 200) {
        const from = Number(range[1]);
        const to = Math.min(range[2] ? Number(range[2]) : all.length - 1, all.length - 1);
        answer.writeHead(206, { ...head, 'Content-Range': `bytes ${from}-${to}/${all.length}` });
        return void answer.end(all.subarray(from, to + 1));
      }
      const how = ask.headers['accept-encoding'] ?? '';
      if (
        /^(text|application\/(json|xml|wasm)|image\/svg)/.test(head['Content-Type']) &&
        /br|gzip/.test(how)
      ) {
        const br = how.includes('br');
        // A new build can have a page of the same length with other addresses in it.
        const key = `${file}${br}${(await stat(file)).mtimeMs}`;
        if (!squeezed.has(key))
          squeezed.set(
            key,
            br
              ? brotliCompressSync(all, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
              : gzipSync(all),
          );
        answer.writeHead(status, {
          ...head,
          'Content-Encoding': br ? 'br' : 'gzip',
          Vary: 'Accept-Encoding',
        });
        return void answer.end(squeezed.get(key));
      }
      answer.writeHead(status, head).end(all);
    } catch (e) {
      answer.writeHead(500).end(String(e));
    }
  });
  return new Promise((ready) => server.listen(port, '127.0.0.1', () => ready(server)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = path.resolve(
    process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../dist'),
  );
  const server = await serve(folder, Number(process.argv[3] ?? 4190));
  console.log(`http://127.0.0.1:${server.address().port} gives ${folder}`);
}
