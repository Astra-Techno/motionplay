/**
 * What an exhibition day adds up to: how many groups and rounds, how long, and the best scores.
 * Numbers only. No name, no picture and nothing about a person is ever kept, and nothing leaves
 * the device. Pure: the storage and the time are passed in.
 */
import '../zodConfig';
import { z } from 'zod';
import { defaultStore, type Store } from './settings';

export const TALLY_KEY = 'motionplay.exhibitionTally.v1';
const KEEP_DAYS = 14;
const KEEP_BEST = 5;

const count = z.number().int().min(0).catch(0);
const gameSchema = z.object({
  rounds: count,
  seconds: z.number().min(0).catch(0),
  /** Best scores of the day, highest first. */
  best: z.array(z.number()).max(KEEP_BEST).catch([]),
});
const daySchema = z.object({
  /** Local day, yyyy-mm-dd. */
  day: z.string().regex(/^\d{4}-\d\d-\d\d$/),
  groups: count,
  games: z.record(z.string(), gameSchema).catch({}),
});
const schema = z.array(daySchema);

export type GameTally = z.infer<typeof gameSchema>;
export type DayTally = z.infer<typeof daySchema>;

export function dayOf(ms: number): string {
  const d = new Date(ms);
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function loadTally(store: Store | null = defaultStore()): readonly DayTally[] {
  try {
    const parsed = schema.safeParse(JSON.parse(store?.getItem(TALLY_KEY) ?? '[]'));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function save(days: readonly DayTally[], store: Store | null): void {
  try {
    store?.setItem(TALLY_KEY, JSON.stringify(days.slice(0, KEEP_DAYS)));
  } catch {
    /* full or blocked storage: the show goes on without numbers */
  }
}

const fresh = (day: string): DayTally => ({ day, groups: 0, games: {} });

function change(
  ms: number,
  store: Store | null,
  edit: (day: DayTally) => DayTally,
): readonly DayTally[] {
  const day = dayOf(ms);
  const days = loadTally(store);
  const today = days.find((d) => d.day === day) ?? fresh(day);
  const next = [edit(today), ...days.filter((d) => d.day !== day)].sort((a, b) =>
    b.day.localeCompare(a.day),
  );
  save(next, store);
  return next;
}

export const noteGroup = (ms: number, store: Store | null = defaultStore()): void =>
  void change(ms, store, (d) => ({ ...d, groups: d.groups + 1 }));

/** Adds a round, and tells its place among today's best (1 is the best), or null. */
export function noteRound(
  game: string,
  score: number,
  seconds: number,
  ms: number,
  store: Store | null = defaultStore(),
): number | null {
  let place: number | null = null;
  change(ms, store, (d) => {
    const g = d.games[game] ?? { rounds: 0, seconds: 0, best: [] };
    const above = g.best.filter((b) => b >= score).length;
    const counts = score > 0 && above < KEEP_BEST;
    if (counts) place = above + 1;
    const best = counts ? [...g.best, score].sort((a, b) => b - a).slice(0, KEEP_BEST) : g.best;
    return {
      ...d,
      games: {
        ...d.games,
        [game]: { rounds: g.rounds + 1, seconds: g.seconds + Math.max(0, seconds), best },
      },
    };
  });
  return place;
}

export function bestToday(
  game: string,
  ms: number,
  store: Store | null = defaultStore(),
): readonly number[] {
  return loadTally(store).find((d) => d.day === dayOf(ms))?.games[game]?.best ?? [];
}

export function clearTally(store: Store | null = defaultStore()): void {
  save([], store);
}
