import type { BrushDefinition } from './types';
import { lighter, white } from './tints';

/** A wide silk band with every colour side by side, and light running over its folds. */
export const rainbow: BrushDefinition = {
  id: 'rainbow',
  name: { en: 'Rainbow silk', ta: 'வானவில் பட்டு' },
  substance: 'matter',
  palette: 'rainbow',
  width: 0.27,
  widths: [0.4, 2.4],
  opacity: 1,
  pace: [0.92, 1.12],
  settles: 0.4,
  ribbon: {
    halo: 1.12,
    taper: 1.1,
    glsl: `float x = r.side * 1.12;
      vec4 n = noise(vec2(r.run * .011 + seed, .3 + seed));
      // The band turns over now and then: it gets narrow, and its back shows.
      float turnTo = r.run * .085 + (n.r - .5) * 3. + seed * 6.;
      float face = cos(turnTo);
      float wide = .09 + .88 * smoothstep(0., .36, abs(face));
      float sway = (1. - wide) * .4 * sin(r.run * .21 + 1.);
      float y = (x - sway) / wide;
      float a = 1. - smoothstep(.955, 1.0, abs(y));
      float h = clamp((face < 0. ? -y : y) * .5 + .5, 0., 1.);
      h = clamp(h + (n.g - .5) * .1, 0., 1.) * 6.;
      vec4 w = max(vec4(0.), 1. - abs(vec4(h) - vec4(0., 1., 2., 3.)));
      vec3 v = max(vec3(0.), 1. - abs(vec3(h) - vec3(4., 5., 6.)));
      w = w * w * (3. - 2. * w); v = v * v * (3. - 2. * v);
      vec3 c = w.x * vec3(1., .20, .34) + w.y * vec3(1., .52, .16) + w.z * vec3(1., .83, .25) + w.w * vec3(.24, .85, .48);
      c += v.x * vec3(.14, .70, 1.) + v.y * vec3(.43, .34, 1.) + v.z * vec3(.90, .24, .82);
      c = mix(c, r.col, .12);
      // Long soft creases, and threads that catch the light.
      float crease = sin(y * 3.4 + r.run * .23 + n.g * 5.) * .6 + sin(y * 6.3 - r.run * .12 + n.r * 4.) * .4;
      float thread = noise(vec2(r.run * .004, y * .34)).a;
      float shade = .70 + .26 * crease + .10 * (thread - .5) + .14 * (abs(face) - .5);
      c *= face < 0. ? shade * .66 : shade;
      float satin = pow(max(0., 1. - abs(crease - .55) * 1.7), 3.);
      c += mix(c, vec3(1.), .62) * satin * (.42 + .35 * thread);
      float run = pow(max(0., sin(r.s * .5 - now * 1.2)), 20.) * beauty;
      c += mix(c, vec3(1.), .5) * run * satin * .5;
      c *= 1. - .3 * smoothstep(.80, 1., abs(y));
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
