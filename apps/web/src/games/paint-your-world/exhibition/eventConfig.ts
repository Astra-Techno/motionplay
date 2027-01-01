/**
 * What an organiser sets up for an event: words, colours, times. Kept only on this device; whatever
 * is stored or typed, only something usable comes out. Pure: the storage is passed in.
 */
import type { ThemeId } from '../celebration/stages';

export const EVENT_KEY = 'paintworld.event.v1';
export const COUNTS_KEY = 'paintworld.eventCounts.v1';
export const eventThemes: readonly ThemeId[] = [
  'birthday',
  'wedding',
  'anniversary',
  'corporate',
  'school',
  'festival',
  'launch',
];
export const minuteChoices = [1, 3, 5, 0] as const;
export const staySeconds = [15, 30, 60] as const;
export type Minutes = (typeof minuteChoices)[number];
export type StaySeconds = (typeof staySeconds)[number];

export interface EventConfig {
  /** The event runs: this device starts, ends and resets sessions by itself. */
  readonly on: boolean;
  /** What is celebrated; null shows a plain party until something is chosen. */
  readonly theme: ThemeId | null;
  readonly name: string;
  readonly welcome: string;
  readonly guests: readonly string[];
  /** The guests together, or one after the other. */
  readonly guestsTogether: boolean;
  readonly company: string;
  /** Two colours as #rrggbb; none uses the theme's. */
  readonly colours: readonly [string, string] | null;
  /** Minutes of one session, 0 without an end. */
  readonly minutes: Minutes;
  /** How long a picture stays after its painter has left. */
  readonly stay: StaySeconds;
  readonly saving: boolean;
  /** Logo and name in the corner of saved pictures and films. */
  readonly branding: boolean;
}
export const defaultEvent: EventConfig = Object.freeze({
  on: false,
  theme: null,
  name: '',
  welcome: '',
  guests: [],
  guestsTogether: false,
  company: '',
  colours: null,
  minutes: 3,
  stay: 30,
  saving: true,
  branding: true,
});
export const MOST_GUESTS = 40;

export const cleanWords = (v: unknown, most: number): string =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u001f\u007f<>]/g, ' ') // eslint-disable-line no-control-regex
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, most)
    : '';
/** Names as somebody types them: between commas, or one in a line. */
export const readGuests = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;\n]/) : [])
    .slice(0, 400)
    .map((n) => cleanWords(n, 40))
    .filter(Boolean)
    .slice(0, MOST_GUESTS);
export const readColour = (v: unknown): string | null =>
  typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v.trim())
    ? `#${v.trim().replace('#', '').toLowerCase()}`
    : null;

export function readEvent(raw: unknown): EventConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<
    Record<keyof EventConfig, unknown>
  >;
  const d = defaultEvent;
  const flag = (k: 'on' | 'guestsTogether' | 'saving' | 'branding'): boolean =>
    typeof r[k] === 'boolean' ? r[k] : d[k];
  const oneOf = <T>(v: unknown, list: readonly T[], other: T): T =>
    list.includes(v as T) ? (v as T) : other;
  const colours = Array.isArray(r.colours) ? r.colours.slice(0, 2).map(readColour) : [];
  const [one, two] = colours;
  return {
    on: flag('on'),
    theme: oneOf<ThemeId | null>(r.theme, eventThemes, null),
    name: cleanWords(r.name, 60),
    welcome: cleanWords(r.welcome, 90),
    guests: readGuests(r.guests),
    guestsTogether: flag('guestsTogether'),
    company: cleanWords(r.company, 60),
    colours: one ? [one, two ?? one] : null,
    minutes: oneOf(r.minutes, minuteChoices, d.minutes),
    stay: oneOf(r.stay, staySeconds, d.stay),
    saving: flag('saving'),
    branding: flag('branding'),
  };
}

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function loadEvent(store: Store | null): EventConfig {
  try {
    return readEvent(JSON.parse(store?.getItem(EVENT_KEY) ?? 'null'));
  } catch {
    return defaultEvent;
  }
}
/** False when this device could not keep it. */
export function saveEvent(config: EventConfig, store: Store | null): boolean {
  try {
    store?.setItem(EVENT_KEY, JSON.stringify(config));
    return store !== null;
  } catch {
    return false;
  }
}

/** What an event adds up to. Numbers only: nothing about a person. */
export interface EventCounts {
  readonly sessions: number;
  readonly pictures: number;
  readonly seconds: number;
}
export const noCounts: EventCounts = Object.freeze({ sessions: 0, pictures: 0, seconds: 0 });
export function loadCounts(store: Store | null): EventCounts {
  try {
    const raw = JSON.parse(store?.getItem(COUNTS_KEY) ?? 'null') as Partial<EventCounts> | null;
    const n = (v: unknown): number =>
      typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
    return { sessions: n(raw?.sessions), pictures: n(raw?.pictures), seconds: n(raw?.seconds) };
  } catch {
    return noCounts;
  }
}
export function saveCounts(counts: EventCounts, store: Store | null): void {
  try {
    store?.setItem(COUNTS_KEY, JSON.stringify(counts));
  } catch {
    /* full or blocked storage: the event goes on without numbers */
  }
}
export function dropEvent(store: Store | null): void {
  try {
    store?.removeItem(EVENT_KEY);
    store?.removeItem(COUNTS_KEY);
  } catch {
    /* nothing was kept then */
  }
}

/** The line below the title: guests in turn or together, then the company. `turn` counts up. */
export function lineBelow(
  c: Pick<EventConfig, 'guests' | 'guestsTogether' | 'company'>,
  turn: number,
): string {
  const { guests, company } = c;
  if (!guests.length) return company;
  if (!c.guestsTogether) return guests[turn % guests.length]!;
  // As many as one line carries; the others have their turn.
  const lines: string[] = [];
  for (const name of guests) {
    const last = lines[lines.length - 1];
    const longer = last === undefined ? name : `${last}  ·  ${name}`;
    if (last !== undefined && longer.length <= 52) lines[lines.length - 1] = longer;
    else lines.push(name);
  }
  return lines[turn % lines.length]!;
}

/** What a file really is, by its first bytes; null for everything else, above all SVG. */
export function pictureKind(bytes: Uint8Array): 'png' | 'jpeg' | 'webp' | null {
  const at = (i: number, ...list: number[]): boolean => list.every((b, k) => bytes[i + k] === b);
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'jpeg';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'webp';
  return null;
}
/** Fits into the longest side allowed, never larger than it was. */
export function fitInto(width: number, height: number, most: number): [number, number] {
  const k = Math.min(1, most / Math.max(width, height, 1));
  return [Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k))];
}
