/**
 * Short look-ahead for aim: extrapolates the filtered position along the
 * filtered velocity to hide camera + inference + render latency.
 *
 * Safety properties (all unit-tested):
 * - capped: the offset is never longer than `predictMaxPx`;
 * - a still hand never drifts: the offset is exactly zero below
 *   `predictMinSpeedPxPerS` and ramps in linearly up to twice that speed, so
 *   there is no pop when crossing the threshold;
 * - `predictMs <= 0` disables it.
 */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, type Vec2 } from './types';
import type { AimConfig } from './config';

export type PredictConfig = Pick<AimConfig, 'predictMs' | 'predictMaxPx' | 'predictMinSpeedPxPerS'>;

/**
 * @param position filtered position (logical px)
 * @param velocity filtered velocity (logical px/s)
 * @returns predicted position, clamped to the logical arena
 */
export function predictAhead(position: Vec2, velocity: Vec2, cfg: PredictConfig): Vec2 {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (!(cfg.predictMs > 0) || !(speed > cfg.predictMinSpeedPxPerS)) {
    return { x: position.x, y: position.y };
  }
  const ramp = Math.min(1, (speed - cfg.predictMinSpeedPxPerS) / cfg.predictMinSpeedPxPerS);
  const length = Math.min(cfg.predictMaxPx, speed * (cfg.predictMs / 1000)) * ramp;
  const scale = length / speed;
  return {
    x: Math.min(LOGICAL_WIDTH, Math.max(0, position.x + velocity.x * scale)),
    y: Math.min(LOGICAL_HEIGHT, Math.max(0, position.y + velocity.y * scale)),
  };
}
