import type { BrushDefinition } from './types';
import { lighter, white } from './tints';

/** Slow, glossy light: thick and thin veins that meet, melt together and part again. */
export const liquid: BrushDefinition = {
  id: 'liquid',
  name: { en: 'Liquid light', ta: 'ஒளித் திரவம்' },
  substance: 'light',
  palette: 'ocean',
  width: 0.26,
  widths: [0.4, 2.4],
  opacity: 1,
  pace: [1.15, 0.8],
  settles: 0.8,
  ribbon: {
    halo: 1.7,
    taper: 1.4,
    glsl: `float x = r.side * 1.7;
      float t = now * .1 * (.4 + .6 * beauty);
      vec4 n = noise(vec2(r.run * .017 + seed, .37 + seed + t * .06));
      vec4 m = noise(vec2(r.run * .031 - t * .1, .71 + seed));
      // Every vein pulls at the surface; where two are close it closes over both.
      float field = 0.; float slope = 0.;
      for (int i = 0; i < 4; i++) {
        float f = float(i);
        float at = (.66 - .1 * f) * sin(r.run * (.19 + .071 * f) + f * 2.1 + seed * 40. + n.r * 3. + t * (1. - f * .4));
        float w = i == 0 ? .30 + .20 * m.r : .07 + .20 * m.g * (1. - f * .18);
        float d = x - at; float q = d * d + .03;
        field += w * w / q; slope -= 2. * d * w * w / (q * q);
      }
      float body = smoothstep(.62, 1.02, field);
      float thick = 1. - exp(-max(0., field - .7) * .8);
      // Leaning of the surface, + towards the light.
      float lean = slope * .13 / (.35 + field);
      lean *= r.up < 0. ? -1. : 1.;
      vec3 other = mix(r.col, r.col.zxy, .4);
      vec3 hue = mix(r.col, other, smoothstep(.25, .8, n.g));
      vec3 c = mix(hue * hue * .32, hue * .95, .25 + .75 * thick);
      c *= .74 + .42 * lean;
      c += vec3(1., .99, .96) * exp(-pow((lean - .62) * 5.2, 2.)) * (.55 + .5 * m.r) * thick;
      c += mix(hue, vec3(1.), .25) * exp(-pow((lean + .75) * 4., 2.)) * .45;
      c += hue * (1. - smoothstep(.0, .5, abs(field - .95))) * .4;
      float glowing = exp(-max(0., abs(x) - .25) * 3.2) * (1. - smoothstep(.7, 1., abs(r.side))) * .36;
      return mix(glow(hue * glowing), vec4(c, .86), body);`,
  },
  stamps: [
    {
      every: 0.9,
      cells: [0],
      size: [0.02, 0.07],
      spread: 1.9,
      turn: 'random',
      grow: 1.1,
      sway: 0,
      tint: (c) => [c, lighter(c, 0.55), white],
      light: 1,
      gain: 1.3,
      extra: true,
    },
  ],
  sparks: {
    rate: 1.4,
    cells: [0, 0, 30],
    size: [0.03, 0.11],
    life: [1.2, 2.8],
    speed: 0.35,
    gravity: -0.12,
    swirl: 0.3,
    light: 1,
    gain: 1.1,
    tint: (c) => [c, lighter(c, 0.4), white],
  },
  voice: 'pad',
  cost: 2,
};
