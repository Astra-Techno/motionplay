import type { BrushDefinition } from './types';

/** A calligrapher's brush: thick when slow, thin and dry when quick, wet at the edges. */
export const ink: BrushDefinition = {
  id: 'ink',
  name: { en: 'Silk ink', ta: 'மை' },
  substance: 'matter',
  palette: 'mono',
  width: 0.2,
  widths: [0.35, 2.6],
  opacity: 1,
  pace: [1.35, 0.42],
  settles: 0.3,
  ribbon: {
    halo: 1.25,
    taper: 1.6,
    glsl: `float x = r.side * 1.25;
      vec4 n = noise(vec2(r.s * .07 + seed, x * .16));
      vec4 fine = noise(vec2(r.s * .021 + seed, x * .62));
      float rough = (n.r - .5) * .16;
      float a = 1. - smoothstep(.9, 1.02, abs(x) + rough);
      float dry = smoothstep(2.5, 11., r.pace) * smoothstep(.45, .62, fine.g + abs(x) * .12);
      a *= 1. - dry * .8;
      float rim = smoothstep(.5, .95, abs(x) + rough);
      vec3 c = r.col * (.86 + .22 * fine.r + .1 * n.g);
      c = mix(c, r.col * r.col * .82, rim * .55);
      c += pow(max(0., 1. - abs(x + .32) * 2.6), 3.) * .16;
      return vec4(c * a, a);`,
  },
  voice: 'piano',
  cost: 1,
};
