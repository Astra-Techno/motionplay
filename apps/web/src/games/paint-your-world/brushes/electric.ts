import type { BrushDefinition } from './types';
import { lighter, white } from './tints';

/** A living arc: it bends and branches slowly, like a plasma globe under a resting hand. */
export const electric: BrushDefinition = {
  id: 'electric',
  name: { en: 'Electric', ta: 'மின்னல்' },
  substance: 'light',
  palette: 'violet',
  width: 0.12,
  widths: [0.45, 2.4],
  opacity: 1,
  pace: [1, 1.1],
  settles: 0.4,
  ribbon: {
    halo: 5.5,
    taper: 0.7,
    // The fine noise is straight between its points, so it draws bolts by itself; moving slowly to
    // its next row bends one bolt into another. Nothing here changes faster than twice a second.
    glsl: `float x = r.side * 5.5;
      float row = seed + now * .0024 * (.4 + .6 * beauty);
      float s = r.run / 256.;
      float a = (noise(vec2(s * .34, row)).a - .5) * 2.1 + (noise(vec2(s * 1.5, row + .31)).a - .5) * .95;
      a *= r.cap;
      float d = abs(x - a);
      float bolt = exp(-d * d * 60.);
      float around = exp(-d * 1.15) * .44 + exp(-d * 5.) * .55;
      // Branches leave the bolt in turn to both sides and fade on their way out.
      float limbs = 0.; float haze = 0.;
      for (int i = 0; i < 2; i++) {
        float f = float(i); float long_ = 5.2 + f * 2.3;
        float q = r.run / long_ + f * .47 + seed * 7.; float id = floor(q); float u = q - id;
        float side = rnd(id + f * 31.) < .5 ? -1. : 1.;
        float far = 1.6 + 2.2 * rnd(id * 5. + f);
        float jag = (noise(vec2(s * (1.3 + f), row + .57 + f * .11)).a - .5) * 1.5 * smoothstep(0., .25, u);
        float at = a * (1. - u) + side * far * u + jag;
        float e = abs(x - at) * (1. - .25 * u);
        float on = (1. - smoothstep(.35, .98, u)) * step(.24, rnd(id * 9. + f * 3.));
        limbs += exp(-e * e * 190.) * on; haze += exp(-e * 4.2) * on * .2;
        if (rich < .5) break;
      }
      float wave = .84 + .16 * sin(r.run * .3 - now * 2.2);
      float edge = 1. - smoothstep(.72, 1., abs(r.side));
      vec3 c = r.col * (around * wave + haze) * edge;
      c += mix(r.col, vec3(1.), .86) * bolt * 1.35 + mix(r.col, vec3(1.), .55) * limbs * .85 * edge;
      return glow(c);`,
  },
  stamps: [
    {
      every: 1.4,
      cells: [0, 1],
      size: [0.08, 0.26],
      spread: 1.6,
      turn: 'upright',
      grow: 0.8,
      sway: 0,
      tint: (c) => [c, lighter(c, 0.55), white],
      light: 1,
      gain: 1,
      extra: true,
    },
  ],
  sparks: {
    rate: 2.4,
    cells: [0, 0, 1],
    size: [0.02, 0.07],
    life: [0.4, 1.1],
    speed: 1.5,
    gravity: 0.3,
    swirl: 0.6,
    light: 1,
    gain: 1.5,
    tint: (c) => [c, lighter(c, 0.6), white],
  },
  voice: 'pad',
  cost: 2,
};
