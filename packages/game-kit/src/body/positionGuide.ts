/**
 * Where the player stands in the camera picture, turned into what the position guide shows: a dot,
 * the lanes around the standing spot and a warning before the player leaves the picture. Pure.
 */
import type { BodyPlacement } from '@mp/motion-core';

/** Free picture below this share of the width (or height) counts as close to the edge. */
export const NEAR_SIDE = 0.06;
export const NEAR_END = 0.025;

export type GuideLevel = 'ok' | 'near' | 'out';

export interface GuideView {
  /** The player across the picture, 0 (their left) .. 1 (their right); null when never seen. */
  readonly dot: number | null;
  /** Where the side lanes begin across the picture; null until the standing spot is measured. */
  readonly lanes: readonly [left: number, right: number] | null;
  readonly level: GuideLevel;
  /** One plain instruction, or '' when all is well. */
  readonly warning: string;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/**
 * `now` is the player in this frame (null when not seen); `last` is the last placement seen,
 * which says on which side a player who left the picture went out.
 */
export function guideView(
  now: BodyPlacement | null,
  last: BodyPlacement | null,
  laneEdge: number,
): GuideView {
  const p = now ?? last;
  const lanes =
    p && p.home !== null && p.unit !== null
      ? ([clamp01(p.home - laneEdge * p.unit), clamp01(p.home + laneEdge * p.unit)] as const)
      : null;
  const dot = p ? clamp01(p.x) : null;
  if (!now) {
    if (!last) return { dot, lanes, level: 'out', warning: 'Step into the camera view' };
    const side =
      last.roomLeft < NEAR_SIDE && last.roomLeft <= last.roomRight
        ? 'right'
        : last.roomRight < NEAR_SIDE
          ? 'left'
          : null;
    return {
      dot,
      lanes,
      level: 'out',
      warning: side
        ? `You left the camera view. Step to your ${side}`
        : 'Come back into the camera view',
    };
  }
  const level = (room: number, near: number): GuideLevel =>
    room < 0 ? 'out' : room < near ? 'near' : 'ok';
  const checks: [GuideLevel, string][] = [
    [level(now.roomLeft, NEAR_SIDE), 'Step to your right, you are at the edge of the camera'],
    [level(now.roomRight, NEAR_SIDE), 'Step to your left, you are at the edge of the camera'],
    [level(now.roomBottom, NEAR_END), 'Step back so the camera sees your hips'],
    [level(now.roomTop, NEAR_END), 'Step back, your head is at the top of the camera'],
  ];
  const worst = checks.find(([l]) => l === 'out') ?? checks.find(([l]) => l === 'near') ?? null;
  return { dot, lanes, level: worst ? worst[0] : 'ok', warning: worst ? worst[1] : '' };
}
