/** One stroke, many copies: every symmetry is a list of turns and mirrors about the middle. Pure. */
import type { SymmetryKind } from './types';

/** x' = a x + c y, y' = b x + d y. */
export interface Turn {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
}
export const identity: Turn = { a: 1, b: 0, c: 0, d: 1 };

const rotate = (angle: number): Turn => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return { a: cos, b: sin, c: -sin, d: cos };
};
/** Mirror across the y axis first, then turn. */
const mirrored = (t: Turn): Turn => ({ a: -t.a, b: -t.b, c: t.c, d: t.d });

export function apply(t: Turn, x: number, y: number): [number, number] {
  return [t.a * x + t.c * y, t.b * x + t.d * y];
}

const ring = (n: number, mirror: boolean): readonly Turn[] =>
  Array.from({ length: n }, (_, i) => rotate((i * 2 * Math.PI) / n)).flatMap((t) =>
    mirror ? [t, mirrored(t)] : [t],
  );

const turns: Readonly<Record<SymmetryKind, readonly Turn[]>> = {
  none: [identity],
  'mirror-x': [identity, { a: -1, b: 0, c: 0, d: 1 }],
  'mirror-y': [identity, { a: 1, b: 0, c: 0, d: -1 }],
  four: ring(2, true),
  six: ring(6, false),
  eight: ring(8, false),
  twelve: ring(12, false),
  // Turned and mirrored: every petal is closed, which is what makes a mandala out of a wave.
  mandala: ring(8, true),
  kolam: ring(4, true),
  rangoli: ring(6, true),
};

/** The first one is always the stroke itself. */
export const copiesOf = (kind: SymmetryKind): readonly Turn[] => turns[kind];

export const symmetryKinds = Object.keys(turns) as readonly SymmetryKind[];

/** Dots of the guide: rings for round patterns, the grid of a kolam, or the mirror lines. */
export function guideDots(kind: SymmetryKind): readonly (readonly [x: number, y: number])[] {
  const dots: [number, number][] = [];
  if (kind === 'none') return dots;
  if (kind === 'mirror-x') for (let i = -8; i <= 8; i++) dots.push([0, i * 0.5]);
  else if (kind === 'mirror-y') for (let i = -15; i <= 15; i++) dots.push([i * 0.5, 0]);
  else if (kind === 'kolam' || kind === 'four') {
    // A pulli kolam's diamond of dots.
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++)
        if (Math.abs(i) + Math.abs(j) <= 4) dots.push([i * 0.95, j * 0.95]);
  } else {
    const n = kind === 'six' || kind === 'rangoli' ? 12 : kind === 'twelve' ? 24 : 16;
    dots.push([0, 0]);
    for (let r = 1; r <= 4; r++)
      for (let i = 0; i < n; i++) {
        const angle = (i * 2 * Math.PI) / n;
        dots.push([Math.cos(angle) * r, Math.sin(angle) * r]);
      }
  }
  return dots;
}
