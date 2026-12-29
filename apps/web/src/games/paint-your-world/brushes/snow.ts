import type { BrushDefinition } from './types';
import { lighter, mixed, white } from './tints';

const ice = [0.5, 0.78, 1] as const;
/** Frost that feathers out from the hand's way, as it does on a window, with flakes drifting by. */
export const snow: BrushDefinition = {
  id: 'snow',
  name: { en: 'Snow', ta: 'பனி' },
  substance: 'light',
  palette: 'mono',
  width: 0.34,
  widths: [0.45, 2.2],
  opacity: 1,
  pace: [1.1, 0.9],
  settles: 2,
  ribbon: {
    halo: 1.5,
    taper: 1.2,
    glsl: `float d = abs(r.side) * 1.5;
      float way = r.side < 0. ? 0. : 17.;
      vec3 icy = mix(r.col, vec3(.55, .82, 1.), .55);
      float grown = smoothstep(0., 1.5, r.age);
      vec4 n = noise(vec2(r.run * .05 + seed, d * .16 + way * .03));
      // Feathers: barbs leave the spine at a slant, finer ones leave the barbs.
      float q = r.run * 1.05 - d * 1.35 + n.r * .7 + way;
      float id = floor(q); float f = abs(q - id - .5);
      float far = (.42 + .95 * rnd(id + seed * 77.)) * grown;
      float barb = (1. - smoothstep(.0, .16 * (1.15 - d / max(far, .01)), f)) * step(d, far);
      float q2 = r.run * 4.2 + d * 3.4 * (fract(q) < .5 ? 1. : -1.) + way;
      float near = 1. - smoothstep(.10, .44, f);
      float fine = smoothstep(.34, .08, abs(fract(q2) - .5)) * near * smoothstep(far * 1.02, far * .55, d);
      float spine = exp(-d * d * 420.) + exp(-d * d * 30.) * .34;
      float grain = noise(vec2(r.run * .21, r.side * .8 + seed)).a;
      float mist = exp(-d * d * 2.4) * (.10 + .16 * n.g);
      vec3 c = icy * mist + mix(icy, vec3(1.), .55) * (barb * .62 + fine * .4) * (1. - .45 * d / 1.5);
      c += vec3(.93, .98, 1.) * spine * .78 + vec3(1.) * smoothstep(.975, 1., grain) * exp(-d * 1.6) * .7;
      c *= 1. - smoothstep(.86, 1., abs(r.side));
      vec4 g = glow(c);
      // On white paper frost is drawn in cold blue.
      g.rgb = mix(g.rgb, icy * vec3(.35, .5, .8) * g.a, onLight);
      return g;`,
  },
  stamps: [
    {
      every: 0.42,
      cells: [5, 6, 7, 5],
      size: [0.07, 0.3],
      spread: 1.5,
      turn: 'random',
      grow: 1.7,
      sway: 0.6,
      tint: (c) => [mixed(c, ice, 0.75), lighter(mixed(c, ice, 0.5), 0.35), white],
      light: 0.25,
      gain: 1.08,
    },
    {
      every: 0.16,
      cells: [0],
      size: [0.012, 0.05],
      spread: 2,
      turn: 'random',
      grow: 1,
      sway: 0,
      tint: (c) => [mixed(c, ice, 0.5), white, white],
      light: 1,
      gain: 1.05,
    },
  ],
  sparks: {
    rate: 3.2,
    cells: [5, 6, 0, 0],
    size: [0.025, 0.13],
    life: [2.2, 4.8],
    speed: 0.35,
    gravity: 0.2,
    swirl: 0.55,
    light: 0.5,
    gain: 1.1,
    tint: (c) => [mixed(c, ice, 0.6), lighter(c, 0.6), white],
  },
  voice: 'chime',
  cost: 2,
};
