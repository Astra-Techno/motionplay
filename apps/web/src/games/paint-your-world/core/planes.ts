/**
 * The deep canvas: three sheets behind each other. They sway a little, the near one more and the far
 * one the other way, so the eye sees that there is room between them. A stroke remembers its sheet
 * in `z`. Pure.
 */
import { POINT_FLOATS, type ArtworkStroke } from './types';

export type PlaneId = 'near' | 'middle' | 'far';
/** From the back to the front: the order in which they are drawn. */
export const planeIds: readonly PlaneId[] = ['far', 'middle', 'near'];

export interface PlaneSetup {
  /** What the points carry: below 0 is towards the player. */
  readonly z: number;
  /** Width of a stroke there. */
  readonly width: number;
  /** Pixels of the sheet, as a share of the canvas. */
  readonly pixels: number;
  /** Way it moves with the sway. */
  readonly sway: number;
}
export const planes: Readonly<Record<PlaneId, PlaneSetup>> = {
  near: { z: -1, width: 1.5, pixels: 1, sway: 1 },
  middle: { z: 0, width: 1, pixels: 1, sway: 0 },
  far: { z: 1, width: 0.55, pixels: 0.5, sway: -0.62 },
};
/** The wall behind it all moves the most: it is the farthest. */
export const GROUND_SWAY = -1;

/** Sheets that move are larger than the screen, so that their edge is never seen. */
export const MARGIN = 1.09;
/** The largest way of a sheet, as a share of half the screen. */
export const REACH = 0.075;

export function planeOf(stroke: Pick<ArtworkStroke, 'points'>): PlaneId {
  const z = stroke.points.length >= POINT_FLOATS ? stroke.points[2]! : 0;
  return z < -0.5 ? 'near' : z > 0.5 ? 'far' : 'middle';
}

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/** A slow breath to and fro, and a little against the hands, like looking past a window frame. */
export class Sway {
  /** -1..1, already with how far it has begun. */
  x = 0;
  y = 0;
  /** Somebody looks at a deep canvas. */
  wanted = false;
  /** 0 lies flat, 1 is deep. */
  open = 0;
  private leanX = 0;
  private leanY = 0;

  /** `hands`: their middle, -1..1 of the canvas; null without any. */
  update(
    dt: number,
    now: number,
    hands: { readonly x: number; readonly y: number } | null,
    calm: boolean,
  ): void {
    const ease = (from: number, to: number, pace: number): number =>
      from + (to - from) * (1 - Math.exp(-dt * pace));
    const goal = this.wanted && !calm ? 1 : 0;
    this.open = ease(this.open, goal, 1.4);
    if (!goal && this.open < 0.001) this.open = 0;
    this.leanX = ease(this.leanX, hands ? -clamp(hands.x) : 0, 1.3);
    this.leanY = ease(this.leanY, hands ? -clamp(hands.y) : 0, 1.3);
    const drift = [Math.sin(now * 0.33), Math.sin(now * 0.23 + 1)] as const;
    this.x = clamp(drift[0] * 0.5 + this.leanX * 0.6) * this.open;
    this.y = clamp(drift[1] * 0.4 + this.leanY * 0.6) * this.open;
  }

  /** Where a sheet is now, in units, on a screen of these half sizes. */
  offset(share: number, size: { readonly x: number; readonly y: number }): [number, number] {
    return [this.x * share * REACH * size.x, this.y * share * REACH * size.y];
  }
}

/** Finished movements of several sheets in the order they were finished. */
export function inOrder<T extends { readonly order: number }>(
  lists: readonly (readonly T[])[],
): T[] {
  return lists.length === 1 ? [...lists[0]!] : lists.flat().sort((a, b) => a.order - b.order);
}

/** The groups that must be settled so that `most` can still be taken back, the oldest first. */
export function tooOld(groups: ReadonlyMap<number, number>, most: number): number[] {
  if (groups.size <= most) return [];
  return [...groups]
    .sort((a, b) => a[1] - b[1])
    .slice(0, groups.size - most)
    .map(([group]) => group);
}
