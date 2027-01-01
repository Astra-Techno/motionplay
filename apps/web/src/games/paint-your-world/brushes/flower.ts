import type { BrushDefinition } from './types';
import { darker, gold, leaf, lighter, mixed, turned, white } from './tints';

/** A vine that comes into bloom behind the hand. */
export const flower: BrushDefinition = {
  id: 'flower',
  name: { en: 'Blossom', ta: 'மலர்கள்' },
  substance: 'matter',
  palette: 'sunset',
  width: 0.4,
  widths: [0.5, 1.9],
  opacity: 1,
  pace: [1, 1],
  settles: 2.2,
  ribbon: {
    halo: 1,
    taper: 1.2,
    // Only the middle of the ribbon is the vine; it winds about a little.
    glsl: `float path = sin(r.s * 1.7 + seed * 9.) * .24 + sin(r.s * .71) * .16;
      float d = abs(r.side - path);
      float a = 1. - smoothstep(.055, .085, d);
      vec3 green = mix(vec3(.12, .4, .24), vec3(.36, .66, .34), noise(vec2(r.s * .06, .5)).r);
      green *= 1.15 - (r.side - path) * 5.;
      return vec4(green * a, a) * smoothstep(0., .5, r.age);`,
  },
  stamps: [
    {
      every: 0.26,
      cells: [16, 17, 17, 18],
      size: [0.15, 0.34],
      spread: 0.72,
      turn: 'random',
      grow: 0.9,
      sway: 0.7,
      tint: (_, random) => [
        mixed(leaf, [0.5, 0.78, 0.36], random()),
        darker(leaf, 0.45),
        [0.78, 0.92, 0.55],
      ],
      light: 0,
      gain: 1,
      under: true,
    },
    {
      every: 0.4,
      cells: [8, 9, 10, 11, 11, 13, 13],
      size: [0.17, 0.5],
      spread: 0.85,
      turn: 'random',
      grow: 1.4,
      sway: 0.35,
      tint: (c, random) => {
        const own = turned(c, (random() - 0.5) * 0.16);
        return [lighter(own, 0.15 + random() * 0.6), darker(turned(own, 0.05), 0.12), gold];
      },
      light: 0,
      gain: 1.04,
    },
    {
      every: 0.55,
      cells: [13, 15, 14],
      size: [0.07, 0.17],
      spread: 1.5,
      turn: 'random',
      grow: 1,
      sway: 0.6,
      tint: (c) => [lighter(c, 0.5), lighter(c, 0.2), gold],
      light: 0,
      gain: 1.05,
    },
    {
      every: 0.8,
      cells: [0],
      size: [0.03, 0.09],
      spread: 1.7,
      turn: 'random',
      grow: 1.6,
      sway: 0,
      tint: (c) => [lighter(c, 0.4), white, white],
      light: 1,
      gain: 1,
      extra: true,
    },
  ],
  sparks: {
    rate: 1,
    cells: [15],
    size: [0.05, 0.13],
    life: [1.6, 3.4],
    speed: 0.5,
    gravity: 0.35,
    swirl: 0.8,
    light: 0,
    gain: 1,
    tint: (c) => [lighter(c, 0.45), c, lighter(c, 0.2)],
  },
  voice: 'nature',
  cost: 3,
};
