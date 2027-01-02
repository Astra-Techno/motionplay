import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../../website/contracts/app.json';
import { site } from '../../website/site.config';
import { download } from '../../website/src/content/download';

const root = path.resolve(__dirname, '../..');
const files = (folder: string): string[] =>
  readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => path.join(f.parentPath, f.name));

describe('the download of the app', () => {
  it('comes from the website itself, by one address everywhere', () => {
    expect(app.url).toBe(`https://${site.brand.domain}/movenwow.apk`);
    expect(app.about).toBe(`https://${site.brand.domain}/movenwow-version.txt`);
    expect(app.short).toBe(`${site.brand.domain}/app`);
    for (const words of [download.en, download.ta])
      expect(words.install.tv.steps[0]).toContain(app.short);
    // The short address is a rule of the server.
    const rules = readFileSync(path.join(root, 'website/server/public/.htaccess'), 'utf8');
    expect(rules).toContain('RewriteRule ^app/?$ movenwow.apk [NC,L]');
  });

  it('shows nobody where the app is built', () => {
    const shown = ['website/src', 'website/contracts', 'website/server/app', 'website/server/public']
      .flatMap(files)
      .concat(path.join(root, 'website/site.config.ts'), path.join(root, 'website/index.html'))
      .filter((f) => /\.(ts|vue|json|php|html|css|js|svg|htaccess)$/.test(f));
    expect(shown.length).toBeGreaterThan(100);
    expect(shown.filter((f) => /github|astra-?techno/i.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
