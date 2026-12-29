import type { RGB } from '../core/types';
import type { BrushDefinition } from './types';
import { darker, lighter, turned } from './tints';

/** Party colours that go with the stroke's own: near it, across from it, and gold. */
const paper = (c: RGB, random: () => number): readonly [RGB, RGB, RGB] => {
  const k = random();
  const own: RGB =
    k < 0.4 ? c : k < 0.62 ? turned(c, 0.33) : k < 0.84 ? turned(c, -0.25) : [1, 0.78, 0.3];
  return [own, darker(lighter(own, 0.18), 0.05), lighter(own, 0.6)];
};
/** Two paper streamers curling round each other, and a shower of paper that settles on them. */
export const confetti: BrushDefinition = {
  id: 'confetti',
  name: { en: 'Confetti', ta: 'வண்ணத் தூவல்' },
  substance: 'matter',
  palette: 'festival',
  width: 0.34,
  widths: [0.5, 2],
  opacity: 1,
  pace: [1, 1],
  settles: 2,
  ribbon: {
    halo: 1,
    taper: 1.2,
    glsl: `vec4 sum = vec4(0.);
      for (int i = 0; i < 2; i++) {
        float f = float(i);
        float turnTo = r.run * (.62 + f * .13) + f * 3.4 + seed * 20.;
        // A band wound round a stick: it swings from side to side and shows its back in between.
        float at = .5 * sin(turnTo) + .16 * sin(r.run * .19 + f * 2.);
        float over = cos(turnTo);
        float wide = .055 + .15 * abs(over);
        float a = 1. - smoothstep(wide - .018, wide + .012, abs(r.side - at));
        vec3 own = f < .5 ? r.col : mix(r.col.zxy, vec3(1., .8, .35), .45);
        vec3 c = over > 0. ? own * (.72 + .42 * over) : own * (.50 - .16 * over);
        c += vec3(1.) * pow(max(0., over), 12.) * .22;
        c *= 1. - .25 * smoothstep(wide * .6, wide, abs(r.side - at));
        sum = vec4(c, 1.) * a + sum * (1. - a);
      }
      return sum;`,
  },
  stamps: [
    {
      every: 0.075,
      cells: [32, 32, 32, 32, 33, 15, 34],
      size: [0.05, 0.16],
      spread: 2,
      turn: 'random',
      grow: 1.7,
      sway: 0,
      moves: 'paper',
      tint: paper,
      light: 0,
      gain: 1.08,
    },
  ],
  sparks: {
    rate: 7,
    cells: [32, 32, 33],
    size: [0.045, 0.11],
    life: [1.2, 2.8],
    speed: 1.7,
    gravity: 0.85,
    swirl: 0.45,
    moves: 'paper',
    light: 0,
    gain: 1.1,
    tint: paper,
  },
  voice: 'percussion',
  cost: 3,
};
