/**
 * The questions. Every one has exactly three answers and one right one, a picture that helps, and
 * two spoken lines: `ask` and `yes`. To add a question, add it here; nothing else needs to change.
 * Pure data, and `check` finds mistakes in it.
 */
import type { Words } from './words';

export type Topic = 'numbers' | 'shapes' | 'letters';
export type Shape = 'circle' | 'triangle' | 'square' | 'star' | 'rectangle';
export type Thing =
  'mango' | 'flower' | 'ball' | 'mother' | 'turtle' | 'leaf' | 'swing' | 'ladder' | 'boat';

/** What stands on a board: a number or letter, or a shape. */
export type Answer = { readonly text: string } | { readonly shape: Shape };

export type Picture =
  /** Things to count, in one group or two that are added. */
  | {
      readonly kind: 'count';
      readonly thing: Thing;
      readonly groups: readonly number[];
      /** Shown only with the hint: before it, the picture would give the answer away. */
      readonly onlyHint?: boolean;
    }
  /** 1 2 3 4 5 and a gap. */
  | { readonly kind: 'line'; readonly upTo: number }
  /** A thing and its Tamil word without the first letter. */
  | { readonly kind: 'word'; readonly thing: Thing; readonly rest: string }
  /** The shape itself, only with the hint. */
  | { readonly kind: 'shape'; readonly shape: Shape };

export interface Question {
  /** Also part of the names of its recordings: `ask_<id>` and `yes_<id>`. */
  readonly id: string;
  readonly topic: Topic;
  readonly answers: readonly [Answer, Answer, Answer];
  /** Place of the right one in `answers`; the boards show them in another order every time. */
  readonly right: 0 | 1 | 2;
  readonly picture: Picture;
  readonly ask: Words;
  readonly yes: Words;
}

const n = (a: number, b: number, c: number) =>
  [{ text: String(a) }, { text: String(b) }, { text: String(c) }] as const;
const l = (a: string, b: string, c: string) => [{ text: a }, { text: b }, { text: c }] as const;
const s = (a: Shape, b: Shape, c: Shape) => [{ shape: a }, { shape: b }, { shape: c }] as const;

/** A Tamil word and its first letter. `sounds`: how an English voice reads the word. */
function letter(
  id: string,
  thing: Thing,
  answers: Question['answers'],
  right: Question['right'],
  rest: string,
  sounds: string,
  means: string,
): Question {
  const first = (answers[right] as { text: string }).text;
  const word = first + rest;
  return {
    id,
    topic: 'letters',
    answers,
    right,
    picture: { kind: 'word', thing, rest },
    ask: {
      en: 'Which letter comes first?',
      ta: 'முதல் எழுத்து எது?',
      // The word itself is only said: written down, it would show the answer.
      enSaid: `This is ${sounds}, ${means}. Which letter comes first?`,
      taSaid: `இது ${word}. முதல் எழுத்து எது?`,
    },
    yes: {
      en: `Yes! ${first}, ${word}!`,
      ta: `ஆமா! ${first}, ${word}!`,
      enSaid: `Yes! ${sounds}!`,
    },
  };
}

export const questions: readonly Question[] = [
  {
    id: 'mangoes',
    topic: 'numbers',
    answers: n(2, 3, 5),
    right: 1,
    picture: { kind: 'count', thing: 'mango', groups: [3] },
    ask: { en: 'How many mangoes?', ta: 'எத்தனை மாம்பழம்?' },
    yes: { en: 'Yes! Three mangoes!', ta: 'ஆமா! மூணு மாம்பழம்!' },
  },
  {
    id: 'flowers',
    topic: 'numbers',
    answers: n(4, 5, 7),
    right: 1,
    picture: { kind: 'count', thing: 'flower', groups: [5] },
    ask: { en: 'How many flowers?', ta: 'எத்தனை பூ?' },
    yes: { en: 'Yes! Five flowers!', ta: 'ஆமா! அஞ்சு பூ!' },
  },
  {
    id: 'seven',
    topic: 'numbers',
    answers: n(1, 7, 4),
    right: 1,
    picture: { kind: 'count', thing: 'ball', groups: [7], onlyHint: true },
    ask: {
      en: 'Find the number seven!',
      ta: 'ஏழு எங்க இருக்கு?',
    },
    yes: { en: 'Yes! That is seven!', ta: 'ஆமா! அது தான் ஏழு!' },
  },
  {
    id: 'after5',
    topic: 'numbers',
    answers: n(4, 6, 8),
    right: 1,
    picture: { kind: 'line', upTo: 5 },
    ask: {
      en: 'What comes after 5?',
      ta: '5-க்கு அப்புறம் என்ன?',
      enSaid: 'What comes after five?',
      taSaid: 'அஞ்சுக்கு அப்புறம் என்ன?',
    },
    yes: { en: 'Yes! Six!', ta: 'ஆமா! ஆறு!' },
  },
  {
    id: 'add22',
    topic: 'numbers',
    answers: n(3, 4, 5),
    right: 1,
    picture: { kind: 'count', thing: 'mango', groups: [2, 2] },
    ask: {
      en: '2 + 2 = ?',
      ta: '2 + 2 = ?',
      enSaid: 'How much is two plus two?',
      taSaid: 'ரெண்டும் ரெண்டும் எவ்வளவு?',
    },
    yes: { en: 'Yes! Two and two make four!', ta: 'ஆமா! ரெண்டும் ரெண்டும் நாலு!' },
  },
  {
    id: 'add43',
    topic: 'numbers',
    answers: n(5, 7, 9),
    right: 1,
    picture: { kind: 'count', thing: 'ball', groups: [4, 3] },
    ask: {
      en: '4 + 3 = ?',
      ta: '4 + 3 = ?',
      enSaid: 'How much is four plus three?',
      taSaid: 'நாலும் மூணும் எவ்வளவு?',
    },
    yes: { en: 'Yes! Four and three make seven!', ta: 'ஆமா! நாலும் மூணும் ஏழு!' },
  },
  {
    id: 'circle',
    topic: 'shapes',
    answers: s('triangle', 'circle', 'square'),
    right: 1,
    picture: { kind: 'shape', shape: 'circle' },
    ask: { en: 'Find the circle!', ta: 'வட்டம் எங்க இருக்கு?' },
    yes: { en: 'Yes! A circle, round like a ball!', ta: 'ஆமா! வட்டம், பந்து மாதிரி!' },
  },
  {
    id: 'triangle',
    topic: 'shapes',
    answers: s('triangle', 'square', 'circle'),
    right: 0,
    picture: { kind: 'shape', shape: 'triangle' },
    ask: { en: 'Find the triangle!', ta: 'முக்கோணம் எங்க இருக்கு?' },
    yes: { en: 'Yes! That is a triangle!', ta: 'ஆமா! அது தான் முக்கோணம்!' },
  },
  {
    id: 'square',
    topic: 'shapes',
    answers: s('star', 'square', 'circle'),
    right: 1,
    picture: { kind: 'shape', shape: 'square' },
    ask: { en: 'Find the square!', ta: 'சதுரம் எங்க இருக்கு?' },
    yes: { en: 'Yes! Four equal sides, a square!', ta: 'ஆமா! நாலு பக்கமும் சமம், சதுரம்!' },
  },
  {
    id: 'star',
    topic: 'shapes',
    answers: s('circle', 'triangle', 'star'),
    right: 2,
    picture: { kind: 'shape', shape: 'star' },
    ask: { en: 'Find the star!', ta: 'நட்சத்திரம் எங்க இருக்கு?' },
    yes: { en: 'Yes! A star, just like you!', ta: 'ஆமா! நட்சத்திரம், உன்னை மாதிரி!' },
  },
  {
    // No square beside it: a square is a rectangle too.
    id: 'rectangle',
    topic: 'shapes',
    answers: s('rectangle', 'circle', 'triangle'),
    right: 0,
    picture: { kind: 'shape', shape: 'rectangle' },
    ask: { en: 'Find the rectangle!', ta: 'செவ்வகம் எங்க இருக்கு?' },
    yes: { en: 'Yes! A rectangle, like a door!', ta: 'ஆமா! செவ்வகம், கதவு மாதிரி!' },
  },
  {
    id: 'corners',
    topic: 'shapes',
    answers: s('square', 'triangle', 'circle'),
    right: 1,
    picture: { kind: 'shape', shape: 'triangle' },
    ask: { en: 'Which shape has three corners?', ta: 'மூணு மூலை இருக்குற வடிவம் எது?' },
    yes: { en: 'Yes! Three corners, a triangle!', ta: 'ஆமா! மூணு மூலை, முக்கோணம்!' },
  },
  letter('amma', 'mother', l('ஆ', 'அ', 'இ'), 1, 'ம்மா', 'amma', 'mother'),
  letter('aamai', 'turtle', l('ஆ', 'ஊ', 'இ'), 0, 'மை', 'aamai', 'a turtle'),
  letter('ilai', 'leaf', l('அ', 'ஏ', 'இ'), 2, 'லை', 'ilai', 'a leaf'),
  letter('oonjal', 'swing', l('ஊ', 'ஆ', 'ஏ'), 0, 'ஞ்சல்', 'oonjal', 'a swing'),
  letter('eni', 'ladder', l('ஓ', 'ஏ', 'அ'), 1, 'ணி', 'aeni', 'a ladder'),
  letter('odam', 'boat', l('இ', 'ஊ', 'ஓ'), 2, 'டம்', 'odam', 'a boat'),
];

const same = (a: Answer, b: Answer) => JSON.stringify(a) === JSON.stringify(b);

/** Mistakes in the questions, in plain words; empty when all is well. */
export function check(list: readonly Question[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const q of list) {
    const bad = (what: string) => out.push(`${q.id}: ${what}`);
    if (seen.has(q.id)) bad('used twice');
    seen.add(q.id);
    if (!/^[a-z0-9]+$/.test(q.id)) bad('name with other signs than a-z and 0-9');
    if (q.answers.length !== 3 || !q.answers[q.right]) bad('needs three answers and a right one');
    q.answers.forEach((a, i) => {
      if (q.answers.some((b, k) => k > i && same(a, b))) bad('the same answer twice');
      if ('text' in a && !a.text.trim()) bad('an empty answer');
    });
    for (const words of [q.ask, q.yes])
      for (const language of ['en', 'ta'] as const)
        if (!words[language].trim()) bad(`no words in ${language}`);
    const right = q.answers[q.right];
    const p = q.picture;
    if (p.kind === 'count' && right && 'text' in right) {
      const sum = p.groups.reduce((a, b) => a + b, 0);
      if (String(sum) !== right.text) bad(`the picture shows ${sum}`);
    }
    if (p.kind === 'line' && right && 'text' in right && right.text !== String(p.upTo + 1))
      bad('the row of numbers goes on with another one');
    if (p.kind === 'shape' && !(right && 'shape' in right && right.shape === p.shape))
      bad('the hint shows another shape');
  }
  return out;
}

export type Pick = Topic | 'mixed';
export const picks: readonly Pick[] = ['mixed', 'numbers', 'shapes', 'letters'];
export const perRound = 5;
/** A mixed round: easy things first, then two of each harder kind. */
const mixed: readonly Topic[] = ['numbers', 'shapes', 'letters', 'numbers', 'letters'];

/** One question as a round shows it. */
export interface Asked {
  readonly question: Question;
  /** Which answer stands on the left, middle and right board. */
  readonly boards: readonly [number, number, number];
}

function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.min(i, Math.floor(random() * (i + 1)));
    [out[i], out[k]] = [out[k]!, out[i]!];
  }
  return out;
}

/** Hands out rounds; a question comes back only when the others of its topic have been used. */
export class Deck {
  private readonly left = new Map<Topic, Question[]>();
  constructor(
    private readonly random: () => number,
    private readonly all: readonly Question[] = questions,
  ) {}

  round(pick: Pick): Asked[] {
    const topics = pick === 'mixed' ? mixed : Array.from({ length: perRound }, () => pick);
    const used = new Set<string>();
    const out: Asked[] = [];
    let last = -1;
    let before = -1;
    for (const topic of topics) {
      const question = this.next(topic, used);
      used.add(question.id);
      let boards = shuffled([0, 1, 2], this.random);
      // Never the same board three times running: standing still must not pay.
      while (boards.indexOf(question.right) === last && last === before)
        boards = shuffled([0, 1, 2], this.random);
      before = last;
      last = boards.indexOf(question.right);
      out.push({ question, boards: boards as unknown as Asked['boards'] });
    }
    return out;
  }

  private next(topic: Topic, used: ReadonlySet<string>): Question {
    let list = this.left.get(topic) ?? [];
    let at = list.findIndex((q) => !used.has(q.id));
    if (at < 0) {
      list = shuffled(
        this.all.filter((q) => q.topic === topic),
        this.random,
      );
      this.left.set(topic, list);
      at = Math.max(
        0,
        list.findIndex((q) => !used.has(q.id)),
      );
    }
    return list.splice(at, 1)[0]!;
  }
}
