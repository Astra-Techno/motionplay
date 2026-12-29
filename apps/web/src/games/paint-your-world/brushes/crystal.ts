import type { BrushDefinition } from './types';
import { lighter, turned, white } from './tints';

/** A vein of gemstone: cut faces with light inside, colours split at the edges, crystals growing out. */
export const crystal: BrushDefinition = {
  id: 'crystal',
  name: { en: 'Crystal', ta: 'படிகம்' },
  substance: 'matter',
  palette: 'galaxy',
  width: 0.13,
  widths: [0.45, 2.4],
  opacity: 1,
  pace: [1.12, 0.88],
  settles: 1.6,
  ribbon: {
    halo: 2.2,
    taper: 0.6,
    glsl: `float x = r.side * 2.2;
      // Broken across at a slant, each piece as long as it likes.
      float q = r.run * .34 + x * .22 + seed * 91.;
      float id = floor(q); float f = q - id;
      float cut = .25 + .5 * rnd(id * 3.7);
      float part = id * 2. + step(cut, f);
      float along_ = step(cut, f) > .5 ? (f - cut) / (1. - cut) : f / cut;
      float ridge = mix(rnd(part), rnd(part + 1.), along_) * 1.1 - .55;
      float piece = part * 2. + step(ridge, x);
      float wide = mix(rnd(part * 7.1), rnd(part * 7.1 + 7.1), along_) * .42 + .56;
      float soft = .03 / max(unit / .13, .5);
      float a = 1. - smoothstep(wide - soft, wide + soft, abs(x));
      // Each face looks another way and slowly comes into the light.
      float turnTo = rnd(piece + 13.);
      float shine = .5 + .5 * sin(turnTo * 6.28 + now * .45 * beauty + (x - ridge) * 1.4);
      vec3 face = mix(r.col, r.col.yzx, rnd(piece + 41.) * .4);
      float across = clamp(abs(x - ridge) / .9, 0., 1.);
      vec3 c = face * (.16 + .5 * shine) * (.75 + .5 * across);
      c += vec3(.95, .97, 1.) * pow(shine, 7.) * (.42 + .3 * (1. - across));
      // Light held inside, seen best in the dark faces.
      c += mix(r.col, vec3(1.), .4) * exp(-x * x * 7.) * (.42 + .2 * sin(r.run * .3 - now * .8 * beauty)) * (1. - .6 * shine);
      // The ridges split white light: red, green and blue lie a little apart.
      vec3 near = vec3(abs(x - ridge)) - vec3(-.030, .0, .030);
      vec3 split = exp(-near * near * 900.) * .55;
      float crack = min(abs(f - cut), min(f, 1. - f)) * 2.6;
      split += exp(-(vec3(crack) - vec3(.0, .035, .07)) * (vec3(crack) - vec3(.0, .035, .07)) * 700.) * .38;
      vec3 rim = vec3(wide - abs(x)) - vec3(.03, .07, .11);
      split += exp(-rim * rim * 700.) * .55;
      c += split * mix(vec3(1.), r.col, .3) * (.55 + .6 * shine);
      float around = exp(-max(0., abs(x) - wide) * 4.2) * (1. - a) * (1. - smoothstep(.7, 1., abs(r.side))) * .32;
      return vec4(c * a + r.col * around, a * .92);`,
  },
  stamps: [
    {
      every: 0.3,
      cells: [24, 26, 26, 27],
      size: [0.16, 0.56],
      spread: 0.7,
      turn: 'out',
      grow: 1.5,
      sway: 0,
      tint: (c, random) => [
        turned(c, (random() - 0.5) * 0.14),
        turned(lighter(c, 0.25), 0.12),
        lighter(c, 0.8),
      ],
      light: 0.12,
      gain: 1.08,
      under: true,
    },
    {
      every: 1.3,
      cells: [1, 2],
      size: [0.1, 0.34],
      spread: 1.3,
      turn: 'upright',
      grow: 1.2,
      sway: 0,
      tint: (c) => [c, lighter(c, 0.6), white],
      light: 1,
      gain: 1.1,
      extra: true,
    },
  ],
  sparks: {
    rate: 2.2,
    cells: [27, 1, 0],
    size: [0.03, 0.1],
    life: [0.7, 1.8],
    speed: 0.6,
    gravity: 0.5,
    swirl: 0.1,
    light: 0.6,
    gain: 1.3,
    tint: (c) => [c, lighter(c, 0.4), white],
  },
  voice: 'chime',
  cost: 3,
};
