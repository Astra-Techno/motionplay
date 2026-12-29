/**
 * The slow practice for those who ask for it: one ball for each move, no lives, no score. A new
 * player does not need it: the first balls of their round show the moves (`coach.ts`).
 * A ball that comes back is the next move's turn; a missed one is shown again, but never more
 * than `triesPerMove` times, so nobody gets stuck. Pure.
 */
import type { Drill, Effect, Rally, Shot } from './rally';

export type Lesson = Shot | 'step';

export const lessons: readonly { readonly id: Lesson; readonly drill: Drill }[] = [
  { id: 'bump', drill: { height: 'mid', shot: 'bump', step: false } },
  { id: 'set', drill: { height: 'high', shot: 'set', step: false } },
  { id: 'dig', drill: { height: 'low', shot: 'dig', step: false } },
  { id: 'smash', drill: { height: 'mid', shot: 'smash', step: false } },
  // Any shot that suits a middle ball: this one is about getting there.
  { id: 'step', drill: { height: 'mid', shot: null, step: true } },
];
export const triesPerMove = 3;
/** After the last ball: time to see it fly before the real game starts. */
const endSeconds = 1.6;

export interface PracticeHooks {
  /** Show and say this move (again, when `again`). */
  teach(lesson: Lesson, again: boolean): void;
  praise(lesson: Lesson): void;
}

export class Practice {
  private index = 0;
  private tries = 0;
  private ending = 0;
  private over = false;

  constructor(
    private readonly rally: Rally,
    private readonly hooks: PracticeHooks,
  ) {
    rally.setDrill(lessons[0]!.drill);
    hooks.teach(lessons[0]!.id, false);
  }

  get lesson(): Lesson {
    return lessons[Math.min(this.index, lessons.length - 1)]!.id;
  }
  /** 1 for the first move. */
  get number(): number {
    return Math.min(this.index, lessons.length - 1) + 1;
  }
  /** The real game may start. */
  get done(): boolean {
    return this.over;
  }

  /** What happened to the ball (`Rally`'s effects). */
  signal(effect: Effect): void {
    if (this.index >= lessons.length) return;
    if (effect === 'perfect' || effect === 'smash' || effect === 'hit') {
      this.hooks.praise(this.lesson);
      this.next();
    } else if (effect === 'miss') {
      if (++this.tries >= triesPerMove) this.next();
    } else if (effect === 'serve') {
      this.hooks.teach(this.lesson, this.tries > 0);
    }
  }

  advance(dt: number): void {
    if (this.index < lessons.length) return;
    this.ending += dt;
    if (this.ending >= endSeconds) this.over = true;
  }

  skip(): void {
    this.over = true;
  }

  private next(): void {
    this.index++;
    this.tries = 0;
    const lesson = lessons[this.index];
    if (lesson) this.rally.setDrill(lesson.drill);
  }
}
