/** Pure orb look: how a hand view maps to orb scale/brightness. */
import type { HandView } from '@mp/game-kit/internal/input/handInput';

export interface OrbLook {
  /** Target visual scale (1 = base radius). */
  readonly scale: number;
  /** Emissive multiplier. */
  readonly glow: number;
}

/** Orb radius in world units (80 px per unit): 0.3 is 60% of the original 0.5. */
export const ORB_RADIUS = 0.3;
/** Extra gap kept between an orb's edge and the play-area edge, in logical px. */
export const ORB_EDGE_MARGIN_PX = 12;
const PX_PER_UNIT = 80;
const LOGICAL_W = 1280;
const LOGICAL_H = 720;

export const ORB_FIST_SCALE = 1.45;
export const ORB_ABSENT_SCALE = 0.55;

export function orbLook(hand: HandView): OrbLook {
  if (!hand.present) return { scale: ORB_ABSENT_SCALE, glow: 0.25 };
  if (hand.shape === 'fist') return { scale: ORB_FIST_SCALE, glow: 1.6 };
  return { scale: 1, glow: 1 };
}

/**
 * Keeps a whole orb (radius * scale, plus breathing headroom and a margin) inside the
 * logical 1280x720 play area, so it never sits half off-screen at an edge.
 */
export function clampOrbToPlayArea(
  x: number,
  y: number,
  scale: number,
  margin = ORB_EDGE_MARGIN_PX,
): { x: number; y: number } {
  const r = ORB_RADIUS * PX_PER_UNIT * Math.max(scale, 0) * 1.05 + margin;
  const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
  return {
    x: Number.isFinite(x) ? clamp(x, r, LOGICAL_W - r) : LOGICAL_W / 2,
    y: Number.isFinite(y) ? clamp(y, r, LOGICAL_H - r) : LOGICAL_H / 2,
  };
}

/** Exponential approach used for scale/glow easing; frame-rate independent. */
export function approach(current: number, target: number, dtMs: number, rate = 10): number {
  const k = 1 - Math.exp((-rate * Math.max(dtMs, 0)) / 1000);
  return current + (target - current) * k;
}
