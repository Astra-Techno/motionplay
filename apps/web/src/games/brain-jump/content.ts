/**
 * The questions. Every one has exactly three answers and one right one, a picture that helps, and
 * spoken lines: `ask` and `yes`, or `tell` where Moti shows the answer first and the child then finds
 * it. To add a question, add it to its file in `questions/`; nothing else needs to change.
 * Pure data, and `check` finds mistakes in it.
 */
import type { Drawn } from './drawings';
import { colourQuestions } from './questions/colours';
import { englishQuestions } from './questions/english';
import { numberQuestions } from './questions/numbers';
import { shapeQuestions } from './questions/shapes';
import { tamilQuestions } from './questions/tamil';
import { animalQuestions, foodQuestions, objectQuestions } from './questions/world';
import type { Words } from './words';

export type Topic =
  'numbers' | 'english' | 'letters' | 'shapes' | 'colours' | 'food' | 'animals' | 'objects';
/** Who a question is for: three to five years, five to seven, seven to ten. */
export type Age = 'little' | 'middle' | 'big';
export type Shape =
  'circle' | 'triangle' | 'square' | 'star' | 'rectangle' | 'heart' | 'oval' | 'hexagon';
export type Colour =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'brown'
  | 'black'
  | 'white'
  | 'grey';
export type Thing = Drawn;

/** What stands on a board: a number, a letter or a short word, a shape, a colour or a picture. */
export type Answer =
  | { readonly text: string }
  | { readonly shape: Shape }
  | { readonly colour: Colour }
  | { readonly thing: Thing };
/** Its name, for the tests and for whoever listens to the page. */
export const nameOf = (a: Answer): string =>
  'text' in a ? a.text : 'shape' in a ? a.shape : 'colour' in a ? a.colour : a.thing;

export type Picture =
  /** Things to count, in one group or two that are added. */
  | {
      readonly kind: 'count';
      readonly thing: Thing;
      readonly groups: readonly number[];
      /** Shown only with the hint: before it, the picture would give the answer away. */
      readonly onlyHint?: boolean;
    }
  /** Things of which some go away. */
  | {
      readonly kind: 'take';
      readonly thing: Thing;
      readonly from: number;
      readonly away: number;
    }
  /** The way to a bigger sum, only with the hint. */
  | { readonly kind: 'steps'; readonly steps: readonly string[] }
  /** Numbers in their order, and a gap (null) where the right one goes. */
  | { readonly kind: 'line'; readonly row: readonly (number | null)[] }
  /** A thing and its word without one letter: the first, or the one after `before`. */
  | {
      readonly kind: 'word';
      readonly thing: Thing;
      readonly before?: string;
      readonly rest: string;
      readonly lang?: 'en';
    }
  /** Only the thing, larger; with `onlyHint` it would give the answer away before. */
  | { readonly kind: 'thing'; readonly thing: Thing; readonly onlyHint?: boolean }
  /** A colour and a thing that has it. */
  | { readonly kind: 'colour'; readonly colour: Colour; readonly thing: Thing }
  /** Two colours that are mixed. */
  | { readonly kind: 'mix'; readonly colours: readonly [Colour, Colour] }
  /** A thing; its English word comes with the hint, with the letter or the word asked for marked. */
  | { readonly kind: 'abc'; readonly thing: Thing; readonly word: string }
  /** The shape itself, only with the hint. */
  | { readonly kind: 'shape'; readonly shape: Shape };

/** Lines that ask for what Moti has just shown; one recording serves them all. */
export type Find = 'find_number' | 'find_letter' | 'find_word' | 'find_colour' | 'find_it';

export interface Question {
  /** Also part of the names of its recordings: `ask_<id>` and `yes_<id>`, or `tell_<id>`. */
  readonly id: string;
  readonly topic: Topic;
  readonly ages: readonly Age[];
  readonly answers: readonly [Answer, Answer, Answer];
  /** Place of the right one in `answers`; the boards show them in another order every time. */
  readonly right: 0 | 1 | 2;
  readonly picture: Picture;
  readonly say:
    | { readonly ask: Words; readonly yes: Words }
    /** Moti shows it first and says this; said again after "Yes!". */
    | { readonly tell: Words; readonly find: Find };
}

/** Every question, in the order of their topics. */
export const questions: readonly Question[] = [
  ...numberQuestions,
  ...englishQuestions,
  ...tamilQuestions,
  ...shapeQuestions,
  ...colourQuestions,
  ...foodQuestions,
  ...animalQuestions,
  ...objectQuestions,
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
    for (const words of 'tell' in q.say ? [q.say.tell] : [q.say.ask, q.say.yes])
      for (const language of ['en', 'ta'] as const)
        if (!words[language].trim()) bad(`no words in ${language}`);
    const right = q.answers[q.right];
    const p = q.picture;
    if (p.kind === 'count' && right && 'text' in right) {
      const sum = p.groups.reduce((a, b) => a + b, 0);
      if (String(sum) !== right.text) bad(`the picture shows ${sum}`);
    }
    if (!q.ages.length) bad('for nobody');
    if (p.kind === 'take' && right && 'text' in right)
      if (String(p.from - p.away) !== right.text) bad(`the picture leaves ${p.from - p.away}`);
    if (p.kind === 'colour' && !(right && 'colour' in right && right.colour === p.colour))
      bad('the picture shows another colour');
    if (p.kind === 'thing' && right && 'thing' in right && right.thing !== p.thing)
      bad('the picture shows another thing');
    if (q.answers.some((a) => 'colour' in a && a.colour === 'red'))
      if (q.answers.some((a) => 'colour' in a && a.colour === 'green'))
        bad('red beside green, which some children cannot tell apart');
    if (p.kind === 'line' && right && 'text' in right) {
      const full = p.row.map((v) => v ?? Number(right.text));
      const step = full[1]! - full[0]!;
      if (full.some((v, i) => i > 0 && v !== full[i - 1]! + step))
        bad('the row of numbers goes on with another one');
    }
    if (p.kind === 'abc' && right && 'text' in right)
      if (right.text !== p.word && right.text !== p.word[0]!.toUpperCase())
        bad('the word begins with another letter');
    if (p.kind === 'shape' && !(right && 'shape' in right && right.shape === p.shape))
      bad('the hint shows another shape');
  }
  return out;
}

export const topics: readonly Topic[] = [
  'numbers',
  'english',
  'letters',
  'shapes',
  'colours',
  'food',
  'animals',
  'objects',
];
export type Pick = Topic | 'mixed';
export const picks: readonly Pick[] = ['mixed', ...topics];
export const ages: readonly Age[] = ['little', 'middle', 'big'];
export const perRound = 5;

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

/** What a round is made from. */
export interface RoundPlan {
  readonly pick: Pick;
  /** Questions for this age only; without it, for all. */
  readonly age?: Age | 'all';
  /** Topics that a mixed round leaves out. */
  readonly without?: readonly Topic[];
}

/** Hands out rounds; a question comes back only when the others of its topic have been used. */
export class Deck {
  private readonly left = new Map<string, Question[]>();
  /** Topics still to come in the mixed rounds, so that each has its turn. */
  private turns: Topic[] = [];
  constructor(
    private readonly random: () => number,
    private readonly all: readonly Question[] = questions,
  ) {}

  round(plan: Pick | RoundPlan): Asked[] {
    const { pick, age = 'all', without = [] } = typeof plan === 'string' ? { pick: plan } : plan;
    const chosen =
      pick === 'mixed' ? this.mix(without) : Array.from({ length: perRound }, () => pick);
    const used = new Set<string>();
    const out: Asked[] = [];
    let last = -1;
    let before = -1;
    for (const topic of chosen) {
      const question = this.next(topic, age, used);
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

  /** Something of everything: every topic has its turn before one comes again. */
  private mix(without: readonly Topic[]): Topic[] {
    const wanted = topics.filter((t) => !without.includes(t));
    const from = wanted.length ? wanted : topics;
    const out: Topic[] = [];
    while (out.length < perRound) {
      if (!this.turns.some((t) => from.includes(t))) this.turns = shuffled(from, this.random);
      // A topic comes twice in a round only when there are fewer than five.
      const fresh = this.turns.findIndex((t) => from.includes(t) && !out.includes(t));
      if (fresh < 0 && out.length < from.length) {
        this.turns = shuffled(
          from.filter((t) => !out.includes(t)),
          this.random,
        );
        continue;
      }
      out.push(this.turns.splice(Math.max(0, fresh), 1)[0]!);
    }
    return out;
  }

  private next(topic: Topic, age: Age | 'all', used: ReadonlySet<string>): Question {
    const key = `${topic} ${age}`;
    let list = this.left.get(key) ?? [];
    let at = list.findIndex((q) => !used.has(q.id));
    if (at < 0) {
      list = shuffled(
        this.all.filter((q) => q.topic === topic && (age === 'all' || q.ages.includes(age))),
        this.random,
      );
      this.left.set(key, list);
      at = Math.max(
        0,
        list.findIndex((q) => !used.has(q.id)),
      );
    }
    return list.splice(at, 1)[0]!;
  }
}
