import type { BrushDefinition } from './types';
import { darker, lighter, turned } from './tints';

/** Rice flour on a swept floor: a line that loops round its dots, coloured powder, small lotuses. */
export const kolam: BrushDefinition = {
  id: 'kolam',
  name: { en: 'Kolam', ta: 'கோலம்' },
  substance: 'matter',
  palette: 'festival',
  width: 0.26,
  widths: [0.45, 2],
  opacity: 1,
  pace: [1, 1],
  settles: 1,
  symmetry: 'kolam',
  ribbon: {
    halo: 1.15,
    taper: 0.5,
    glsl: `float x = r.side * 1.15;
      float k = 1.05; // half a loop is 3 half widths long
      float q = r.run * k; float half_ = floor(q / 3.14159); float m = q - (half_ + .5) * 3.14159;
      float powder = noise(vec2(r.run * .16 + seed, x * .7)).a;
      float cloudy = noise(vec2(r.run * .06, x * .2 + seed)).r;
      // Two lines that change sides at every crossing.
      float swing = .74 * sin(q);
      float steep = sqrt(1. + pow(.74 * k * cos(q), 2.));
      float d = min(abs(x - swing), abs(x + swing)) / steep;
      float grain = (powder - .5) * .05;
      float line = 1. - smoothstep(.050, .098, d + grain);
      vec2 dot_ = vec2(m / k, x);
      float bead = 1. - smoothstep(.105, .15, length(dot_) + grain);
      // Coloured powder inside every loop, lighter towards its edge.
      float inside = smoothstep(.10, .2, abs(swing) - abs(x) );
      float every = mod(half_, 2.);
      vec3 fill = every < .5 ? r.col : r.col.zxy;
      fill = clamp(mix(vec3(luma(fill)), fill, 1.45), .04, 1.);
      float petal = 1. - smoothstep(.20, .30, abs(length(dot_ * vec2(.62, 1.)) - .36) );
      vec3 c = fill * (.62 + .3 * cloudy + .18 * powder);
      c = mix(c, mix(fill, vec3(1.), .5), petal * .35);
      float a = inside * (.80 + .15 * cloudy);
      vec3 flour = mix(vec3(.97, .955, .92), vec3(.30, .16, .20), onLight) * (.9 + .12 * powder);
      float white_ = max(line, bead);
      vec4 sum = vec4(c * a, a);
      return mix(sum, vec4(flour, 1.), white_ * smoothstep(0., .3, r.age));`,
  },
  stamps: [
    {
      // Every fifth loop carries a lotus.
      every: 3.89,
      cells: [56, 58],
      size: [0.34, 0.34],
      spread: 0,
      turn: 'along',
      grow: 0.9,
      sway: 0,
      even: true,
      tint: (c) => [[1, 0.96, 0.88], lighter(c, 0.45), turned(c, 0.3)],
      light: 0,
      gain: 1,
    },
    {
      every: 0.9,
      cells: [0],
      size: [0.012, 0.03],
      spread: 1.7,
      turn: 'random',
      grow: 0.6,
      sway: 0,
      tint: (c) => [lighter(c, 0.4), [1, 0.97, 0.9], darker(c, 0.1)],
      light: 0,
      gain: 1,
      extra: true,
    },
  ],
  voice: 'percussion',
  cost: 2,
};
