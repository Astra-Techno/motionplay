/**
 * What one player has reached, and what a round changes in it. Only numbers, ids of goals and days:
 * nothing about a person. Pure: the round, the time and the games' goals come in.
 *
 * For every game it is a document of the shape that the accounts join (account/progress/document.ts),
 * so that it can go along with a player later. Names in it, all with a dot, so that they never meet
 * the names which the accounts' adapters use:
 *   best   b.<way>.<level>[.<apart>]   the personal best of that kind of round
 *   count  n.rounds, n.practice, n.seconds, g.<goal>   counted on this device, under HERE
 *   set    g.done (missions and steps), g.ways and g.waysWon (ways played, and won)
 * Achievements are marks: game, code, time.
 */
import type { Doc } from '../account/progress/document';
import type { RoundReport } from '../game/report';
import { spanKey, type Span } from './days';
import type { Offer } from './challenges';
import { KIT_EXTRAS } from './extras';
import { after, figure, isWays } from './need';
import type { Extra, GameGoals, Goal, Words } from './types';

/** This installation in the counts; the accounts put their own word in its place. */
export const HERE = 'here';
/** So many days and weeks are remembered, in the order they were played. */
export const KEEP_SPANS = 12;

export interface SpanBook {
  /** See `spanKey`. */
  readonly key: string;
  /** Offers in the work, by their key. */
  readonly got: Readonly<Record<string, number>>;
  readonly done: readonly string[];
  /** The games played in it. */
  readonly games: readonly string[];
}
export interface Book {
  readonly docs: Readonly<Record<string, Doc>>;
  readonly marks: Readonly<Record<string, Readonly<Record<string, string>>>>;
  /** The one played last stands first. */
  readonly spans: readonly SpanBook[];
  /** The extras in use, '' for the plain look. */
  readonly menu: string;
  readonly frame: string;
}
export const emptyBook: Book = Object.freeze({
  docs: {},
  marks: {},
  spans: [],
  menu: '',
  frame: '',
});

/** What a round brought. */
export type News =
  | {
      readonly kind: 'achievement';
      readonly id: string;
      readonly name: Words;
      readonly text: Words;
    }
  | { readonly kind: 'challenge'; readonly id: string; readonly text: Words; readonly span: Span }
  | { readonly kind: 'best'; readonly value: number; readonly before: number; readonly unit: Words }
  | { readonly kind: 'mission'; readonly id: string; readonly text: Words }
  | { readonly kind: 'step'; readonly id: string; readonly text: Words }
  | { readonly kind: 'extra'; readonly id: string; readonly name: Words };
/** One thing is shown after a round: the first of these that there is. */
const FIRST: readonly News['kind'][] = ['achievement', 'challenge', 'best', 'step', 'mission'];
export const oneOf = (news: readonly News[]): News | null =>
  FIRST.map((kind) => news.find((n) => n.kind === kind)).find((n) => n !== undefined) ?? null;

export const POINTS: Words = { en: 'points', ta: 'புள்ளிகள்' };
const docOf = (b: Book, game: string): Doc => b.docs[game] ?? {};
export const counted = (b: Book, game: string, name: string): number =>
  docOf(b, game).count?.[name]?.[HERE] ?? 0;
const inSet = (b: Book, game: string, name: string): readonly string[] =>
  docOf(b, game).set?.[name] ?? [];

/** Letters that the accounts take, too. */
const word = (text: string): string => text.replace(/[^A-Za-z0-9_-]/g, '_') || '-';
/** Levels never share a best, nor do helped rounds and others. */
export function bestName(goals: GameGoals | null, r: RoundReport): string {
  const apart = (goals?.best?.apart ?? ['gentle', 'assist'])
    .filter((s) => figure(r, s) > 0)
    .map((s) => `.${word(s)}${figure(r, s) === 1 ? '' : Math.round(figure(r, s))}`);
  return `b.${word(r.mode)}.${r.level}${apart.join('')}`.slice(0, 40);
}
export interface BestLine {
  readonly name: string;
  readonly mode: string;
  readonly level: string;
  /** Helped, or a gentler kind. */
  readonly apart: readonly string[];
  readonly value: number;
}
export const bestsOf = (b: Book, game: string): readonly BestLine[] =>
  Object.entries(docOf(b, game).best ?? {})
    .filter(([name]) => name.startsWith('b.'))
    .map(([name, value]) => {
      const [, mode = '', level = '', ...apart] = name.split('.');
      return { name, mode: mode === '-' ? '' : mode, level, apart, value };
    });

export const isDone = (b: Book, game: string, goal: Goal): boolean =>
  b.marks[game]?.[goal.id] !== undefined || inSet(b, game, 'g.done').includes(goal.id);
/** How far a goal that adds up is; 0 for one that has to happen in one round. */
export const gotOf = (b: Book, game: string, goal: Goal): number =>
  isWays(goal.need.stat)
    ? Math.min(goal.need.n, inSet(b, game, `g.${goal.need.stat}`).length)
    : Math.min(goal.need.n, counted(b, game, `g.${goal.id}`));

/** The place of the last step that is done, or -1. */
const lastDone = (b: Book, game: string, goals: GameGoals): number =>
  goals.path.reduce((last, s, i) => (isDone(b, game, s) ? i : last), -1);
/** Every step before one that is done counts as walked, too: nobody is sent back to practice. */
export function pathOf(
  b: Book,
  game: string,
  goals: GameGoals,
): readonly {
  readonly step: GameGoals['path'][number];
  readonly done: boolean;
  readonly now: boolean;
}[] {
  const last = lastDone(b, game, goals);
  return goals.path.map((step, i) => ({ step, done: i <= last, now: i === last + 1 }));
}

export const marksIn = (b: Book): number =>
  Object.values(b.marks).reduce((n, m) => n + Object.keys(m).length, 0);
export const hasKitExtra = (b: Book, id: string): boolean =>
  KIT_EXTRAS.some((x) => x.id === id && marksIn(b) >= x.from);
export const hasGameExtra = (b: Book, game: string, x: Pick<Extra, 'after'>): boolean =>
  b.marks[game]?.[x.after] !== undefined;

export const spanOf = (b: Book, span: Span, ms: number): SpanBook => {
  const key = spanKey(span, ms);
  return b.spans.find((s) => s.key === key) ?? { key, got: {}, done: [], games: [] };
};

export interface Round {
  readonly report: RoundReport;
  readonly goals: GameGoals | null;
  /** When it ended, by the device's clock. */
  readonly ms: number;
  readonly offers: Readonly<Record<Span, readonly Offer[]>>;
  /** What the game itself had kept as its best before there was one here. */
  readonly older?: number;
}

/** A round that was broken off changes nothing at all. */
export function withRound(
  b: Book,
  round: Round,
): { readonly book: Book; readonly news: readonly News[] } {
  const { report: r, goals, ms } = round;
  const { game } = r;
  if (r.ended === 'left' || !/^[a-z0-9-]{1,40}$/.test(game)) return { book: b, news: [] };
  const news: News[] = [];
  const practice = r.ended === 'practice';
  const was = docOf(b, game);
  const count: Record<string, Readonly<Record<string, number>>> = { ...was.count };
  const add = (name: string, n: number): void => {
    if (n > 0) count[name] = { ...count[name], [HERE]: (count[name]?.[HERE] ?? 0) + n };
  };
  add(practice ? 'n.practice' : 'n.rounds', 1);
  if (Number.isFinite(r.seconds))
    add('n.seconds', Math.min(7200, Math.max(0, Math.round(r.seconds))));
  const ways = new Set(inSet(b, game, 'g.ways'));
  const waysWon = new Set(inSet(b, game, 'g.waysWon'));
  if (!practice) {
    ways.add(word(r.mode));
    if (figure(r, 'won') > 0) waysWon.add(word(r.mode));
  }
  const many = { ways: ways.size, waysWon: waysWon.size };
  const done = new Set(inSet(b, game, 'g.done'));
  const marks = { ...b.marks[game] };

  /** True in the round that gets there. */
  const reaches = (goal: Goal): boolean => {
    if (isDone(b, game, goal)) return false;
    const before = counted(b, game, `g.${goal.id}`);
    const now = after(goal.need, before, r, many);
    if (now < goal.need.n) {
      if (now > before && !goal.need.once && !isWays(goal.need.stat))
        count[`g.${goal.id}`] = { [HERE]: now };
      return false;
    }
    delete count[`g.${goal.id}`]; // done says it all
    return true;
  };

  let best = was.best;
  if (!practice && r.score >= 0 && (goals === null || goals.best)) {
    const name = bestName(goals, r);
    const value = Math.floor(figure(r, goals?.best?.stat ?? 'score'));
    const before = Math.max(was.best?.[name] ?? 0, round.older ?? 0);
    if (value > (was.best?.[name] ?? 0)) best = { ...was.best, [name]: value };
    // The first round of a kind has nothing to beat.
    if (value > before && before > 0)
      news.push({ kind: 'best', value, before, unit: goals?.best?.unit ?? POINTS });
  }
  const at = new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
  const brought: Extra[] = [];
  for (const a of goals?.achievements ?? [])
    if (reaches(a)) {
      marks[a.id] = at;
      news.push({ kind: 'achievement', id: a.id, name: a.name, text: a.text });
      brought.push(...(goals?.extras ?? []).filter((x) => x.after === a.id));
    }
  for (const m of goals?.missions ?? [])
    if (reaches(m)) {
      done.add(m.id);
      news.push({ kind: 'mission', id: m.id, text: m.text });
    }
  const last = goals ? lastDone(b, game, goals) : -1;
  (goals?.path ?? []).forEach((s, i) => {
    if (!reaches(s)) return;
    done.add(s.id);
    // Nobody who is further already hears an idea of a step behind them.
    if (s.next && i > last) news.push({ kind: 'step', id: s.id, text: s.next });
  });

  let spans = b.spans;
  for (const span of ['week', 'day'] as const) {
    const s = spanOf(b, span, ms);
    const games = practice || s.games.includes(game) ? s.games : [...s.games, game];
    const got: Record<string, number> = { ...s.got };
    const finished = [...s.done];
    for (const o of round.offers[span]) {
      if (finished.includes(o.key) || (o.game !== '' && o.game !== game)) continue;
      const now = o.need.stat === 'games' ? games.length : after(o.need, got[o.key] ?? 0, r, many);
      if (now >= o.need.n) {
        delete got[o.key];
        finished.push(o.key);
        news.push({ kind: 'challenge', id: o.key, text: o.text, span });
      } else if (now > 0 && !o.need.once) got[o.key] = now;
    }
    spans = [{ key: s.key, got, done: finished, games }, ...spans.filter((x) => x.key !== s.key)];
  }

  const doc: Doc = {
    ...was,
    ...(best ? { best } : {}),
    count,
    ...(ways.size || done.size
      ? {
          set: {
            ...was.set,
            ...(done.size ? { 'g.done': [...done].sort() } : {}),
            ...(ways.size ? { 'g.ways': [...ways].sort() } : {}),
            ...(waysWon.size ? { 'g.waysWon': [...waysWon].sort() } : {}),
          },
        }
      : {}),
  };
  const book: Book = {
    ...b,
    docs: { ...b.docs, [game]: doc },
    marks: Object.keys(marks).length ? { ...b.marks, [game]: marks } : b.marks,
    spans: spans.slice(0, KEEP_SPANS),
  };
  const fresh = KIT_EXTRAS.filter((x) => marksIn(b) < x.from && marksIn(book) >= x.from);
  for (const x of [...brought, ...fresh]) news.push({ kind: 'extra', id: x.id, name: x.name });
  return { book, news };
}

/** Of a day's list: what is done stays on it, also when the wishes have changed since. */
export const offerState = (
  s: SpanBook,
  o: Offer,
): { readonly done: boolean; readonly got: number; readonly of: number } => ({
  done: s.done.includes(o.key),
  got: s.done.includes(o.key)
    ? o.need.n
    : o.need.stat === 'games'
      ? Math.min(o.need.n, s.games.length)
      : (s.got[o.key] ?? 0),
  of: o.need.n,
});
