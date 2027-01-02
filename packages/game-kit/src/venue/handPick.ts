/**
 * Choosing a card without a remote: the bright card walks on by itself, and a raised hand stops it
 * and takes it. Arrows or a finger move it too; then it waits for them. Pure.
 */
export const WALK_MS = 3500;
/** Somebody is at the remote: the card stays where they put it. */
export const REMOTE_MS = 12_000;
export const HOLD_MS = 1100;
/** A reading that misses the hand for a moment is not a hand that came down. */
const GAP_MS = 350;

export interface PickInput {
  readonly cards: number;
  /** A hand is up; null while nobody can be seen. */
  readonly hand: boolean | null;
}

export class HandPick {
  private at = 0;
  private walked = 0;
  private held = 0;
  private gap = 0;
  /** The hand that chose the last thing must come down first. */
  private armed = false;
  private rest = 0;

  get index(): number {
    return this.at;
  }
  /** 0..1 of the raised hand. */
  get hold(): number {
    return Math.min(1, this.held / HOLD_MS);
  }

  restart(index = 0): void {
    this.at = index;
    this.walked = this.held = this.gap = this.rest = 0;
    this.armed = false;
  }
  /** The remote, a finger or the mouse stands on this card. */
  move(index: number): void {
    this.at = Math.max(0, index);
    this.walked = this.held = 0;
    this.rest = REMOTE_MS;
  }

  /** The card that was taken just now, or null. */
  update({ cards, hand }: PickInput, dtMs: number): number | null {
    const dt = Math.min(Math.max(0, dtMs), 500);
    if (!cards) return null;
    this.at = Math.min(this.at, cards - 1);
    if (hand) {
      this.gap = 0;
      if (!this.armed) return null;
      this.held += dt;
      if (this.held < HOLD_MS) return null;
      this.restart(this.at);
      return this.at;
    }
    this.gap += dt;
    if (this.gap <= GAP_MS) return null;
    this.held = 0;
    if (hand === false) this.armed = true;
    if (this.rest > 0) {
      this.rest -= dt;
      return null;
    }
    this.walked += dt;
    if (this.walked >= WALK_MS) {
      this.walked = 0;
      this.at = (this.at + 1) % cards;
    }
    return null;
  }
}
