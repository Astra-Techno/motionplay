/**
 * A picture of the state, so that months of events need not be read again at every start. It is
 * kept in parts, one or more for each day, and only the days that changed are written again. The
 * head is written last and names its parts: a power cut in between leaves the old picture whole.
 * The log stays the truth: without a picture, or with a damaged one, everything is read from it.
 */
import { dayOf } from '../exhibition/tally';
import type { DeskBackend } from './backend';
import { emptyLedger, type Ledger } from './ledger';
import type { SeqRanges } from './seqs';
import type { DeskEvent } from './types';

const HEAD = 'snap';
const PART = 'snap.';
/** The app's storage takes 256 kB a value; these are characters, and some take three bytes. */
const MOST_CHARS = 80_000;

const LISTS = ['money', 'rounds', 'interruptions', 'performance'] as const;
type Kind = 'sessions' | 'charges' | (typeof LISTS)[number];
type Item = readonly [Kind, { readonly id: string }];

interface Head {
  readonly v: 1;
  readonly self: string;
  /** The last entry of the log that is in it. */
  readonly n: number;
  readonly seqs: SeqRanges;
  readonly commands: readonly string[];
  readonly parts: Readonly<Record<string, readonly string[]>>;
  readonly days: Readonly<Record<string, readonly [number, number]>>;
  readonly own: Pick<Ledger, 'queue' | 'currentId' | 'lastReceipt' | 'emergency' | 'pausedBy'>;
}
export interface Restored {
  readonly ledger: Ledger;
  readonly n: number;
  readonly seqs: SeqRanges;
  readonly commands: readonly string[];
  readonly days: Readonly<Record<string, readonly [number, number]>>;
  readonly parts: Head['parts'];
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

function itemsOf(ledger: Ledger, days: ReadonlySet<string>): Map<string, Item[]> {
  const byDay = new Map<string, Item[]>([...days].map((d) => [d, []]));
  const add = (at: number, kind: Kind, value: { readonly id: string }): void =>
    void byDay.get(dayOf(at))?.push([kind, value]);
  for (const s of ledger.sessions.values())
    add(s.createdAt, 'sessions', { ...s, alias: '', greeting: '', visitCode: null } as never);
  for (const c of ledger.charges.values()) add(c.at, 'charges', c);
  for (const kind of LISTS)
    for (const l of ledger[kind])
      add(l.at, kind, kind === 'rounds' ? ({ ...l, alias: '' } as never) : l);
  return byDay;
}

export async function saveSnapshot(
  backend: DeskBackend,
  now: Omit<Restored, 'parts'>,
  dirty: ReadonlySet<string>,
  old: Head['parts'],
): Promise<Head['parts']> {
  const parts: Record<string, readonly string[]> = { ...old };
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
    const keys = texts.map((_, i) => `${PART}${day}.${i}.${now.n}`);
    for (const [i, text] of texts.entries()) await backend.put(keys[i]!, JSON.parse(text));
    if (keys.length) parts[day] = keys;
    else delete parts[day];
  }
  const { queue, currentId, lastReceipt, emergency, pausedBy, self } = now.ledger;
  const head: Head = {
    v: 1,
    self,
    n: now.n,
    seqs: now.seqs,
    commands: now.commands,
    days: now.days,
    parts,
    own: {
      queue: queue.map((q) => ({ ...q, alias: '', greeting: '' })),
      currentId,
      lastReceipt,
      emergency,
      pausedBy,
    },
  };
  await backend.put(HEAD, head);
  const used = new Set(Object.values(parts).flat());
  const gone = Object.entries(old).flatMap(([day, keys]) =>
    dirty.has(day) ? keys.filter((k) => !used.has(k)) : [],
  );
  for (const key of gone) await backend.del(key);
  return parts;
}

/** Null without a whole one: then the log is read from its beginning. */
export async function loadSnapshot(backend: DeskBackend, self: string): Promise<Restored | null> {
  const head = (await backend.get(HEAD)) as Head | null;
  if (head?.v !== 1 || head.self !== self) return null;
  const ledger = Object.assign(emptyLedger(self), head.own);
  const all = await backend.all(PART);
  for (const day of Object.keys(head.parts).sort())
    for (const key of head.parts[day]!) {
      const part = all.get(key) as readonly Item[] | undefined;
      if (!Array.isArray(part)) return null;
      for (const [kind, value] of part as readonly Item[]) {
        if (kind === 'sessions' || kind === 'charges') ledger[kind].set(value.id, value as never);
        else ledger[kind].push(value as never);
      }
    }
  const { n, seqs, commands, days, parts } = head;
  return { ledger, n, seqs, commands, days, parts };
}
