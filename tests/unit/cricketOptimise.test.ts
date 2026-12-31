// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { beforeAll, describe, expect, it } from 'vitest';
import { figuresIn } from '../../apps/web/src/games/cricket/figures';
import { burstRays, fireworks } from '../../apps/web/src/games/cricket/fireworks';
import { fromDisk } from './helpers/cricketers';
import { fakeStage, noCanvas } from './helpers/nullStage';

describe('cricket optimisations', () => {
  beforeAll(noCanvas);

  it('varies firework rays by seeded scatter, the same way every time', () => {
    const rays = burstRays(0xffd23c, 130);
    expect(rays).toHaveLength(130);
    expect(burstRays(0xffd23c, 130)).toEqual(rays);
    expect(burstRays(0x3cf0a0, 130)).not.toEqual(rays);
    for (const r of rays) {
      expect(r.far).toBeGreaterThanOrEqual(0.72);
      expect(r.far).toBeLessThanOrEqual(1.04);
      expect(r.tail).toBeGreaterThanOrEqual(0.3);
      expect(r.tail).toBeLessThanOrEqual(0.55);
      expect(r.hot).toBeGreaterThanOrEqual(0.25);
      expect(r.hot).toBeLessThanOrEqual(0.85);
    }
  });

  it('builds no firework until a six, then reuses the pooled bursts', () => {
    const stage = fakeStage(true);
    const sparks = fireworks(stage, (name, _s, m) => {
      const part = new Mesh(name, stage.scene);
      part.material = m;
      return part;
    });
    expect(sparks.built).toBe(0);
    sparks.draw(99); // a quiet sky builds nothing
    expect(sparks.built).toBe(0);
    const six = () => {
      for (let age = 0; age <= 4; age += 0.1) sparks.draw(age);
      sparks.draw(99);
    };
    six();
    // One pooled burst per colour: the two gold bursts never overlap, so they share.
    expect(sparks.built).toBe(4);
    expect(stage.scene.meshes.filter((m) => m.isVisible)).toEqual([]);
    six();
    expect(sparks.built).toBe(4); // the second six reuses, builds nothing
    sparks.dispose();
  });

  it('culls rigid gear by frustum, keeps skinned men always-active, LODs distant hair on low', async () => {
    const stage = fakeStage(true); // lite tier
    const cast = await figuresIn(stage, fromDisk);
    for (const name of ['Bat', 'Stumps', 'Ball'] as const)
      expect(cast.part(name).alwaysSelectAsActiveMesh).toBe(false);
    const cutoutOf = (root: typeof cast.batter.root) =>
      root.getChildMeshes().find((m) => /cutout/.test(m.name)) as Mesh;
    const solidOf = (root: typeof cast.batter.root) =>
      root.getChildMeshes().find((m) => /solid/.test(m.name)) as Mesh;
    // Skinned bounds do not follow bones, so bodies stay always-active at every tier.
    expect(solidOf(cast.batter.root).alwaysSelectAsActiveMesh).toBe(true);
    expect(solidOf(cast.bowler.root).alwaysSelectAsActiveMesh).toBe(true);
    // Distant hair drops out on a weak chip; the batter who copies the player keeps his.
    expect(cutoutOf(cast.bowler.root).getLODLevels()).toHaveLength(1);
    expect(cutoutOf(cast.umpire.root).getLODLevels()).toHaveLength(1);
    expect(cutoutOf(cast.batter.root).getLODLevels()).toHaveLength(0);
    cast.dispose();
  });

  it('keeps the distant hair on a strong chip', async () => {
    const stage = fakeStage(false); // high tier
    const cast = await figuresIn(stage, fromDisk);
    const hair = cast.bowler.root.getChildMeshes().find((m) => /cutout/.test(m.name)) as Mesh;
    expect(hair.getLODLevels()).toHaveLength(0);
    cast.dispose();
  });

  it('ships the stadium sounds as ogg, not wav', () => {
    const dir = 'apps/web/src/games/cricket/sounds/';
    let total = 0;
    for (const name of ['crowd', 'roar', 'groan', 'clap', 'willow']) {
      expect(existsSync(dir + name + '.wav')).toBe(false);
      total += readFileSync(dir + name + '.ogg').length;
    }
    // The wavs were 631,180 bytes together.
    expect(total).toBeLessThan(130_000);
  });
});
