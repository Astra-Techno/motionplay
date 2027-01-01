/**
 * Hands-free flow of one game round, for players standing away from the screen:
 * ready -> (raise a hand) -> countdown -> playing -> finished -> (raise a hand) -> countdown ...
 * Walking out of view pauses; coming back and raising a hand continues. Pure; time comes in as
 * frame durations, so a frozen tab never uses up the round.
 */
import type { BodyState } from './types';

export interface SessionConfig {
  /** A hand must stay up this long, so a wave or an upward punch never starts anything. */
  readonly holdMs: number;
  /** Shorter gaps in seeing the raised hand are ignored. */
  readonly holdGapMs: number;
  readonly countdownMs: number;
  /** Length of a round; `Infinity` when the game itself decides the end with `finish()`. */
  readonly roundMs: number;
  /** Out of view this long pauses the game. */
  readonly awayMs: number;
  /** In view but being measured again: moves are not detected, so this also pauses, later. */
  readonly measuringMs: number;
  /**
   * A paused round goes on by itself (after the countdown) once the player has been back in view
   * this long. `Infinity` (the default) waits for a raised hand.
   */
  readonly autoResumeMs: number;
  /** Longest step one update may count. */
  readonly maxStepMs: number;
}

export const defaultSessionConfig: SessionConfig = Object.freeze({
  holdMs: 1000,
  holdGapMs: 200,
  countdownMs: 3000,
  roundMs: 60_000,
  awayMs: 600,
  measuringMs: 2500,
  autoResumeMs: Infinity,
  maxStepMs: 250,
});

export type SessionPhase = 'ready' | 'countdown' | 'playing' | 'paused' | 'finished';
// A slow phone can take another third of a second to confirm the returning player.
const occlusionGraceMs = 1100;

export interface SessionView {
  readonly phase: SessionPhase;
  /** 0..1 of the raised-hand hold. */
  readonly hold: number;
  /** 3, 2, 1 during the countdown, otherwise 0. */
  readonly count: number;
  readonly remainingMs: number;
  /** Increases when a new round begins (not when a paused one continues). */
  readonly round: number;
}

/** Also while the standing pose is still measured: the round then begins right after it. */
const handUp = (b: Pick<BodyState, 'hint' | 'raised' | 'raising'>): boolean =>
  b.hint === 'ok' ? b.raised !== null : b.hint === 'stand_still' && !!b.raising;

export class GameSession {
  private readonly cfg: SessionConfig;
  private phase: SessionPhase = 'ready';
  private held = 0;
  private gap = 0;
  /** The hand must come down before it can trigger again. */
  private armed = true;
  private countdown = 0;
  private resuming = false;
  private away = 0;
  /** How long a paused player has been back in view. */
  private back = 0;
  private remaining: number;
  private round = 0;

  constructor(config: Partial<SessionConfig> = {}) {
    this.cfg = { ...defaultSessionConfig, ...config };
    this.remaining = this.cfg.roundMs;
  }

  getView(): SessionView {
    return {
      phase: this.phase,
      hold: Math.min(1, this.held / this.cfg.holdMs),
      count: this.phase === 'countdown' ? Math.max(1, Math.ceil(this.countdown / 1000)) : 0,
      remainingMs: this.remaining,
      round: this.round,
    };
  }

  /**
   * Call every rendered frame. `protectTracking`: it is not sure right now that this is the player,
   * or they are being measured again. Then nothing counts on, and after a moment the round pauses.
   */
  update(
    body: Pick<BodyState, 'hint' | 'raised' | 'raising'>,
    dtMs: number,
    startRequested = false,
    protectTracking = false,
  ): SessionView {
    const c = this.cfg;
    const dt = Math.min(Math.max(0, dtMs), c.maxStepMs);
    this.away = body.hint === 'ok' && !protectTracking ? 0 : this.away + dt;
    const awayLimit =
      body.hint === 'stand_still' ? c.measuringMs : protectTracking ? occlusionGraceMs : c.awayMs;
    const gone = this.away > awayLimit;
    switch (this.phase) {
      case 'countdown':
        this.countdown -= dt;
        if (gone) this.enter(this.resuming ? 'paused' : 'ready');
        else if (this.countdown <= 0) this.enter('playing');
        break;
      case 'playing':
        if (gone) {
          this.enter('paused');
          break;
        }
        if (protectTracking) break;
        this.remaining = Math.max(0, this.remaining - dt);
        if (this.remaining === 0) this.enter('finished');
        break;
      default:
        this.back = this.phase === 'paused' && body.hint === 'ok' ? this.back + dt : 0;
        if (
          this.back >= c.autoResumeMs ||
          (startRequested && body.hint === 'ok') ||
          (this.handHeld(handUp(body), dt) && body.hint === 'ok')
        )
          this.begin();
    }
    return this.getView();
  }

  /** The game decided the round is over; also ends a paused round nobody came back to. */
  finish(): void {
    if (this.phase === 'playing' || this.phase === 'paused') this.enter('finished');
  }

  /** The organiser stops the game: a running round waits, a countdown to a new one is called off. */
  pause(): void {
    if (this.phase === 'playing') this.enter('paused');
    else if (this.phase === 'countdown') this.enter(this.resuming ? 'paused' : 'ready');
  }

  /** Back to the start screen. */
  reset(): void {
    this.remaining = this.cfg.roundMs;
    this.enter('ready');
  }

  private begin(): void {
    this.resuming = this.phase === 'paused';
    if (!this.resuming) {
      this.round++;
      this.remaining = this.cfg.roundMs;
    }
    this.countdown = this.cfg.countdownMs;
    this.enter(this.countdown > 0 ? 'countdown' : 'playing');
  }

  private enter(phase: SessionPhase): void {
    this.phase = phase;
    this.held = 0;
    this.gap = 0;
    this.back = 0;
    this.armed = false;
  }

  private handHeld(up: boolean, dt: number): boolean {
    if (!up) {
      this.gap += dt;
      if (this.gap > this.cfg.holdGapMs) {
        this.held = 0;
        this.armed = true;
      }
      return false;
    }
    this.gap = 0;
    if (!this.armed) return false;
    this.held += dt;
    return this.held >= this.cfg.holdMs;
  }
}
