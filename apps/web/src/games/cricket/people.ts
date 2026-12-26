/** The people who only stand there: fielders and the umpire, as solid shapes in one colour a point. */
import type { P3, Sculpt } from './sculpt';

const size = 1.3;
type At = (right: number, y: number, forward: number) => P3;

/** Places on somebody who stands at x, z and looks along `fx`, `fz`. */
const placed =
  (x: number, z: number, fx: number, fz: number): At =>
  (r, y, f) => [x + (fz * r + fx * f) * size, y * size, z + (-fx * r + fz * f) * size];

/** A figure bent over with the hands on the knees, waiting for the ball. */
export function fielder(s: Sculpt, x: number, z: number): void {
  const d = Math.hypot(x, z);
  const at = placed(x, z, -x / d, -z / d); // looks at the batter
  const [red, white, skin, capRed] = ['#f2363a', '#f1f4fb', '#8d5a30', '#c8262b'];
  for (const r of [-1, 1]) {
    s.stick(at(r * 0.12, 0.72, -0.08), at(r * 0.24, 0.4, 0.1), 0.15, 0.12, white, 8);
    s.stick(at(r * 0.24, 0.4, 0.1), at(r * 0.25, 0.04, 0), 0.12, 0.1, white, 8);
    s.egg(at(r * 0.25, 0.05, 0.05), [0.12, 0.08, 0.14], '#ffffff', { around: 8 });
    s.stick(at(r * 0.2, 1.1, 0.12), at(r * 0.33, 0.78, 0.16), 0.11, 0.08, red, 8);
    s.stick(at(r * 0.33, 0.78, 0.16), at(r * 0.22, 0.45, 0.24), 0.07, 0.06, skin, 6);
  }
  s.stick(at(0, 0.66, -0.1), at(0, 1.16, 0.14), 0.22, 0.27, red, 12);
  s.egg(at(0, 1.14, 0.13), [0.29, 0.12, 0.29], red, { around: 12 });
  s.egg(at(0, 1.4, 0.24), [0.21, 0.23, 0.21], skin, { around: 12 });
  s.egg(at(0, 1.48, 0.23), [0.23, 0.18, 0.23], capRed, { around: 12 });
  s.egg(at(0, 1.46, 0.42), [0.14, 0.03, 0.14], capRed, { around: 8 });
}

/** What the umpire says with his arms: nothing, four runs (one arm out), six (both arms up). */
export type Signal = 'still' | 'four' | 'six';

/** The umpire behind the bowler's wicket, facing the batter, round x = 0, z = 0. */
export function umpire(s: Sculpt, signal: Signal): void {
  const at = placed(0, 0, 0, -1);
  const [coat, trousers, skin, hat] = ['#f7f9ff', '#1b2a4a', '#a86b3c', '#fdfdf6'];
  for (const r of [-1, 1]) {
    s.stick(at(r * 0.11, 0.78, 0), at(r * 0.13, 0.05, 0), 0.15, 0.11, trousers, 10);
    s.egg(at(r * 0.13, 0.05, 0.07), [0.11, 0.08, 0.17], '#20242e', { around: 8 });
    const shoulder = at(r * 0.24, 1.3, 0);
    const [elbow, hand] =
      signal === 'six'
        ? [at(r * 0.3, 1.66, 0.04), at(r * 0.22, 2.04, 0.06)]
        : signal === 'four' && r > 0
          ? [at(0.6, 1.3, 0.06), at(0.98, 1.32, 0.12)]
          : [at(r * 0.33, 1.02, -0.06), at(r * 0.12, 0.84, -0.2)]; // behind his back
    s.stick(shoulder, elbow, 0.12, 0.1, coat, 9);
    s.stick(elbow, hand, 0.1, 0.075, coat, 9);
    s.egg(hand, [0.085, 0.1, 0.085], skin, { around: 9 });
  }
  s.stick(at(0, 0.66, 0), at(0, 1.3, 0), 0.25, 0.29, coat, 14);
  s.egg(at(0, 1.3, 0), [0.31, 0.13, 0.24], coat, { around: 14 });
  s.stick(at(0, 1.34, 0), at(0, 1.5, 0.01), 0.09, 0.09, skin, 9);
  s.stick(at(0, 1.3, 0.21), at(0, 0.95, 0.26), 0.035, 0.05, '#1b2a4a', 6);
  s.egg(at(0, 1.64, 0.02), [0.21, 0.23, 0.21], skin, { around: 14 });
  for (const r of [-1, 1])
    s.egg(at(r * 0.075, 1.65, 0.2), [0.028, 0.035, 0.02], '#141414', { around: 6 });
  // The white hat with a wide brim.
  s.egg(at(0, 1.77, 0.01), [0.36, 0.028, 0.36], hat, { around: 18 });
  s.egg(at(0, 1.83, 0), [0.22, 0.13, 0.22], hat, { around: 14, square: 0.7 });
  s.band(at(0, 1.805, 0), 0.225, 0.225, 0.02, '#1b2a4a', 14);
}
