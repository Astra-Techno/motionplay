import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readLand } from '../../apps/web/src/games/skybound/land';
import { lamps, railLight, rails, toSun } from '../../apps/web/src/games/skybound/boardwalk';
import { SparePower } from '../../packages/game-kit/src/stage/spare';

const file = readFileSync('apps/web/src/games/skybound/art/land.bin');
const land = readLand(
  file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer,
);

describe("Skybound's valley (art/land.bin)", () => {
  it('has every piece in full and in simple, with sound numbers', () => {
    expect(land.pieces).toBe(8);
    expect(land.sides.left).toHaveLength(8);
    for (const level of ['near', 'far'] as const)
      for (let piece = 0; piece < land.pieces; piece++)
        for (const kind of ['land', 'wood', 'leaves', 'water'] as const) {
          const part = land.parts.find(
            (p) => p.level === level && p.piece === piece && p.kind === kind,
          )!;
          const corners = part.positions.length / 3;
          expect(part.uvs).toHaveLength(corners * 2);
          expect(part.colors).toHaveLength(corners * 4);
          expect(Math.max(...part.indices)).toBeLessThan(corners);
          expect(part.positions.every(Number.isFinite)).toBe(true);
        }
  });

  it('keeps the simple pieces light enough for a TV', () => {
    const faces = (level: string) =>
      land.parts.filter((p) => p.level === level).reduce((n, p) => n + p.indices.length / 3, 0) / 8;
    // A TV sees two full pieces and five or six simple ones.
    expect(faces('near') * 2 + faces('far') * 6).toBeLessThan(90_000);
  });

  it('leaves the road and the view ahead free of trees and rocks', () => {
    for (const part of land.parts) {
      if (part.kind === 'water' || part.kind === 'falls') continue;
      for (let i = 0; i < part.positions.length; i += 3) {
        const x = Math.abs(part.positions[i]!),
          y = part.positions[i + 1]!;
        // The railing stands at 3.6 m; bends move a piece by up to 0.65 m.
        if (y > -0.5 && y < 6)
          expect(x, `${part.kind} of piece ${part.piece}`).toBeGreaterThan(3.7);
      }
    }
  });

  it('joins piece to piece without a gap', () => {
    const rim = (piece: number, end: -1 | 1) => {
      const p = land.parts.find(
        (q) => q.level === 'near' && q.kind === 'land' && q.piece === piece,
      )!.positions;
      const out: string[] = [];
      for (let i = 0; i < p.length; i += 3)
        if (Math.abs(p[i + 2]! - end * 8) < 1e-6 && Math.abs(p[i]!) < 11 && p[i + 1]! < -6)
          out.push(`${p[i]!.toFixed(1)} ${p[i + 1]!.toFixed(1)}`);
      return new Set(out);
    };
    for (let piece = 0; piece < 8; piece++) {
      const a = rim(piece, 1),
        b = rim((piece + 1) % 8, -1);
      const shared = [...a].filter((k) => b.has(k)).length;
      expect(shared / a.size).toBeGreaterThan(0.6);
    }
  });
});

describe("the railing's painted shade", () => {
  it('falls away from the sun, on the right half of the road only', () => {
    const lit = (x: number) => {
      let sum = 0;
      for (let z = -3; z < 3; z += 0.05) sum += railLight(x, z);
      return sum / 120;
    };
    const top = 3.62 - (rails[0].y / toSun.y) * toSun.x;
    expect(lit(top)).toBeLessThan(0.45);
    expect(lit(0)).toBeGreaterThan(0.97);
    expect(lit(-3)).toBeGreaterThan(0.97);
  });
  it('repeats without a seam from one stretch to the next', () => {
    for (let x = -3; x <= 3; x += 0.1) expect(railLight(x, -3)).toBeCloseTo(railLight(x, 3), 1);
  });
  it('puts a lamp on each side', () => {
    expect(new Set(lamps.map((l) => Math.sign(l.x)))).toEqual(new Set([-1, 1]));
  });
});

describe('spare power for live light', () => {
  const run = (s: SparePower, n: number, ms: number, hz: number | null = null, tier = 'high') => {
    const changes: boolean[] = [];
    for (let i = 0; i < n; i++) if (s.push(ms, tier as 'high', hz)) changes.push(s.on);
    return changes;
  };
  it('is tried only after everything ran smoothly for a while', () => {
    const s = new SparePower();
    expect(run(s, 134, 16.7)).toEqual([]);
    expect(run(s, 1, 16.7)).toEqual([true]);
    expect(s.settling).toBe(true);
    expect(run(s, 600, 16.7)).toEqual([]);
    expect(s.on).toBe(true);
    expect(s.settling).toBe(false);
  });
  it('is never tried on a device that is busy, slow or on a lower setting', () => {
    for (const [ms, hz, tier] of [
      [22, null, 'high'],
      [16.7, 7, 'high'],
      [16.7, null, 'medium'],
      [16.7, null, 'lite'],
    ] as const) {
      const s = new SparePower();
      expect(run(s, 2000, ms, hz, tier)).toEqual([]);
      expect(s.on).toBe(false);
    }
  });
  it('goes for good when pictures get slow', () => {
    const s = new SparePower();
    run(s, 135, 16.7);
    expect(run(s, 100, 30)).toEqual([false]);
    expect(run(s, 3000, 16.7)).toEqual([]);
    expect(s.on).toBe(false);
  });
  it('goes for good when body readings get fewer, but not for one low count', () => {
    const s = new SparePower();
    run(s, 135, 16.7, 30);
    run(s, 40, 16.7, 30);
    expect(run(s, 45, 16.7, 20)).toEqual([]);
    expect(run(s, 45, 16.7, 30)).toEqual([]);
    expect(run(s, 90, 16.7, 24)).toEqual([false]);
  });
  it('obeys the setting picked by hand and the body tracker', () => {
    const picked = new SparePower(true);
    expect(picked.on).toBe(true);
    run(picked, 500, 60);
    expect(picked.on).toBe(true);
    picked.stop();
    expect(picked.on).toBe(false);
  });
});
