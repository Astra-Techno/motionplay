// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { kmh } from '../../apps/web/src/games/cricket/flight';
import { ground } from '../../apps/web/src/games/cricket/ground';
import { bones } from '../../apps/web/src/games/cricket/body';
import { figuresIn } from '../../apps/web/src/games/cricket/figures';
import { motiLines, motiSays, shouts } from '../../apps/web/src/games/cricket/moti';
import { flightMs, Over } from '../../apps/web/src/games/cricket/over';
import { Sculpt } from '../../apps/web/src/games/cricket/sculpt';
import { lamps } from '../../apps/web/src/games/cricket/stadium';
import { fromDisk } from './helpers/cricketers';
import { fakeStage, noCanvas } from './helpers/nullStage';

const art = 'apps/web/src/games/cricket/art/';

/** Share of the triangles wound the same way as their normals. */
function wound(p: {
  positions: ArrayLike<number>;
  normals: ArrayLike<number>;
  indices: ArrayLike<number>;
}): number {
  let same = 0,
    all = 0;
  const at = (a: ArrayLike<number>, i: number) => [a[i * 3]!, a[i * 3 + 1]!, a[i * 3 + 2]!];
  for (let i = 0; i < p.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(p.positions, p.indices[i + k]!)) as number[][];
    const e = a!.map((v, k) => b![k]! - v),
      f = a!.map((v, k) => c![k]! - v);
    const n = at(p.normals, p.indices[i]!);
    const d =
      (e[1]! * f[2]! - e[2]! * f[1]!) * n[0]! +
      (e[2]! * f[0]! - e[0]! * f[2]!) * n[1]! +
      (e[0]! * f[1]! - e[1]! * f[0]!) * n[2]!;
    if (Math.abs(d) < 1e-12) continue;
    all++;
    if (d > 0) same++;
  }
  return same / all;
}

describe('the look of the cricket game', () => {
  beforeAll(noCanvas);

  it('packs all people small, on the same bones, without pictures inside', () => {
    const size = (name: string) => readFileSync(art + name).length;
    let all = 0;
    for (const [name, meshes] of [
      ['batter', ['Batter solid', 'Batter cutout', 'Batter shade']],
      ['team', ['Bowler solid', 'Bowler cutout', 'Bowler shade', 'Fielder solid', 'Fielder shade']],
      ['umpire', ['Umpire solid', 'Umpire cutout', 'Umpire shade']],
    ] as const) {
      const file = readFileSync(art + name + '.glb');
      const glb = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as {
        nodes: { name: string; mesh?: number }[];
        skins: { joints: number[] }[];
        images?: unknown;
      };
      expect(glb.skins[0]!.joints.map((j) => glb.nodes[j]!.name)).toEqual([...bones]);
      expect(glb.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name)).toEqual([...meshes]);
      expect(glb.images).toBeUndefined();
      all += file.length + size(name + '.webp');
    }
    all += size('stands.webp') + size('field.webp') + size('gear.glb') + size('gear.webp');
    expect(all).toBeLessThan(4_000_000);
  });

  it('builds round shapes that face outwards', () => {
    const white = '#ffffff';
    expect(wound(new Sculpt().egg([0, 0, 0], [1, 2, 1], white, { square: 0.5 }))).toBe(0);
    expect(wound(new Sculpt().stick([0, 0, 0], [1, 1, 0], 0.1, 0.2, white, 8, true))).toBe(0);
  });

  it('works out the speed from how long the ball really takes', () => {
    expect([flightMs.slow, flightMs.medium, flightMs.fast].map(kmh)).toEqual([34, 42, 55]);
  });

  it('lets Moti joke about the shots and about misses, never about a lost camera', () => {
    expect(motiSays(6, 'hit')).toBe('six');
    expect(shouts.six.ta.shout).toContain('அடேங்கப்பா');
    expect(motiSays(4, 'hit')).toBe('four');
    expect(motiLines.four.ta).toContain('சூப்பரு');
    expect(motiSays(2, 'hit')).toBeNull();
    expect(motiSays(0, 'tooLate')).toBe('miss');
    expect(shouts.miss.ta.rest).toContain('கொசு');
    for (const why of ['playerLost', 'handsHidden', 'handsApart', 'fewReadings'] as const)
      expect(motiSays(0, why)).toBeNull();
  });

  it('stays light enough for a TV, and the umpire lifts his arms only for a six', async () => {
    const stage = fakeStage(true);
    const view = await ground(stage, fromDisk);
    const over = new Over({ pace: 'slow', delay: 0 });
    const show = () => view.draw(16, { over, side: 'right', preview: false });
    /** How high the umpire's hands are, for a man 1.45 times life size. */
    const hands = () => {
      const top = stage.scene.transformNodes.find((n) => n.name === 'cr umpire')!;
      return top
        .getChildTransformNodes()
        .filter((n) => /^hand[LR]$/.test(n.name))
        .map((n) => n.computeWorldMatrix(true).getTranslation().y);
    };
    while (over.phase !== 'flight') over.advance(16);
    show();
    expect(Math.max(...hands())).toBeLessThan(2);
    const drawn = stage.scene.meshes.filter(
      (m) => m.isVisible && m.isEnabled() && m.getTotalVertices() > 0,
    );
    // Wall Volley draws about 80 meshes and Skybound about 125,000 triangles; both ran well on
    // the owner's TV (2026-12-24).
    expect(drawn.length).toBeLessThan(65);
    expect(drawn.reduce((n, m) => n + m.getTotalIndices() / 3, 0)).toBeLessThan(125000);
    over.swing({ at: over.arrival, side: 'right', path: '', power: () => 0.9 });
    for (let i = 0; i < 300 && !over.shot; i++) over.advance(16);
    show();
    // The umpire lifts both arms a moment later, and the fireworks open and go.
    const seen = (name: RegExp) =>
      stage.scene.meshes.filter((m) => name.test(m.name) && m.isVisible).map((m) => m.name);
    for (let i = 0; i < 90; i++) over.advance(16);
    show();
    expect(Math.min(...hands())).toBeGreaterThan(2.6);
    expect(seen(/^cr burst/).length).toBeGreaterThan(0);
    while ((over.phase as string) === 'shot') over.advance(16);
    show();
    expect(seen(/^cr burst/)).toEqual([]);
    expect(Math.max(...hands())).toBeLessThan(2.2);
    view.dispose();
  });

  it('never moves the picture during a ball, a six or a wrong guess of the stance', async () => {
    const stage = fakeStage(true);
    const over: Over = new Over(
      { pace: 'slow', delay: 0 },
      { swing: (o, i) => view.swing(over, o, i) },
    );
    const view = await ground(stage, fromDisk);
    const eye = () => {
      const p = stage.camera.position;
      return [p.x, p.y, p.z, ...stage.camera.getViewMatrix(true).asArray()];
    };
    view.draw(16, { over, side: 'right', preview: false });
    const still = eye();
    const crowd = stage.scene.meshes.filter((m) => /^cr (crowd|field)/.test(m.name));
    expect(crowd).toHaveLength(2);
    for (let i = 0; i < 900; i++) {
      over.advance(16);
      if (over.phase === 'flight' && over.clock > over.arrival + 100)
        over.swing({ at: over.arrival, side: 'right', path: '', power: () => 0.9 });
      view.draw(16, { over, side: 'right', preview: false });
      expect(eye()).toEqual(still);
      expect(crowd.every((m) => m.position.y === 0)).toBe(true);
    }
    expect(over.results.some((r) => r.runs === 6)).toBe(true);
    // Changing hands slides across instead of jumping.
    let last = stage.camera.position.x;
    for (let i = 0; i < 200; i++) {
      view.draw(16, { over, side: 'left', preview: false });
      expect(Math.abs(stage.camera.position.x - last)).toBeLessThan(0.06);
      last = stage.camera.position.x;
    }
    expect(last).toBeCloseTo(-0.55, 1);
    view.dispose();
  });

  it('gives everybody a pale shadow for each floodlight, on the grass and under their feet', async () => {
    const stage = fakeStage(false);
    const view = await ground(stage, fromDisk);
    for (let i = 0; i < 4; i++) view.draw(16, { over: null, side: 'right', preview: false });
    const shades = stage.scene.meshes.filter((m) => m.name.startsWith('cr shadow'));
    expect(shades.filter((m) => /Batter/.test(m.name))).toHaveLength(lamps.length);
    expect(shades.filter((m) => /Fielder/.test(m.name))).toHaveLength(5 * lamps.length);
    expect(lamps.reduce((n, l) => n + l.share, 0)).toBeLessThan(0.9);
    for (const m of shades) {
      expect(m.material!.alpha).toBeLessThan(0.3);
      // Pressed flat: nothing of a man's height is left.
      expect(Math.abs(m.getWorldMatrix().m[5]!)).toBeLessThan(1e-6);
      // Both sides keep to "darken a point once": WebGPU asks each side for itself.
      const { stencil } = m.material!;
      expect(stencil.backFunc).toBe(stencil.func);
      expect(stencil.backOpStencilDepthPass).toBe(stencil.opStencilDepthPass);
    }
    view.dispose();
  });

  it('turns the batter round when the hands change, without a jump', async () => {
    const stage = fakeStage(true);
    const view = await ground(stage, fromDisk);
    const man = () => stage.scene.transformNodes.find((n) => n.name === 'cr batter')!.position;
    view.draw(16, { over: null, side: 'right', preview: true });
    expect(man().x).toBeCloseTo(-0.6, 5);
    let last = man().x;
    for (let i = 0; i < 60; i++) {
      view.draw(16, { over: null, side: 'left', preview: true });
      expect(Math.abs(man().x - last)).toBeLessThan(0.06);
      last = man().x;
    }
    expect(last).toBeCloseTo(0.6, 5);
    view.dispose();
  });

  it('dresses five fielders in one picture, and each moves by himself', async () => {
    const stage = fakeStage(true);
    const cast = await figuresIn(stage, fromDisk);
    expect(cast.fielders).toHaveLength(5);
    const looks = new Set(cast.fielders.map((f) => f.root.getChildMeshes()[0]!.material));
    expect(looks.size).toBe(1);
    const skeletons = new Set(cast.fielders.map((f) => f.shade.skeleton));
    expect(skeletons.size).toBe(5);
    cast.dispose();
  });
});
