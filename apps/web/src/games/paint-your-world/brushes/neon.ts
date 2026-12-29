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
      float tube = exp(-pow(d / 1.05, 4.));
      float hot = exp(-d * d * 3.2);
      float glow = exp(-d * .95) * .62 + exp(-d * .42) * .16 * (1. - abs(r.side));
      float edge = 1. - smoothstep(.75, 1., abs(r.side));
      float run = .5 + .5 * sin(r.s * 1.1 - now * 1.6);
      float live = 1. + beauty * .28 * run * run;
      vec3 c = r.col * (glow * edge * live + tube * .8) + mix(r.col, vec3(1.), .82) * hot * 1.35;
      return vec4(c, 0.);`,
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
