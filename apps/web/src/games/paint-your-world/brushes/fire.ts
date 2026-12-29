import type { BrushDefinition } from './types';
import { darker, lighter, mixed } from './tints';

/** Burns upwards wherever the hand goes: a bed of heat, licking tongues, embers. */
export const fire: BrushDefinition = {
  id: 'fire',
  name: { en: 'Fire', ta: 'தீ' },
  substance: 'light',
  palette: 'coral',
  width: 0.15,
  widths: [0.45, 2.4],
  opacity: 1,
  pace: [1.15, 0.85],
  settles: 0.9,
  ribbon: {
    halo: 4.6,
    taper: 1.1,
    glsl: `float d = abs(r.side);
      // How far this side of the line points to the sky: that is where the flames go.
      float up = r.up * sign(r.side);
      float reach = mix(.17, 1., smoothstep(-.6, .95, up));
      vec2 p = r.at * vec2(.60, .25) / sqrt(unit / .15) + seed;
      vec4 n = noise(p - vec2(0., now * .16));
      float torn = n.r;
      if (rich > .5) {
        vec4 m = noise(p * 2.3 + (n.rg - .5) * .26 - vec2(0., now * .27));
        torn = n.r * .60 + m.g * .52;
      }
      float h = d / reach;
      float heat = 1.0 - h * 1.12 + (torn - .56) * (.7 + 2.4 * h);
      heat *= 1. - smoothstep(.80, 1., d);
      heat = max(heat, exp(-d * d * 260.) * (.95 + .4 * (n.g - .5)));
      // From glowing red over the stroke's own colour to pale gold, never flat.
      vec3 pure = r.col * r.col / max(.3, max(r.col.r, max(r.col.g, r.col.b)));
      vec3 c = pure * pure * smoothstep(.10, .42, heat) * .62;
      c = mix(c, pure * .98, smoothstep(.34, .62, heat));
      c = mix(c, mix(pure, vec3(1., .82, .30), .52), smoothstep(.58, .84, heat));
      c = mix(c, vec3(1.12, 1.02, .70), smoothstep(.86, 1.2, heat) * .85);
      c *= .82 + .36 * n.b;
      c += pure * exp(-d * 4.6) * .14 * (1. - smoothstep(.7, 1., d));
      return glow(c);`,
  },
  stamps: [
    {
      every: 0.5,
      cells: [46, 47],
      size: [0.16, 0.4],
      spread: 0.5,
      turn: 'up',
      grow: 0.7,
      sway: 0,
      moves: 'flame',
      tint: (c) => [darker(c, 0.15), mixed(c, [1, 0.72, 0.2], 0.6), [1, 0.9, 0.6]],
      light: 0.7,
      gain: 0.78,
    },
  ],
  sparks: {
    rate: 6,
    cells: [0, 63, 0],
    size: [0.02, 0.085],
    life: [0.7, 2.4],
    speed: 0.5,
    gravity: -0.75,
    swirl: 0.55,
    light: 1,
    gain: 1.6,
    tint: (c) => [c, mixed(c, [1, 0.7, 0.2], 0.6), lighter(c, 0.7)],
  },
  voice: 'percussion',
  cost: 3,
};
