import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');
const workflow = read('.github/workflows/paint-your-world.yml');

/** The branches a workflow's push trigger names. */
const pushBranches = (text: string) =>
  [...(/\n {2}push:\n {4}branches: \[(.*)\]/.exec(text)?.[1] ?? '').matchAll(/[^\s',]+/g)].map(
    (m) => m[0],
  );

describe("Paint Your World's own test app", () => {
  it('is built by hand only, so that merging leaves the download as it was', () => {
    expect(pushBranches(workflow)).toEqual([]);
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).not.toMatch(/\bpush:|pull_request|schedule:/);
  });

  it('writes to its own release page and no other', () => {
    expect([...workflow.matchAll(/\bTAG: *(\S+)/g)].map((m) => m[1])).toEqual([
      'android-paint-your-world',
    ]);
    const pages = workflow.match(/\bandroid-(?!assets\b)[a-z][a-z-]*/g) ?? [];
    expect(new Set(pages)).toEqual(new Set(['android-paint-your-world']));
    for (const [, target] of workflow.matchAll(/gh release \w+ (\S+)/g)) {
      expect(target).toBe('"$TAG"');
    }
    expect(workflow).toContain('git/refs/tags/$TAG"');
  });

  it('is published only after the check that it is not MotionPlay', () => {
    expect(workflow).toContain('APP_ID: com.astratechno.motionplay.paintworld.debug');
    const check = workflow.indexOf('This APK would replace MotionPlay');
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(workflow.indexOf('gh release'));
  });

  it('has an id, name and pictures of its own, and no Update button', () => {
    const gradle = read('android/app/build.gradle.kts');
    const own = gradle.slice(gradle.indexOf('gradleProperty("paintWorld")'));
    expect(own).toContain('applicationIdSuffix = ".paintworld.debug"');
    expect(own).toContain('buildConfigField("String", "UPDATE_TAG", "\\"\\"")');
    expect(own).toContain('res.srcDir("src/paintworld/res")');
    expect(workflow).toContain('-PpaintWorld');
    const res = 'android/app/src/paintworld/res';
    expect(read(`${res}/values/strings.xml`)).toContain('>Paint Your World (test)<');
    expect(read(`${res}/values-ta/strings.xml`)).toContain('name="app_name"');
    for (const picture of ['banner', 'ic_launcher']) {
      expect(read(`${res}/drawable/${picture}.xml`)).toContain('<vector');
    }
  });

  it('opens on the game', () => {
    expect(workflow).toContain('VITE_FEATURED: paint-your-world');
    expect(read('apps/web/src/games/paint-your-world/info.ts')).toContain(
      "featured: import.meta.env.VITE_FEATURED === 'paint-your-world'",
    );
  });
});
