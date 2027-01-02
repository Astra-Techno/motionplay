/**
 * From the tracked body to one cursor: the hand in front of the player moves it, in a box that fits
 * their arm. Distances are body units (1 = shoulders to hips), so a child and an adult, near or far,
 * reach the whole screen with the same ease. Only shoulders, elbows, wrists and the nose are used:
 * every camera sends those. Pure; time comes from the caller.
 *
 * A raised hand (above the nose) starts a round and never points: the box ends below the nose, so
 * the two can't be taken for each other.
 */
import { OneEuroFilter2D, type BodySide, type BodyState } from '@mp/motion-core';
import type { PlayStyle } from '../player/style';

/** The kit's joints are this many pixels to a body unit (`pxPerUnit` in motion-core). */
export const PX = 165;
export const SCREEN = { width: 1280, height: 720 } as const;

/** The box in the air that is the screen, from the middle of the shoulders, +y down. */
export interface HandBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface Reach {
  /** Shoulder to wrist in body units; null: not measured. */
  readonly arm: number | null;
  readonly seated: boolean;
  /** The nose above the shoulders, body units (negative); null: not seen. */
  readonly nose: number | null;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** An arm of the usual length, for which the numbers below are made. */
const USUAL_ARM = 1.05;
/** Half the box's width, and how far its middle lies to the hand's own side. */
const HALF = 0.6;
const ASIDE = 0.3;
const BOTTOM = 0.32;
/** The box ends this far below the nose. */
const UNDER_NOSE = 0.08;

/**
 * What one hand reaches without stretching: smaller for short arms, and smaller and lower for
 * somebody who sits, because their elbows rest.
 */
export function handBox(side: BodySide, reach: Reach): HandBox {
  const size = clamp((reach.arm ?? USUAL_ARM) / USUAL_ARM, 0.72, 1.15) * (reach.seated ? 0.84 : 1);
  const middle = (side === 'left' ? -ASIDE : ASIDE) * size;
  const top = clamp((reach.nose ?? -0.42) + UNDER_NOSE, -0.44, -0.24);
  const lower = reach.seated ? 0.07 : 0;
  return {
    left: middle - HALF * size,
    right: middle + HALF * size,
    top: top * size + lower,
    bottom: BOTTOM * size + lower,
  };
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** One hand as it is now. */
interface Seen {
  readonly at: Point;
  /** Held up in front of the player: not hanging, not resting on a hip, not above the head. */
  readonly up: boolean;
  /** Scratching, or the hands together: seen and shown, but it means nothing. */
  readonly idle: boolean;
}

/** A hand counts once it was held up this long, and one that is gone may come back this fast. */
const APPEAR_MS = 160;
const BRIDGE_MS = 160;
/**
 * A page that stood still for a moment has not looked either: a hand is neither gone nor held up
 * through that time. Otherwise a stutter would be "down and up again", and choose a second time.
 */
const LONGEST_LOOK_MS = 80;
/** The other hand takes over only when this one has been down for a moment. */
const SWITCH_MS = 450;
/** The player has a favourite hand, and only the other one is up: a little longer. */
const OTHER_MS = 700;
/** So near the nose a hand scratches, wipes or holds a phone to the ear. */
const AT_FACE = 0.22;
/** Hands so close together fold, clap or hold something. */
const TOGETHER = 0.32;

/** Calm at rest (a trembling hand stays on its button), quick when the hand goes somewhere. */
export const CURSOR_FILTER = { minCutoffHz: 0.9, beta: 0.0045, dCutoffHz: 1.2 } as const;

export interface PointerSample {
  readonly body: BodyState;
  /** False while it is not sure that this is the player. */
  readonly sure: boolean;
  readonly playerId: string | null;
  /** From the calibration report: shoulder to wrist in body units. */
  readonly arm?: number | null;
  readonly hand: PlayStyle['hand'];
  readonly nowMs: number;
}

export interface PointerView {
  /** A hand points. */
  readonly active: boolean;
  /** Seen, but it chooses nothing now. */
  readonly idle: boolean;
  readonly hand: BodySide | null;
  /** 1280x720. */
  readonly x: number;
  readonly y: number;
  /** Grows with every new player, hand and return: what was begun before is over. */
  readonly since: number;
}

const NOWHERE: PointerView = { active: false, idle: false, hand: null, x: 640, y: 360, since: 0 };
const sides = ['left', 'right'] as const;

interface Track {
  upSince: number | null;
  /** When it was last held up. */
  upAt: number;
  up: boolean;
  seen: Seen | null;
}
const fresh = (): Track => ({ upSince: null, upAt: -Infinity, up: false, seen: null });

export class HandPointer {
  private tracks = { left: fresh(), right: fresh() };
  private hand: BodySide | null = null;
  private last: { readonly hand: BodySide; readonly at: number } | null = null;
  private player: string | null = null;
  private view: PointerView = NOWHERE;
  private since = 0;
  /** The time in which the page looked; never more than a short step with one picture. */
  private looked = 0;
  private lookedAt: number | null = null;
  private readonly filter = new OneEuroFilter2D(CURSOR_FILTER);
  private lastRead = '';
  /** Slowly learned, so that the box does not swing with a nod or a turn. */
  private nose: number | null = null;
  private arm: number | null = null;
  private learnedAt: number | null = null;

  get now(): PointerView {
    return this.view;
  }

  reset(): void {
    this.tracks = { left: fresh(), right: fresh() };
    this.hand = this.last = null;
    this.filter.reset();
    this.nose = this.arm = this.learnedAt = null;
    this.view = { ...NOWHERE, since: this.since };
  }

  update(s: PointerSample): PointerView {
    const step = this.lookedAt === null ? 0 : s.nowMs - this.lookedAt;
    this.lookedAt = s.nowMs;
    this.looked += Math.max(0, Math.min(LONGEST_LOOK_MS, step));
    const now = this.looked;
    if (s.playerId !== this.player) {
      this.player = s.playerId;
      this.reset();
    }
    const j = s.sure && s.body.hint === 'ok' ? s.body.joints : null;
    if (!j || !j.leftShoulder.visible || !j.rightShoulder.visible) return this.lose(now, false);
    const cx = (j.leftShoulder.x + j.rightShoulder.x) / 2;
    const cy = (j.leftShoulder.y + j.rightShoulder.y) / 2;
    const unit = (p: Point): Point => ({ x: (p.x - cx) / PX, y: (p.y - cy) / PX });
    const nose = j.nose.visible ? unit(j.nose) : null;
    this.learn(s, nose, Math.abs(j.leftShoulder.x - j.rightShoulder.x) / PX);
    const reach = { arm: this.arm, nose: this.nose, seated: s.body.seated === true };

    const wrists = {
      left: j.leftWrist.visible ? unit(j.leftWrist) : null,
      right: j.rightWrist.visible ? unit(j.rightWrist) : null,
    };
    const { left, right } = wrists;
    for (const side of sides) {
      const at = wrists[side];
      const elbow = side === 'left' ? j.leftElbow : j.rightElbow;
      const track = this.tracks[side];
      if (!at) {
        if (now - track.upAt > BRIDGE_MS) this.tracks[side] = fresh();
        continue;
      }
      const box = handBox(side, reach);
      const was = track.up;
      const low = at.y > box.bottom + (was ? 0.16 : 0.08);
      // Arms folded, hands on the hips or in the lap: the forearm does not point up.
      const hangs = elbow.visible && (elbow.y - cy) / PX - at.y < (was ? -0.1 : 0.05);
      const raised = s.body.raised === side || (nose !== null && at.y < nose.y - 0.1);
      const up = !low && !hangs && !raised;
      if (up && !was) track.upSince ??= now;
      if (!up) track.upSince = null;
      track.up = up && now - (track.upSince ?? now) >= (was ? 0 : APPEAR_MS);
      if (track.up) track.upAt = now;
      const together =
        left !== null &&
        right !== null &&
        Math.hypot(left.x - right.x, left.y - right.y) < TOGETHER;
      const face = nose !== null && Math.hypot(at.x - nose.x, at.y - nose.y) < AT_FACE;
      track.seen = { at, up: track.up, idle: together || face };
    }

    const before = this.hand;
    const hand = this.pick(s.hand, now);
    if (!hand) return this.lose(now);
    this.hand = hand;
    const track = this.tracks[this.hand];
    if (this.hand !== before || !this.view.active) {
      this.filter.reset();
      this.since++;
    }
    const seen = track.seen;
    if (!track.up || !seen) return this.view; // bridged: it stays where it was
    const box = handBox(this.hand, reach);
    const raw = {
      x: clamp((seen.at.x - box.left) / (box.right - box.left), 0, 1) * SCREEN.width,
      y: clamp((seen.at.y - box.top) / (box.bottom - box.top), 0, 1) * SCREEN.height,
    };
    // The page asks more often than the camera answers: one reading counts once.
    const read = `${s.body.timestampMs}:${seen.at.x}:${seen.at.y}`;
    const at =
      read === this.lastRead ? (this.filter.value() ?? raw) : this.filter.update(raw, s.nowMs);
    this.lastRead = read;
    return (this.view = {
      active: true,
      idle: seen.idle,
      hand: this.hand,
      x: at.x,
      y: at.y,
      since: this.since,
    });
  }

  /** The one that points keeps the cursor; another one gets it only once this one is clearly down. */
  private pick(favourite: PlayStyle['hand'], now: number): BodySide | null {
    const upFor = (side: BodySide): number => {
      const t = this.tracks[side];
      return t.up ? now - (t.upSince ?? now) : -1;
    };
    const wanted = favourite === 'auto' ? null : favourite;
    if (this.hand) {
      if (wanted && this.hand !== wanted && upFor(wanted) >= 0) return wanted;
      const t = this.tracks[this.hand];
      return t.up || now - t.upAt <= BRIDGE_MS ? this.hand : null;
    }
    if (this.last && now - this.last.at < SWITCH_MS)
      return upFor(this.last.hand) >= 0 ? this.last.hand : null;
    if (wanted && upFor(wanted) >= 0) return wanted;
    const [l, r] = [upFor('left'), upFor('right')];
    if (l < 0 && r < 0) return null;
    const first: BodySide = l > r ? 'left' : 'right';
    return wanted && upFor(first) < OTHER_MS ? null : first;
  }

  /** One bad reading: the cursor waits where it is, and nothing fills. After that it is gone. */
  private lose(now: number, body = true): PointerView {
    const t = this.hand && this.tracks[this.hand];
    if (t && this.view.active && now - t.upAt <= BRIDGE_MS)
      return (this.view = { ...this.view, idle: true });
    if (this.hand) this.last = { hand: this.hand, at: now };
    this.hand = null;
    if (!body) this.tracks = { left: fresh(), right: fresh() };
    if (this.view.active) this.view = { ...this.view, active: false, idle: false, hand: null };
    return this.view;
  }

  private learn(s: PointerSample, nose: Point | null, shoulders: number): void {
    const dt = this.learnedAt === null ? Infinity : s.nowMs - this.learnedAt;
    this.learnedAt = s.nowMs;
    const share = 1 - Math.exp(-dt / 1500);
    const towards = (old: number | null, now: number): number =>
      old === null ? now : old + (now - old) * share;
    if (nose) this.nose = towards(this.nose, nose.y);
    // Without a measured arm the shoulders tell enough: they are about 0.72 apart on most people.
    const arm = s.arm ?? (shoulders > 0.4 ? (shoulders / 0.72) * USUAL_ARM : null);
    if (arm !== null) this.arm = towards(this.arm, arm);
  }
}
