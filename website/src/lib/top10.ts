/* global __PRIVATE__ */
/**
 * The ten best of the week (CONTRACTS.md, 3). The server gives out a round and counts what was
 * caught itself. Without a server the list holds the rounds of this device, and the page says so.
 * Nicknames and points, nothing else.
 */
import { line } from './link';

/** Tapping is easier than reaching with your arms, so each has its own list. */
export type How = 'moves' | 'taps';
export interface Entry {
  readonly name: string;
  readonly points: number;
}
export interface Top {
  readonly list: readonly Entry[];
  /** The same for everybody; false: only this device. */
  readonly shared: boolean;
}
const server = '/api/top10';
const json = { 'Content-Type': 'application/json', Accept: 'application/json' };
const soon = () => ({ signal: AbortSignal.timeout(10_000) });

export const longestName = 12;
/** Only letters, numbers and spaces of it: how it is kept and shown. */
export const nickname = (text: string): string =>
  line(text, longestName)
    .replace(/(?!\u200c|\u200d)[^\p{L}\p{M}\p{N} _.-]/gu, '')
    .replace(/\d{5,}/g, '')
    .trim();
/** A phone number or an address is no nickname. Better to say so than to change it silently. */
export const nameFits = (text: string): boolean =>
  nickname(text) !== '' &&
  nickname(text) === line(text, longestName) &&
  !/www\.|\.(com|net|org|info|in|io|me)\b/i.test(text);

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
function own(week: number, how: How): Top {
  let list: Entry[] = [];
  try {
    list = readList(JSON.parse(localStorage.getItem(key(week, how)) ?? '[]'));
  } catch {
    /* No storage, or something else in it. */
  }
  return { list, shared: false };
}

export async function loadTop(week: number, how: How): Promise<Top> {
  if (__PRIVATE__) return own(week, how);
  try {
    const answer = await fetch(`${server}?week=${week}&how=${how}`, soon());
    const raw: unknown = answer.ok ? await answer.json() : null;
    if (Array.isArray(raw)) return { list: readList(raw), shared: true };
  } catch {
    /* No server: the list of this device. */
  }
  return own(week, how);
}

/** Asked for when a round starts; '' when nobody answers, and the round counts here only. */
export async function askRound(week: number, how: How): Promise<string> {
  if (__PRIVATE__) return '';
  try {
    const answer = await fetch(`${server}/round`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ week, how }),
      ...soon(),
    });
    const said = answer.ok ? ((await answer.json()) as { token?: unknown }) : {};
    return typeof said.token === 'string' ? said.token : '';
  } catch {
    return '';
  }
}

export interface Round {
  readonly week: number;
  readonly how: How;
  readonly token: string;
  readonly points: number;
  readonly caught: readonly (readonly [id: number, at: number])[];
}
export class EntryError extends Error {
  /** `name`: another one, please. `round`: the server does not take this round any more. */
  constructor(readonly fault: 'name' | 'round' | 'offline') {
    super('top 10: ' + fault);
    this.name = 'EntryError';
  }
}
/** A round whose answer was lost, and the name it was handed in with: it may be on the list. */
let doubt = '';

export async function enter(round: Round, text: string): Promise<Top> {
  if (!nameFits(text)) throw new EntryError('name');
  const name = nickname(text);
  const { week, how, token, points, caught } = round;
  if (!token) {
    const list = order([...own(week, how).list, { name, points }]);
    try {
      localStorage.setItem(key(week, how), JSON.stringify(list));
    } catch {
      /* Without storage it is shown once. */
    }
    return { list, shared: false };
  }
  let answer: Response;
  let raw: unknown;
  try {
    answer = await fetch(server, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ token, name, caught }),
      ...soon(),
    });
    raw = await answer.json();
  } catch {
    doubt = token + name;
    throw new EntryError('offline');
  }
  if (answer.ok && Array.isArray(raw)) return { list: readList(raw), shared: true };
  if (answer.status === 422 && (raw as { error?: unknown } | null)?.error === 'name')
    throw new EntryError('name');
  if (answer.status === 422 && doubt === token + name) return loadTop(week, how);
  throw new EntryError(answer.status >= 500 || answer.status === 429 ? 'offline' : 'round');
}
