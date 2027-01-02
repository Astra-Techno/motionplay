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
    const shown = [
      'website/src',
      'website/contracts',
      'website/server/app',
      'website/server/public',
    ]
      .flatMap(files)
      .concat(path.join(root, 'website/site.config.ts'), path.join(root, 'website/index.html'))
      .filter((f) => /\.(ts|vue|json|php|html|css|js|svg|htaccess)$/.test(f));
    expect(shown.length).toBeGreaterThan(100);
    expect(shown.filter((f) => /github|astra-?techno/i.test(readFileSync(f, 'utf8')))).toEqual([]);
  });

  it('is where the app itself looks for a newer one, and sends phones without it', () => {
    const java = 'android/app/src/main/java/com/astratechno/motionplay';
    const read = (f: string) => readFileSync(path.join(root, f), 'utf8');
    const gradle = read('android/app/build.gradle.kts');
    for (const part of [`https://${site.brand.domain}/`, 'movenwow.apk', 'movenwow-version.txt'])
      expect(gradle).toContain(`.orNull ?: "${part}"`);
    // What the TV's QR code gives a phone without the app.
    expect(gradle).toContain(`else -> "${app.url}"`);
    expect(read(`${java}/MainActivity.java`)).toContain('BuildConfig.CAMERA_APK_URL');
    for (const f of files('android/app/src/main').filter((f) => /\.(java|xml)$/.test(f)))
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/github\.com|githubusercontent/i);
  });

  it('still goes to the page where apps up to 1.4 look, under the names they know', () => {
    const workflow = readFileSync(path.join(root, '.github/workflows/android.yml'), 'utf8');
    expect(workflow).toContain('TAG=android-latest APK=motionplay-debug.apk');
    expect(workflow).toContain('gh release upload "$TAG" "$APK" motionplay-version.txt --clobber');
    // The same app to Android, or nothing would update.
    const gradle = readFileSync(path.join(root, 'android/app/build.gradle.kts'), 'utf8');
    expect(gradle).toMatch(
      /applicationId =\s+if \(commercial\) "[a-z.]+" else "com\.astratechno\.motionplay"/,
    );
  });
});
