import type { BrushDefinition } from './types';
import { darker, lighter, white } from './tints';

/** Poured gold: a round, polished cord with foil flakes and glints. */
export const goldBrush: BrushDefinition = {
  id: 'gold',
  name: { en: 'Liquid gold', ta: 'தங்கம்' },
  substance: 'matter',
  palette: 'gold',
  width: 0.13,
  widths: [0.45, 2.6],
  opacity: 1,
  pace: [1.25, 0.72],
  settles: 0.8,
  ribbon: {
    halo: 2.6,
    taper: 0.7,
    glsl: `float x = r.side * 2.6;
      float a = 1. - smoothstep(.93, 1.01, abs(x));
      float y = clamp(x, -1., 1.);
      float height = sqrt(max(0., 1. - y * y));
      vec4 n = noise(vec2(r.s * .045 + seed, y * .1));
      float tilt = y + (n.r - .5) * .7 + sin(r.s * 1.3 + n.g * 5.) * .16;
      // What polished metal sees: dark ground, a bright horizon, a pale sky.
      float sky = smoothstep(-.75, .1, tilt) * (1. - .55 * smoothstep(.12, .3, tilt)) + .5 * smoothstep(.42, .8, tilt);
      vec3 deep = r.col * vec3(.36, .22, .1);
      vec3 c = mix(deep, r.col * vec3(1.02, .84, .5), sky);
      c += vec3(1., .93, .74) * pow(max(0., 1. - abs(tilt - .12) * 4.2), 3.) * 1.05;
      c += vec3(1., .85, .5) * pow(max(0., 1. - abs(tilt + .62) * 6.), 2.) * .25;
      float run = pow(max(0., sin(r.s * .9 - now * 1.3)), 40.) * beauty;
      c += vec3(1., .96, .85) * run * height * .9;
      float glow = exp(-max(0., abs(x) - .8) * 3.) * .2 * (1. - a) * (1. - smoothstep(.8, 1., abs(r.side)));
      return vec4(c * a + r.col * vec3(1., .7, .3) * glow, a);`,
  },
  stamps: [
    {
      every: 0.42,
      cells: [60, 61],
      size: [0.025, 0.1],
      spread: 2.8,
      turn: 'random',
      grow: 0.5,
      sway: 0,
      tint: (c) => [c, darker(c, 0.45), [1, 0.95, 0.75]],
      light: 0,
      gain: 1.1,
    },
    {
      every: 1,
      cells: [1, 2],
      size: [0.12, 0.4],
      spread: 0.9,
      turn: 'upright',
      grow: 0.9,
      sway: 0,
      tint: (c) => [c, lighter(c, 0.5), white],
      light: 1,
      gain: 1.1,
      extra: true,
    },
  ],
  sparks: {
    rate: 5,
    cells: [0, 60, 1],
    size: [0.02, 0.09],
    life: [0.6, 1.9],
    speed: 0.6,
    gravity: 0.7,
    swirl: 0.25,
    light: 0.7,
    gain: 1.5,
    tint: (c) => [c, lighter(c, 0.3), white],
  },
  voice: 'chime',
  cost: 2,
};
