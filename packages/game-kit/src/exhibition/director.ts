/**
 * Runs the hall by itself: shows one game after the other while nobody plays, gives a group its
 * time, and hands the game to the next visitor when they have gone. A running round is never cut.
 * The group's time is a clock of its own (`venue/clock.ts`) that outlives the page, so a new page
 * goes on with the same group. Pure: time comes in as frame durations.
 */
import type { SessionPhase } from '@mp/motion-core';
import type { PlayClock } from '../venue/clock';
import type { ExhibitionSettings } from './settings';

export interface DirectorInput {
  readonly phase: SessionPhase;
  /** Somebody is in the picture, measured or not. */
  readonly present: boolean;
  /** Somebody is about to start: being measured, or holding a hand up. */
  readonly starting: boolean;
  /** The camera is not there yet, or has failed: nobody can be seen, which says nothing. */
  readonly blind?: boolean;
  /** This round has no end of its own, and nobody is in the middle of a movement. */
  readonly mayEnd?: boolean;
}

/** What the page must do now. `end_round`: the time is long over and this round has no end. */
export type DirectorAction = 'none' | 'next_game' | 'fresh_start' | 'end_round';

export interface DirectorView {
  /**
   * 'attract': the game shows itself. 'session': a group has it. 'goodbye': their time is over and
   * the next group is asked in.
   */
  readonly mode: 'attract' | 'session' | 'goodbye';
  /** Whole seconds until the empty game goes back to the start; null while somebody is there. */
  readonly resetIn: number | null;
  /** The group's time is over: what runs may end, nothing new begins. */
  readonly closing: boolean;
  /** Groups that began on this page, for the tally. */
  readonly groups: number;
}

type Rules = Pick<ExhibitionSettings, 'demoSeconds' | 'sessionMinutes' | 'resetSeconds'>;
type Clock = Pick<PlayClock, 'running' | 'closing' | 'overdue' | 'start' | 'stop'>;

const GOODBYE_MS = 8000;
/** The last round's own result stands this long before the goodbye covers it. */
export const RESULT_MS = 6000;
/** The empty countdown shows only near its end. */
const SHOW_RESET_MS = 10_000;
/** People standing around keep a game on the screen this many times longer, never for ever. */
const WATCHED = 2;
/** A group that only stands there, and never starts again, makes room after this long. */
export const STANDING_MS = 90_000;

export class Director {
  private mode: DirectorView['mode'];
  private waited = 0;
  private empty = 0;
  private goodbye = 0;
  /** How long nobody has played: results, or a title nobody starts. */
  private between = 0;
  private groups = 0;

  constructor(
    private readonly rules: () => Rules,
    private readonly clock: Clock,
  ) {
    this.mode = clock.running ? 'session' : 'attract';
  }

  view(): DirectorView {
    const left = this.rules().resetSeconds * 1000 - this.empty;
    return {
      mode: this.mode,
      resetIn:
        this.mode === 'session' && this.empty > 1500 && left <= SHOW_RESET_MS
          ? Math.max(1, Math.ceil(left / 1000))
          : null,
      closing: this.mode === 'session' && this.clock.closing,
      groups: this.groups,
    };
  }

  /** Somebody really plays: from now on the game is theirs. Says so at once, however short it is. */
  begin(): void {
    if (this.mode !== 'attract') return;
    const { sessionMinutes } = this.rules();
    this.mode = 'session';
    this.groups++;
    this.waited = this.empty = this.between = 0;
    this.clock.start(sessionMinutes > 0 ? sessionMinutes * 60_000 : null);
  }

  /** The organiser starts over. */
  restart(): void {
    this.mode = 'attract';
    this.waited = this.empty = this.goodbye = this.between = 0;
    this.clock.stop();
  }

  update(input: DirectorInput, dtMs: number): DirectorAction {
    const dt = Math.min(Math.max(0, dtMs), 1000);
    const r = this.rules();
    const { phase } = input;

    if (this.mode === 'goodbye') {
      // A hand still up from the last round must not start the next one at once.
      this.goodbye -= dt;
      if (this.goodbye > 0) return 'none';
      this.restart();
      return 'fresh_start';
    }
    if (this.mode === 'attract') {
      // Somebody who steps away during the 3-2-1 was no group, and has used no time.
      if (phase === 'playing') {
        this.begin();
        return 'none';
      }
      if (phase === 'countdown') {
        this.waited = 0;
        return 'none';
      }
      this.waited += dt;
      if (!r.demoSeconds || input.starting) return 'none';
      const patience = r.demoSeconds * 1000 * (input.present ? WATCHED : 1);
      if (this.waited < patience) return 'none';
      this.waited = 0;
      return 'next_game';
    }

    const active = phase === 'countdown' || phase === 'playing';
    const idle = phase === 'finished' || phase === 'ready';
    // Someone moving fast is lost for a moment: only a round that already paused can be left.
    if (!input.blind) this.empty = input.present || active ? 0 : this.empty + dt;
    if (this.empty >= r.resetSeconds * 1000) {
      this.restart();
      return 'fresh_start';
    }
    this.between = idle && !input.blind ? this.between + dt : 0;
    if (this.clock.closing) {
      // The result first: it is what they played for.
      if (idle && (phase === 'ready' || this.between >= RESULT_MS)) this.sayGoodbye();
      else if (phase === 'playing' && this.clock.overdue && input.mayEnd) return 'end_round';
    } else if (r.sessionMinutes > 0 && this.between >= STANDING_MS) this.sayGoodbye();
    return 'none';
  }

  private sayGoodbye(): void {
    this.mode = 'goodbye';
    this.goodbye = GOODBYE_MS;
  }
}
