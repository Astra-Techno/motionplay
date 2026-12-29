import type { BrushDefinition } from './types';
import { lighter, turned, white } from './tints';

/** A river of stars: dust in several colours, and stars of every size inside it. */
export const galaxy: BrushDefinition = {
  id: 'galaxy',
  name: { en: 'Galaxy', ta: 'விண்மீன் ஆறு' },
  substance: 'light',
  palette: 'galaxy',
  width: 0.55,
  widths: [0.45, 2.2],
  opacity: 1,
  pace: [1.05, 0.9],
  settles: 1.6,
  ribbon: {
    halo: 1.5,
    taper: 1.8,
    glsl: `float d = abs(r.side);
      vec2 p = vec2(r.s * .055 + seed, r.side * .2);
      vec4 big = noise(p + vec2(now * .004, 0.));
      vec4 swirl = noise(p * 2.3 + vec2(big.r, big.g) * .16);
      vec4 fine = noise(p * 5.1 + vec2(swirl.g, -big.g) * .1);
      float body = exp(-d * d * 3.4);
      float dust = swirl.r * .7 + fine.b * .8;
      float lane = smoothstep(.36, .66, fine.g + (big.g - .5) * .7);
      vec3 other = r.col.zxy * vec3(1.05, .72, 1.15);
      vec3 c = mix(r.col, other, smoothstep(.3, .75, big.g));
      c = c * dust * body * mix(.18, 1., lane) * .95;
      c += mix(r.col, vec3(1., .9, .82), .6) * exp(-d * d * 22.) * (.16 + .34 * swirl.b);
      float star = noise(vec2(r.s * .33 + seed, r.side * .9)).a;
      c += vec3(1.) * smoothstep(.985, 1., star) * body * .9;
      return vec4(c, 0.);`,
  },
  stamps: [
    {
      every: 0.1,
      cells: [0],
      size: [0.012, 0.055],
      spread: 1.35,
      turn: 'random',
      grow: 0.6,
      sway: 0,
      tint: (c, random) => [lighter(c, 0.4), white, random() < 0.2 ? [1, 0.82, 0.6] : white],
      light: 1,
      gain: 1.7,
    },
    {
      every: 0.75,
      cells: [1, 1, 2],
      size: [0.12, 0.46],
      spread: 0.95,
      turn: 'upright',
      grow: 1.1,
      sway: 0,
      tint: (c, random) => [turned(c, (random() - 0.5) * 0.2), lighter(c, 0.5), white],
      light: 1,
      gain: 1.35,
    },
  ],
  sparks: {
    rate: 4,
    cells: [0, 0, 1],
    size: [0.025, 0.14],
    life: [0.9, 2.6],
    speed: 0.45,
    gravity: 0,
    swirl: 0.5,
    light: 1,
    gain: 1.4,
    tint: (c) => [c, lighter(c, 0.6), white],
  },
  voice: 'pad',
  cost: 2,
};
