import type { BrushDefinition } from './types';
import { lighter, white } from './tints';

/** A clear stream: one sees through it, light plays inside, drops and rings beside it. */
export const water: BrushDefinition = {
  id: 'water',
  name: { en: 'Water', ta: 'நீர்' },
  substance: 'matter',
  palette: 'ocean',
  width: 0.3,
  widths: [0.4, 2.4],
  opacity: 1,
  pace: [0.95, 1.08],
  settles: 1.2,
  ribbon: {
    halo: 1.18,
    taper: 1.5,
    glsl: `float x = r.side * 1.18;
      float t = now * (.35 + .65 * beauty);
      // Long threads of current, and finer ripples that they carry along.
      vec4 a = noise(vec2(r.run * .013 - t * .02, x * .11 + seed));
      vec4 b = noise(vec2(r.run * .034 - t * .036, x * .20 + a.r * .16 + seed * 3.));
      float edge = abs(x) + (a.r - .42) * .85 + (b.g - .5) * .30;
      float body = 1. - smoothstep(.90, .97, edge);
      float rim = smoothstep(.50, .93, edge);
      // Which way the surface leans: the round of the stream and its ripples.
      float tilt = x * .62 + (b.r - .5) * 1.5 + (a.g - .5) * 1.1;
      tilt *= r.up < 0. ? -1. : 1.;
      vec3 deep = r.col * r.col * vec3(.10, .26, .42);
      vec3 pale = mix(r.col, vec3(.86, .97, 1.), .6);
      vec3 c = deep * .55 + r.col * .05;
      c += r.col * (.5 + .5 * a.g) * pow(b.b, 1.6) * .75 * (1. - rim * .6);
      c += r.col * rim * rim * .46 + pale * smoothstep(.80, .93, edge) * .42;
      float shine = pow(max(0., 1. - abs(tilt - .42) * 5.), 2.);
      float glint = pow(max(0., 1. - abs(tilt - .42) * 14.), 2.) * smoothstep(.35, .7, a.r);
      c += pale * shine * .42 + vec3(1.) * glint * .95;
      c += pale * pow(max(0., 1. - abs(tilt + .62) * 7.), 2.) * .22;
      float cover = .30 + .30 * rim + .4 * shine;
      return vec4(c, min(cover, .92)) * body;`,
  },
  stamps: [
    {
      every: 2.1,
      cells: [29],
      size: [0.3, 0.7],
      spread: 1.2,
      turn: 'upright',
      grow: 1.8,
      sway: 0,
      tint: (c) => [c, lighter(c, 0.45), white],
      light: 1,
      gain: 0.42,
      under: true,
    },
    {
      every: 0.42,
      cells: [28, 30, 30],
      size: [0.03, 0.125],
      spread: 2.1,
      turn: 'upright',
      grow: 0.8,
      sway: 0.2,
      tint: (c) => [c, lighter(c, 0.5), white],
      light: 0.25,
      gain: 1.05,
    },
  ],
  sparks: {
    rate: 4.5,
    cells: [28, 30, 0],
    size: [0.025, 0.1],
    life: [0.6, 1.5],
    speed: 1,
    gravity: 1.5,
    swirl: 0.05,
    light: 0.3,
    gain: 1.1,
    tint: (c) => [c, lighter(c, 0.55), white],
  },
  voice: 'water',
  cost: 2,
};
