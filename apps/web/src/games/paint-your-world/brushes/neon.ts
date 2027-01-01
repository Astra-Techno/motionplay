import type { BrushDefinition } from './types';
import { lighter, white } from './tints';

/** A glass tube of light: white-hot inside, coloured glow outside. */
export const neon: BrushDefinition = {
  id: 'neon',
  name: { en: 'Neon ribbon', ta: 'நியான் ஒளி' },
  substance: 'light',
  palette: 'auto',
  width: 0.075,
  widths: [0.5, 3],
  opacity: 1,
  pace: [1.12, 0.82],
  settles: 0.4,
  ribbon: {
    halo: 9,
    taper: 0.5,
    glsl: `float d = abs(r.side) * 9.;
      vec3 pure = r.col * r.col * (1.25 / max(.35, max(r.col.r, max(r.col.g, r.col.b))));
      float glass = exp(-pow(d / 1.02, 6.));
      float hot = exp(-pow(d / .38, 2.4));
      float edge = 1. - smoothstep(.7, 1., abs(r.side));
      float glow_ = (exp(-max(0., d - .7) * 1.15) * .62 + exp(-d * .42) * .2) * edge;
      // The gas inside is never quite even, and a slow swell runs through it.
      float run = .5 + .5 * sin(r.s * 1.1 - now * 1.6);
      float live = 1. + beauty * .3 * run * run;
      float gas = .9 + .2 * noise(vec2(r.run * .012 - now * .01, seed)).r;
      vec3 c = pure * glow_ * live + r.col * glass * .85 * gas;
      c += mix(r.col, vec3(1.), .88) * hot * 1.15 * gas;
      c += mix(r.col, vec3(1.), .5) * exp(-pow((d - .84) * 9., 2.)) * .22;
      return glow(c);`,
  },
  sparks: {
    rate: 1.6,
    cells: [0, 1],
    size: [0.03, 0.12],
    life: [0.5, 1.5],
    speed: 0.5,
    gravity: 0.1,
    swirl: 0.25,
    light: 1,
    gain: 1.3,
    tint: (c) => [c, lighter(c, 0.5), white],
  },
  voice: 'chime',
  cost: 1,
};
