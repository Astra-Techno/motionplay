/**
 * A page for a teacher: how the whole class answered, by topic, on this device. Off until a grown-up
 * switches it on. It holds counts only: no names, no order of who played, no times. A hall keeps
 * nothing. It says what was asked and answered, not what anybody has learned.
 */
import { createStore, exhibition } from '@mp/game-kit';
import { z } from 'zod';
import { questions, topics, type Topic } from './content';
import type { Result } from './lesson';

export const classKey = 'brainjump.class.v1';
const count = z.number().int().nonnegative();
const tally = z.object({ asked: count, first: count });
export type Tally = z.infer<typeof tally>;
const schema = z.object({
  on: z.boolean(),
  rounds: count,
  /** By the question's id. */
  questions: z.record(z.string(), tally),
});
export type ClassPage = z.infer<typeof schema>;

const empty = (): ClassPage => ({ on: false, rounds: 0, questions: {} });
const kept = createStore<ClassPage>(classKey, schema, empty());
export const classPage = kept.state as Readonly<ClassPage>;

export const switchClassPage = (on: boolean): void => void kept.set({ on });
/** The counts go; the switch stays. */
export const clearClassPage = (): void => void kept.set({ rounds: 0, questions: {} });
export const reloadClassPage = (): void => kept.reload();

/** The round is over. Questions that the grown-up passed over say nothing. */
export function noteRound(results: readonly Result[], hall = exhibition.on): void {
  const answered = results.filter((r) => !r.skipped);
  if (!classPage.on || hall || !answered.length) return;
  const now = { ...classPage.questions };
  for (const { id, tries } of answered) {
    const { asked, first } = now[id] ?? { asked: 0, first: 0 };
    now[id] = { asked: asked + 1, first: first + (tries === 1 ? 1 : 0) };
  }
  kept.set({ rounds: classPage.rounds + 1, questions: now });
}

/** By topic, in their usual order; topics nobody was asked about are left out. */
export function byTopic(page: Pick<ClassPage, 'questions'>): (Tally & { topic: Topic })[] {
  return topics.flatMap((topic) => {
    const sum = { topic, asked: 0, first: 0 };
    for (const q of questions) {
      const t = q.topic === topic ? page.questions[q.id] : undefined;
      if (!t) continue;
      sum.asked += t.asked;
      sum.first += t.first;
    }
    return sum.asked ? [sum] : [];
  });
}
/** Asked twice or more, and right at once in less than half of them: the hardest first. */
export function neededHelp(page: Pick<ClassPage, 'questions'>, most = 5) {
  return questions
    .flatMap((question) => {
      const t = page.questions[question.id];
      return t && t.asked > 1 && t.first * 2 < t.asked ? [{ question, ...t }] : [];
    })
    .sort((a, b) => a.first / a.asked - b.first / b.asked || b.asked - a.asked)
    .slice(0, most);
}
