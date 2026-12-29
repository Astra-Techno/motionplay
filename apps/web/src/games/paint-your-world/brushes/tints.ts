/** Small helpers for brush colours. Pure. */
import type { RGB } from '../core/types';

export const mixed = (a: RGB, b: RGB, k: number): RGB => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
export const white: RGB = [1, 1, 1];
export const lighter = (c: RGB, k: number): RGB => mixed(c, white, k);
export const darker = (c: RGB, k: number): RGB => [c[0] * (1 - k), c[1] * (1 - k), c[2] * (1 - k)];
/** Turned round the colour wheel by a share of it (0..1), as bright as before. */
export function turned(c: RGB, by: number): RGB {
  const angle = by * 2 * Math.PI;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const k = (1 - cos) / 3;
  const s = Math.sqrt(1 / 3) * sin;
  const at = (a: number, b: number, d: number): number =>
    Math.max(0, Math.min(1.2, a * (cos + k) + b * (k - s) + d * (k + s)));
  return [at(c[0], c[1], c[2]), at(c[1], c[2], c[0]), at(c[2], c[0], c[1])];
}
export const gold: RGB = [1, 0.8, 0.32];
export const leaf: RGB = [0.22, 0.62, 0.34];
