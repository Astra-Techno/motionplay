/** A birthday's own page: who, when, the scores and a thank-you. All of it lives in the link. Pure. */
import { gameIds, type GameId } from '../games';
import { line, pack, unpack } from './link';

export interface Score {
  readonly name: string;
  readonly points: number;
}
export interface Party {
  /** First name only. */
  readonly child: string;
  /** Age they turn; 0 is not said. */
  readonly age: number;
  /** YYYY-MM-DD, or ''. */
  readonly date: string;
  readonly game: GameId;
  readonly scores: readonly Score[];
  readonly thanks: string;
}
export const mostScores = 10;

/** Made-up people, to show what a page looks like. */
export const sampleParty: Party = {
  child: 'Anbu',
  age: 8,
  date: '2027-01-17',
  game: 'cricket',
  scores: [
    { name: 'Kavi', points: 30 },
    { name: 'Meera', points: 26 },
    { name: 'Ravi', points: 22 },
    { name: 'Zoya', points: 16 },
    { name: 'Appa', points: 9 },
  ],
  thanks: 'Thank you for playing with me! I loved every minute.',
};

/** Keeps only what makes sense, and puts the scores in order. */
export function checkParty(raw: unknown): Party | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const child = line(r.child, 20);
  if (!child) return null;
  const age = Number(r.age);
  const date = line(r.date, 10);
  const list = Array.isArray(r.scores) ? r.scores.slice(0, mostScores) : [];
  return {
    child,
    age: Number.isInteger(age) && age > 0 && age < 120 ? age : 0,
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : '',
    game: gameIds.find((g) => g === r.game) ?? 'cricket',
    scores: list
      .map((s: unknown) => {
        const one = (typeof s === 'object' && s !== null ? s : {}) as Record<string, unknown>;
        const points = Math.round(Number(one.points));
        return {
          name: line(one.name, 16),
          points: Number.isFinite(points) ? Math.min(999_999, Math.max(0, points)) : 0,
        };
      })
      .filter((s) => s.name)
      .sort((a, b) => b.points - a.points),
    thanks: line(r.thanks, 160),
  };
}

export const packParty = (p: Party): string =>
  pack({ ...p, scores: p.scores.map((s) => ({ name: s.name, points: s.points })) });
export const unpackParty = (text: string): Party | null => checkParty(unpack(text));
