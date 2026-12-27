// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { kmh } from '../../apps/web/src/games/cricket/flight';
import { ground } from '../../apps/web/src/games/cricket/ground';
import { batterKit, bowlerKit, dress } from '../../apps/web/src/games/cricket/kit';
import { motiLines, motiSays, shouts } from '../../apps/web/src/games/cricket/moti';
import { flightMs, Over } from '../../apps/web/src/games/cricket/over';
import { Sculpt } from '../../apps/web/src/games/cricket/sculpt';
import { parseModel } from '../../apps/web/src/games/wall-volley/model';
import { fakeStage, noCanvas } from './helpers/nullStage';

const file = readFileSync('apps/web/src/games/wall-volley/art/player.bin');
const model = () =>
  parseModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer);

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

  it('dresses the player without more pieces, and leaves the model itself alone', () => {
    const plain = model();
    const before = plain.pieces.map((p) => p.colors.slice());
    for (const kit of [batterKit, bowlerKit]) {
      const dressed = dress(plain, kit);
      expect(dressed.pieces.map((p) => p.part + p.mat)).toEqual(
        plain.pieces.map((p) => p.part + p.mat),
      );
      for (const p of dressed.pieces) {
        const points = p.positions.length / 3;
        expect(p.normals).toHaveLength(points * 3);
        expect(p.colors).toHaveLength(points * 4);
        expect(Math.max(...p.indices)).toBeLessThan(points);
        // Everything added faces outwards, like the sculpted player.
        expect(wound(p)).toBeLessThan(0.1);
      }
      expect(dressed.triangles).toBeLessThan(30000);
    }
    plain.pieces.forEach((p, i) => expect(p.colors).toEqual(before[i]));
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

  it('stays light enough for a TV, and the crowd puts its arms up only for a four or a six', () => {
    const stage = fakeStage(true);
    const view = ground(stage, model());
    const over = new Over({ pace: 'slow', delay: 0 });
    const show = () => view.draw(16, { over, side: 'right', preview: false });
    const arms = () => stage.scene.meshes.filter((m) => m.name.startsWith('cr cheer'));
    while (over.phase !== 'flight') over.advance(16);
    show();
    expect(arms().some((m) => m.isVisible)).toBe(false);
    const drawn = stage.scene.meshes.filter((m) => m.isVisible && m.getTotalVertices() > 0);
    // Wall Volley draws about 80 meshes and Skybound about 125,000 triangles; both ran well on
    // the owner's TV (2026-12-24).
    expect(drawn.length).toBeLessThan(83);
    expect(drawn.reduce((n, m) => n + m.getTotalIndices() / 3, 0)).toBeLessThan(125000);
    over.swing({ at: over.arrival, side: 'right', path: '', power: () => 0.9 });
    for (let i = 0; i < 300 && !over.shot; i++) over.advance(16);
    show();
    expect(arms().every((m) => m.isVisible)).toBe(true);
    // The umpire lifts both arms a moment later, and the fireworks open and go.
    const seen = (name: RegExp) =>
      stage.scene.meshes.filter((m) => name.test(m.name) && m.isVisible).map((m) => m.name);
    expect(seen(/^cr umpire/)).toEqual(['cr umpire still']);
    for (let i = 0; i < 90; i++) over.advance(16);
    show();
    expect(seen(/^cr umpire/)).toEqual(['cr umpire six']);
    expect(seen(/^cr burst/).length).toBeGreaterThan(0);
    while ((over.phase as string) === 'shot') over.advance(16);
    show();
    expect(seen(/^cr burst/)).toEqual([]);
    expect(seen(/^cr umpire/)).toEqual(['cr umpire still']);
    view.dispose();
  });

  it('never moves the picture during a ball, a six or a wrong guess of the stance', () => {
    const stage = fakeStage(true);
    const over: Over = new Over(
      { pace: 'slow', delay: 0 },
      { swing: (o, i) => view.swing(over, o, i) },
    );
    const view = ground(stage, model());
    const eye = () => {
      const p = stage.camera.position;
      return [p.x, p.y, p.z, ...stage.camera.getViewMatrix(true).asArray()];
    };
    view.draw(16, { over, side: 'right', preview: false });
    const still = eye();
    const crowd = () =>
      stage.scene.meshes.filter((m) => /^cr crowd/.test(m.name)).map((m) => m.position.y);
    for (let i = 0; i < 900; i++) {
      over.advance(16);
      if (over.phase === 'flight' && over.clock > over.arrival + 100)
        over.swing({ at: over.arrival, side: 'right', path: '', power: () => 0.9 });
      view.draw(16, { over, side: 'right', preview: false });
      expect(eye()).toEqual(still);
      expect(crowd().every((y) => y === 0)).toBe(true);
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
});
