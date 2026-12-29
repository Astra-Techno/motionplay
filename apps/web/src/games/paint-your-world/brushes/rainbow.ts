import type { BrushDefinition } from './types';
import { lighter, white } from './tints';

/** A wide silk band with every colour side by side, and light running over its folds. */
export const rainbow: BrushDefinition = {
  id: 'rainbow',
  name: { en: 'Rainbow silk', ta: 'வானவில் பட்டு' },
  substance: 'matter',
  palette: 'rainbow',
  width: 0.34,
  widths: [0.4, 2.4],
  opacity: 1,
  pace: [0.92, 1.12],
  settles: 0.4,
  ribbon: {
    halo: 1.12,
    taper: 1.1,
    glsl: `float a = 1. - smoothstep(.86, .95, abs(r.side));
      float x = clamp(r.side * .5 / .92 + .5, 0., 1.);
      vec4 n = noise(vec2(r.s * .035, .3 + seed));
      float h = x * .82 + n.r * .16;
      vec3 band = clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
      band = band * band * (3. - 2. * band);
      band = mix(vec3(luma(band)), band, .82) * vec3(1., .93, 1.05);
      vec3 c = mix(band, r.col, .22);
      float fold = sin(r.s * 1.9 + r.side * 2.4 + n.g * 7.) * .5 + sin(r.s * .83 - r.side * 1.7 + 1.3) * .5;
      float strand = noise(vec2(r.s * .05, r.side * .55)).a * .03;
      float shade = .78 + .3 * fold;
      float shine = pow(max(0., fold), 6.) * .6;
      float run = pow(max(0., sin(r.s * .55 - now * 1.4)), 24.) * beauty * .4;
      c = c * shade + (shine + run) * vec3(1., .97, .92) + strand;
      c += r.col * smoothstep(.72, .9, abs(r.side)) * .28;
      return vec4(c * a, a * .97);`,
  },
  sparks: {
    rate: 1.8,
    cells: [1, 2, 0],
    size: [0.05, 0.16],
    life: [0.6, 1.6],
    speed: 0.7,
    gravity: 0.2,
    swirl: 0.3,
    light: 1,
    gain: 1.2,
    tint: (c) => [c, lighter(c, 0.4), white],
  },
  voice: 'harp',
  cost: 1,
};
