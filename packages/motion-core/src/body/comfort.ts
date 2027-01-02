/**
 * How far this player moves when it is comfortable for them, learned from what they do anyway or from a
 * short warm-up. Children with small jumps, careful adults and seated players then need less for
 * the same move. It only ever makes moves easier, never harder. Pure.
 */
import { defaultBodyConfig } from './config';
import { FULL_SCALE, type MoveScale } from './bodyMotion';
import type { BodyState } from './types';

/** In body units (1 = torso length); null while nothing is known. */
export interface ComfortRange {
  /** To the side, whichever side is smaller. */
  readonly side: number | null;
  readonly rise: number | null;
  readonly drop: number | null;
}
export const NO_RANGE: ComfortRange = Object.freeze({ side: null, rise: null, drop: null });

type Part = keyof ComfortRange;
const PARTS = ['side', 'rise', 'drop'] as const;
const LEVEL = {
  side: defaultBodyConfig.dodgeEnter,
  rise: defaultBodyConfig.jumpEnter,
  drop: defaultBodyConfig.duckEnter,
} as const;

/** Less than this share of the usual level is no try at a move: it is standing, or walking. */
const tryShare = 0.55;
/** Back at rest. */
const restShare = 0.25;
/** One try at a time, out of a calm moment. Running on the spot goes up and down without one. */
const calmMs = 450;
const tryMostMs = 3000;
const outMostMs = 900;
const kept = 8;
const enough = 3;
/** The level sits at this share of what they reach. */
const share = 0.75;
/** Never less than this share of the usual levels: below it, standing looks like moving. */
export const LEAST_SCALE = 0.65;
/** Somebody who sits leans and bends less from the start. */
const SEATED: MoveScale = { side: 0.75, rise: 1, drop: 0.7 };

interface Channel {
  tries: number[];
  peak: number;
  peakAt: number;
  from: number | null;
  /** This one does not count: it came out of another movement. */
  spoilt: boolean;
  busyUntil: number;
}
const channel = (): Channel => ({
  tries: [],
  peak: 0,
  peakAt: 0,
  from: null,
  spoilt: false,
  busyUntil: -Infinity,
});

/** What they reach again and again: their second best, so that one odd reading decides nothing. */
function reached(tries: readonly number[]): number | null {
  if (tries.length < enough) return null;
  return [...tries].sort((a, b) => b - a)[1]!;
}

export class ComfortLearner {
  private readonly channels: Record<Part, Channel> = {
    side: channel(),
    rise: channel(),
    drop: channel(),
  };

  clear(): void {
    for (const p of PARTS) this.channels[p] = channel();
  }

  range(): ComfortRange {
    const of = (p: Part) => reached(this.channels[p].tries);
    return { side: of('side'), rise: of('rise'), drop: of('drop') };
  }

  /** From a warm-up, or from the same player's last game. */
  teach(range: ComfortRange): void {
    for (const p of PARTS) {
      const v = range[p];
      if (v !== null && v >= tryShare * LEVEL[p]) this.channels[p].tries = [v, v, v];
    }
  }

  /** One state of a measured player. */
  note(s: BodyState): void {
    if (s.hint !== 'ok') {
      for (const p of PARTS) this.channels[p].from = null;
      return;
    }
    const t = s.timestampMs;
    const values = { side: Math.abs(s.sideways), rise: s.rise, drop: s.drop };
    for (const p of PARTS) {
      const c = this.channels[p];
      const v = values[p];
      if (v < restShare * LEVEL[p]) {
        if (c.from !== null) this.end(p, t);
        continue;
      }
      if (c.from === null) {
        c.from = t;
        c.peak = v;
        c.peakAt = t;
        // Out of calm in every direction: the crouch of a landing is no squat.
        c.spoilt = PARTS.some((o) => t - this.channels[o].busyUntil < calmMs || this.isOut(o, p));
      } else if (v > c.peak) {
        c.peak = v;
        c.peakAt = t;
      }
    }
  }

  private isOut(other: Part, than: Part): boolean {
    const c = this.channels[other];
    return other !== than && c.from !== null && c.peak >= tryShare * LEVEL[other];
  }

  private end(p: Part, t: number): void {
    const c = this.channels[p];
    const from = c.from!;
    c.from = null;
    if (c.peak < tryShare * LEVEL[p]) return;
    c.busyUntil = t;
    if (c.spoilt || t - from > tryMostMs || c.peakAt - from > outMostMs) return;
    c.tries.push(c.peak);
    if (c.tries.length > kept) c.tries.shift();
  }

  /** What `BodyMotion.setScale` needs for them, in steps, so that it does not change all the time. */
  scale(seated: boolean): MoveScale {
    const range = this.range();
    const of = (p: Part): number => {
      const v = range[p];
      const most = seated ? SEATED[p] : FULL_SCALE[p];
      if (v === null) return most;
      const need = Math.ceil(((share * v) / LEVEL[p]) * 20) / 20;
      return Math.min(most, Math.max(LEAST_SCALE, need));
    };
    return { side: of('side'), rise: of('rise'), drop: of('drop') };
  }
}

export type WarmUpStep = 'sides' | 'hands' | 'squat';
export interface WarmUpView {
  /** What to do now; null when it is over. */
  readonly step: WarmUpStep | null;
  /** 0..1 of the whole. */
  readonly progress: number;
}
/** Six seconds for somebody who stands; a seated player has no squat. */
const STEPS: readonly { readonly step: WarmUpStep; readonly ms: number }[] = [
  { step: 'sides', ms: 2500 },
  { step: 'hands', ms: 1500 },
  { step: 'squat', ms: 2000 },
];

/** The short warm-up somebody may ask for. It only looks on: nothing has to be done right. */
export class WarmUp {
  private elapsed = 0;
  private readonly steps: typeof STEPS;
  private readonly total: number;
  private left = 0;
  private right = 0;
  private drop = 0;

  constructor(seated = false) {
    this.steps = seated ? STEPS.filter((s) => s.step !== 'squat') : STEPS;
    this.total = this.steps.reduce((sum, s) => sum + s.ms, 0);
  }

  /** Time counts only while the player is seen. */
  update(s: BodyState, dtMs: number): WarmUpView {
    if (s.hint === 'ok') {
      const { step } = this.view();
      this.elapsed = Math.min(this.total, this.elapsed + Math.max(0, dtMs));
      if (step === 'sides') {
        this.left = Math.max(this.left, -s.sideways);
        this.right = Math.max(this.right, s.sideways);
      } else if (step === 'squat') this.drop = Math.max(this.drop, s.drop);
    }
    return this.view();
  }

  view(): WarmUpView {
    let at = this.elapsed;
    for (const { step, ms } of this.steps) {
      if (at < ms) return { step, progress: this.elapsed / this.total };
      at -= ms;
    }
    return { step: null, progress: 1 };
  }

  /** Only what was really shown; the rest is learned from play. */
  range(): ComfortRange {
    const both = Math.min(this.left, this.right) || Math.max(this.left, this.right);
    return { side: both || null, rise: null, drop: this.drop || null };
  }
}
