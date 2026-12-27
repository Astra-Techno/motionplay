/**
 * Runs the hall by itself: shows one game after the other while nobody plays, gives a group its
 * time, and hands the game to the next visitor when they have gone. A running round is never cut.
 * Pure: time comes in as frame durations.
 */
import type { SessionPhase } from '@mp/motion-core';
import type { ExhibitionSettings } from './settings';

export interface DirectorInput {
  readonly phase: SessionPhase;
  /** Somebody is in the picture, measured or not. */
  readonly present: boolean;
  /** Somebody is about to start: being measured, or holding a hand up. */
  readonly starting: boolean;
}

/** What the page must do now. */
export type DirectorAction = 'none' | 'next_game' | 'fresh_start';

export interface DirectorView {
  /**
   * 'attract': the game shows itself. 'session': a group has it. 'goodbye': their time is over and
   * the next group is asked in.
   */
  readonly mode: 'attract' | 'session' | 'goodbye';
  /** Whole seconds until the empty game goes back to the start; null while somebody is there. */
  readonly resetIn: number | null;
  /** Groups so far, for the tally. */
  readonly groups: number;
}

type Rules = Pick<ExhibitionSettings, 'demoSeconds' | 'sessionMinutes' | 'resetSeconds'>;

const GOODBYE_MS = 8000;
/** The empty countdown shows only near its end. */
const SHOW_RESET_MS = 10_000;
/** People standing around keep a game on the screen this many times longer, never for ever. */
const WATCHED = 2;

export class Director {
  private mode: DirectorView['mode'] = 'attract';
  private waited = 0;
  private played = 0;
  private empty = 0;
  private goodbye = 0;
  private groups = 0;

  constructor(private readonly rules: () => Rules) {}

  view(): DirectorView {
    const left = this.rules().resetSeconds * 1000 - this.empty;
    return {
      mode: this.mode,
      resetIn:
        this.mode === 'session' && this.empty > 1500 && left <= SHOW_RESET_MS
          ? Math.max(1, Math.ceil(left / 1000))
          : null,
      groups: this.groups,
    };
  }

  /** The organiser starts over. */
  restart(): void {
    this.mode = 'attract';
    this.waited = this.played = this.empty = this.goodbye = 0;
  }

  update(input: DirectorInput, dtMs: number): DirectorAction {
    const dt = Math.min(Math.max(0, dtMs), 1000);
    const r = this.rules();
    const { phase } = input;
    const active = phase === 'countdown' || phase === 'playing';

    if (this.mode === 'goodbye') {
      // A hand still up from the last round must not start the next one at once.
      this.goodbye -= dt;
      if (this.goodbye > 0) return 'none';
      this.restart();
      return 'fresh_start';
    }
    if (this.mode === 'attract') {
      if (active) {
        this.mode = 'session';
        this.groups++;
        this.waited = this.played = this.empty = 0;
        return 'none';
      }
      this.waited += dt;
      if (!r.demoSeconds || input.starting) return 'none';
      const patience = r.demoSeconds * 1000 * (input.present ? WATCHED : 1);
      if (this.waited < patience) return 'none';
      this.waited = 0;
      return 'next_game';
    }

    this.played += dt;
    // Someone moving fast is lost for a moment: only a round that already paused can be left.
    this.empty = input.present || active ? 0 : this.empty + dt;
    if (this.empty >= r.resetSeconds * 1000) {
      this.restart();
      return 'fresh_start';
    }
    const over = r.sessionMinutes > 0 && this.played >= r.sessionMinutes * 60_000;
    if (over && (phase === 'finished' || phase === 'ready')) {
      this.mode = 'goodbye';
      this.goodbye = GOODBYE_MS;
    }
    return 'none';
  }
}
