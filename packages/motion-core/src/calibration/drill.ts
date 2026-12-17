/**
 * Aim drill (gate G4 measurement): nine targets per hand; the player holds the
 * reticle on each for 1 s and the distance reticle -> target centre at the
 * moment of acquisition is recorded. Pure; nothing is persisted.
 */
import type { Vec2 } from '../types';
import type { HandId } from '../types';
import { defaultMotionConfig as defaultConfig } from '../config';
import { median } from '../tracking/calibration';

export const DRILL_HOLD_MS = 1000;
/** The reticle counts as "on" a target within this many logical px. */
export const DRILL_ACQUIRE_RADIUS_PX = 90;
/** A target that is not acquired within this time is recorded as missed. */
export const DRILL_TARGET_TIMEOUT_MS = 12_000;
/** Suggested pass threshold for the median error (logical px). */
export const DRILL_PASS_MEDIAN_PX = 40;

/** Centre, four corners, then the four edge midpoints. */
export function drillTargets(): Vec2[] {
  const [centre, tl, tr, br, bl] = defaultConfig.calibration.targets as readonly Vec2[] as [
    Vec2,
    Vec2,
    Vec2,
    Vec2,
    Vec2,
  ];
  const mid = (a: Vec2, b: Vec2): Vec2 => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return [centre, tl, tr, br, bl, mid(tl, tr), mid(tr, br), mid(br, bl), mid(bl, tl)];
}

export interface Reticle {
  readonly x: number;
  readonly y: number;
  readonly valid: boolean;
}

export interface DrillHandResult {
  /** One entry per acquired (or timed-out-with-reticle) target, in target order. */
  readonly errors: readonly number[];
  readonly missed: number;
  readonly median: number;
  readonly max: number;
  readonly pass: boolean;
}

export interface DrillView {
  readonly hand: HandId | null;
  readonly index: number;
  readonly total: number;
  readonly target: Vec2 | null;
  /** 0..1 of the 1 s hold. */
  readonly holdProgress: number;
  readonly finished: boolean;
  readonly results: Readonly<Partial<Record<HandId, DrillHandResult>>>;
}

export class AimDrill {
  private readonly targets = drillTargets();
  private handIndex = 0;
  private index = 0;
  private holdStart: number | null = null;
  private targetStart: number | null = null;
  private readonly errors: Record<HandId, number[]> = { left: [], right: [] };
  private readonly missed: Record<HandId, number> = { left: 0, right: 0 };

  /** @param hands Hands to drill, in order. */
  constructor(private readonly hands: readonly HandId[]) {}

  private get hand(): HandId | null {
    return this.hands[this.handIndex] ?? null;
  }

  update(nowMs: number, reticles: Readonly<Partial<Record<HandId, Reticle | null>>>): void {
    const hand = this.hand;
    if (!hand) return;
    this.targetStart ??= nowMs;
    const target = this.targets[this.index] as Vec2;
    const r = reticles[hand];
    const dist = r && r.valid ? Math.hypot(r.x - target.x, r.y - target.y) : null;

    if (dist !== null && dist <= DRILL_ACQUIRE_RADIUS_PX) {
      this.holdStart ??= nowMs;
      if (nowMs - this.holdStart >= DRILL_HOLD_MS) this.record(hand, dist, false);
      return;
    }
    this.holdStart = null;
    if (nowMs - this.targetStart >= DRILL_TARGET_TIMEOUT_MS) {
      this.record(hand, dist, true);
    }
  }

  private record(hand: HandId, error: number | null, missed: boolean): void {
    if (error !== null) this.errors[hand].push(error);
    if (missed) this.missed[hand] += 1;
    this.holdStart = null;
    this.targetStart = null;
    this.index += 1;
    if (this.index >= this.targets.length) {
      this.index = 0;
      this.handIndex += 1;
    }
  }

  /** Skip the current target (counted as missed). */
  skip(): void {
    const hand = this.hand;
    if (hand) this.record(hand, null, true);
  }

  getView(nowMs = 0): DrillView {
    const results: Partial<Record<HandId, DrillHandResult>> = {};
    for (const h of this.hands) {
      const errs = this.errors[h];
      const med = median(errs);
      results[h] = {
        errors: [...errs],
        missed: this.missed[h],
        median: med,
        max: errs.length ? Math.max(...errs) : NaN,
        pass: errs.length > 0 && med < DRILL_PASS_MEDIAN_PX,
      };
    }
    const hand = this.hand;
    return {
      hand,
      index: this.index,
      total: this.targets.length,
      target: hand ? (this.targets[this.index] ?? null) : null,
      holdProgress:
        this.holdStart === null ? 0 : Math.min(1, (nowMs - this.holdStart) / DRILL_HOLD_MS),
      finished: hand === null,
      results,
    };
  }
}
