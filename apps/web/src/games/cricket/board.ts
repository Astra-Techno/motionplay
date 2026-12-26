/**
 * Today's top scores, so that a queue of players has something to beat. No names and no pictures:
 * every round is "Player 1", "Player 2" and so on. Saved on this device only. Pure: the storage and
 * the time come in as arguments.
 */
export interface Entry {
  /** The player's number today. */
  readonly n: number;
  readonly runs: number;
  readonly sixes: number;
  readonly at: number;
}
export interface Board {
  /** Number of the coming player. */
  readonly next: number;
  /** Best first. */
  readonly best: readonly Entry[];
  /** When the last round ended. */
  readonly at: number;
}

export const boardKey = 'cricket.board.v1';
export const shownOnBoard = 5;
const kept = 20;
/** A board nobody has played on for this long belongs to another day. */
const dayMs = 12 * 3600_000;
export const emptyBoard: Board = Object.freeze({ next: 1, best: [], at: 0 });

type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
const count = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export function loadBoard(storage: Store, now: number): Board {
  try {
    const raw = JSON.parse(storage?.getItem(boardKey) ?? 'null') as Partial<Board> | null;
    if (!raw || !count(raw.next) || typeof raw.at !== 'number' || !Array.isArray(raw.best))
      return emptyBoard;
    if (Math.abs(now - raw.at) > dayMs) return emptyBoard;
    const best = (raw.best as Entry[]).filter(
      (e) => e && count(e.n) && count(e.runs) && count(e.sixes) && typeof e.at === 'number',
    );
    return { next: Math.max(1, raw.next), best: ranked(best), at: raw.at };
  } catch {
    return emptyBoard;
  }
}
export function saveBoard(storage: Store, board: Board): void {
  try {
    storage?.setItem(boardKey, JSON.stringify(board));
  } catch {
    /* Without storage the board lasts for this visit. */
  }
}

/** More runs first, then more sixes, then whoever got there first. */
const ranked = (list: readonly Entry[]): Entry[] =>
  [...list].sort((a, b) => b.runs - a.runs || b.sixes - a.sixes || a.at - b.at).slice(0, kept);

export interface Placed {
  readonly board: Board;
  readonly entry: Entry;
  /** 1 is the top; null below the last score that is kept. */
  readonly rank: number | null;
  /** First place, ahead of somebody else. */
  readonly top: boolean;
}

export function place(board: Board, round: Omit<Entry, 'n'>): Placed {
  const entry: Entry = { n: board.next, ...round };
  const best = ranked([...board.best, entry]);
  const i = best.indexOf(entry);
  return {
    board: { next: board.next + 1, best, at: round.at },
    entry,
    rank: i < 0 ? null : i + 1,
    top: i === 0 && best.length > 1 && round.runs > 0,
  };
}

/** What the score panel says about the top score while a player bats; '' when there is none. */
export function chase(top: number | null, runs: number, ballsLeft: number): string {
  if (!top) return '';
  if (runs > top) return 'New top score!';
  const need = top - runs + 1;
  if (need > ballsLeft * 6) return `Top score today: ${top}`;
  return `${need} more for the top score`;
}

/** 1st, 2nd, 3rd, 4th .. 11th, 12th, 13th .. 21st. */
export function ordinal(n: number): string {
  const teen = n % 100 > 10 && n % 100 < 14;
  return n + (teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'));
}
