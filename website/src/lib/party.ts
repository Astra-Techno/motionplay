/** The results page of an event: what, when, the scores and a thank-you, all in the link. Pure. */
import { gameIds, type GameId } from '../games';
import type { Local } from '../i18n';
import { line, pack, unpack } from './link';

export interface Score {
  readonly name: string;
  readonly points: number;
}
export interface Results {
  /** What the event was called. */
  readonly title: string;
  /** Who thanks: a company, a school, a family. */
  readonly host: string;
  /** YYYY-MM-DD, or ''. */
  readonly date: string;
  readonly game: GameId;
  readonly scores: readonly Score[];
  readonly thanks: string;
}
export const mostScores = 10;
export const longest = { title: 48, host: 40, name: 16, thanks: 240 } as const;

/** Made up, to show what a page looks like. */
export const sampleResults: Local<Results> = {
  en: {
    title: 'Office cricket evening',
    host: 'The organising team',
    date: '2027-01-22',
    game: 'cricket',
    scores: [
      { name: 'Kavi', points: 30 },
      { name: 'Meera', points: 26 },
      { name: 'Ravi', points: 22 },
      { name: 'Zoya', points: 16 },
      { name: 'Arun', points: 9 },
    ],
    thanks: 'Thank you for playing and for cheering each other on. The next evening is in April.',
  },
  ta: {
    title: 'அலுவலக கிரிக்கெட் மாலை',
    host: 'ஒருங்கிணைப்புக் குழு',
    date: '2027-01-22',
    game: 'cricket',
    scores: [
      { name: 'கவி', points: 30 },
      { name: 'மீரா', points: 26 },
      { name: 'ரவி', points: 22 },
      { name: 'ஜோயா', points: 16 },
      { name: 'அருண்', points: 9 },
    ],
    thanks: 'பங்கேற்றதற்கும் ஒருவரையொருவர் ஊக்குவித்ததற்கும் நன்றி. அடுத்த நிகழ்வு ஏப்ரலில்.',
  },
};

/** Keeps only what makes sense, and puts the scores in order. */
export function checkResults(raw: unknown): Results | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const title = line(r.title, longest.title);
  if (!title) return null;
  const date = line(r.date, 10);
  const list = Array.isArray(r.scores) ? r.scores.slice(0, mostScores) : [];
  return {
    title,
    host: line(r.host, longest.host),
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : '',
    game: gameIds.find((g) => g === r.game) ?? 'cricket',
    scores: list
      .map((s: unknown) => {
        const one = (typeof s === 'object' && s !== null ? s : {}) as Record<string, unknown>;
        const points = Math.round(Number(one.points));
        return {
          name: line(one.name, longest.name),
          points: Number.isFinite(points) ? Math.min(999_999, Math.max(0, points)) : 0,
        };
      })
      .filter((s) => s.name)
      .sort((a, b) => b.points - a.points),
    thanks: line(r.thanks, longest.thanks),
  };
}

export const packResults = (r: Results): string => pack(r);
export const unpackResults = (text: string): Results | null => checkResults(unpack(text));
