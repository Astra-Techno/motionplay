import type { RGB } from '../core/types';
import type { BrushDefinition } from './types';
import { darker, lighter, turned, white } from './tints';

const wingTint = (c: RGB, random: () => number): readonly [RGB, RGB, RGB] => {
  const own = turned(c, (random() - 0.5) * 0.24);
  return [own, turned(lighter(own, 0.25), 0.1), lighter(own, 0.75)];
};
/** A thread of silk with butterflies resting on it; every now and then one flies on ahead. */
export const butterfly: BrushDefinition = {
  id: 'butterfly',
  name: { en: 'Butterflies', ta: 'பட்டாம்\u200bபூச்சி' },
  substance: 'light',
  palette: 'sunset',
  width: 0.3,
  widths: [0.5, 1.9],
  opacity: 1,
  pace: [1, 1],
  settles: 1.6,
  ribbon: {
    halo: 1.3,
    taper: 1.6,
    glsl: `float x = r.side * 1.3;
      float a = .46 * sin(r.run * .52 + seed * 30.) * (.7 + .3 * sin(r.run * .13));
      float b = .40 * sin(r.run * .41 + 2.1 + seed * 50.);
      float da = abs(x - a); float db = abs(x - b);
      float dust = pow(noise(vec2(r.run * .09, x * .4 + seed)).a, 14.) * exp(-x * x * 3.);
      vec3 c = mix(r.col, vec3(1.), .35) * (exp(-da * da * 900.) * .95 + exp(-db * db * 1600.) * .6);
      c += r.col * (exp(-da * 9.) * .26 + exp(-db * 11.) * .15 + exp(-x * x * 4.) * .10);
      c += mix(r.col, vec3(1.), .6) * dust * .8;
      return glow(c * (1. - smoothstep(.8, 1., abs(r.side))));`,
  },
  stamps: [
    {
      every: 0.55,
      cells: [20, 21, 22, 23, 22, 20],
      size: [0.17, 0.44],
      spread: 1.35,
      turn: 'along',
      grow: 0.9,
      sway: 0.8,
      moves: 'wings',
      tint: wingTint,
      light: 0,
      gain: 1.12,
    },
    {
      every: 0.3,
      cells: [0],
      size: [0.02, 0.06],
      spread: 1.8,
      turn: 'random',
      grow: 1,
      sway: 0,
      tint: (c) => [lighter(c, 0.3), white, white],
      light: 1,
      gain: 1,
      extra: true,
    },
  ],
  sparks: {
    rate: 0.55,
    cells: [20, 21, 22, 23],
    size: [0.13, 0.27],
    life: [2.6, 4.6],
    speed: 0.7,
    gravity: -0.16,
    swirl: 0.75,
    moves: 'wings',
    carry: 0.45,
    light: 0,
    gain: 1.15,
    tint: (c, random) => {
      const [a, b, d] = wingTint(c, random);
      return [a, darker(b, 0.05), d];
    },
  },
  voice: 'harp',
  cost: 2,
};
