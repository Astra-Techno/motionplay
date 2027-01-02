/**
 * "Hold still": measures the player's standing pose from most of a second of readings. Pure.
 *
 * A phone may give 30 readings a second or two, late and unevenly, and it may shake a little. So:
 * - Only the time between readings that agree counts, and a long gap counts as a short one: slow
 *   readings need a little longer, but always get there.
 * - One odd reading is left out. Only a player who really went somewhere else starts over.
 * - The longer it takes, the more sway is allowed. The pose is the middle of all readings, so it is
 *   still where the player stands.
 */
import type { BodyConfig } from './config';
import type { BodyTrouble } from './types';
import type { TimestampMs, Vec2 } from '../types';

/** Torso points in mirrored, aspect-corrected units (1 = frame height). */
export interface Torso {
  readonly shoulders: Vec2;
  readonly hips: Vec2;
  readonly length: number;
}

export interface StandingPose {
  shoulderX: number;
  shoulderY: number;
  hipX: number;
  hipY: number;
  readonly torso: number;
}

/** A standing pose from before, and the shape of the picture it was measured in. */
export interface KeptPose {
  readonly pose: Readonly<StandingPose>;
  readonly aspect: number;
}

/** Standing where they stood: the numbers from before still fit, nothing needs measuring. */
const fitTorso = 0.12;
const fitHeight = 0.2;
/** Anywhere across the picture will do, once they stand there and do not walk by. */
const fitStep = 0.06;
const fitSideways = 0.35;

/**
 * Whether two readings in a row fit a pose from before; the pose to go on with, or null. With
 * `anySpot` they may stand beside the old spot, at the same distance.
 */
export function fitsPose(
  before: Torso | null,
  now: Torso,
  kept: Readonly<StandingPose>,
  anySpot: boolean,
): StandingPose | null {
  if (!before) return null;
  const unit = kept.torso;
  for (const t of [before, now]) {
    if (Math.abs(t.length / unit - 1) > fitTorso) return null;
    if (Math.abs(t.shoulders.y - kept.shoulderY) > fitHeight * unit) return null;
    if (Math.abs(t.hips.y - kept.hipY) > fitHeight * unit) return null;
  }
  const off = now.shoulders.x - kept.shoulderX;
  const offHips = now.hips.x - kept.hipX;
  if (Math.max(Math.abs(off), Math.abs(offHips)) <= fitSideways * unit) return { ...kept };
  const step =
    Math.abs(now.hips.x - before.hips.x) + Math.abs(now.shoulders.x - before.shoulders.x);
  if (!anySpot || step > fitStep * unit) return null;
  return { ...kept, shoulderX: now.shoulders.x, hipX: now.hips.x };
}

interface Sample {
  readonly t: TimestampMs;
  readonly torso: Torso;
  /** Still time this reading added. */
  readonly added: number;
}

/** A gap between two readings counts as at most this much standing still. */
const maxStepMs = 400;
/** After a longer gap nobody knows what the player did meanwhile: start over. */
export const measureGapMs = 1000;
/** Fewer readings than this say nothing about standing still. */
const minSamples = 3;
/** Readings elsewhere for this long: the player moved, it was not one bad reading. */
const movedMs = 250;
/** Or so many of them, one here and one there, for every reading that agrees. */
const oddShare = 0.5;
const minOdd = 3;
/** From here on more sway is allowed, up to `wideTolerance` after `wideMs` more. */
const patienceMs = 1500;
const wideMs = 3000;
const wideTolerance = 0.4;
/** Nothing is said about a problem before this. */
const troubleAfterMs = 3000;
/** What happened longer ago than this is no reason any more. */
const recentMs = 3000;
/** Readings this far apart are too few to play with. */
const slowPaceMs = 300;
export const verySlowPaceMs = 600;

const median = (values: number[]): number => {
  const v = values.sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
};

function middle(samples: readonly Sample[]): StandingPose {
  const of = (f: (t: Torso) => number) => median(samples.map((s) => f(s.torso)));
  return {
    shoulderX: of((t) => t.shoulders.x),
    shoulderY: of((t) => t.shoulders.y),
    hipX: of((t) => t.hips.x),
    hipY: of((t) => t.hips.y),
    torso: of((t) => t.length),
  };
}

const apart = (
  a: Pick<StandingPose, 'shoulderX' | 'shoulderY' | 'hipX' | 'hipY'>,
  b: Pick<StandingPose, 'shoulderX' | 'shoulderY' | 'hipX' | 'hipY'>,
): number =>
  Math.max(
    Math.hypot(a.shoulderX - b.shoulderX, a.shoulderY - b.shoulderY),
    Math.hypot(a.hipX - b.hipX, a.hipY - b.hipY),
  );

export class StandStill {
  private samples: Sample[] = [];
  /** Readings in a row that are somewhere else. */
  private strays: Sample[] = [];
  /** All of them since the measurement began. */
  private odd = 0;
  private still = 0;
  private lastT = -Infinity;
  private since: TimestampMs | null = null;
  /** When the player moved off, and when they were not (fully) seen, lately. */
  private moved: number[] = [];
  private missed: number[] = [];

  constructor(private readonly cfg: Pick<BodyConfig, 'readyMs' | 'stillTolerance'>) {}

  /** Something is measured already. */
  get started(): boolean {
    return this.samples.length > 0;
  }
  get progress(): number {
    return Math.min(1, this.still / this.cfg.readyMs);
  }

  /** Another player, or measured: everything is forgotten. */
  clear(): void {
    this.restart([]);
    this.lastT = -Infinity;
    this.since = null;
    this.moved = [];
    this.missed = [];
  }

  /** A reading with the torso in it; the standing pose once it is known. */
  add(torso: Torso, t: TimestampMs): StandingPose | null {
    const gap = t - this.lastT;
    if (gap > measureGapMs) this.restart([]);
    this.lastT = t;
    this.since ??= t;
    const sample: Sample = {
      t,
      torso,
      added: this.samples.length ? Math.min(gap, maxStepMs) : 0,
    };
    const limit = this.tolerance(t) * (this.samples[0]?.torso.length ?? torso.length);
    if (this.samples.length && apart(middle([sample]), middle(this.samples)) > limit) {
      this.strays.push(sample);
      this.odd++;
      const elsewhere = this.strays.length > 1 && t - this.strays[0]!.t >= movedMs;
      if (elsewhere || (this.odd >= minOdd && this.odd > this.samples.length * oddShare)) {
        this.moved.push(t);
        this.restart([{ ...sample, added: 0 }]);
      }
      return null;
    }
    this.strays = [];
    this.samples.push(sample);
    this.still += sample.added;
    // Somebody creeping along never strays far from the last readings: compare then with now.
    while (this.samples.length > minSamples) {
      const half = Math.floor(this.samples.length / 2);
      const then = middle(this.samples.slice(0, half));
      if (apart(then, middle(this.samples.slice(half))) <= limit * 0.85) break;
      this.samples.shift();
      this.still -= this.samples[0]!.added;
      this.samples[0] = { ...this.samples[0]!, added: 0 };
    }
    if (this.samples.length < minSamples || this.still < this.cfg.readyMs) return null;
    const pose = middle(this.samples);
    this.clear();
    return pose;
  }

  /** A reading without the whole torso in it. */
  miss(t: TimestampMs): void {
    if (this.since !== null) this.missed.push(t);
    if (t - this.lastT > measureGapMs) this.restart([]);
  }

  /** Why it takes so long; `paceMs` is the usual time between two readings. */
  trouble(t: TimestampMs, paceMs: number): BodyTrouble | null {
    const recent = (times: number[]) => times.filter((at) => t - at <= recentMs);
    this.moved = recent(this.moved);
    this.missed = recent(this.missed);
    if (this.since === null || t - this.since < troubleAfterMs) return null;
    if (paceMs > verySlowPaceMs) return 'slow';
    if (this.moved.length) return 'moving';
    if (this.missed.length > 1) return 'hidden';
    return paceMs > slowPaceMs ? 'slow' : null;
  }

  private tolerance(t: TimestampMs): number {
    const { stillTolerance } = this.cfg;
    const k = Math.min(1, Math.max(0, (t - (this.since ?? t) - patienceMs) / wideMs));
    return stillTolerance + Math.max(0, wideTolerance - stillTolerance) * k;
  }

  private restart(samples: Sample[]): void {
    this.samples = samples;
    this.strays = [];
    this.odd = 0;
    this.still = 0;
  }
}
