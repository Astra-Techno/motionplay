/**
 * Team battle: two teams take turns, a different person each time, and add up their scores. Pure.
 */
import type { Language } from './lines';
import { nightGapMs } from './turns';
import type { Wear } from './shirts';

export type TeamId = 0 | 1;
export interface Team {
  readonly name: string;
  /** Index in `shirts`. */
  readonly shirt: number;
  /** What the voice calls them. */
  readonly spoken: Readonly<Record<Language, string>>;
}
export const teams: readonly [Team, Team] = [
  { name: 'Orange', shirt: 0, spoken: { en: 'Orange team', ta: 'ஆரஞ்சு அணி' } },
  { name: 'Blue', shirt: 6, spoken: { en: 'Blue team', ta: 'நீல அணி' } },
];
/** Rounds each team plays. */
export const roundsEach = 3;

export interface Battle {
  /** Every round's score, per team. */
  readonly scores: readonly [readonly number[], readonly number[]];
  /** When the last round ended (ms). */
  readonly at: number;
}
export const newBattle: Battle = { scores: [[], []], at: 0 };

const total = (scores: readonly number[]) => scores.reduce((a, b) => a + b, 0);
export const totals = (b: Battle): readonly [number, number] => [
  total(b.scores[0]),
  total(b.scores[1]),
];
export const played = (b: Battle): number => b.scores[0].length + b.scores[1].length;
export const isOver = (b: Battle): boolean => played(b) >= roundsEach * 2;
/** Whose turn it is: they alternate, Orange first. */
export const teamUp = (b: Battle): TeamId => (played(b) % 2 === 0 ? 0 : 1);
/** The round this team plays next, from 1. */
export const roundOf = (b: Battle): number => Math.min(roundsEach, Math.floor(played(b) / 2) + 1);

export type Outcome = TeamId | 'draw' | null;
export function winner(b: Battle): Outcome {
  if (!isOver(b)) return null;
  const [a, c] = totals(b);
  return a === c ? 'draw' : a > c ? 0 : 1;
}

/** The team that is up has played; after the last round only a new battle goes on. */
export function addRound(b: Battle, score: number, at: number): Battle {
  if (isOver(b)) return b;
  const up = teamUp(b);
  const points = Math.max(0, Math.round(score));
  return {
    scores: [
      up === 0 ? [...b.scores[0], points] : b.scores[0],
      up === 1 ? [...b.scores[1], points] : b.scores[1],
    ],
    at,
  };
}

/** The team's colour; each of its players in turn is number 1, 2, 3. */
export const teamWear = (team: TeamId, round: number): Wear => ({
  shirt: teams[team].shirt,
  number: round,
});

export const teamsKey = 'wallvolley.teams.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Tonight's battle; an old or damaged one starts again. */
export function loadBattle(storage: Store | null, now: number): Battle {
  try {
    const raw = JSON.parse(storage?.getItem(teamsKey) ?? 'null') as Partial<Battle> | null;
    const at = Number(raw?.at);
    if (!raw || !Number.isFinite(at) || now - at > nightGapMs || at > now) return newBattle;
    const [a, b] = [0, 1].map((i) => {
      const list: unknown = raw.scores?.[i as TeamId];
      if (!Array.isArray(list) || list.some((n) => !Number.isFinite(n) || n < 0))
        throw new Error('damaged');
      return list as number[];
    });
    // Orange is never behind and never more than one round ahead.
    const ahead = a!.length - b!.length;
    if (ahead < 0 || ahead > 1 || a!.length > roundsEach) return newBattle;
    return { scores: [a!, b!], at };
  } catch {
    return newBattle;
  }
}
export function saveBattle(storage: Store | null, b: Battle): void {
  try {
    storage?.setItem(teamsKey, JSON.stringify(b));
  } catch {
    /* Without storage the battle lasts for this visit. */
  }
}
