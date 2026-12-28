/**
 * The week's top 10. With a server (see site.config.ts) it is the same for everybody; without one
 * it holds the scores of this device only. Nicknames and points, nothing else.
 */
import { site } from '../../site.config';
import { line } from './link';

/** Tapping stars is easier than catching them with your arms, so each has its own list. */
export type How = 'moves' | 'taps';
export interface Entry {
  readonly name: string;
  readonly points: number;
}
export const shared = site.top10 !== '';
export const nickname = (text: string): string =>
  // A phone number or an address is not a nickname.
  line(text, 12)
    .replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '')
    .replace(/\d{5,}/g, '')
    .trim();

const key = (week: number, how: How) => `site.top10.${week}.${how}`;
const order = (list: readonly Entry[]): Entry[] =>
  [...list].sort((a, b) => b.points - a.points).slice(0, 10);

/** Only what looks like a list of scores. */
export function readList(raw: unknown): Entry[] {
  if (!Array.isArray(raw)) return [];
  return order(
    raw
      .map((e: unknown) => {
        const one = (typeof e === 'object' && e !== null ? e : {}) as Record<string, unknown>;
        return { name: nickname(String(one.name ?? '')), points: Math.round(Number(one.points)) };
      })
      .filter((e) => e.name && Number.isFinite(e.points) && e.points > 0),
  );
}
function own(week: number, how: How): Entry[] {
  try {
    return readList(JSON.parse(localStorage.getItem(key(week, how)) ?? '[]'));
  } catch {
    return [];
  }
}

export async function loadTop(week: number, how: How): Promise<Entry[]> {
  if (!shared) return own(week, how);
  const answer = await fetch(`${site.top10}?week=${week}&how=${how}`);
  if (!answer.ok) throw new Error('top 10: ' + answer.status);
  return readList(await answer.json());
}

export async function enter(week: number, how: How, entry: Entry): Promise<Entry[]> {
  const name = nickname(entry.name);
  if (!name) throw new Error('top 10: no name');
  if (!shared) {
    const list = order([...own(week, how), { name, points: entry.points }]);
    try {
      localStorage.setItem(key(week, how), JSON.stringify(list));
    } catch {
      /* Without storage it is shown once. */
    }
    return list;
  }
  const answer = await fetch(site.top10, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ week, how, name, points: entry.points }),
  });
  if (!answer.ok) throw new Error('top 10: ' + answer.status);
  return readList(await answer.json());
}
