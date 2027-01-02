/**
 * Which moments there are in a game, from what the kit sees of every game: the phase, the player,
 * the camera and the report. Moments wait a little for a quiet second, and go when they are no longer
 * true. Pure.
 */
import type { SessionPhase } from '@mp/motion-core';
import type { RoundEnd } from '../game/report';
import type { News } from '../progress/book';
import type { CompanionMoment } from './moments';

export interface Seen {
  readonly phase: SessionPhase;
  /** Somebody stands in the picture. */
  readonly here: boolean;
  /** The camera or the phone is gone. */
  readonly cameraLost: boolean;
  /** A hall's visitor is being thanked. */
  readonly goodbye: boolean;
}
export interface RoundRules {
  /** The game teaches or calms: nobody talks into a round of it. */
  readonly quietRounds: boolean;
  /** A new player's first time in this game. */
  readonly firstTime: boolean;
  readonly birthday: boolean;
}

/** So long a moment stays right while it waits for a quiet second, ms. */
const HOLDS: Partial<Record<CompanionMoment, number>> = {
  first: 12_000,
  done: 6_000,
  almost: 6_000,
  practised: 6_000,
  best: 9_000,
  reached: 9_000,
  challenge: 9_000,
  found: 4_000,
  cameraBack: 4_000,
  rest: 10_000,
  birthday: 8_000,
  goodbye: 8_000,
};
/** Nobody is missed at once: a turn or a bend hides a player, too. */
export const LOST_AFTER_MS = 3_500;
/** A round must have run for so long before a word of cheer. */
export const CHEER_AFTER_MS = 35_000;
/** Played time until Moti thinks of water. */
export const REST_EVERY_MS = 25 * 60_000;

export class RoundMoments {
  private was: Seen | null = null;
  private waiting: {
    readonly moment: CompanionMoment;
    readonly from: number;
    readonly until: number;
  } | null = null;
  private awaySince: number | null = null;
  private cameraSince: number | null = null;
  private saidLost = false;
  private saidCamera = false;
  private playedMs = 0;
  private roundMs = 0;
  private firstTold = false;
  private birthdayTold = false;
  private at: number | null = null;

  constructor(private readonly rules: RoundRules) {}

  /** The game's report and what it brought; the phase comes a moment later. */
  ended(how: RoundEnd, news: News | null, now: number): void {
    if (how === 'left') return;
    const moment: CompanionMoment =
      news?.kind === 'achievement' || news?.kind === 'mission'
        ? 'reached'
        : news?.kind === 'challenge'
          ? 'challenge'
          : news?.kind === 'best'
            ? 'best'
            : how === 'practice'
              ? 'practised'
              : how === 'failed'
                ? 'almost'
                : 'done';
    this.wait(moment, now);
  }

  /** The moment that is right now, if there is one, and since when. */
  see(
    seen: Seen,
    now: number,
  ): { readonly moment: CompanionMoment; readonly since: number } | null {
    const dt = this.at === null ? 0 : Math.min(1000, Math.max(0, now - this.at));
    this.at = now;
    const was = this.was;
    this.was = seen;
    const { phase } = seen;
    if (phase === 'playing') {
      this.playedMs += dt;
      this.roundMs += dt;
    }
    if (phase === 'countdown' && was && was.phase !== 'paused') {
      this.roundMs = 0;
      // What belonged to the last round is over.
      if (this.waiting && this.waiting.moment !== 'birthday') this.waiting = null;
    }
    if (seen.goodbye && !was?.goodbye) this.wait('goodbye', now);
    this.away(seen, now);
    if (this.rules.birthday && !this.birthdayTold && phase === 'ready' && seen.here) {
      this.birthdayTold = true;
      this.wait('birthday', now);
    }
    if (this.rules.firstTime && !this.firstTold && phase === 'ready' && seen.here) {
      this.firstTold = true;
      this.wait('first', now);
    }
    if (phase === 'finished' && was?.phase !== 'finished' && this.playedMs >= REST_EVERY_MS) {
      this.playedMs = 0;
      // Something that was reached is worth more than water.
      if (!this.waiting || ['done', 'almost', 'practised'].includes(this.waiting.moment))
        this.wait('rest', now);
    }

    this.cameraSince = seen.cameraLost ? (this.cameraSince ?? now) : null;
    if (this.cameraSince !== null) return { moment: 'camera', since: this.cameraSince };
    if (this.awaySince !== null && phase === 'paused')
      return now - this.awaySince >= LOST_AFTER_MS
        ? { moment: 'lost', since: this.awaySince }
        : null;
    if (this.waiting && now > this.waiting.until) this.waiting = null;
    if (this.waiting) return { moment: this.waiting.moment, since: this.waiting.from };
    if (phase === 'playing' && this.roundMs >= CHEER_AFTER_MS && !this.rules.quietRounds)
      return { moment: 'cheer', since: now };
    return null;
  }

  /** It was said (or dropped for good). */
  said(moment: CompanionMoment): void {
    if (this.waiting?.moment === moment) this.waiting = null;
    if (moment === 'lost') this.saidLost = true;
    if (moment === 'camera') this.saidCamera = true;
    if (moment === 'cheer') this.roundMs = 0;
  }

  private away(seen: Seen, now: number): void {
    const inRound = seen.phase === 'paused' || seen.phase === 'playing';
    if (!seen.here && inRound) this.awaySince ??= now;
    else this.awaySince = null;
    // Only who was missed is greeted.
    if (this.saidCamera && !seen.cameraLost) {
      this.saidCamera = false;
      this.wait('cameraBack', now);
    } else if (this.saidLost && seen.here) {
      this.saidLost = false;
      this.wait('found', now);
    }
    if (!inRound) this.saidLost = false;
  }
  private wait(moment: CompanionMoment, now: number): void {
    this.waiting = { moment, from: now, until: now + (HOLDS[moment] ?? 5_000) };
  }
}
