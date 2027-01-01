import { chromium } from 'playwright';
// node .shot.tmp.mjs <url path> <out> <w> <h> [storage json] [clicks comma] [wait]
const [, , path, out, w, h, storage = '{}', clicks = '', wait = '1500'] = process.argv;
const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', (e) => console.log('ERR', e.message));
p.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 200)));
await p.addInitScript((s) => { for (const [k, v] of Object.entries(JSON.parse(s))) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, storage);
await p.goto('http://localhost:5391' + path);
await p.waitForSelector('canvas');
for (const c of clicks.split(',').filter(Boolean)) {
  if (c.startsWith('wait')) await p.waitForTimeout(+c.slice(4));
  else if (c.startsWith('key:')) await p.keyboard.press(c.slice(4));
  else await p.getByTestId(c).click({ timeout: 60000 });
}
await p.waitForTimeout(+wait);
await p.screenshot({ path: out });
await b.close();
