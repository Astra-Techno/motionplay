/**
 * The course of one round: a practice, five questions with a hint after a wrong answer, and the
 * end. Before some questions Moti shows the answer first. Nobody is ever out, nothing is timed, and a round always reaches its end: after two wrong
 * answers Moti shows the right board and the child goes there. Pure; time comes from the caller.
 */
import type { PlayStyle } from '@mp/game-kit';
import { remembers, showsFirst, type Asked } from './content';
import type { Lane } from './choose';

export type Step = 'practice' | 'ready' | 'tell' | 'ask' | 'choose' | 'right' | 'wrong' | 'done';
export type Happening =
  'practice' | 'ready' | 'tell' | 'ask' | 'right' | 'wrong' | 'show' | 'nudge' | 'done';

/** Shortest time of each step (s); it also waits for Moti to finish speaking, up to `longest`. */
export const least = {
  ready: 1.6,
  tell: 3.2,
  look: 4.5,
  ask: 1.3,
  right: 2.6,
  wrong: 1.8,
} as const;
export const longest = 7;
/** Without an answer for this long, Moti says it again (s). */
export const nudgeAfter = 14;

export interface Result {
  readonly id: string;
  /** Answers it took; 1 is right at once. */
  readonly tries: number;
  /** Passed over by the grown-up with the remote. */
  readonly skipped: boolean;
}

/** Who asked for a calmer pace or for more time looks at "remember it" for longer. */
export const longLook = (s: Pick<PlayStyle, 'slower' | 'longerWindows'>): boolean =>
  s.slower || s.longerWindows;

export class Lesson {
  step: Step = 'practice';
  /** Place of the question now, from 0. */
  at = 0;
  /** Boards that turned out wrong for this question. */
  ruledOut: Lane[] = [];
  readonly results: Result[] = [];
  /** The board to go to in the practice: never the one the child already stands at. */
  readonly star: Lane;
  private time = 0;
  private quiet = 0;
  private events: Happening[] = ['practice'];

  constructor(
    readonly round: readonly Asked[],
    random: () => number,
    /** Before every question after the first: may still change the round from this place on. */
    private readonly coming: (at: number) => void = () => undefined,
    /** More time to look at what has to be remembered. */
    private readonly slower = false,
  ) {
    this.star = random() < 0.5 ? -1 : 1;
  }

  get asked(): Asked {
    return this.round[Math.min(this.at, this.round.length - 1)]!;
  }
  /** Where the right answer stands. */
  get rightLane(): Lane {
    const { boards, question } = this.asked;
    return (boards.indexOf(question.right) - 1) as Lane;
  }
  /** The hint is out for this question. */
  get hinted(): boolean {
    return this.ruledOut.length > 0;
  }
  /** Moti points at the right board. */
  get showing(): boolean {
    return this.ruledOut.length > 1;
  }
  /** An answer counts now. */
  get open(): boolean {
    return this.step === 'practice' || this.step === 'choose';
  }
  get firstTry(): number {
    return this.results.filter((r) => r.tries === 1 && !r.skipped).length;
  }

  /** What happened since the last call. `talking`: Moti has not finished yet. */
  advance(dt: number, talking: boolean): Happening[] {
    this.time += dt;
    const waited = (min: number) => this.time >= min && (!talking || this.time >= longest);
    switch (this.step) {
      case 'ready':
        if (waited(least.ready)) this.begin();
        break;
      case 'tell':
        if (waited(this.telling)) this.go('ask', 'ask');
        break;
      case 'ask':
        // The boards can be answered while Moti still speaks: quick children need not wait.
        if (this.time >= least.ask) this.go('choose');
        break;
      case 'right':
        if (!waited(least.right)) break;
        if (++this.at < this.round.length) {
          this.ruledOut = [];
          this.coming(this.at);
          this.begin();
        } else this.go('done', 'done');
        break;
      case 'wrong':
        if (waited(least.wrong)) this.go('choose');
        break;
      case 'practice':
      case 'choose':
        this.quiet = talking ? 0 : this.quiet + dt;
        if (this.quiet >= nudgeAfter) {
          this.quiet = 0;
          this.events.push('nudge');
        }
        break;
      case 'done':
        break;
    }
    const out = this.events;
    this.events = [];
    return out;
  }

  /** The child answered with this board. Returns whether it meant anything. */
  answer(lane: Lane): boolean {
    if (!this.open) return false;
    if (this.step === 'practice') {
      if (lane !== this.star) return false;
      this.go('ready', 'ready');
      return true;
    }
    if (this.ruledOut.includes(lane)) return false; // already known to be wrong
    if (lane === this.rightLane) {
      const tries = this.ruledOut.length + 1;
      this.results.push({ id: this.asked.question.id, tries, skipped: false });
      this.go('right', 'right');
      return true;
    }
    this.ruledOut = [...this.ruledOut, lane];
    this.go('wrong', this.showing ? 'show' : 'wrong');
    return true;
  }

  /** The grown-up goes on to the next question; the practice can be skipped too. */
  skip(): void {
    if (this.step === 'practice') return this.begin();
    if (this.step === 'tell') return this.go('ask', 'ask');
    if (this.step !== 'choose' && this.step !== 'ask' && this.step !== 'wrong') return;
    this.results.push({
      id: this.asked.question.id,
      tries: this.ruledOut.length + 1,
      skipped: true,
    });
    this.ruledOut = [];
    if (++this.at < this.round.length) {
      this.coming(this.at);
      this.begin();
    } else this.go('done', 'done');
  }

  /** The question at `at`, from its start. */
  private begin(): void {
    if (showsFirst(this.asked.question)) this.go('tell', 'tell');
    else this.go('ask', 'ask');
  }

  /** How long something is shown before the question (s). */
  private get telling(): number {
    if (!remembers(this.asked.question)) return least.tell;
    return least.look * (this.slower ? 1.5 : 1);
  }

  private go(step: Step, happening?: Happening): void {
    this.step = step;
    this.time = this.quiet = 0;
    if (happening) this.events.push(happening);
  }
}
