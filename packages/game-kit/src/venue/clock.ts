/**
 * The time a group has. It runs only while they really play: the page calls `tick` for every drawn
 * frame and says whether that frame was play. At zero it is `closing`: no new round may begin, but
 * the running one goes on to its end. Only a round that has no end of its own is asked to stop, a
 * good while later and at a calm moment (`overdue`).
 *
 * It belongs to the group and not to a game, so it is kept outside the pages (`playClock.ts`) and
 * can be written down and taken up again. Exhibition mode uses it, and paid sessions can: a budget,
 * more time with `extend`, and any number of reasons to wait. Pure: time comes in as durations.
 */
export interface ClockState {
  readonly running: boolean;
  /** What the group was given, with every extension; null has no end. */
  readonly budgetMs: number | null;
  /** How long they have really played. */
  readonly playedMs: number;
  /** Played since the budget was used up. */
  readonly overMs: number;
  /** Goes up with every `start`, so that two groups are never taken for one. */
  readonly session: number;
}

export interface ClockOptions {
  /** A round without an end of its own may take this much longer than the budget. */
  readonly graceMs?: number;
}

/** Longer than the longest round that ends by itself: two minutes of Wall Volley and its dance. */
export const GRACE_MS = 180_000;
/** One frame never counts for more: a computer that slept must not use up the time. */
const MOST_STEP_MS = 1000;

export const stoppedClock: ClockState = Object.freeze({
  running: false,
  budgetMs: null,
  playedMs: 0,
  overMs: 0,
  session: 0,
});

export class PlayClock {
  private state: ClockState;
  private readonly graceMs: number;
  private readonly waiting = new Set<string>();

  constructor(options: ClockOptions = {}, from: ClockState = stoppedClock) {
    this.graceMs = options.graceMs ?? GRACE_MS;
    this.state = from;
  }

  /** A new group. `null`: no end. */
  start(budgetMs: number | null): void {
    this.waiting.clear();
    this.state = {
      running: true,
      budgetMs: budgetMs === null ? null : Math.max(0, budgetMs),
      playedMs: 0,
      overMs: 0,
      session: this.state.session + 1,
    };
  }

  /** Goes on with somebody whose time is written down elsewhere, such as a paid session. */
  adopt(budgetMs: number | null, playedMs: number): void {
    this.start(budgetMs);
    this.state = { ...this.state, playedMs: Math.max(0, playedMs) };
  }

  /**
   * The whole time they have now. More of it counts from now on: what was played over the old end
   * was a present, and is not taken from the new time.
   */
  setBudget(budgetMs: number | null): void {
    const before = this.state;
    if (!before.running || before.budgetMs === budgetMs) return;
    const more = before.budgetMs !== null && (budgetMs === null || budgetMs > before.budgetMs);
    const playedMs = more ? Math.min(before.playedMs, before.budgetMs!) : before.playedMs;
    const overMs = budgetMs === null || budgetMs > playedMs ? 0 : before.overMs;
    this.state = { ...before, budgetMs, playedMs, overMs };
  }

  /** The group has gone, or its time is over and it was told so. */
  stop(): void {
    this.waiting.clear();
    this.state = { ...stoppedClock, session: this.state.session };
  }

  /** One drawn frame. Only a frame of real play counts. */
  tick(dtMs: number, counting: boolean): void {
    if (!this.state.running || !counting || this.waiting.size) return;
    const dt = Math.min(Math.max(0, dtMs), MOST_STEP_MS);
    const { budgetMs, playedMs, overMs } = this.state;
    const now = playedMs + dt;
    this.state = {
      ...this.state,
      playedMs: now,
      overMs: budgetMs === null ? 0 : overMs + Math.max(0, now - Math.max(playedMs, budgetMs)),
    };
  }

  /** The clock stands still until every reason to wait is gone. */
  pause(reason: string): void {
    this.waiting.add(reason);
  }
  resume(reason: string): void {
    this.waiting.delete(reason);
  }
  get pausedBy(): readonly string[] {
    return [...this.waiting];
  }

  /** More time (or less, with a minus); a clock without an end stays so. */
  extend(ms: number): void {
    const { running, budgetMs, playedMs } = this.state;
    if (!running || budgetMs === null) return;
    // Time added after the end counts from now: the seconds played over it were a present.
    const from = ms > 0 ? Math.max(budgetMs, playedMs) : budgetMs;
    const next = Math.max(0, from + ms);
    this.state = {
      ...this.state,
      budgetMs: next,
      overMs: next > playedMs ? 0 : this.state.overMs,
    };
  }

  get running(): boolean {
    return this.state.running;
  }
  get session(): number {
    return this.state.session;
  }
  get playedMs(): number {
    return this.state.playedMs;
  }
  /** Played since the time was used up. */
  get overMs(): number {
    return this.state.overMs;
  }
  /** Null without an end, or while nobody has the clock. */
  get remainingMs(): number | null {
    const { running, budgetMs, playedMs } = this.state;
    return running && budgetMs !== null ? Math.max(0, budgetMs - playedMs) : null;
  }
  /** The time is used up: nothing new begins; what runs may end by itself. */
  get closing(): boolean {
    return this.remainingMs === 0;
  }
  /** A round without an end of its own has had its extra time too. */
  get overdue(): boolean {
    return this.closing && this.state.overMs >= this.graceMs;
  }
  toState(): ClockState {
    return this.state;
  }
}

/** A swing this fresh is still going on. */
const SWING_MS = 1500;

/** Nobody is in the middle of a movement, so a round without an end of its own may be ended now. */
export function calmMoment(body: {
  readonly timestampMs: number;
  readonly airborne: boolean;
  readonly ducking: boolean;
  readonly dodging: unknown;
  readonly batting?: { readonly swing: { readonly atMs: number } | null } | undefined;
}): boolean {
  const swing = body.batting?.swing;
  if (swing && body.timestampMs - swing.atMs < SWING_MS) return false;
  return !body.airborne && !body.ducking && body.dodging === null;
}
