/**
 * A picture of the state, so that months of events need not be read again at every start. It is
 * kept in parts, one or more for each day, and only the days that changed are written again. The
 * head is written last and names its parts: a power cut in between leaves the old picture whole.
 * The log stays the truth: without a picture, or with a damaged one, everything is read from it.
 *
 * At a start only the last weeks are read, and the days somebody still owes money for. An older day
 * comes when it is looked at, or when something of it changes (`loadDays`).
 */
import { dayOf } from '../exhibition/tally';
import type { DeskBackend } from './backend';
import { emptyLedger, type Ledger } from './ledger';
import type { SeqRanges } from './seqs';
import type { DeskEvent, MoneyLine, RoundLine } from './types';

const HEAD = 'snap';
const PART = 'snap.';
/** The app's storage takes 256 kB a value; these are characters, and some take three bytes. */
const MOST_CHARS = 80_000;

const LISTS = ['money', 'rounds', 'interruptions', 'performance'] as const;
type Kind = 'sessions' | 'charges' | (typeof LISTS)[number];
type Item = readonly [Kind, { readonly id: string }];

/** For each day how many parts it has, and the count of the log in their names. */
export type Parts = Readonly<Record<string, readonly [parts: number, n: number]>>;

interface Head {
  readonly v: 2;
  readonly self: string;
  /** The last entry of the log that is in it. */
  readonly n: number;
  readonly seqs: SeqRanges;
  readonly commands: readonly string[];
  readonly parts: Parts;
  readonly days: Readonly<Record<string, readonly [number, number]>>;
  /** Days that are read at every start, however old: money is still waited for. */
  readonly open: readonly string[];
  readonly own: Pick<Ledger, 'queue' | 'currentId' | 'lastReceipt' | 'emergency' | 'pausedBy'>;
}
export interface Restored {
  readonly ledger: Ledger;
  readonly n: number;
  readonly seqs: SeqRanges;
  readonly commands: readonly string[];
  readonly days: Readonly<Record<string, readonly [number, number]>>;
  /** Days that are kept but not in the ledger yet. */
  readonly unread: Set<string>;
}

const keysOf = (day: string, [parts, n]: Parts[string]): string[] =>
  Array.from({ length: parts }, (_, i) => `${PART}${day}.${i}.${n}`);

async function readHead(backend: DeskBackend, self: string): Promise<Head | null> {
  const head = (await backend.get(HEAD)) as Head | null;
  return head?.v === 2 && head.self === self ? head : null;
}

/** The days whose records this event changes. */
export function touchedDays(ledger: Ledger, event: DeskEvent): readonly string[] {
  const days = [dayOf(event.at)];
  const session = 'sessionId' in event && event.sessionId ? event.sessionId : null;
  const s = session === null ? undefined : ledger.sessions.get(session);
  if (s) days.push(dayOf(s.createdAt));
  const c = 'chargeId' in event ? ledger.charges.get(event.chargeId) : undefined;
  if (c) days.push(dayOf(c.at));
  return days;
}

/** Money back for an older day's session, a round past midnight: the day its other half lies in. */
function elsewhere(ledger: Ledger, kind: Kind, l: { readonly at: number }): string | undefined {
  const other =
    kind === 'money'
      ? ledger.charges.get((l as MoneyLine).chargeId)?.at
      : kind === 'rounds'
        ? ledger.sessions.get((l as RoundLine).sessionId ?? '')?.createdAt
        : undefined;
  if (other === undefined) return (l as { of?: string }).of;
  return dayOf(other) === dayOf(l.at) ? undefined : dayOf(other);
}
const neededBy = (part: readonly Item[]): string[] =>
  part.flatMap(([, v]) => (v as { of?: string }).of ?? []);

function itemsOf(ledger: Ledger, days: ReadonlySet<string>): Map<string, Item[]> {
  const byDay = new Map<string, Item[]>([...days].map((d) => [d, []]));
  const add = (at: number, kind: Kind, value: { readonly id: string }): void =>
    void byDay.get(dayOf(at))?.push([kind, value]);
  for (const s of ledger.sessions.values())
    add(s.createdAt, 'sessions', { ...s, alias: '', greeting: '', visitCode: null } as never);
  for (const c of ledger.charges.values()) add(c.at, 'charges', c);
  for (const kind of LISTS)
    for (const l of ledger[kind]) {
      const of = elsewhere(ledger, kind, l);
      add(l.at, kind, { ...l, ...(kind === 'rounds' ? { alias: '' } : {}), ...(of ? { of } : {}) });
    }
  return byDay;
}

/** Days with a charge nobody has paid yet, and the one of the session that runs. */
function openDays(ledger: Ledger): string[] {
  const days = new Set<string>();
  for (const c of ledger.charges.values()) if (c.state === 'waiting') days.add(dayOf(c.at));
  const s = ledger.currentId === null ? undefined : ledger.sessions.get(ledger.currentId);
  if (s) days.add(dayOf(s.createdAt));
  return [...days];
}

/**
 * Writes the days that changed. `dirty`: all since the last one of this window. False: another
 * window of this browser has a newer one already, and nothing was written.
 */
export async function saveSnapshot(
  backend: DeskBackend,
  now: Restored,
  dirty: ReadonlySet<string>,
): Promise<boolean> {
  const was = await readHead(backend, now.ledger.self);
  if (was && was.n > now.n) return false;
  const old = was?.parts ?? {};
  const parts: Record<string, Parts[string]> = { ...old };
  for (const [day, items] of itemsOf(now.ledger, dirty)) {
    const texts: string[] = [];
    let chunk: string[] = [];
    let size = 0;
    for (const item of items) {
      const text = JSON.stringify(item);
      if (size + text.length > MOST_CHARS && chunk.length) {
        texts.push(`[${chunk.join(',')}]`);
        chunk = [];
        size = 0;
      }
      chunk.push(text);
      size += text.length;
    }
    if (chunk.length) texts.push(`[${chunk.join(',')}]`);
    const keys = keysOf(day, [texts.length, now.n]);
    for (const [i, text] of texts.entries()) await backend.put(keys[i]!, JSON.parse(text));
    if (keys.length) parts[day] = [keys.length, now.n];
    else delete parts[day];
  }
  const { queue, currentId, lastReceipt, emergency, pausedBy, self } = now.ledger;
  const head: Head = {
    v: 2,
    self,
    n: now.n,
    seqs: now.seqs,
    commands: now.commands,
    days: now.days,
    parts,
    open: [
      ...new Set([...openDays(now.ledger), ...(was?.open ?? []).filter((d) => now.unread.has(d))]),
    ],
    own: {
      queue: queue.map((q) => ({ ...q, alias: '', greeting: '' })),
      currentId,
      lastReceipt,
      emergency,
      pausedBy,
    },
  };
  await backend.put(HEAD, head);
  const used = new Set(Object.entries(parts).flatMap(([day, p]) => keysOf(day, p)));
  const gone = Object.entries(old).flatMap(([day, p]) =>
    dirty.has(day) ? keysOf(day, p).filter((k) => !used.has(k)) : [],
  );
  for (const key of gone) await backend.del(key);
  return true;
}

/** Puts one part in. What the ledger has already is newer and stays. */
function takeIn(
  ledger: Ledger,
  part: readonly Item[],
  known: Record<Kind, ReadonlySet<string>>,
): void {
  for (const [kind, value] of part) {
    if (known[kind].has(value.id)) continue;
    if (kind === 'sessions' || kind === 'charges') ledger[kind].set(value.id, value as never);
    else ledger[kind].push(value as never);
  }
}
const idsOf = (ledger: Ledger): Record<Kind, ReadonlySet<string>> => ({
  sessions: new Set(ledger.sessions.keys()),
  charges: new Set(ledger.charges.keys()),
  money: new Set(ledger.money.map((l) => l.id)),
  rounds: new Set(ledger.rounds.map((l) => l.id)),
  interruptions: new Set(ledger.interruptions.map((l) => l.id)),
  performance: new Set(ledger.performance.map((l) => l.id)),
});

/**
 * The parts of these days, and of the days these need: a refund is no good without what was paid.
 * Takes what it reads out of `unread`. Throws when a part is missing.
 */
async function readParts(
  backend: DeskBackend,
  parts: Parts,
  days: readonly string[],
  unread: Set<string>,
): Promise<(readonly Item[])[]> {
  const found: (readonly Item[])[] = [];
  for (let next = [...days].sort(); next.length;) {
    const needed = new Set<string>();
    let month = '';
    let all: ReadonlyMap<string, unknown> = new Map();
    for (const day of next) {
      const has = parts[day];
      unread.delete(day);
      if (!has) continue;
      // A whole month in one question: a TV box takes some milliseconds for each.
      const ask = next.length > 3 ? day.slice(0, 7) : day;
      if (ask !== month) all = await backend.all(PART + (month = ask));
      for (const key of keysOf(day, has)) {
        const part = all.get(key) as readonly Item[] | undefined;
        if (!Array.isArray(part)) throw new Error(`no ${key}`);
        found.push(part);
        for (const d of neededBy(part)) needed.add(d);
      }
    }
    next = [...needed].filter((d) => unread.has(d)).sort();
  }
  return found;
}

/**
 * Null without a whole one: then the log is read from its beginning. `since`: older days (before
 * this yyyy-mm-dd) are left unread.
 */
export async function loadSnapshot(
  backend: DeskBackend,
  self: string,
  since = '',
): Promise<Restored | null> {
  const head = await readHead(backend, self);
  if (!head) return null;
  const ledger = Object.assign(emptyLedger(self), head.own);
  const all = Object.keys(head.parts);
  const first = all.filter((day) => day >= since || head.open.includes(day));
  const unread = new Set(all);
  const nothing = idsOf(ledger);
  try {
    for (const part of await readParts(backend, head.parts, first, unread))
      takeIn(ledger, part, nothing);
  } catch {
    return null;
  }
  inOrder(ledger);
  const { n, seqs, commands, days } = head;
  return { ledger, n, seqs, commands, days, unread };
}

/** As if everything had been read at once, oldest first. */
function inOrder(ledger: Ledger): void {
  const byTime = (a: { readonly at: number }, b: { readonly at: number }): number => a.at - b.at;
  ledger.sessions = new Map([...ledger.sessions].sort(([, a], [, b]) => a.createdAt - b.createdAt));
  ledger.charges = new Map([...ledger.charges].sort(([, a], [, b]) => byTime(a, b)));
  for (const kind of LISTS) (ledger[kind] as { at: number }[]).sort(byTime);
}

/**
 * Puts days into the ledger that were left unread, and takes them out of `unread`. Answers false,
 * without having read anything, when the picture is newer than `n`, the last entry in the ledger:
 * read the log on first, or what happened in between would count twice.
 */
export async function loadDays(
  backend: DeskBackend,
  ledger: Ledger,
  days: readonly string[],
  n: number,
  unread: Set<string>,
): Promise<boolean> {
  const head = await readHead(backend, ledger.self);
  if (!head) throw new Error('no snapshot');
  if (head.n > n) return false;
  const left = new Set(unread);
  const parts = await readParts(backend, head.parts, days, left);
  const known = idsOf(ledger);
  for (const part of parts) takeIn(ledger, part, known);
  inOrder(ledger);
  for (const day of [...unread]) if (!left.has(day)) unread.delete(day);
  return true;
}

/** The next start reads the log from its beginning. */
export const dropSnapshot = (backend: DeskBackend): Promise<void> => backend.del(HEAD);
