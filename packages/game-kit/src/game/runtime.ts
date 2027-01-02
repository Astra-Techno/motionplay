/** Runs one game: rounds, score and callbacks. No DOM, Vue or Babylon; time comes in as durations. */
import { GameSession, type BodyEvent, type BodyState, type SessionView } from '@mp/motion-core';
import type { RoundReport, RoundResult } from './report';
import type { GameDefinition, PanelRow, PlayerChange, RoundLevel } from './types';

const MAX_FRAME_MS = 100;
/** A start button pressed before the camera has the player counts this long. */
export const START_WAITS_MS = 15_000;

export const NO_BODY: BodyState = {
  timestampMs: 0,
  hint: 'no_body',
  readyProgress: 0,
  sideways: 0,
  lean: 0,
  rise: 0,
  drop: 0,
  arms: { left: null, right: null },
  legs: { left: null, right: null },
  dodging: null,
  airborne: false,
  ducking: false,
  raised: null,
  joints: null,
  placement: null,
};

/** Small seeded generator (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type FrameCallback = (dtMs: number, player: BodyState) => void;
type MoveCallback = (move: BodyEvent) => void;

export class GameRuntime {
  readonly random: () => number;
  private readonly session: GameSession;
  private body: BodyState = NO_BODY;
  private points = 0;
  private rows: readonly PanelRow[] = [];
  private marked = '';
  private hard: RoundLevel | null = null;
  private text = '';
  private textMs = 0;
  private readonly starts: (() => void)[] = [];
  private readonly ends: (() => void)[] = [];
  private readonly frames: FrameCallback[] = [];
  private readonly anyFrames: FrameCallback[] = [];
  private readonly moves: MoveCallback[] = [];
  private readonly anyMoves: MoveCallback[] = [];
  private readonly changes: ((change: PlayerChange) => void)[] = [];
  private playerId: string | null = null;
  private readonly reported = new Set<unknown>();

  constructor(
    definition: Pick<GameDefinition, 'roundSeconds'>,
    options: {
      seed?: number;
      onError?: (error: unknown) => void;
      instantKeyboard?: boolean;
      /** See `SessionConfig.autoResumeMs`. */
      autoResumeMs?: number;
      /** No 3-2-1 before play and after a pause. */
      calm?: boolean;
      /** Told once for every round that was played, see `report`. */
      onReport?: (report: Omit<RoundReport, 'game'>) => void;
    } = {},
  ) {
    this.random = seededRandom(options.seed ?? 1);
    this.onError = options.onError ?? ((e) => console.error('[game]', e));
    this.onReport = options.onReport ?? (() => undefined);
    const s = definition.roundSeconds;
    this.session = new GameSession({
      roundMs: s === undefined ? Infinity : s * 1000,
      ...(options.autoResumeMs === undefined ? {} : { autoResumeMs: options.autoResumeMs }),
      ...(options.calm ? { countdownMs: 0 } : {}),
      ...(options.instantKeyboard ? { holdMs: 1, countdownMs: 0, awayMs: 0 } : {}),
    });
  }
  private readonly onError: (error: unknown) => void;
  private readonly onReport: (report: Omit<RoundReport, 'game'>) => void;
  /** Time really played in this round, and whether the game has told what it came to. */
  private playedMs = 0;
  private told = true;

  get score(): number {
    return this.points;
  }
  get player(): BodyState {
    return this.body;
  }
  get panel(): readonly PanelRow[] {
    return this.rows;
  }
  /** Big words on the screen right now, or ''. */
  get message(): string {
    return this.text;
  }
  get highlight(): string {
    return this.marked;
  }
  /** What the game has said about this round. */
  get level(): RoundLevel | null {
    return this.hard;
  }
  getView(): SessionView {
    return this.session.getView();
  }

  onRoundStart = (cb: () => void): void => void this.starts.push(cb);
  onRoundEnd = (cb: () => void): void => void this.ends.push(cb);
  onFrame = (cb: FrameCallback): void => void this.frames.push(cb);
  onAnyFrame = (cb: FrameCallback): void => void this.anyFrames.push(cb);
  onMove = (cb: MoveCallback): void => void this.moves.push(cb);
  onAnyMove = (cb: MoveCallback): void => void this.anyMoves.push(cb);
  onPlayerChange = (cb: (change: PlayerChange) => void): void => void this.changes.push(cb);

  addScore = (points: number): void => {
    if (this.getView().phase === 'playing') this.points += points;
  };
  /** The round ends after the running callback; `onRoundEnd` follows in the same frame. */
  finish = (): void => this.session.finish();
  showMessage = (text: string, ms = 1000): void => {
    this.text = text;
    this.textMs = ms;
  };
  /** What the round came to. Only the first call of a round counts. */
  report = (result: RoundResult): void => {
    if (this.told) return;
    this.told = true;
    this.onReport({ ...result, seconds: result.seconds ?? this.playedMs / 1000 });
  };
  /** The round is taken away while it runs: nobody asks the game any more, so the kit tells it. */
  leave(): void {
    if (this.playedMs > 0)
      this.report({ mode: '', level: 'normal', ended: 'left', score: this.points, stats: {} });
    this.told = true;
  }
  setLevel = (level: RoundLevel | null): void => {
    this.hard = level;
  };
  setPanel = (rows: readonly PanelRow[], highlight = ''): void => {
    this.rows = rows;
    this.marked = highlight;
  };

  /** Every rendered frame. `protectTracking`: see `GameSession.update`. */
  tick(body: BodyState, dtMs: number, protectTracking = false): SessionView {
    this.body = body;
    const before = this.getView();
    const dt = Math.min(Math.max(0, dtMs), MAX_FRAME_MS);
    const now = this.session.update(body, dtMs, this.startWaitsMs > 0, protectTracking);
    // Pressed too early: the round starts once the player is seen and measured.
    this.startWaitsMs = now.phase === before.phase ? Math.max(0, this.startWaitsMs - dtMs) : 0;
    this.textMs -= dt;
    if (this.textMs <= 0 || now.phase !== 'playing') this.text = '';
    if (now.round !== before.round) {
      this.leave();
      this.points = 0;
      this.playedMs = 0;
      this.told = false;
      this.hard = null;
      this.run(this.starts);
    }
    if (now.phase === 'playing' && !protectTracking) {
      this.playedMs += Math.max(0, dtMs);
      this.run(this.frames, dt, body);
    }
    this.run(this.anyFrames, protectTracking ? 0 : dt, body);
    const after = this.getView();
    if (after.phase === 'finished' && !this.ended) this.run(this.ends);
    this.ended = after.phase === 'finished';
    return after;
  }
  private ended = false;
  private startWaitsMs = 0;
  requestStart(): void {
    if (this.getView().phase !== 'playing') this.startWaitsMs = START_WAITS_MS;
  }

  /** Who the camera follows now; the game hears of it when it is somebody else. */
  setPlayer(id: string | null | undefined): void {
    if (!id || id === this.playerId) return;
    const previous = this.playerId;
    this.playerId = id;
    this.run(this.changes, { id, previous });
  }

  /** Stops a running round until the player comes back to it. */
  pause(): void {
    this.session.pause();
    this.startWaitsMs = 0;
  }

  move(move: BodyEvent): void {
    if (this.getView().phase === 'playing') this.run(this.moves, move);
    this.run(this.anyMoves, move);
  }

  /** Back to the start screen; the next round starts fresh. */
  reset(): void {
    this.leave();
    this.playedMs = 0;
    this.session.reset();
    this.startWaitsMs = 0;
    this.points = 0;
    this.run(this.starts);
  }

  /** A mistake in one callback must not stop the game or flood the log. */
  private run<A extends unknown[]>(callbacks: readonly ((...a: A) => void)[], ...args: A): void {
    for (const cb of callbacks) {
      try {
        cb(...args);
      } catch (error) {
        if (this.reported.has(cb)) continue;
        this.reported.add(cb);
        this.onError(error);
      }
    }
  }
}
