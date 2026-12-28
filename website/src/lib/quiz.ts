/** A teacher's five questions, turned into a Brain Jump round. They live in the link. Pure. */
import type { Asked, Question } from '@games/brain-jump/content';
import type { Local } from '../i18n';
import { line, pack, unpack } from './link';

export interface QuizQuestion {
  readonly ask: string;
  /** The right one first. */
  readonly answers: readonly [string, string, string];
}
export interface Quiz {
  readonly title: string;
  readonly questions: readonly QuizQuestion[];
}
export const questionsInQuiz = 5;
/** Longer words would be too small to read from the back of a class. */
export const longestAnswer = 14;

export const sampleQuiz: Local<Quiz> = {
  en: {
    title: 'Class 3, planets',
    questions: [
      { ask: 'Which planet do we live on?', answers: ['Earth', 'Mars', 'Venus'] },
      { ask: 'Which planet has large rings?', answers: ['Saturn', 'Earth', 'Mars'] },
      { ask: 'How many planets go round the Sun?', answers: ['8', '5', '12'] },
      { ask: 'What does the Earth go round?', answers: ['The Sun', 'The Moon', 'Mars'] },
      { ask: 'Which planet is called the red planet?', answers: ['Mars', 'Venus', 'Saturn'] },
    ],
  },
  ta: {
    title: 'மூன்றாம் வகுப்பு, கோள்கள்',
    questions: [
      { ask: 'நாம் வாழும் கோள் எது?', answers: ['பூமி', 'செவ்வாய்', 'வெள்ளி'] },
      { ask: 'பெரிய வளையங்கள் உள்ள கோள் எது?', answers: ['சனி', 'பூமி', 'செவ்வாய்'] },
      { ask: 'சூரியனை எத்தனை கோள்கள் சுற்றுகின்றன?', answers: ['8', '5', '12'] },
      { ask: 'பூமி எதைச் சுற்றுகிறது?', answers: ['சூரியன்', 'நிலா', 'செவ்வாய்'] },
      { ask: 'சிவப்புக் கோள் என்று அழைக்கப்படுவது எது?', answers: ['செவ்வாய்', 'வெள்ளி', 'சனி'] },
    ],
  },
};

export type QuizProblem = 'empty' | 'answers' | 'same';
/** What is still missing in one question; null when it can be played. */
export function problemOf(q: { ask: string; answers: readonly string[] }): QuizProblem | null {
  const answers = q.answers.map((a) => line(a, longestAnswer));
  if (!line(q.ask, 90)) return 'empty';
  if (answers.length !== 3 || answers.some((a) => !a)) return 'answers';
  return new Set(answers.map((a) => a.toLowerCase())).size < 3 ? 'same' : null;
}

export function checkQuiz(raw: unknown): Quiz | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const list = Array.isArray(r.questions) ? r.questions.slice(0, questionsInQuiz) : [];
  const questions = list
    .map((q: unknown) => {
      const one = (typeof q === 'object' && q !== null ? q : {}) as Record<string, unknown>;
      const answers = Array.isArray(one.answers) ? one.answers : [];
      return {
        ask: line(one.ask, 90),
        answers: [0, 1, 2].map((i) => line(answers[i], longestAnswer)) as [string, string, string],
      };
    })
    .filter((q) => problemOf(q) === null);
  return questions.length ? { title: line(r.title, 40), questions } : null;
}
export const packQuiz = (q: Quiz): string => pack(q);
export const unpackQuiz = (text: string): Quiz | null => checkQuiz(unpack(text));

/** The round as Brain Jump plays it: the right board never stands at the same place three times. */
export function roundOf(quiz: Quiz, random: () => number): Asked[] {
  let last = -1;
  let before = -1;
  return quiz.questions.map((q, n) => {
    let place = Math.min(2, Math.floor(random() * 3));
    if (place === last && last === before) place = (place + 1) % 3;
    before = last;
    last = place;
    const others = random() < 0.5 ? [1, 2] : [2, 1];
    const boards = [0, 1, 2].map((i) => (i === place ? 0 : others.shift()!));
    const words = { en: q.ask, ta: q.ask };
    const question: Question = {
      id: 'q' + (n + 1),
      topic: 'objects',
      ages: ['little', 'middle', 'big'],
      answers: q.answers.map((text) => ({ text })) as unknown as Question['answers'],
      right: 0,
      picture: { kind: 'steps', steps: [] },
      say: { ask: words, yes: words },
    };
    return { question, boards: boards as unknown as Asked['boards'] };
  });
}
