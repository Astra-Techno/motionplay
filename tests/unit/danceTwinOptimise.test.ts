/**
 * Dance Twin optimisations: pooled, seeded confetti; procedural far lights;
 * the face trim sheet; twin.bin's quantization; band audio as ogg.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { trimRect } from '../../packages/game-kit/src/stage/optimise';
import { Confetti, farLightPlaces } from '../../apps/web/src/games/dance-twin/procedural';
import { instruments } from '../../apps/web/src/games/dance-twin/song';
import { eyes, mouths } from '../../apps/web/src/games/dance-twin/twin/face';
import { parseTwin } from '../../apps/web/src/games/dance-twin/twin/model';

describe('procedural far lights', () => {
  it('are seeded, bounded, and never low in the middle', () => {
    const places = farLightPlaces(12);
    expect(places).toEqual(farLightPlaces(12));
    expect(places).toHaveLength(12);
    for (const p of places) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(23.5);
      expect(p.y).toBeGreaterThanOrEqual(0.8);
      expect(p.y).toBeLessThanOrEqual(8.2);
      expect(p.size).toBeGreaterThanOrEqual(0.7);
      expect(p.size).toBeLessThanOrEqual(1.3);
      if (p.y < 6.5) expect(Math.abs(p.x)).toBeGreaterThanOrEqual(5.5);
    }
    expect(farLightPlaces(8)).toHaveLength(8);
  });
});

describe('pooled confetti', () => {
  it('bursts deterministically from both sides and lands back in the pool', () => {
    const a = new Confetti(130);
    const b = new Confetti(130);
    a.burst(0, -2.7, 52);
    b.burst(0, -2.7, 52);
    expect(a.active).toHaveLength(52);
    expect(a.active.map((bit) => [bit.x, bit.vy, bit.spin])).toEqual(
      b.active.map((bit) => [bit.x, bit.vy, bit.spin]),
    );
    expect(a.active.some((bit) => bit.x < 0)).toBe(true);
    expect(a.active.some((bit) => bit.x > 0)).toBe(true);
    // Five seconds at 60fps: everything has landed or faded, slots freed.
    let freed = 0;
    for (let i = 0; i < 5 * 60 && a.active.length > 0; i++) freed += a.advance(1 / 60, -3.8).length;
    expect(a.active).toHaveLength(0);
    expect(freed).toBe(52);
    // The next burst reuses pooled bits instead of making new ones.
    const made = a.created;
    a.burst(1, -2.7, 52);
    expect(a.active).toHaveLength(52);
    expect(a.created).toBe(made);
  });

  it('never exceeds its capacity', () => {
    const confetti = new Confetti(70);
    confetti.burst(0, -2.7, 70);
    confetti.burst(0, -2.7, 70);
    expect(confetti.active).toHaveLength(70);
    expect(confetti.created).toBeLessThanOrEqual(70);
    const slots = new Set(confetti.active.map((bit) => bit.slot));
    expect(slots.size).toBe(70);
  });
});

describe('face trim sheet', () => {
  it('maps every eye and mouth picture into its own 4x4 cell', () => {
    const cells = [...Object.values(eyes), ...Object.values(mouths)].map(([col, row]) =>
      trimRect(col, row, 4, 4),
    );
    for (const cell of cells) {
      expect(cell.u1 - cell.u0).toBeCloseTo(0.246);
      expect(cell.v1 - cell.v0).toBeCloseTo(0.246);
      expect(cell.u0).toBeGreaterThanOrEqual(0);
      expect(cell.v1).toBeLessThanOrEqual(1);
    }
    // Eyes on the top row of the picture sit above mouths in UV space.
    expect(trimRect(0, 0, 4, 4).v0).toBeGreaterThan(trimRect(0, 1, 4, 4).v1);
  });
});

describe('twin.bin quantization', () => {
  const bin = readFileSync(resolve(__dirname, '../../apps/web/src/games/dance-twin/art/twin.bin'));
  const model = parseTwin(
    bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer,
  );

  it('stores positions on a 1/20000 grid and normals in Int8 steps', () => {
    let verts = 0;
    for (const part of model.parts) {
      verts += part.positions.length / 3;
      for (let i = 0; i < part.positions.length; i += 997) {
        const scaled = part.positions[i]! * 20000;
        expect(Math.abs(scaled - Math.round(scaled))).toBeLessThan(0.01);
        const normal = part.normals[i]! * 127;
        expect(Math.abs(normal - Math.round(normal))).toBeLessThan(0.01);
        expect(Math.abs(part.normals[i]!)).toBeLessThanOrEqual(1);
      }
      // Baked soft shading in Uint8 steps, weights likewise.
      for (let i = 0; i < part.weights.length; i += 997) {
        const w = part.weights[i]! * 255;
        expect(Math.abs(w - Math.round(w))).toBeLessThan(0.01);
      }
    }
    expect(verts).toBe(35930);
    // 24 bytes a vertex (Int16 pos, Int8 normals, Uint8 colour/bones/weights)
    // plus Float32 UVs on the knit/face parts only: far under Float32-everything.
    expect(bin.byteLength).toBeLessThan(1_400_000);
  });
});

describe('band audio', () => {
  it('ships as ogg, keeping every sampled instrument', () => {
    expect(Object.keys(instruments).sort()).toEqual([
      'dtBass',
      'dtBell',
      'dtHat',
      'dtKeys',
      'dtKick',
      'dtRide',
      'dtRise',
      'dtSnare',
    ]);
    for (const url of Object.values(instruments)) expect(String(url)).toMatch(/\.ogg($|\?)/);
  });
});
