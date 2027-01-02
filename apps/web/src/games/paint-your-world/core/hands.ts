/**
 * From the tracked body to two brushes. Only shoulders, elbows, wrists and the nose are used: every
 * camera the kit knows sends those. Distances are body units (1 = shoulders to hips), so a child and
 * an adult reach the same picture, sitting or standing. Pure; time comes from the caller.
 */
import type { BodySide, BodyState } from '@mp/game-kit';

/** The kit's joints are drawn this many pixels to a body unit. */
export const PX = 165;
export const sides = ['left', 'right'] as const;
export const other = (side: BodySide): BodySide => (side === 'left' ? 'right' : 'left');

/**
 * The box in front of the player that is the canvas, from the middle of the shoulders, +y down.
 * Hands cross the middle less easily than they reach out, so each hand's box leans to its side.
 */
export interface ReachBox {
  readonly halfWidth: number;
  readonly top: number;
  readonly bottom: number;
  /** How far each hand's box is moved to its own side. */
  readonly lean: number;
}
export type Range = 'small' | 'normal' | 'wide';
export const reachBoxes: Readonly<Record<Range, ReachBox>> = {
  small: { halfWidth: 0.62, top: -0.3, bottom: 0.5, lean: 0.2 },
  normal: { halfWidth: 0.9, top: -0.52, bottom: 0.62, lean: 0.18 },
  wide: { halfWidth: 1.2, top: -0.8, bottom: 0.72, lean: 0.14 },
};
/** A hand this far below the box hangs at rest: it neither paints nor points. */
const REST_BELOW = 0.17;
/** Hands together in front of the chest: closer than this, and apart again only beyond that. */
const TOGETHER = [0.36, 0.52] as const;
/** The helping hand is up: above this height (from the shoulders, down is +), down again below. */
const HELPER_UP = [0.3, 0.46] as const;
/** The wrist this far above the nose is a raised hand. */
const RAISED = [0.12, 0.02] as const;
/** A reading that lost the hand for a moment is bridged this long (ms), without painting on. */
const BRIDGE_MS = 140;
/** Left and right are only mixed up for a few pictures. */
const SWAP_MS = 500;
/** A hand counts once it was seen this long. */
const APPEAR_MS = 110;
const CONFIDENT = [0.5, 0.36] as const;
/**
 * The kit keeps a player's last joints for a moment while they are hidden, or while it is not sure
 * who they are. After so long without new ones (ms, or two readings of a slow camera) a hand that is
 * this far away (body units) was not followed on its way: no line may join the two places.
 */
const OLD_MS = 230;
const AWAY = 0.35;
/** Body units a second: quicker than an arm swings. Short trembles are no jump. */
const FASTEST = 14;
const JUMP = 0.7;

export interface HandReading {
  /** Seen, sure enough, and not hanging at rest. */
  readonly active: boolean;
  /** Seen at all. */
  readonly seen: boolean;
  /** On the canvas: -1..1 across, -1..1 up; a little beyond at its edge. */
  readonly u: number;
  readonly v: number;
  /** Above the head. */
  readonly raised: boolean;
  /** Held up at the chest or higher: the helping hand's "paint now". */
  readonly up: boolean;
  /** Raw place in body units from the shoulders. */
  readonly bx: number;
  readonly by: number;
}
const nowhere: HandReading = {
  active: false,
  seen: false,
  u: 0,
  v: 0,
  raised: false,
  up: false,
  bx: 0,
  by: 0,
};

export interface HandsReading {
  readonly left: HandReading;
  readonly right: HandReading;
  /** Both hands in front of the chest, close together. */
  readonly together: boolean;
  /** Distance of the hands in body units; null unless both are active. */
  readonly spread: number | null;
  readonly timestampMs: number;
}
export const noHands: HandsReading = {
  left: nowhere,
  right: nowhere,
  together: false,
  spread: null,
  timestampMs: 0,
};

interface Track {
  seenSince: number | null;
  lastSeen: number;
  active: boolean;
  up: boolean;
  raised: boolean;
  at: { x: number; y: number } | null;
  /** It was read far away all at once; the next reading tells whether the hand is really there. */
  jumped: { x: number; y: number } | null;
}
const freshTrack = (): Track => ({
  seenSince: null,
  lastSeen: -Infinity,
  active: false,
  up: false,
  raised: false,
  at: null,
  jumped: null,
});

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** A switch with two levels, so that a value near one of them does not flicker. */
const latch = (on: boolean, value: number, enter: number, exit: number): boolean =>
  enter < exit ? value < (on ? exit : enter) : value > (on ? exit : enter);

export class HandsReader {
  box: ReachBox = reachBoxes.normal;
  /** 1 follows the hand as it is; more reaches the edges with smaller movements. */
  sensitivity = 1;
  private readonly tracks = { left: freshTrack(), right: freshTrack() };
  private together = false;
  private sure = false;
  private swapped = false;
  private swappedAt = 0;
  private reading: HandsReading = noHands;
  private joints: BodyState['joints'] = null;
  private newAt = -Infinity;
  /** Usual time between two readings, ms. */
  private gap = 40;

  reset(): void {
    this.tracks.left = freshTrack();
    this.tracks.right = freshTrack();
    this.together = this.sure = this.swapped = false;
    this.reading = noHands;
    this.joints = null;
    this.newAt = -Infinity;
  }
  get now(): HandsReading {
    return this.reading;
  }

  /** Call with every frame; `nowMs` is the page's clock. */
  update(body: BodyState, nowMs: number): HandsReading {
    const j = body.hint === 'ok' ? body.joints : null;
    this.sure = latch(this.sure, body.confidence ?? 1, CONFIDENT[0], CONFIDENT[1]);
    const fresh = j !== this.joints;
    const since = nowMs - this.newAt;
    if (fresh) {
      this.joints = j;
      this.newAt = nowMs;
      // A screen with one picture a second has slow hands, not lost ones.
      if (Number.isFinite(since)) this.gap += (Math.min(since, 1000) - this.gap) * 0.2;
    }
    if (!j || !(j.leftShoulder.visible || j.rightShoulder.visible)) {
      this.lose(nowMs);
      return this.reading;
    }
    const cx = (j.leftShoulder.x + j.rightShoulder.x) / 2;
    const cy = (j.leftShoulder.y + j.rightShoulder.y) / 2;
    const nose = j.nose.visible ? (j.nose.y - cy) / PX : -0.42;
    const raw = {
      left: { x: (j.leftWrist.x - cx) / PX, y: (j.leftWrist.y - cy) / PX, ok: j.leftWrist.visible },
      right: {
        x: (j.rightWrist.x - cx) / PX,
        y: (j.rightWrist.y - cy) / PX,
        ok: j.rightWrist.visible,
      },
    };
    this.keepIdentity(raw, nowMs);
    const from = this.swapped ? { left: raw.right, right: raw.left } : raw;

    const out = {} as Record<BodySide, HandReading>;
    for (const side of sides) {
      const p = from[side];
      const good =
        p.ok &&
        this.sure &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.y) &&
        !this.jumps(side, p, fresh ? Math.max(16, since) : null);
      const track = this.tracks[side]; // a new one when the hand turned up somewhere else
      if (good) {
        track.seenSince ??= nowMs;
        track.lastSeen = nowMs;
        track.at = { x: p.x, y: p.y };
      } else if (nowMs - track.lastSeen > BRIDGE_MS) {
        this.tracks[side] = freshTrack();
        out[side] = nowhere;
        continue;
      }
      const at = track.at!;
      const seen = good && nowMs - (track.seenSince ?? nowMs) >= APPEAR_MS;
      const rest = this.box.bottom + REST_BELOW;
      track.active = seen && latch(track.active, at.y, rest - 0.07, rest);
      track.raised = seen && latch(track.raised, nose - at.y, RAISED[0], RAISED[1]);
      track.up = seen && latch(track.up, at.y, HELPER_UP[0], HELPER_UP[1]);
      out[side] = { ...this.place(side, at), ...track, seen, bx: at.x, by: at.y };
    }
    const both = out.left.seen && out.right.seen;
    const apart = Math.hypot(out.left.bx - out.right.bx, out.left.by - out.right.by);
    const chest = (out.left.by + out.right.by) / 2;
    this.together =
      both &&
      chest > -0.35 &&
      chest < 0.85 &&
      Math.abs(out.left.by - out.right.by) < 0.3 &&
      latch(this.together, apart, TOGETHER[0], TOGETHER[1]);
    this.reading = {
      left: out.left,
      right: out.right,
      together: this.together,
      spread: out.left.active && out.right.active ? apart : null,
      timestampMs: body.timestampMs,
    };
    return this.reading;
  }

  /**
   * A wrist that is suddenly far away is the model's mistake, or the hand was not followed in
   * between. One such reading is left out; a second one there is the hand, and its line begins anew.
   * `sinceMs`: since the reading before; null while there is no new one.
   */
  private jumps(
    side: BodySide,
    p: { readonly x: number; readonly y: number },
    sinceMs: number | null,
  ): boolean {
    const track = this.tracks[side];
    if (!track.at) return false;
    if (sinceMs === null) return track.jumped !== null;
    const far = (a: { x: number; y: number }): number => Math.hypot(p.x - a.x, p.y - a.y);
    const way = far(track.at);
    if (sinceMs > Math.max(OLD_MS, 2.2 * this.gap) && way > AWAY) {
      this.tracks[side] = freshTrack();
      return false;
    }
    if (way < JUMP || (way / sinceMs) * 1000 < FASTEST) {
      track.jumped = null;
      return false;
    }
    if (track.jumped && far(track.jumped) < JUMP) {
      this.tracks[side] = freshTrack();
      return false;
    }
    track.jumped = { x: p.x, y: p.y };
    return true;
  }

  private place(side: BodySide, at: { x: number; y: number }): { u: number; v: number } {
    const { halfWidth, top, bottom, lean } = this.box;
    const k = this.sensitivity;
    const x = (at.x - (side === 'left' ? -lean : lean)) / halfWidth;
    const middle = (top + bottom) / 2;
    const y = (middle - at.y) / ((bottom - top) / 2);
    return { u: clamp(x * k, -1.04, 1.04), v: clamp(y * k, -1.04, 1.04) };
  }

  private lose(nowMs: number): void {
    for (const side of sides)
      if (nowMs - this.tracks[side].lastSeen > BRIDGE_MS) this.tracks[side] = freshTrack();
    this.together = false;
    this.reading = {
      ...noHands,
      timestampMs: this.reading.timestampMs,
    };
  }

  /**
   * The model sometimes takes the left hand for the right one for a few pictures. Both hands then
   * jump to each other's place in the same moment, which no person can do.
   */
  private keepIdentity(
    raw: Record<BodySide, { x: number; y: number; ok: boolean }>,
    nowMs: number,
  ): void {
    const { left, right } = this.tracks;
    if (!raw.left.ok || !raw.right.ok || !left.at || !right.at) return;
    if (nowMs - left.lastSeen > 300 || nowMs - right.lastSeen > 300) {
      this.swapped = false;
      return;
    }
    const far = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
      Math.hypot(a.x - b.x, a.y - b.y);
    if (far(left.at, right.at) < 0.45) return; // close together: nothing to tell them by
    const straight = far(raw.left, left.at) + far(raw.right, right.at);
    const crossed = far(raw.right, left.at) + far(raw.left, right.at);
    if (straight < 0.5 && crossed > straight) this.swapped = false;
    else if (crossed < 0.4 && straight > crossed * 2.5) {
      if (!this.swapped) this.swappedAt = nowMs;
      // The model never errs for so long: these are the hands, and both begin anew.
      this.swapped = nowMs - this.swappedAt < SWAP_MS;
      if (!this.swapped) {
        this.tracks.left = freshTrack();
        this.tracks.right = freshTrack();
      }
    }
  }
}

/**
 * Finds the player's comfortable reach: they move both hands around in front of them for a few
 * seconds, and the box is drawn a little inside of where they went.
 */
export class ReachFinder {
  private readonly xs: number[] = [];
  private readonly ys: number[] = [];
  private ms = 0;
  constructor(private readonly needMs = 4000) {}

  get progress(): number {
    return Math.min(1, this.ms / this.needMs);
  }
  add(hands: HandsReading, dtMs: number): void {
    let moved = false;
    for (const side of sides) {
      const h = hands[side];
      if (!h.seen || h.by > 0.95) continue;
      this.xs.push(side === 'left' ? -h.bx : h.bx);
      this.ys.push(h.by);
      moved = true;
    }
    if (moved) this.ms += dtMs;
  }
  /** Null until the hands went far enough around to tell. */
  box(): ReachBox | null {
    if (this.progress < 1 || this.xs.length < 20) return null;
    const cut = (list: number[], share: number): number =>
      [...list].sort((a, b) => a - b)[Math.floor(share * (list.length - 1))]!;
    const out = cut(this.xs, 0.94);
    const [top, bottom] = [cut(this.ys, 0.06), cut(this.ys, 0.94)];
    if (out < 0.35 || bottom - top < 0.35) return null;
    const lean = clamp(out * 0.18, 0.08, 0.2);
    return {
      lean,
      halfWidth: clamp((out - lean) * 0.92, 0.42, 1.3),
      top: clamp(top + 0.04, -0.95, -0.1),
      bottom: clamp(bottom - 0.04, 0.3, 0.8),
    };
  }
}
