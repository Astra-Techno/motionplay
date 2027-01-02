/**
 * What the cursor means: it rests on a button until the ring is full, and that button is pressed,
 * once. Everything here makes sure that nobody presses by mistake. Pure; time comes as frames.
 */
import { buttonAt, Dwell, type Box } from './dwell';
import type { PointerView } from './pointer';

/** `confirm`: it ends or deletes something, so it has to be held twice. */
export type TargetKind = 'press' | 'confirm';
export interface Target<K> {
  readonly key: K;
  /** In the cursor's own 1280x720. */
  readonly box: Box;
  readonly kind: TargetKind;
}

export const TIMES = {
  press: 1000,
  confirm: 1500,
  /** For somebody who wants more time. */
  longer: 1.45,
  /** A screen that has just come selects nothing for so long. */
  arm: 900,
  /** After a press. */
  rest: 700,
  /** How long "hold again" is meant. */
  asked: 7000,
} as const;
/** The smallest place a hand has to hit, whatever the button's own size. */
export const LEAST_TARGET = 96;
/**
 * The hand must have gone so far since the screen came, or have been lifted after that: one that
 * only happens to be there is no choice.
 */
const MOVED = 50;

export interface Choice<K> {
  /** Press this one, now. */
  readonly chosen: K | null;
  /** The ring has just begun on another button. */
  readonly began: K | null;
  /** The first hold of two is done, just now. */
  readonly asks: K | null;
}

/** The magnet: small buttons reach out, up to the least size and always a little. */
export function withMagnet(b: Box): Box {
  const small = Math.min(b.right - b.left, b.bottom - b.top);
  return { ...b, reach: Math.max(14, (LEAST_TARGET - small) / 2) };
}

export class Chooser<K> {
  private readonly dwell = new Dwell<K>();
  private asked: { readonly key: K; left: number } | null = null;
  private since = -1;
  private anchor: { x: number; y: number } | null = null;
  private arming = 0;
  private moved = true;
  /** No frame has come since the screen did: a hand that is up now was up before. */
  private fresh = false;
  private lit: K | null = null;

  /** The button under the hand. */
  get target(): K | null {
    return this.lit;
  }
  get progress(): number {
    return this.lit === null ? 0 : this.dwell.progress;
  }
  /** The button that waits for its second hold. */
  get waiting(): K | null {
    return this.asked?.key ?? null;
  }
  /** The waiting button is under the hand, which must leave it first. */
  get mustLeave(): boolean {
    return this.asked !== null && this.asked.key === this.lit && this.dwell.used;
  }

  /** Another screen: nothing for a moment, and then only for a hand that moves. */
  arm(ms: number = TIMES.arm): void {
    this.cancel();
    this.settle(ms);
  }
  private settle(ms: number): void {
    this.arming = Math.max(this.arming, ms);
    this.moved = false;
    this.anchor = null;
    this.fresh = true;
  }
  cancel(): void {
    this.dwell.cancel();
    this.asked = null;
    this.lit = null;
  }

  update(p: PointerView, targets: readonly Target<K>[], dtMs: number, slow = false): Choice<K> {
    const nothing = { chosen: null, began: null, asks: null };
    if (this.asked && (this.asked.left -= dtMs) <= 0) this.asked = null;
    this.arming = Math.max(0, this.arming - dtMs);
    if (!p.active || p.since !== this.since) {
      // Another hand, another player, or the hand went down: what was begun is forgotten.
      const gone = p.active && p.since !== this.since;
      this.dwell.cancel();
      this.lit = null;
      if (gone) {
        this.since = p.since;
        if (this.anchor === null && !this.fresh) this.moved = true;
      }
      if (!p.active) {
        this.fresh = false;
        return nothing;
      }
    }
    this.fresh = false;
    this.anchor ??= { x: p.x, y: p.y };
    this.moved ||= Math.hypot(p.x - this.anchor.x, p.y - this.anchor.y) > MOVED;
    if (this.arming > 0 || !this.moved) return nothing;
    const held = targets.findIndex((t) => t.key === this.dwell.target);
    const at = buttonAt(
      p.x,
      p.y,
      targets.map((t) => t.box),
      held,
      0,
    );
    const over = targets[at] ?? null;
    const need = (over ? TIMES[over.kind] : TIMES.press) * (slow ? TIMES.longer : 1);
    const was = this.progress;
    const done = this.dwell.update(over?.key ?? null, p.idle ? 0 : dtMs, need);
    this.lit = over && this.dwell.target === over.key ? over.key : null;
    const began = was === 0 && this.progress > 0 ? this.lit : null;
    if (done === null || !over) return { ...nothing, began };
    if (over.kind === 'confirm' && this.asked?.key !== done) {
      this.asked = { key: done, left: TIMES.asked };
      return { ...nothing, asks: done };
    }
    // What comes now may lie right under the hand: it has to move before it chooses again.
    this.asked = null;
    this.settle(TIMES.rest);
    return { ...nothing, chosen: done };
  }
}
