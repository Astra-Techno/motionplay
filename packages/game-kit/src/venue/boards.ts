/**
 * The best scores of this station, one list for every way a game can be played: game, mode and
 * level. Lists of different levels are never mixed. Only aliases, and only real rounds: practice
 * and broken-off rounds never come here (`countsForBoard`). Kept for a few days, on this device
 * alone. Today is the calendar day, a week begins on Monday, both by the device's own clock.
 * Pure: the storage and the time are passed in.
 */
import '../zodConfig';
import { z } from 'zod';
import { dayOf } from '../exhibition/tally';
import type { RoundReport } from '../game/report';
import { defaultStore, readStored, repaired, writeStored, type Store } from '../store/storage';

export const BOARDS_KEY = 'motionplay.boards.v1';
/** A week, and the one before it for whoever asks on a Monday. */
const KEEP_DAYS = 14;
export const BOARD_ROWS = 5;

/** What one list is about. */
export interface BoardOf {
  readonly game: string;
  readonly mode: string;
  readonly level: string;
}
export interface BoardRow {
  readonly score: number;
  /** Empty for somebody without an alias. */
  readonly alias: string;
  readonly at: number;
}
export type BoardSpan = 'day' | 'week';
export interface BoardPlaces {
  readonly day: number | null;
  readonly week: number | null;
}

const rowSchema = z.object({
  score: z.number(),
  alias: z.string().max(40).catch(''),
  at: z.number().catch(0),
});
const listSchema = z.object({
  game: z.string().max(40),
  mode: z.string().max(40).catch(''),
  level: z.string().max(40).catch('normal'),
  rows: z.array(rowSchema).max(BOARD_ROWS).catch([]),
});
const daySchema = z.object({
  /** Local day, yyyy-mm-dd. */
  day: z.string().regex(/^\d{4}-\d\d-\d\d$/),
  lists: z.array(listSchema).catch([]),
});
const schema = z.array(daySchema);
type Day = z.infer<typeof daySchema>;

const load = (store: Store | null): readonly Day[] =>
  repaired(schema, readStored(BOARDS_KEY, store) ?? [], []);
const same = (a: BoardOf, b: BoardOf): boolean =>
  a.game === b.game && a.mode === b.mode && a.level === b.level;
const best = (rows: readonly BoardRow[]): BoardRow[] =>
  // The one who was first keeps the place.
  [...rows].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, BOARD_ROWS);

/** The local days of this week so far and to come: Monday to Sunday, as yyyy-mm-dd. */
export function weekOf(ms: number): readonly string[] {
  const now = new Date(ms);
  const sinceMonday = (now.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) =>
    dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday + i).getTime()),
  );
}

export const countsForBoard = (r: Pick<RoundReport, 'ended' | 'score'>): boolean =>
  (r.ended === 'done' || r.ended === 'failed') && Number.isFinite(r.score) && r.score > 0;

export function boardRows(
  of: BoardOf,
  span: BoardSpan,
  nowMs: number,
  store: Store | null = defaultStore(),
): readonly BoardRow[] {
  const days = span === 'day' ? [dayOf(nowMs)] : weekOf(nowMs);
  return best(
    load(store)
      .filter((d) => days.includes(d.day))
      .flatMap((d) => d.lists.filter((l) => same(l, of)).flatMap((l) => l.rows)),
  );
}

/** The place a score of this moment has: 1 is the best; null when it is not on the list. */
function placeOf(rows: readonly BoardRow[], row: BoardRow): number | null {
  const at = rows.findIndex(
    (r) => r.score === row.score && r.at === row.at && r.alias === row.alias,
  );
  return at < 0 ? null : at + 1;
}

/** Adds a round that counts, and tells its place today and this week. */
export function noteBoard(
  round: BoardOf & Pick<RoundReport, 'ended' | 'score'>,
  alias: string,
  nowMs: number,
  store: Store | null = defaultStore(),
): BoardPlaces {
  if (!countsForBoard(round)) return { day: null, week: null };
  const of: BoardOf = { game: round.game, mode: round.mode, level: round.level };
  const row: BoardRow = { score: round.score, alias: alias.slice(0, 40), at: nowMs };
  const today = dayOf(nowMs);
  const days = load(store);
  const day = days.find((d) => d.day === today) ?? { day: today, lists: [] };
  const list = day.lists.find((l) => same(l, of)) ?? { ...of, rows: [] };
  const next: Day = {
    day: today,
    lists: [...day.lists.filter((l) => l !== list), { ...of, rows: best([...list.rows, row]) }],
  };
  writeStored(
    BOARDS_KEY,
    [next, ...days.filter((d) => d.day !== today)]
      .sort((a, b) => b.day.localeCompare(a.day))
      .slice(0, KEEP_DAYS),
    store,
  );
  return {
    day: placeOf(boardRows(of, 'day', nowMs, store), row),
    week: placeOf(boardRows(of, 'week', nowMs, store), row),
  };
}

/** The lists of a game that somebody is on, the one played last first. */
export function boardsOf(
  game: string,
  span: BoardSpan,
  nowMs: number,
  store: Store | null = defaultStore(),
): readonly BoardOf[] {
  const days = span === 'day' ? [dayOf(nowMs)] : weekOf(nowMs);
  const lastAt = new Map<string, { of: BoardOf; at: number }>();
  for (const d of load(store))
    if (days.includes(d.day))
      for (const { rows, ...of } of d.lists) {
        if (of.game !== game || !rows.length) continue;
        const key = JSON.stringify([of.mode, of.level]);
        const at = Math.max(...rows.map((r) => r.at), lastAt.get(key)?.at ?? 0);
        lastAt.set(key, { of, at });
      }
  return [...lastAt.values()].sort((a, b) => b.at - a.at).map((l) => l.of);
}

/**
 * The names of these lines are deleted, the scores stay: names go from the lists on the big screen
 * when they go from the desk.
 */
export function forgetAliases(
  which: (row: BoardRow) => boolean,
  store: Store | null = defaultStore(),
): void {
  const days = load(store);
  if (!days.some((d) => d.lists.some((l) => l.rows.some((r) => r.alias && which(r))))) return;
  writeStored(
    BOARDS_KEY,
    days.map((d) => ({
      ...d,
      lists: d.lists.map((l) => ({
        ...l,
        rows: l.rows.map((r) => (r.alias && which(r) ? { ...r, alias: '' } : r)),
      })),
    })),
    store,
  );
}

/** Nobody is on any list any more. */
export function clearBoards(store: Store | null = defaultStore()): void {
  writeStored(BOARDS_KEY, [], store);
}
