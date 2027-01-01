/** A closed circle blossoms: a small ornament of the same light opens inside it. Pure. */
import type { Circle } from './gestures';
import { POINT_FLOATS, type ArtworkStroke, type StrokeStyle } from './types';

/** Seconds until another circle of the same hand may blossom. */
export const BLOOM_REST = 1.6;

type Way = (u: number) => readonly [x: number, y: number];
const TURN = Math.PI * 2;

/** `lines`: the brush draws a clean line; the others leave things behind and need more room. */
export function bloomOf(
  circle: Circle,
  style: StrokeStyle,
  place: { readonly z: number; readonly group: number; readonly now: number },
  lines: boolean,
): ArtworkStroke[] {
  const r = Math.max(0.3, Math.min(1.35, circle.radius * 0.62));
  const wave =
    (size: number, depth: number, petals: number, turn: number): Way =>
    (u) => {
      // A little further than round, so that no gap is seen.
      const a = turn + u * TURN * 1.01;
      const at = size * (1 - depth + depth * Math.cos(petals * (a - turn)));
      return [Math.sin(a) * at, Math.cos(a) * at];
    };
  const ways: readonly (readonly [way: Way, points: number, width: number])[] = lines
    ? [
        [wave(r, 0.24, 8, 0), 150, 0.34],
        [wave(r * 0.56, 0.3, 8, Math.PI / 8), 110, 0.26],
        [wave(r * 0.14, 0, 1, 0), 24, 0.3],
      ]
    : [[wave(r * 0.8, 0, 1, 0), 60, 0.55]];
  return ways.map(([way, count, width], k) => {
    const points = new Float32Array(count * POINT_FLOATS);
    for (let i = 0; i < count; i++) {
      const [x, y] = way(i / (count - 1));
      // As if it had been drawn in the last moments of the circle.
      const t = place.now * 1000 - 420 + (420 * i) / count;
      points.set([circle.x + x, circle.y + y, place.z, 1, t], i * POINT_FLOATS);
    }
    return {
      ...style,
      ...{ width: style.width * width * Math.min(1, 0.55 + r * 0.45), seed: style.seed + k * 7 },
      ...{ id: 0, group: place.group, from: 0, seams: [false, false], points },
    };
  });
}
