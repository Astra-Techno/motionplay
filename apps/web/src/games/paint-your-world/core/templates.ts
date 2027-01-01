/**
 * Patterns to trace: faint lines for Magic Symmetry, in the stage's units around the middle, made
 * with sums and never seen in a saved picture. Each comes with the symmetry that copies one part of
 * it into all the others. Pure.
 */
import type { SymmetryKind } from './types';

export type TemplateId = 'lotus' | 'kolam' | 'rangoli' | 'peacock' | 'snowflake';
export const templateIds: readonly TemplateId[] = [
  'lotus',
  'kolam',
  'rangoli',
  'peacock',
  'snowflake',
];

export interface Template {
  readonly symmetry: SymmetryKind;
  /** Lines of an SVG path; +y is down, as in an SVG. */
  readonly path: string;
  /** The dots of a kolam. */
  readonly dots: readonly (readonly [x: number, y: number])[];
}

type Place = readonly [x: number, y: number];
type Curve = readonly [Place, Place, Place, Place];

const n = (v: number): string => String(Math.round(v * 1000) / 1000 || 0);
const at = ([x, y]: Place): string => `${n(x)} ${n(y)}`;
const add = (a: Place, b: Place, k = 1): Place => [a[0] + b[0] * k, a[1] + b[1] * k];
/** `along` from the middle and `aside` across, turned to this angle; 0 is up. */
const turned = (angle: number, along: number, aside: number): Place => [
  Math.sin(angle) * along + Math.cos(angle) * aside,
  -Math.cos(angle) * along + Math.sin(angle) * aside,
];
const ring = (r: number, [x, y]: Place = [0, 0]): string =>
  `M${at([x - r, y])}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
const around = (count: number, draw: (angle: number) => string, from = 0): string =>
  Array.from({ length: count }, (_, i) => draw(from + (i * Math.PI * 2) / count)).join('');

/** From `inner` to `outer`, `wide` to each side; `point`: 0 round, 1 like a lotus. */
function petal(angle: number, inner: number, outer: number, wide: number, point = 1): string {
  const p = (along: number, aside: number): string => at(turned(angle, along, aside));
  const long = outer - inner;
  const [low, high] = [inner + long * 0.28, inner + long * (0.98 - 0.3 * point)];
  const tip = wide * (1 - 0.72 * point);
  return (
    `M${p(inner, 0)}C${p(low, wide * 1.25)} ${p(high, tip + wide * 0.35)} ${p(outer, 0)}` +
    `C${p(high, -tip - wide * 0.35)} ${p(low, -wide * 1.25)} ${p(inner, 0)}`
  );
}

function lotus(): string {
  const half = Math.PI / 8;
  return [
    ring(0.32),
    ring(0.52),
    around(8, (a) => petal(a, 0.52, 1.5, 0.3)),
    around(8, (a) => petal(a, 1, 2.5, 0.52), half),
    around(8, (a) => petal(a, 1.35, 2.1, 0.2), half),
    around(8, (a) => petal(a, 1.62, 3.55, 0.74)),
    around(8, (a) => petal(a, 2.1, 3.05, 0.3)),
    around(8, (a) => ring(0.13, turned(a, 3.35, 0)), half),
  ].join('');
}

function rangoli(): string {
  const half = Math.PI / 6;
  return [
    ring(0.3),
    around(6, (a) => petal(a, 0.3, 1.55, 0.36, 0)),
    around(6, (a) => petal(a, 0.62, 1.2, 0.18, 0)),
    around(6, (a) => petal(a, 0.95, 2.55, 0.62, 0.25), half),
    around(6, (a) => petal(a, 1.45, 2.15, 0.24, 0.25), half),
    // Two leaves that bow away from each other between the round petals.
    around(6, (a) =>
      [1, -1]
        .map((s) => {
          const p = (along: number, aside: number): string => at(turned(a, along, aside * s));
          return (
            `M${p(1.7, 0)}C${p(2.2, 0.2)} ${p(2.5, 0.95)} ${p(3.25, 0.98)}` +
            `C${p(3.1, 0.5)} ${p(2.5, 0.1)} ${p(1.7, 0)}`
          );
        })
        .join(''),
    ),
    around(6, (a) => petal(a, 2.45, 3.6, 0.36, 0.7)),
    around(6, (a) => ring(0.17, turned(a, 2.95, 0)), half),
    around(6, (a) => ring(0.09, turned(a, 3.35, 0)), half),
  ].join('');
}

function peacock(): string {
  const feather = (a: number): string => {
    const p = (along: number, aside: number): string => at(turned(a, along, aside));
    const barbs = [1.15, 1.4, 1.65, 1.9]
      .map((r, i) => {
        const wide = 0.2 + i * 0.09;
        return [1, -1]
          .map((s) => `M${p(r, 0)}Q${p(r + 0.12, wide * 0.7 * s)} ${p(r + 0.34, wide * s)}`)
          .join('');
      })
      .join('');
    return (
      `M${p(0.85, 0)}L${p(2.2, 0)}${barbs}` +
      petal(a, 1.95, 3.6, 0.66, 0.35) +
      petal(a, 2.2, 3.28, 0.42, 0.2) +
      // The eye: a heart that hangs from its top.
      `M${p(2.42, 0)}C${p(2.5, 0.34)} ${p(3.02, 0.36)} ${p(2.86, 0)}` +
      `C${p(3.02, -0.36)} ${p(2.5, -0.34)} ${p(2.42, 0)}`
    );
  };
  return [
    ring(0.22),
    ring(0.85),
    around(8, (a) => petal(a, 0.22, 0.82, 0.17, 0.4)),
    around(8, feather),
    around(8, (a) => ring(0.1, turned(a, 2.35, 0)), Math.PI / 8),
  ].join('');
}

function snowflake(): string {
  const arm = (a: number): string => {
    const p = (along: number, aside: number): string => at(turned(a, along, aside));
    const twigs = (
      [
        [1.35, 0.5],
        [1.95, 0.78],
        [2.6, 0.56],
        [3.1, 0.3],
      ] as const
    )
      .map(([r, long]) => `M${p(r + long * 0.62, long)}L${p(r, 0)}L${p(r + long * 0.62, -long)}`)
      .join('');
    return `M${p(0.55, 0)}L${p(3.65, 0)}${twigs}${petal(a, 0.55, 1.2, 0.2, 0.9)}`;
  };
  const corners = (r: number, from: number): string =>
    `M${Array.from({ length: 6 }, (_, i) => at(turned(from + (i * Math.PI) / 3, r, 0))).join('L')}Z`;
  const half = Math.PI / 6;
  return [
    corners(0.55, 0),
    around(6, arm),
    around(6, (a) => petal(a, 0.82, 1.75, 0.2, 1), half),
  ].join('');
}

// ---- The kolam

/** Distance of two dots, and of the line from a dot that has no neighbour on that side. */
const GAP = 1;
const LOOP = 0.43;
const sides: readonly Place[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const mix = (a: Place, b: Place, t: number): Place => add(a, [b[0] - a[0], b[1] - a[1]], t);
/** The part of a curve from `t` on. */
function after([a, b, c, d]: Curve, t: number): Curve {
  const [ab, bc, cd] = [mix(a, b, t), mix(b, c, t), mix(c, d, t)];
  const [abc, bcd] = [mix(ab, bc, t), mix(bc, cd, t)];
  return [mix(abc, bcd, t), bcd, cd, d];
}
const back = ([a, b, c, d]: Curve): Curve => [d, c, b, a];

/** One quarter of the way round a dot. */
export interface KolamPiece {
  readonly curve: Curve;
  /** At this end it crosses another line: over it, or under it. Null: it goes on around the dot. */
  readonly ends: readonly ['over' | 'under' | null, 'over' | 'under' | null];
}

/**
 * The line that weaves around the dots (pulli kolam). Between two neighbouring dots two lines cross;
 * where a dot has no neighbour the line turns around it. Followed along, a line goes over one
 * crossing and under the next, as if it were woven.
 */
export function weave(dots: readonly Place[]): KolamPiece[] {
  const has = new Set(dots.map(([x, y]) => `${x} ${y}`));
  const pieces: KolamPiece[] = [];
  for (const dot of dots)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const [from, to] = [sides[i]!, sides[j]!];
      const crosses = [from, to].map((s) => has.has(`${dot[0] + s[0]} ${dot[1] + s[1]}`));
      const [a, b] = [from, to].map((s, k) => add(dot, s, crosses[k] ? GAP / 2 : LOOP));
      // Through a crossing at half a right angle, around a dot like a circle.
      const slant: Place = [to[0] - from[0], to[1] - from[1]];
      const round = LOOP * 0.56;
      const pull = crosses[0] && crosses[1] ? 0.16 : 0.2;
      const p = crosses[0] ? add(a!, slant, pull) : add(a!, to, round);
      const q = crosses[1] ? add(b!, slant, -pull) : add(b!, from, round);
      // Falling lines lie on top where dots stand above each other, rising ones where they stand
      // side by side: that is what makes over and under take turns.
      const falls = slant[0] * slant[1] > 0;
      const end = (side: Place, cross: boolean): 'over' | 'under' | null =>
        cross ? (falls === (side[0] === 0) ? 'over' : 'under') : null;
      pieces.push({
        curve: [a!, p, q, b!],
        ends: [end(from, crosses[0]!), end(to, crosses[1]!)],
      });
    }
  return pieces;
}
/** A diamond of dots: 1, 3, 5, 7, 5, 3, 1. */
export const pulli = (rows = 3): Place[] => {
  const dots: Place[] = [];
  for (let y = -rows; y <= rows; y++)
    for (let x = -rows; x <= rows; x++) if (Math.abs(x) + Math.abs(y) <= rows) dots.push([x, y]);
  return dots;
};

function kolam(dots: readonly Place[]): string {
  return weave(dots)
    .map(({ curve, ends }) => {
      let c = curve;
      if (ends[0] === 'under') c = after(c, 0.17);
      if (ends[1] === 'under') c = back(after(back(c), 0.17));
      return `M${at(c[0])}C${at(c[1])} ${at(c[2])} ${at(c[3])}`;
    })
    .join('');
}

const made = new Map<TemplateId, Template>();
export function templateOf(id: TemplateId): Template {
  const known = made.get(id);
  if (known) return known;
  const dots = id === 'kolam' ? pulli() : [];
  const template: Template =
    id === 'lotus'
      ? { symmetry: 'mandala', path: lotus(), dots }
      : id === 'kolam'
        ? { symmetry: 'kolam', path: kolam(dots), dots }
        : id === 'rangoli'
          ? { symmetry: 'rangoli', path: rangoli(), dots }
          : id === 'peacock'
            ? { symmetry: 'mandala', path: peacock(), dots }
            : { symmetry: 'rangoli', path: snowflake(), dots };
  made.set(id, template);
  return template;
}
