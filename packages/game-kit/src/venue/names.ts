/**
 * What players are called lives beside the log and not in it, because the log can never be changed
 * and a name must really be deletable. Each day has a small table: the id of a session, a place in
 * the queue or a round, and its alias, greeting and visit code. An event goes to the disk without
 * them and gets them back when it is read. After "Forget" only the numbers are left. Pure.
 */
import { dayOf } from '../exhibition/tally';
import type { DeskBackend } from './backend';
import type { Ledger } from './ledger';
import type { DeskEvent } from './types';

export interface NameBits {
  /** Alias. */
  readonly a?: string;
  /** Greeting. */
  readonly g?: string;
  /** Visit code, kept only after the player's yes. */
  readonly c?: string;
}
export class Names extends Map<string, NameBits> {
  /** The first day (yyyy-mm-dd) each visit code was used, as far back as it is kept. */
  readonly firstVisits = new Map<string, string>();
}

const PREFIX = 'names.';
/** A visit code is of no use any more when nobody came back for a year. */
export const CODE_DAYS = 365;
const DAY_MS = 86_400_000;

const bits = (a: string, g: string, c: string | null): NameBits | null =>
  a || g || c ? { ...(a ? { a } : {}), ...(g ? { g } : {}), ...(c ? { c } : {}) } : null;

/** The event as it goes to the disk, and what was taken out of it. */
export function withoutName(
  event: DeskEvent,
  sessionAlias: string,
): { readonly event: DeskEvent; readonly id: string; readonly bits: NameBits | null } {
  if (event.kind === 'session_created') {
    const { alias, greeting, visitCode } = event.session;
    const session = { ...event.session, alias: '', greeting: '', visitCode: null };
    return {
      event: { ...event, session },
      id: session.id,
      bits: bits(alias, greeting, visitCode),
    };
  }
  if (event.kind === 'queued') {
    const { alias, greeting } = event.entry;
    const entry = { ...event.entry, alias: '', greeting: '' };
    return { event: { ...event, entry }, id: entry.id, bits: bits(alias, greeting, null) };
  }
  if (event.kind === 'round_played')
    // The session knows its player; only somebody else's name is worth a line of its own.
    return {
      event: { ...event, alias: '' },
      id: event.id,
      bits: event.alias === sessionAlias ? null : bits(event.alias, '', null),
    };
  return { event, id: event.id, bits: null };
}

/** The same event with its name, as far as it is still there. */
export function withName(event: DeskEvent, names: Names, sessionAlias: string): DeskEvent {
  if (event.kind === 'session_created') {
    const n = names.get(event.session.id);
    if (!n) return event;
    const session = {
      ...event.session,
      alias: n.a ?? '',
      greeting: n.g ?? '',
      visitCode: n.c ?? null,
    };
    return { ...event, session };
  }
  if (event.kind === 'queued') {
    const n = names.get(event.entry.id);
    return n
      ? { ...event, entry: { ...event.entry, alias: n.a ?? '', greeting: n.g ?? '' } }
      : event;
  }
  if (event.kind === 'round_played')
    return { ...event, alias: names.get(event.id)?.a ?? sessionAlias };
  return event;
}

export async function loadNames(backend: DeskBackend): Promise<Names> {
  const names = new Names();
  for (const [key, kept] of await backend.all(PREFIX)) {
    const day = key.slice(PREFIX.length);
    for (const [id, n] of Object.entries((kept ?? {}) as Record<string, NameBits>)) {
      names.set(id, n);
      if (n.c && day < (names.firstVisits.get(n.c) ?? '9')) names.firstVisits.set(n.c, day);
    }
  }
  return names;
}

export async function keepNames(
  backend: DeskBackend,
  at: number,
  found: readonly { readonly id: string; readonly bits: NameBits }[],
): Promise<void> {
  if (!found.length) return;
  await backend.change(PREFIX + dayOf(at), (was) => ({
    ...((was ?? {}) as Record<string, NameBits>),
    ...Object.fromEntries(found.map((f) => [f.id, f.bits])),
  }));
}

/**
 * Deletes aliases and greetings of the days before `before`, and visit codes too when asked or when
 * they are a year old. Answers what is left.
 */
export async function forgetNames(
  backend: DeskBackend,
  before: number,
  codes: boolean,
  now: number,
): Promise<Names> {
  const until = dayOf(before);
  const codesUntil = codes ? until : dayOf(now - CODE_DAYS * DAY_MS);
  for (const key of (await backend.all(PREFIX)).keys()) {
    const day = key.slice(PREFIX.length);
    if (day >= until && day >= codesUntil) continue;
    await backend.change(key, (was) => {
      const left = Object.entries((was ?? {}) as Record<string, NameBits>).flatMap(([id, n]) => {
        const kept = bits(
          day < until ? '' : (n.a ?? ''),
          day < until ? '' : (n.g ?? ''),
          day < codesUntil ? null : (n.c ?? null),
        );
        return kept ? [[id, kept] as const] : [];
      });
      return left.length ? Object.fromEntries(left) : null;
    });
  }
  return loadNames(backend);
}

/** One player asks to be forgotten: everything kept under their visit code goes. */
export async function forgetCode(backend: DeskBackend, code: string): Promise<Names> {
  for (const key of (await backend.all(PREFIX)).keys())
    await backend.change(key, (was) => {
      const left = Object.entries((was ?? {}) as Record<string, NameBits>).filter(
        ([, n]) => n.c !== code,
      );
      return left.length ? Object.fromEntries(left) : null;
    });
  return loadNames(backend);
}

/** The state again, with only those names that are still kept. */
export function renameAll(ledger: Ledger, names: Names): void {
  for (const s of ledger.sessions.values()) {
    const n = names.get(s.id);
    ledger.sessions.set(s.id, {
      ...s,
      alias: n?.a ?? '',
      greeting: n?.g ?? '',
      visitCode: n?.c ?? null,
    });
  }
  ledger.queue = ledger.queue.map((q) => {
    const n = names.get(q.id);
    return { ...q, alias: n?.a ?? '', greeting: n?.g ?? '' };
  });
  ledger.rounds = ledger.rounds.map((r) => ({
    ...r,
    alias:
      names.get(r.id)?.a ??
      (r.sessionId === null ? '' : (ledger.sessions.get(r.sessionId)?.alias ?? '')),
  }));
}
