/**
 * Calibration wizard state machine (blueprint §7.2), pure TypeScript.
 *
 * neutral (both hands at once) -> reach left/right/up/down per hand ->
 * centre + four corner targets per hand -> build. Samples are collected with
 * `TargetSampler` (stable ~0.5 s, medians). Every sub-step first requires the
 * palm to move away from the previous sample, so a hand that simply stays
 * where it was cannot satisfy the next prompt.
 *
 * Feed it TrackingFrames (`process`); read `getView()` to render.
 */
import type { Vec2 } from '../types';
import { HAND_IDS, type HandId, type TrackingFrame } from '../types';
import { defaultMotionConfig as defaultConfig, type CalibrationConfig } from '../config';
import {
  TargetSampler,
  buildHandCalibration,
  type BuildResult,
  type CalibrationSamples,
} from '../tracking/calibration';

export type ReachKey = 'left' | 'right' | 'up' | 'down';
export type TargetKey = 'center' | 'tl' | 'tr' | 'br' | 'bl';
export const REACH_KEYS: readonly ReachKey[] = ['left', 'right', 'up', 'down'];
/** Same order as `config.calibration.targets`. */
export const TARGET_KEYS: readonly TargetKey[] = ['center', 'tl', 'tr', 'br', 'bl'];
/** Reach/targets are calibrated right hand first. */
export const HAND_ORDER: readonly HandId[] = ['right', 'left'];

/** Minimum palm travel (normalized image units) away from the previous sample. */
export const MIN_MOVE = 0.03;

export type SubStep =
  | { readonly kind: 'reach'; readonly hand: HandId; readonly key: ReachKey }
  | { readonly kind: 'target'; readonly hand: HandId; readonly key: TargetKey };

export type FlowStage = 'neutral' | 'collect' | 'built';

/** Why the current sub-step is not collecting right now. */
export type Blocker = 'low_confidence' | 'unstable' | 'generation' | 'missing' | 'move' | null;

export interface FlowView {
  readonly stage: FlowStage;
  readonly sub: SubStep | null;
  readonly subIndex: number;
  readonly subTotal: number;
  /** 0..1 of the sample window for the current sub-step (or neutral: best hand). */
  readonly progress: number;
  readonly blocker: Blocker;
  /** Neutral stage: per-hand done flag and progress. */
  readonly neutral: Readonly<Record<HandId, { done: boolean; progress: number; seen: boolean }>>;
  readonly activeHands: readonly HandId[];
  /** Set once every sub-step is collected. */
  readonly results: Readonly<Partial<Record<HandId, BuildResult>>> | null;
}

interface HandSamples {
  neutral?: Vec2;
  reach: Partial<Record<ReachKey, Vec2>>;
  targets: Partial<Record<TargetKey, Vec2>>;
}

export interface CalibrationFlowOptions {
  readonly mirror: boolean;
  readonly config?: CalibrationConfig;
}

export class CalibrationFlow {
  private readonly cfg: CalibrationConfig;
  private readonly mirror: boolean;
  private stage: FlowStage = 'neutral';
  private samples: Record<HandId, HandSamples> = this.emptySamples();
  private neutralSamplers: Record<HandId, TargetSampler>;
  private neutralProgress: Record<HandId, number> = { left: 0, right: 0 };
  private neutralSeen: Record<HandId, boolean> = { left: false, right: false };
  private active: HandId[] = [];
  private queue: SubStep[] = [];
  private index = 0;
  private sampler: TargetSampler | null = null;
  private anchor: Vec2 | null = null;
  private progress = 0;
  private blocker: Blocker = null;
  private results: Partial<Record<HandId, BuildResult>> | null = null;

  constructor(options: CalibrationFlowOptions) {
    this.cfg = options.config ?? defaultConfig.calibration;
    this.mirror = options.mirror;
    this.neutralSamplers = this.makeNeutralSamplers();
  }

  private emptySamples(): Record<HandId, HandSamples> {
    return { left: { reach: {}, targets: {} }, right: { reach: {}, targets: {} } };
  }

  private makeNeutralSamplers(): Record<HandId, TargetSampler> {
    return {
      left: new TargetSampler('left', this.cfg),
      right: new TargetSampler('right', this.cfg),
    };
  }

  /** Back to the neutral step with everything discarded. */
  restart(): void {
    this.stage = 'neutral';
    this.samples = this.emptySamples();
    this.neutralSamplers = this.makeNeutralSamplers();
    this.neutralProgress = { left: 0, right: 0 };
    this.neutralSeen = { left: false, right: false };
    this.active = [];
    this.queue = [];
    this.index = 0;
    this.sampler = null;
    this.anchor = null;
    this.progress = 0;
    this.blocker = null;
    this.results = null;
  }

  getView(): FlowView {
    const done = (h: HandId): boolean => this.samples[h].neutral !== undefined;
    return {
      stage: this.stage,
      sub: this.stage === 'collect' ? (this.queue[this.index] ?? null) : null,
      subIndex: this.index,
      subTotal: this.queue.length,
      progress: this.progress,
      blocker: this.blocker,
      neutral: {
        left: {
          done: done('left'),
          progress: this.neutralProgress.left,
          seen: this.neutralSeen.left,
        },
        right: {
          done: done('right'),
          progress: this.neutralProgress.right,
          seen: this.neutralSeen.right,
        },
      },
      activeHands: this.active,
      results: this.results,
    };
  }

  /** Hands whose neutral sample is done (the hands that can be calibrated). */
  neutralHands(): HandId[] {
    return HAND_ORDER.filter((h) => this.samples[h].neutral !== undefined);
  }

  /**
   * Leave the neutral step with the hands that finished it (needs at least one).
   * Happens automatically once both hands are done.
   */
  finishNeutral(): boolean {
    const hands = this.neutralHands();
    if (this.stage !== 'neutral' || hands.length === 0) return false;
    this.active = hands;
    this.queue = [
      ...hands.flatMap((hand) => REACH_KEYS.map((key): SubStep => ({ kind: 'reach', hand, key }))),
      ...hands.flatMap((hand) =>
        TARGET_KEYS.map((key): SubStep => ({ kind: 'target', hand, key })),
      ),
    ];
    this.index = 0;
    this.stage = 'collect';
    this.beginSub();
    return true;
  }

  /** Redo reach + targets for one hand (e.g. after `range_too_small`). */
  retryHand(hand: HandId): void {
    if (!this.active.includes(hand)) return;
    const neutral = this.samples[hand].neutral;
    this.samples[hand] = { reach: {}, targets: {} };
    if (neutral) this.samples[hand].neutral = neutral;
    this.queue = [
      ...REACH_KEYS.map((key): SubStep => ({ kind: 'reach', hand, key })),
      ...TARGET_KEYS.map((key): SubStep => ({ kind: 'target', hand, key })),
    ];
    this.index = 0;
    this.stage = 'collect';
    this.results = null;
    this.beginSub();
  }

  /** Previous sub-step (its sample is dropped); from the first one, back to neutral. */
  back(): void {
    if (this.stage === 'neutral') return;
    if (this.stage === 'built') {
      this.stage = 'collect';
      this.results = null;
      this.index = this.queue.length - 1;
    } else if (this.index > 0) {
      this.index -= 1;
    } else {
      this.restart();
      return;
    }
    const sub = this.queue[this.index] as SubStep;
    if (sub.kind === 'reach') delete this.samples[sub.hand].reach[sub.key];
    else delete this.samples[sub.hand].targets[sub.key];
    this.beginSub();
  }

  /** Restart the current sub-step's sampling. */
  retrySub(): void {
    if (this.stage === 'collect') this.beginSub(true);
    else if (this.stage === 'neutral') {
      this.neutralSamplers = this.makeNeutralSamplers();
      this.samples = this.emptySamples();
    }
  }

  private previousSample(sub: SubStep): Vec2 | null {
    const s = this.samples[sub.hand];
    const order: (Vec2 | undefined)[] = [
      s.neutral,
      ...REACH_KEYS.map((k) => s.reach[k]),
      ...TARGET_KEYS.map((k) => s.targets[k]),
    ];
    const own =
      sub.kind === 'reach' ? REACH_KEYS.indexOf(sub.key) : 4 + TARGET_KEYS.indexOf(sub.key);
    // Most recently collected sample before this sub-step.
    for (let i = own; i >= 0; i--) {
      const v = order[i];
      if (v) return v;
    }
    return null;
  }

  private beginSub(keepAnchor = false): void {
    const sub = this.queue[this.index];
    if (!sub) return;
    this.sampler = new TargetSampler(sub.hand, this.cfg);
    if (!keepAnchor) this.anchor = this.previousSample(sub);
    this.progress = 0;
    this.blocker = null;
  }

  /** Consume one tracking frame. */
  process(frame: TrackingFrame): void {
    if (this.stage === 'neutral') this.processNeutral(frame);
    else if (this.stage === 'collect') this.processCollect(frame);
  }

  private processNeutral(frame: TrackingFrame): void {
    this.neutralSeen = { left: false, right: false };
    for (const id of HAND_IDS) {
      const sample = frame.hands.find((h) => h.id === id);
      if (this.samples[id].neutral) {
        this.neutralSeen[id] = !!sample;
        continue;
      }
      const sampler = this.neutralSamplers[id];
      if (!sample) {
        sampler.reset();
        this.neutralProgress[id] = 0;
        continue;
      }
      this.neutralSeen[id] = true;
      const st = sampler.add(sample);
      if (st.state === 'done') {
        this.samples[id].neutral = st.median;
        this.neutralProgress[id] = 1;
      } else if (st.state === 'collecting') this.neutralProgress[id] = st.progress;
      else this.neutralProgress[id] = 0;
    }
    this.progress = Math.max(this.neutralProgress.left, this.neutralProgress.right);
    this.blocker = null;
    if (this.samples.left.neutral && this.samples.right.neutral) this.finishNeutral();
  }

  private processCollect(frame: TrackingFrame): void {
    const sub = this.queue[this.index];
    const sampler = this.sampler;
    if (!sub || !sampler) return;
    const sample = frame.hands.find((h) => h.id === sub.hand);
    if (!sample) {
      sampler.reset();
      this.progress = 0;
      this.blocker = 'missing';
      return;
    }
    // Reach/target samples are gated on the palm having left the previous sample.
    if (this.anchor) {
      const lm = sample.landmarks;
      let x = 0;
      let y = 0;
      for (const i of [0, 5, 9, 13, 17] as const) {
        x += lm[i].x / 5;
        y += lm[i].y / 5;
      }
      if (Math.hypot(x - this.anchor.x, y - this.anchor.y) < MIN_MOVE) {
        sampler.reset();
        this.progress = 0;
        this.blocker = 'move';
        return;
      }
    }
    const st = sampler.add(sample);
    if (st.state === 'collecting') {
      this.progress = st.progress;
      this.blocker = null;
    } else if (st.state === 'rejected') {
      this.progress = 0;
      this.blocker = st.reason;
    } else {
      this.store(sub, st.median);
      this.index += 1;
      if (this.index >= this.queue.length) this.build();
      else this.beginSub();
    }
  }

  private store(sub: SubStep, v: Vec2): void {
    if (sub.kind === 'reach') this.samples[sub.hand].reach[sub.key] = v;
    else this.samples[sub.hand].targets[sub.key] = v;
  }

  private build(): void {
    const results: Partial<Record<HandId, BuildResult>> = {};
    for (const hand of this.active) {
      const s = this.samples[hand];
      const r = s.reach;
      const t = s.targets;
      if (!s.neutral || !r.left || !r.right || !r.up || !r.down) {
        results[hand] = { ok: false, reason: 'invalid_samples' };
        continue;
      }
      const input: CalibrationSamples = {
        reach: { left: r.left, right: r.right, up: r.up, down: r.down, neutral: s.neutral },
        ...(t.center && t.tl && t.tr && t.bl && t.br
          ? { targets: { center: t.center, tl: t.tl, tr: t.tr, bl: t.bl, br: t.br } }
          : {}),
      };
      results[hand] = buildHandCalibration(input, { mirror: this.mirror, config: this.cfg });
    }
    this.results = results;
    this.stage = 'built';
    this.sampler = null;
    this.progress = 1;
    this.blocker = null;
  }
}
