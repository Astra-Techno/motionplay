/**
 * Party mode's scoreboard, names and settings, and the idle timer for the attract loop.
 * Pure: storage comes in as an argument and time as durations. Everything stays on the device.
 */
import { z } from 'zod';

export const partyKey = 'skybound.party.v1';
/** Longest player name, so a name always fits one line of the board. */
export const nameLength = 16;
/** Scores kept for ranking; far more than one night needs. */
const keepEntries = 500;

export interface PartyEntry {
  readonly id: number;
  readonly name: string;
  readonly score: number;
  readonly metres: number;
  readonly coins: number;
  /** Wall-clock milliseconds, only to order ties and recent names. */
  readonly at: number;
  /** The player's photo (see `PartyPhotos`), if one was taken. */
  readonly photo?: number;
}

export interface PartyData {
  readonly entries: readonly PartyEntry[];
  /** Rounds played tonight (party rounds that reached the results screen). */
  readonly rounds: number;
  /** Feedback form shown as a QR code on the results screen; '' shows none. */
  readonly feedbackUrl: string;
  readonly nextId: number;
  /** Take a photo of each new player for the board. */
  readonly photos: boolean;
}

export const emptyParty: PartyData = Object.freeze({
  entries: [],
  rounds: 0,
  feedbackUrl: '',
  nextId: 1,
  photos: true,
});

const entrySchema = z.object({
  id: z.number().int().nonnegative(),
  name: z.string().min(1).max(nameLength),
  score: z.number().finite().nonnegative(),
  metres: z.number().finite().nonnegative(),
  coins: z.number().int().nonnegative(),
  at: z.number().finite(),
  photo: z.number().int().positive().optional(),
});
const dataSchema = z.object({
  entries: z.array(entrySchema).max(keepEntries),
  rounds: z.number().int().nonnegative(),
  feedbackUrl: z.string().max(2000),
  nextId: z.number().int().positive(),
  photos: z.boolean().default(true),
});

type Store = Pick<Storage, 'getItem' | 'setItem'> | null | undefined;

export function loadParty(storage: Store): PartyData {
  try {
    const raw = storage?.getItem(partyKey);
    if (!raw) return emptyParty;
    const parsed = dataSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return emptyParty;
    const data = parsed.data;
    const nextId = Math.max(data.nextId, ...data.entries.map((e) => e.id + 1));
    return { ...data, feedbackUrl: feedbackUrl(data.feedbackUrl) ?? '', nextId };
  } catch {
    return emptyParty;
  }
}

/** False when the device would not keep it (private mode, full storage). */
export function saveParty(storage: Store, data: PartyData): boolean {
  try {
    if (!storage) return false;
    storage.setItem(partyKey, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Best first; a tie goes to the longer run, then to whoever got there first. */
export function ranked(entries: readonly PartyEntry[]): PartyEntry[] {
  return [...entries].sort(
    (a, b) => b.score - a.score || b.metres - a.metres || a.at - b.at || a.id - b.id,
  );
}

/** 1 for the best; 0 when the entry is not on the board. */
export function rankOf(entries: readonly PartyEntry[], id: number): number {
  return ranked(entries).findIndex((e) => e.id === id) + 1;
}

export const topTen = (entries: readonly PartyEntry[]): PartyEntry[] =>
  ranked(entries).slice(0, 10);

export interface RoundResult {
  readonly name: string;
  readonly score: number;
  readonly metres: number;
  readonly coins: number;
  readonly at: number;
  readonly photo?: number;
}

export interface Placed {
  readonly data: PartyData;
  readonly entry: PartyEntry;
  readonly rank: number;
  /** First place, beating at least one earlier score of the night. */
  readonly highScore: boolean;
}

/** Adds one finished round to the board and the round count. */
export function addResult(data: PartyData, result: RoundResult): Placed {
  const entry: PartyEntry = {
    id: data.nextId,
    name: cleanName(result.name) || defaultName(data),
    score: Math.max(0, Math.floor(result.score)),
    metres: Math.max(0, Math.floor(result.metres)),
    coins: Math.max(0, Math.floor(result.coins)),
    at: result.at,
    ...(result.photo ? { photo: result.photo } : {}),
  };
  let entries = [...data.entries, entry];
  // Over the limit, the weakest older scores go first; the new one always stays.
  if (entries.length > keepEntries) {
    const drop = new Set(
      ranked(entries)
        .filter((e) => e.id !== entry.id)
        .slice(keepEntries - 1)
        .map((e) => e.id),
    );
    entries = entries.filter((e) => !drop.has(e.id));
  }
  const rank = rankOf(entries, entry.id);
  const next: PartyData = { ...data, entries, rounds: data.rounds + 1, nextId: data.nextId + 1 };
  return { data: next, entry, rank, highScore: rank === 1 && data.entries.length > 0 };
}

/** A new night: the board, the round count and the photos start again; settings stay. */
export const clearBoard = (data: PartyData): PartyData => ({
  ...data,
  entries: [],
  rounds: 0,
});

/** A night ends this long after its last round: the next round starts a new board. */
export const nightGapMs = 12 * 3600_000;

/** A new night starts by itself when the last round was long ago (photos go with the board). */
export function startNight(data: PartyData, now: number, gapMs = nightGapMs): PartyData {
  const last = Math.max(-Infinity, ...data.entries.map((e) => e.at));
  return data.entries.length && now - last > gapMs ? clearBoard(data) : data;
}

/** Photos by id, as small JPEG data URLs. Kept apart from the board, which stays small. */
export type PartyPhotos = Readonly<Record<number, string>>;
export const photosKey = 'skybound.party.photos.v1';
/** Photos kept: those of the best `keepPhotos` scores and of the newest rounds. */
export const keepPhotos = 30;
const photoSchema = z.record(
  z.string().regex(/^\d+$/),
  z
    .string()
    .max(200_000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/),
);

export function loadPhotos(storage: Store): PartyPhotos {
  try {
    const raw = storage?.getItem(photosKey);
    if (!raw) return {};
    const parsed = photoSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return {};
    return Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [Number(k), v]));
  } catch {
    return {};
  }
}

export function savePhotos(storage: Store, photos: PartyPhotos): boolean {
  try {
    if (!storage) return false;
    storage.setItem(photosKey, JSON.stringify(photos));
    return true;
  } catch {
    return false;
  }
}

/** Only photos the board can still show; `keep` ids (the coming player's) always stay. */
export function prunePhotos(
  photos: PartyPhotos,
  entries: readonly PartyEntry[],
  keep: readonly number[] = [],
): PartyPhotos {
  const wanted = new Set<number>(keep);
  for (const e of ranked(entries).slice(0, keepPhotos)) if (e.photo) wanted.add(e.photo);
  for (const e of [...entries].sort((a, b) => b.at - a.at).slice(0, 10))
    if (e.photo) wanted.add(e.photo);
  return Object.fromEntries(Object.entries(photos).filter(([id]) => wanted.has(Number(id))));
}

const fillers = /^(?:(?:no|nope|sorry|ok|okay|hi|hello|hey|um+|uh+|so|yeah|yes|well)[,.!]?\s+)+/i;
const intros =
  /^(?:(?:my|the) name(?:'s| is)|name(?:'s| is)?|i am|i'm|im|it's|it is|its|this is|call me|me)\s+/i;
const notNames = new Set(['no', 'yes', 'ok', 'okay', 'hello', 'hi', 'what', 'nothing', 'sorry']);

/**
 * A player's name from what speech recognition heard, best guess first: "my name is anu" and
 * "no, it's Ravi Kumar" give "Anu" and "Ravi Kumar". Null when none of the guesses is a name.
 */
export function nameFromSpeech(texts: readonly string[]): string | null {
  for (const text of texts) {
    let t = text
      .replace(/\p{C}/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[.?!,]+$/g, '')
      .replace(fillers, '')
      .replace(intros, '');
    t = t.replace(/\s+(?:here|please|thanks|thank you)$/i, '').trim();
    const words = t.split(' ').filter(Boolean);
    if (!words.length || words.length > 3) continue;
    if (words.some((w) => !/^[\p{L}\p{M}'-]+$/u.test(w))) continue;
    if (words.length === 1 && notNames.has(words[0]!.toLowerCase())) continue;
    const name = cleanName(
      words.map((w) => w.charAt(0).toLocaleUpperCase() + w.slice(1)).join(' '),
    );
    if (name) return name;
  }
  return null;
}

/** Trimmed, single spaces, no control characters, at most `nameLength` characters. */
export function cleanName(text: string): string {
  return [...text.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()]
    .slice(0, nameLength)
    .join('')
    .trim();
}

/** The name a new player gets when nobody picks one: the number of the coming round. */
export const defaultName = (data: PartyData): string => `Player ${data.rounds + 1}`;

/** Names played tonight, most recent first, for quick picking with a remote. */
export function recentNames(data: PartyData, count = 4): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const e of [...data.entries].sort((a, b) => b.at - a.at || b.id - a.id)) {
    const key = e.name.toLowerCase();
    if (seen.has(key) || /^Player \d+$/.test(e.name)) continue;
    seen.add(key);
    names.push(e.name);
    if (names.length === count) break;
  }
  return names;
}

/** A web address for the feedback QR code, or null if it is not one. Adds https:// if missing. */
export function feedbackUrl(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}

/**
 * Starts the attract loop after the title or results screen has had nobody in front of it for a
 * while, and stops it as soon as someone is seen or a key is pressed.
 */
export class IdleTimer {
  private idle = 0;
  private on = false;
  constructor(readonly afterMs = 20_000) {}
  get active(): boolean {
    return this.on;
  }
  /** `present`: someone is in view. Returns whether the attract loop should show. */
  update(dtMs: number, present: boolean): boolean {
    if (present) this.poke();
    else this.idle += Math.max(0, dtMs);
    if (this.idle >= this.afterMs) this.on = true;
    return this.on;
  }
  /** A key or a button press, or a round started. */
  poke(): void {
    this.idle = 0;
    this.on = false;
  }
}
