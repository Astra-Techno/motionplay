/**
 * One paid session, seen from the players' side: welcome, choice of a game, play, thank you. Its
 * time runs only while they really play; why it stands still is told to the desk. A running round is
 * never cut in the middle of a movement. It outlives the pages, so changing the game, a reload or a
 * power cut goes on with the same session. Pure: time comes in as durations, and the desk, the clock
 * and the storage are passed in.
 */
import type { SessionPhase } from '@mp/motion-core';
import type { StudioClock } from './playClock';
import type { DeskEventBody, StudioSession, WaitReason } from './types';

export type StudioStage = 'idle' | 'welcome' | 'choose' | 'play' | 'done';

/** What the desk says now. */
export interface DeskNow {
  readonly session: StudioSession | null;
  /** The operator stopped it, or called an emergency: nothing runs until somebody there goes on. */
  readonly stopped: boolean;
}

export interface StudioInput {
  readonly phase: SessionPhase;
  /** The player is in view and surely the player. */
  readonly seen: boolean;
  /** The camera is starting, has failed or sends nothing. */
  readonly noCamera: boolean;
  readonly menuOpen: boolean;
  /** This round has no end of its own, and nobody is in the middle of a movement. */
  readonly mayEnd: boolean;
}

/** What the page must do now. */
export type StudioAction = 'none' | 'end_round' | 'goodbye' | 'next_visitor';
/** What a change at the desk means for the page. */
export type StudioChange = 'none' | 'begins' | 'goes_on' | 'more_time' | 'over';

export interface StudioTimes {
  readonly welcomeMs: number;
  /** A result stands this long before the last one turns into the thank-you. */
  readonly resultMs: number;
  /** A result nobody answers with a raised hand opens the choice of games. */
  readonly chooseMs: number;
  readonly doneMs: number;
  /** A round without an end of its own may take this much longer than the time. */
  readonly graceMs: number;
  /** A round that waits for its player after the time is up. */
  readonly lostMs: number;
}
export const studioTimes: StudioTimes = Object.freeze({
  welcomeMs: 9000,
  resultMs: 7000,
  chooseMs: 14_000,
  doneMs: 40_000,
  graceMs: 90_000,
  lostMs: 20_000,
});

/** A reason that is over sooner never reaches the desk: a step out of the picture is nothing. */
const TELL_AFTER_MS = 1500;
/** Lost for this long is an interruption worth counting. */
const INTERRUPTION_MS = 3000;
const PROGRESS_EVERY_MS = 10_000;

const idle = (p: SessionPhase): boolean => p === 'ready' || p === 'finished';

export class StudioPlay {
  private session: StudioSession | null = null;
  private now: StudioStage = 'idle';
  private stopped = false;
  private waited = 0;
  /** Why the time stands still, as the desk knows it, and as it is this moment. */
  private told: WaitReason | null = null;
  private reason: WaitReason | null = null;
  private reasonMs = 0;
  private lostFor = 0;
  private lostWhy: 'player_lost' | 'camera' | null = null;
  private notedMs = 0;
  private started = false;
  private endedByDesk = false;
  /** Ended here. The desk writes that down a moment later; until then it still names the session. */
  private gone: { readonly id: string; readonly budgetMs: number | null } | null = null;

  constructor(
    private readonly clock: StudioClock,
    private readonly tell: (event: DeskEventBody) => void,
    private readonly times: StudioTimes = studioTimes,
  ) {}

  get stage(): StudioStage {
    return this.now;
  }
  /** The session on the screens; on the last screen still the one that is over. */
  get current(): StudioSession | null {
    return this.session;
  }
  /** Its time was up: the desk can still give it more, until the next one begins. */
  get canGoOn(): boolean {
    return this.session !== null && !this.endedByDesk;
  }
  get closing(): boolean {
    return this.clock.clock.closing;
  }
  get remainingMs(): number | null {
    return this.clock.clock.remainingMs;
  }
  get playedMs(): number {
    return this.clock.clock.playedMs;
  }
  get waiting(): WaitReason | null {
    return this.stopped ? 'operator' : this.reason;
  }
  /** Nobody can begin a round now. */
  get closed(): boolean {
    return this.now !== 'play' || this.stopped || this.closing;
  }

  /** The desk changed something, or this page is new. */
  sync(desk: DeskNow): StudioChange {
    const { gone } = this;
    const named = desk.session?.state === 'ended' ? null : desk.session;
    const old = named && gone?.id === named.id && gone.budgetMs === named.budgetMs;
    const next = old ? null : named;
    if (this.stopped && !desk.stopped) this.reason = this.told = null; // the desk wrote "goes on"
    this.stopped = desk.stopped;
    const was = this.session;
    if (!next) {
      if (!was || this.endedByDesk) return 'none';
      // Ended at the desk. Somebody who played is thanked; nobody is kept for the others.
      const why = desk.session?.id === was.id ? desk.session.endReason : null;
      const thanks = this.playedMs > 0 && why !== 'emergency' && why !== 'moved' && why !== 'left';
      const thanked = this.now === 'done';
      this.endedByDesk = true;
      this.clock.save();
      this.progress();
      this.clock.clock.stop();
      if (thanks && !thanked) this.go('done');
      else this.clear();
      return 'over';
    }
    if (was?.id === next.id && !this.endedByDesk) {
      this.session = next;
      const more = this.closing && (next.budgetMs === null || next.budgetMs > (was.budgetMs ?? 0));
      this.clock.setBudget(next.budgetMs);
      if (!more) return 'none';
      if (this.now === 'done') this.go('play');
      return 'more_time';
    }
    // Somebody new, somebody taken up again, or a session the operator gave more time after its end.
    const again = was?.id === next.id;
    const away = this.clock.take(next);
    this.session = next;
    this.endedByDesk = false;
    this.notedMs = this.playedMs;
    this.started = this.playedMs > 0;
    this.reason = this.told = this.lostWhy = null;
    this.reasonMs = this.lostFor = 0;
    if (again) {
      this.go('play');
      return 'more_time';
    }
    if (!this.playedMs) {
      this.go('welcome');
      return 'begins';
    }
    this.go('play');
    // What the last moments before the cut brought: the desk hears of it at once.
    this.notedMs = next.playedMs;
    this.progress();
    if (away !== null && away > INTERRUPTION_MS)
      this.tell({
        kind: 'interruption',
        sessionId: next.id,
        what: 'app_restarted',
        ms: Math.round(away),
      });
    return 'goes_on';
  }

  /** They have read the welcome. */
  welcomed(choice: boolean): void {
    if (this.now === 'welcome') this.go(choice ? 'choose' : 'play');
  }
  /** "Another game", from the results, the menu or the desk. */
  choose(): void {
    if (this.now === 'play' && !this.closing) this.go('choose');
  }
  /** A game was chosen, here or at the desk. */
  chosen(): void {
    if (this.now === 'choose' || this.now === 'welcome') this.go('play');
  }

  /** One drawn frame that was not held: `playing` when the player really played in it. */
  played(dtMs: number, playing: boolean): void {
    if (!this.session || this.now !== 'play' || this.stopped || !playing) return;
    if (!this.started) {
      this.started = true;
      if (this.session.startedAt === null)
        this.tell({ kind: 'session_started', sessionId: this.session.id });
    }
    this.clock.tick(dtMs, true);
    if (this.playedMs - this.notedMs >= PROGRESS_EVERY_MS) this.progress();
  }

  /** A few times a second. `choice`: there is more than one game to choose from. */
  update(input: StudioInput, dtMs: number, choice = true): StudioAction {
    const dt = Math.min(Math.max(0, dtMs), 1000);
    const { session, times } = this;
    if (!session || this.now === 'idle') return 'none';
    if (this.now === 'done') {
      this.waited += dt;
      if (this.waited < times.doneMs) return 'none';
      this.finish('time_up');
      return 'next_visitor';
    }
    this.noteWaiting(input, dt);
    if (this.stopped) return 'none';
    if (this.now === 'welcome') {
      this.waited += dt;
      if (this.waited >= times.welcomeMs) this.welcomed(choice);
      return 'none';
    }
    if (this.now === 'choose') return 'none';

    const { phase } = input;
    const still = idle(phase) || phase === 'paused';
    this.waited = still && !input.noCamera && !input.menuOpen ? this.waited + dt : 0;
    if (!this.closing) {
      if (choice && phase === 'finished' && this.waited >= times.chooseMs) this.go('choose');
      return 'none';
    }
    // The result first: it is what they played for.
    if (phase === 'ready' || (phase === 'finished' && this.waited >= times.resultMs)) {
      this.progress();
      this.go('done');
      return 'goodbye';
    }
    if (phase === 'paused' && this.waited >= times.lostMs) return 'end_round';
    if (phase === 'playing' && input.mayEnd && this.clock.clock.overMs >= times.graceMs)
      return 'end_round';
    return 'none';
  }

  /** The session's last screen is closed: the next one may begin. */
  finish(why: 'time_up' | 'left'): void {
    const { session } = this;
    if (!session) return;
    const told = this.endedByDesk;
    const playedMs = this.billed();
    this.gone = { id: session.id, budgetMs: session.budgetMs };
    this.clear();
    if (!told) this.tell({ kind: 'session_ended', sessionId: session.id, why, playedMs });
  }

  /** The page goes away: another game, the desk's own page, or the app closes. */
  leave(): void {
    if (!this.session || this.endedByDesk || this.now === 'done') return;
    this.endInterruption();
    this.progress();
    this.clock.save();
  }

  /** Paid time only: what was played over the end is a present, also when more is bought then. */
  billed(): number {
    const { budgetMs } = this.clock.clock.toState();
    return Math.round(budgetMs === null ? this.playedMs : Math.min(this.playedMs, budgetMs));
  }
  private progress(): void {
    if (!this.session || Math.abs(this.playedMs - this.notedMs) < 500) return;
    this.notedMs = this.playedMs;
    this.tell({
      kind: 'session_progress',
      sessionId: this.session.id,
      playedMs: this.billed(),
    });
  }

  private why(input: StudioInput): WaitReason | null {
    if (input.noCamera) return 'camera';
    if (input.menuOpen) return 'menu';
    if (this.now !== 'play' || input.phase === 'countdown' || idle(input.phase))
      return 'between_rounds';
    return input.phase === 'paused' || !input.seen ? 'player_lost' : null;
  }
  private noteWaiting(input: StudioInput, dt: number): void {
    const { session } = this;
    if (!session || this.stopped) return; // the desk knows: it stopped them
    const why = this.why(input);
    if (why === this.reason) this.reasonMs += dt;
    else {
      if (this.reason === null) this.progress();
      this.reason = why;
      this.reasonMs = 0;
    }
    // A count of how often the tracking or the camera really failed somebody.
    if (why === 'camera' || why === 'player_lost') {
      if (this.lostWhy && this.lostWhy !== why) this.endInterruption();
      this.lostWhy = why;
      this.lostFor += dt;
    } else this.endInterruption();
    if (why === this.told || (why !== null && this.reasonMs < TELL_AFTER_MS)) return;
    const before = this.told;
    this.told = why;
    if (why !== null) this.tell({ kind: 'session_paused', sessionId: session.id, why });
    if (before !== null) this.tell({ kind: 'session_resumed', sessionId: session.id, why: before });
  }
  private endInterruption(): void {
    if (this.lostWhy && this.lostFor >= INTERRUPTION_MS && this.session && this.started)
      this.tell({
        kind: 'interruption',
        sessionId: this.session.id,
        what: this.lostWhy,
        ms: Math.round(this.lostFor),
      });
    this.lostWhy = null;
    this.lostFor = 0;
  }

  private go(stage: StudioStage): void {
    this.now = stage;
    this.waited = 0;
  }
  private clear(): void {
    this.session = null;
    this.endedByDesk = false;
    this.started = false;
    this.reason = this.told = this.lostWhy = null;
    this.reasonMs = this.lostFor = this.notedMs = 0;
    this.clock.leave();
    this.go('idle');
  }
}
