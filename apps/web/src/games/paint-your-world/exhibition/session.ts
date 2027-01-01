/**
 * Runs an event by itself: waits for somebody who lifts a hand, gives them their time, shows their
 * picture, and clears everything for the next visitor. The screens stay in charge of what is
 * shown; this only watches them and says what must happen. Pure: time comes in as frames.
 */
export interface ShowRules {
  /** Minutes of a session, 0 without an end. */
  readonly minutes: number;
  /** Seconds a picture stays after its painter has left. */
  readonly stay: number;
}
export interface ShowInput {
  readonly screen: 'start' | 'choose' | 'paint' | 'reveal' | 'other';
  /** Somebody is there. */
  readonly present: boolean;
  /** A hand is up. */
  readonly lifted: boolean;
  /** The organiser holds everything. */
  readonly held: boolean;
  /** A picture or a film is being made: it is finished first. */
  readonly busy: boolean;
  readonly empty: boolean;
}
/** begin: somebody wants to paint; finish: show the picture; reset: make room for the next one. */
export type ShowAction = 'none' | 'begin' | 'finish' | 'reset';
export type ShowState = 'attract' | 'paint' | 'away' | 'reveal';
export interface ShowView {
  readonly state: ShowState;
  /** Whole seconds of the session that are left; null without an end or a session. */
  readonly left: number | null;
  /** The same as a share, 1 to 0. */
  readonly share: number;
  /** The last seconds, said kindly. */
  readonly notice: boolean;
  /** Whole seconds until a left picture goes; null while somebody is there. */
  readonly keep: number | null;
  /** Which of the short lines for beginners is due; null for none. */
  readonly lesson: number | null;
  readonly over: boolean;
}

export const NOTICE_MS = 15_000;
/** A hand must be up this long to begin. */
const LIFT_MS = 600;
/** After a session, hands that are still up do not begin the next one at once. */
const REST_MS = 5000;
/** Somebody is lost for a moment all the time. */
const LOST_MS = 1500;
/** Without a single stroke there is nothing to keep. */
const EMPTY_STAY_MS = 6000;
/** The picture is shown this long to somebody who stays. */
export const REVEAL_MS = 40_000;
/** Whoever does not choose gets a canvas; an empty choice goes back to the start. */
const CHOOSE_MS = 20_000;
const LEAVE_MS = 8000;
const LONGEST_BUSY_MS = 180_000;
export const LESSON_MS = 5000;
export const LESSONS = 3;

export class Show {
  private state: ShowState = 'attract';
  private rest = 0;
  private lifted = 0;
  private waited = 0;
  private played = 0;
  private gone = 0;
  private revealed = 0;
  private busy = 0;

  constructor(private readonly rules: () => ShowRules) {}

  /** Milliseconds painted in this session. */
  get time(): number {
    return this.played;
  }
  get over(): boolean {
    const { minutes } = this.rules();
    return minutes > 0 && this.played >= minutes * 60_000;
  }
  view(): ShowView {
    const { minutes, stay } = this.rules();
    const session = this.state !== 'attract';
    const all = minutes * 60_000;
    const leftMs = session && all ? Math.max(0, all - this.played) : null;
    const away = this.gone > LOST_MS && session;
    const lesson = Math.floor(this.played / LESSON_MS);
    return {
      state: this.state,
      left: leftMs === null ? null : Math.ceil(leftMs / 1000),
      share: leftMs === null ? 1 : leftMs / all,
      notice: this.state === 'paint' && leftMs !== null && leftMs > 0 && leftMs <= NOTICE_MS,
      keep: away ? Math.max(0, Math.ceil((stay * 1000 + LOST_MS - this.gone) / 1000)) : null,
      lesson: this.state === 'paint' && lesson < LESSONS ? lesson : null,
      over: this.over,
    };
  }

  /** Back to the start, whoever says so. */
  restart(): void {
    this.state = 'attract';
    this.rest = REST_MS;
    this.lifted = this.waited = this.played = this.gone = this.revealed = this.busy = 0;
  }

  update(input: ShowInput, dtMs: number): ShowAction {
    const dt = Math.min(Math.max(0, dtMs), 1000);
    if (input.held) return 'none';
    if (this.state === 'attract') return this.attract(input, dt);
    if (input.screen === 'start' || input.screen === 'choose') {
      this.restart(); // left through a button
      return 'none';
    }
    this.gone = input.present ? 0 : this.gone + dt;
    this.busy = input.busy ? this.busy + dt : 0;
    const working = input.busy && this.busy < LONGEST_BUSY_MS;
    const { minutes, stay } = this.rules();
    const keep = input.empty && !working ? Math.min(EMPTY_STAY_MS, stay * 1000) : stay * 1000;

    if (input.screen === 'reveal') {
      if (this.state !== 'reveal') this.revealed = 0;
      this.state = 'reveal';
      if (working) return 'none';
      this.revealed += dt;
      const enough = minutes > 0 && this.revealed >= REVEAL_MS;
      return (enough && input.present) || this.gone >= keep + LOST_MS ? 'reset' : 'none';
    }
    const away = this.gone > LOST_MS;
    this.state = away ? 'away' : 'paint';
    if (away) return this.gone >= keep + LOST_MS && !working ? 'reset' : 'none';
    if (input.screen === 'paint') this.played += dt;
    if (!this.over || working) return 'none';
    return input.empty ? 'reset' : 'finish';
  }

  private attract(input: ShowInput, dt: number): ShowAction {
    if (input.screen === 'paint') {
      this.restart();
      this.state = 'paint';
      return 'none';
    }
    this.rest = Math.max(0, this.rest - dt);
    // Hands that came down, or somebody new, need no rest.
    if (!input.lifted) this.rest = Math.min(this.rest, 400);
    if (input.screen === 'choose') {
      this.waited = input.present ? Math.max(0, this.waited) + dt : Math.min(0, this.waited) - dt;
      if (this.waited > -LEAVE_MS && this.waited < CHOOSE_MS) return 'none';
      const action = this.waited > 0 ? 'begin' : 'reset';
      this.waited = 0;
      return action;
    }
    this.waited = 0;
    if (input.screen !== 'start') return 'none';
    this.lifted = input.lifted && this.rest === 0 ? this.lifted + dt : 0;
    if (this.lifted < LIFT_MS) return 'none';
    this.lifted = 0;
    this.rest = 1500;
    return 'begin';
  }
}
