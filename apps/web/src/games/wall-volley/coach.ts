/**
 * A player's first balls: the round begins at once, and the game shows each move when a ball needs
 * it. The first balls come one kind at a time, slowly, near the player, and a miss costs no life.
 * A hint goes away once the player has done its move, and comes back after two misses in a row.
 * Pure.
 */
import { perfectShot, reach, type Effect, type Height, type Rally, type Shot } from './rally';

export type Move = Shot | 'step';
export const allMoves: readonly Move[] = ['bump', 'set', 'dig', 'step', 'smash'];

/** The balls a new player meets first. Smash needs none of its own: it is a tip for later. */
export const firstBalls: readonly {
  readonly move: Move;
  readonly height: Height;
  readonly step: boolean;
}[] = [
  { move: 'bump', height: 'mid', step: false },
  { move: 'set', height: 'high', step: false },
  { move: 'dig', height: 'low', step: false },
  { move: 'step', height: 'mid', step: true },
];
/** A first ball that got past comes once more, then the next kind has its turn. */
export const triesPerBall = 2;
/** So many free misses, and the round goes on as usual: nobody may be playing at all. */
export const freeMisses = 4;
/** A hint nobody follows is shown for this many balls. */
const mostHints = 4;
/** The smash is an extra: a tip or two. */
const mostTips = 2;
/** So many misses in a row of one kind bring its hint back. */
const missesForHint = 2;

export class Coach {
  private readonly waiting: (typeof firstBalls)[number][];
  private readonly done: Set<Move>;
  private readonly shown = new Map<Move, number>();
  private readonly missed: Record<Height, number> = { high: 0, mid: 0, low: 0 };
  private tries = 0;
  private free = 0;
  private far = false;
  private now: Move | null = null;

  constructor(
    private readonly rally: Rally,
    known: Iterable<Move>,
    /** This move does not work for the player: make it easier. */
    private readonly struggling: (shot: Shot) => void = () => {},
  ) {
    this.done = new Set(known);
    this.waiting = firstBalls.filter((b) => !this.done.has(b.move));
    rally.teach(this.waiting[0] ?? null);
    this.now = this.pick();
  }

  /** What the player has done by now. */
  get known(): readonly Move[] {
    return allMoves.filter((m) => this.done.has(m));
  }

  /** The move to show for the ball that waits or comes; null when the usual line is enough. */
  get hint(): Move | null {
    const { phase } = this.rally;
    return phase === 'serve' || phase === 'incoming' ? this.now : null;
  }

  /** What happened to the ball (`Rally`'s effects), before anybody speaks about it. */
  signal(effect: Effect): void {
    const r = this.rally;
    switch (effect) {
      case 'throw':
        this.far = Math.abs(r.arrival.x - r.x) > reach(r.level);
        this.now = this.pick();
        if (this.now) this.shown.set(this.now, (this.shown.get(this.now) ?? 0) + 1);
        return;
      case 'serve':
        this.now = this.pick();
        return;
      case 'hit':
      case 'perfect':
      case 'smash':
        if (r.lastShot) this.done.add(r.lastShot);
        if (this.far) this.done.add('step');
        this.missed[r.height] = 0;
        if (r.gentle) this.next();
        return;
      case 'miss':
        if (++this.missed[r.height] >= missesForHint) this.struggling(perfectShot[r.height]);
        if (!r.gentle) return;
        if (++this.free >= freeMisses) this.waiting.length = 0;
        if (++this.tries >= triesPerBall || !this.waiting.length) this.next();
        return;
    }
  }

  private next(): void {
    this.tries = 0;
    this.waiting.shift();
    this.rally.teach(this.waiting[0] ?? null);
  }

  private pick(): Move | null {
    const r = this.rally;
    if (r.gentle && this.waiting[0]) return this.waiting[0].move;
    const move = perfectShot[r.height];
    if (this.missed[r.height] >= missesForHint) return move;
    const fresh = (m: Move, most: number) => !this.done.has(m) && (this.shown.get(m) ?? 0) < most;
    if (fresh(move, mostHints)) return move;
    return r.height === 'mid' && fresh('smash', mostTips) ? 'smash' : null;
  }
}
