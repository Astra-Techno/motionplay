/** The shorts and the shirt bend with the hips and the waist: no gap and nothing sticking out. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Cloth, shirtJoint, shortsJoints } from '../../apps/web/src/games/wall-volley/cloth';
import { parseModel, type PartName } from '../../apps/web/src/games/wall-volley/model';

const bin = readFileSync(resolve(__dirname, '../../apps/web/src/games/wall-volley/art/player.bin'));
const model = parseModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
const piece = (part: PartName) => model.pieces.find((p) => p.part === part && p.mat === 'body')!;
const from = (p: PartName, q: PartName) =>
  [0, 1, 2].map((i) => model.rig[p][i]! - model.rig[q][i]!) as [number, number, number];
/** A turn about x (positive: a thigh goes forward when negative) or z. */
const turn = (axis: 'x' | 'z', angle: number) => ({
  x: axis === 'x' ? Math.sin(angle / 2) : 0,
  y: 0,
  z: axis === 'z' ? Math.sin(angle / 2) : 0,
  w: Math.cos(angle / 2),
});
const still = turn('x', 0);
const shorts = () => {
  const p = piece('pelvis');
  return new Cloth(
    p.positions,
    p.normals,
    shortsJoints(from('thigh_r', 'pelvis'), from('thigh_l', 'pelvis')),
  );
};
const shirt = () => {
  const p = piece('torso');
  return new Cloth(p.positions, p.normals, shirtJoint());
};
/** How much the longest edge of the mesh grows when it bends. */
function stretch(part: PartName, bent: Float32Array) {
  const p = piece(part);
  const gap = (v: Float32Array, a: number, b: number) =>
    Math.hypot(v[a]! - v[b]!, v[a + 1]! - v[b + 1]!, v[a + 2]! - v[b + 2]!);
  let most = 0;
  for (let t = 0; t < p.indices.length; t += 3)
    for (let e = 0; e < 3; e++) {
      const a = p.indices[t + e]! * 3,
        b = p.indices[t + ((e + 1) % 3)]! * 3;
      most = Math.max(most, gap(bent, a, b) - gap(p.positions, a, b));
    }
  return most;
}

describe('Wall Volley clothes', () => {
  it('stay as they were sculpted when nothing turns', () => {
    const c = shorts();
    c.bend([still, still]);
    c.positions.forEach((v, i) => expect(v).toBeCloseTo(piece('pelvis').positions[i]!, 5));
  });

  it.each([
    ['a lifted knee', turn('x', -1.3), still],
    ['a deep squat', turn('x', -1.6), turn('x', -1.6)],
    ['a wide step', turn('z', 0.5), turn('z', -0.5)],
  ])('the shorts are one piece without a tear: %s', (_, right, left) => {
    const c = shorts();
    c.bend([right, left]);
    expect(c.positions.every(Number.isFinite)).toBe(true);
    expect(stretch('pelvis', c.positions)).toBeLessThan(0.08);
  });

  it('each leg of the shorts goes with its own thigh, and the waist with neither', () => {
    const c = shorts();
    c.bend([turn('x', -1.3), still]);
    const rest = piece('pelvis').positions;
    const [, hipY] = from('thigh_r', 'pelvis');
    for (let i = 0; i < rest.length; i += 3) {
      const moved = Math.hypot(
        c.positions[i]! - rest[i]!,
        c.positions[i + 1]! - rest[i + 1]!,
        c.positions[i + 2]! - rest[i + 2]!,
      );
      if (rest[i + 1]! > hipY + 0.095) expect(moved).toBeLessThan(0.004);
      if (rest[i + 1]! < hipY - 0.18) {
        if (rest[i]! > 0) expect(moved).toBeGreaterThan(0.15);
        else expect(moved).toBeLessThan(0.001);
      }
    }
  });

  it("the shirt's hem stays with the hips when he leans, and its shoulders with the trunk", () => {
    const c = shirt();
    // The trunk leans by 0.5; seen from the trunk, the hips turn back by as much.
    const lean = turn('z', 0.5),
      back = turn('z', -0.5);
    c.bend([back]);
    const rest = piece('torso').positions;
    const cos = 1 - 2 * lean.z * lean.z,
      sin = 2 * lean.z * lean.w;
    let hem = 0;
    for (let i = 0; i < rest.length; i += 3) {
      const [x, y] = [c.positions[i]!, c.positions[i + 1]!];
      if (rest[i + 1]! < -0.1) {
        hem++;
        // Back in the hips' space the hem is where it was.
        expect(
          Math.hypot(x * cos - y * sin - rest[i]!, x * sin + y * cos - rest[i + 1]!),
        ).toBeLessThan(0.004);
      }
      if (rest[i + 1]! > 0.14)
        expect(Math.hypot(x - rest[i]!, y - rest[i + 1]!)).toBeLessThan(0.001);
    }
    expect(hem).toBeGreaterThan(20);
    expect(stretch('torso', c.positions)).toBeLessThan(0.07);
  });
});
