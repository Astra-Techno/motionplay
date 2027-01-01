import type { BrushDefinition } from './types';

/** A calligrapher's brush: thick when slow, thin and dry when quick, wet at the edges. */
export const ink: BrushDefinition = {
  id: 'ink',
  name: { en: 'Silk ink', ta: 'மை' },
  substance: 'matter',
  palette: 'mono',
  width: 0.23,
  widths: [0.35, 2.6],
  opacity: 1,
  pace: [1.3, 0.55],
  settles: 0.3,
  ribbon: {
    halo: 1.7,
    taper: 1.6,
    glsl: `// A slanted brush: strokes one way are broad, the other way fine.
      float press = abs(dot(r.across, vec2(.55, .835)));
      float nib = .34 + .66 * smoothstep(.05, .95, press);
      float x = r.side * 1.7 / nib;
      vec4 n = noise(vec2(r.run * .016 + seed, x * .10 + seed));
      vec4 m = noise(vec2(r.run * .055 + seed, x * .22));
      // Hairs of the brush: long streaks that run dry when the hand is quick.
      float hair = noise(vec2(r.run * .0042 + seed, x * .115 + seed)).a * .6 + noise(vec2(r.run * .009, x * .26 + seed)).a * .4;
      float quick = smoothstep(4., 20., r.pace);
      float slow = 1. - smoothstep(.6, 3.4, r.pace);
      float edge = abs(x) + (n.r - .5) * .12 + (m.r - .5) * mix(.06, .20, quick);
      float body = 1. - smoothstep(.93, 1., edge);
      float dry = smoothstep(.70 - .34 * quick, .86 - .26 * quick, hair + (m.g - .5) * .55 * quick + .10 * abs(x)) * smoothstep(.0, .35, quick);
      float a = body * (1. - dry * .96);
      // Wet: the ink creeps into the paper and dries darkest at the edge.
      float creep = (1. - smoothstep(.9, 1.12 + .55 * slow * m.r, abs(x) + (m.b - .4) * .22)) * (.20 + .22 * slow) * (1. - quick);
      float rim = smoothstep(.62, .97, edge) * (1. - quick);
      float plain = 1. - smoothstep(.0, .35, max(r.col.r, max(r.col.g, r.col.b)) - min(r.col.r, min(r.col.g, r.col.b)));
      vec3 tone = mix(r.col, mix(r.col, vec3(.045, .05, .075), max(plain, .35)), onLight);
      vec3 pool = mix(tone * tone * .72, tone * .5, onLight);
      vec3 c = mix(tone, pool, .16 + .46 * n.g * (1. - quick * .5));
      c = mix(c, pool, rim * .62);
      c *= .93 + .16 * hair;
      c += mix(tone, vec3(1.), .5) * pow(max(0., 1. - abs(x * (r.up < 0. ? -1. : 1.) - .34) * 3.), 2.) * .20 * (1. - quick) * (1. - onLight * .6);
      float cover = max(a, creep);
      return vec4(mix(pool, c, a / max(cover, .001)) * cover, cover);`,
  },
  stamps: [
    {
      every: 0.5,
      cells: [0],
      size: [0.012, 0.05],
      spread: 2.6,
      turn: 'random',
      grow: 0.2,
      sway: 0,
      tint: (c) => [c, c, c],
      light: 0,
      gain: 0.95,
      extra: true,
    },
  ],
  voice: 'piano',
  cost: 1,
};
