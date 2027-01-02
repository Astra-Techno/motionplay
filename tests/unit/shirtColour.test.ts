import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BODY,
  appearanceDistance,
  compareColour,
  extractTorsoAppearance,
  type BodyAppearance,
  type BodyDetection,
  type PixelFrame,
} from '@mp/motion-core';

const ROWS = readFileSync(
  new URL('../../android/app/src/test/resources/torso-colours.txt', import.meta.url),
  'utf8',
)
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('|').map((p) => p.trim()));

const ints = (text: string): number[] => text.split(/\s+/).map(Number);
const flat = (a: BodyAppearance): number[] => [
  ...a.hueBins,
  ...a.chroma,
  a.neutralShare,
  a.neutralLuma,
];

/** Bands of four rows in two colours, with a little noise (see torso-colours.txt). */
function striped(n: readonly number[]): PixelFrame {
  const [width, height, , , , , , , spread] = n as [number, number, ...number[]];
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = Math.floor(y / 4) % 2 === 0 ? 2 : 5;
      const noise = ((x * 31 + y * 17) % (2 * spread! + 1)) - spread!;
      data.set(
        [n[from]! + noise, n[from + 1]! + noise, n[from + 2]! + noise, 255],
        (y * width + x) * 4,
      );
    }
  return { data, width, height };
}

function body(p: readonly number[], width: number, height: number): BodyDetection {
  const landmarks = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
  [BODY.leftShoulder, BODY.rightShoulder, BODY.leftHip, BODY.rightHip].forEach((j, i) => {
    landmarks[j] = { x: p[i * 2]! / 128, y: p[i * 2 + 1]! / 128, z: 0, visibility: 1 };
  });
  return { timestampMs: 0, landmarks, sourceWidth: width, sourceHeight: height };
}

/** A plain shirt by hue (degrees), saturation and brightness, in light of another colour. */
function shirt(h: number, s: number, v: number, light = [1, 1, 1]): BodyAppearance {
  const c = v * s;
  const hue = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hue % 2) - 1));
  const [r, g, b] = (
    [
      [c, x, 0],
      [x, c, 0],
      [0, c, x],
      [0, x, c],
      [x, 0, c],
      [c, 0, x],
    ] as const
  )[Math.floor(hue)]!;
  const rgb = [r, g, b].map((q, i) => Math.round((q + v - c) * 255 * light[i]!));
  const size = 64;
  return extractTorsoAppearance(
    striped([size, size, ...rgb, ...rgb, 2]),
    body([80, 38, 48, 38, 76, 90, 52, 90], size, size),
  )!;
}

describe('shirt colour', () => {
  it('gives the numbers in the file that the Android app is checked against too', () => {
    expect(ROWS.length).toBeGreaterThanOrEqual(10);
    for (const [name, picture, points, values] of ROWS) {
      const n = ints(picture!);
      const got = extractTorsoAppearance(striped(n), body(ints(points!), n[0]!, n[1]!))!;
      const want = values!.split(/\s+/).map(Number);
      flat(got).forEach((v, i) => expect(v, `${name}, value ${i}`).toBeCloseTo(want[i]!, 5));
    }
  });

  it('calls a small change of light a small distance, wherever the hue is', () => {
    // The old sums gave 0.63 for red and 1.00 for the pale blue (audit C2).
    for (let h = 0; h < 360; h += 4)
      expect(appearanceDistance(shirt(h, 0.8, 0.7), shirt(h + 8, 0.8, 0.7)), `${h}`).toBeLessThan(
        0.17,
      );
    expect(appearanceDistance(shirt(210, 0.24, 0.7), shirt(210, 0.17, 0.7))).toBeLessThan(0.2);
    for (const s of [0.05, 0.2, 0.4, 0.8])
      expect(compareColour(shirt(20, s, 0.8), shirt(20, s, 0.65)), `${s}`).toBe('same');
  });

  it('never calls the same shirt another one in warmer, cooler or dimmer light', () => {
    for (const [h, s, v] of [
      [2, 0.85, 0.75],
      [28, 0.85, 0.9],
      [130, 0.7, 0.55],
      [222, 0.8, 0.7],
      [340, 0.35, 0.9],
      [210, 0.24, 0.8],
      [40, 0.04, 0.92],
      [0, 0.03, 0.5],
    ] as const)
      for (const light of [
        [1, 0.9, 0.78],
        [0.85, 0.95, 1.05],
        [0.6, 0.6, 0.6],
      ])
        expect(
          compareColour(shirt(h, s, v), shirt(h, s, v, light)),
          `${h} ${s} ${v} in ${light}`,
        ).not.toBe('different');
  });

  it('tells clearly different shirts apart', () => {
    const red = shirt(2, 0.85, 0.75);
    const green = shirt(130, 0.7, 0.55);
    const blue = shirt(222, 0.8, 0.7);
    const white = shirt(40, 0.04, 0.92);
    const black = shirt(0, 0.08, 0.1);
    const all = [red, green, blue, white, black];
    for (const a of all)
      for (const b of all) expect(compareColour(a, b)).toBe(a === b ? 'same' : 'different');
  });

  it('takes no colour for unknown, never for a match', () => {
    const red = shirt(2, 0.85, 0.75);
    expect(compareColour(red, undefined)).toBe('unknown');
    expect(compareColour(null, red)).toBe('unknown');
    expect(compareColour(undefined, null)).toBe('unknown');
  });
});
