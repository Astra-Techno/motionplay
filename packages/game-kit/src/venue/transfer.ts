/**
 * Days and months as a file: to keep a copy, and to add several stations together on one computer.
 * The names of the players are never in it. Nothing here sends anything anywhere: `DeskSync` is only
 * the shape a later server would have, with an outbox that remembers what it has taken.
 */
import '../zodConfig';
import { z } from 'zod';
import { dayOf } from '../exhibition/tally';
import type { DeskBackend, DeskEntry } from './backend';
import type { DeskController, Who } from './controller';

const FORMAT = 'motionplay-desk';
const MOST_ENTRIES = 200_000;

const text = z.string().max(400);
const id = z.string().min(1).max(64);
const ms = z.number().min(0).max(1e13);
const paise = z.number().int().min(0).max(100_000_000);
const method = z.enum(['cash', 'upi', 'card', 'other']);
const why = z.enum(['operator', 'player_lost', 'camera', 'menu', 'between_rounds']);
const number = z.number().nullable();
const head = { id, at: ms, station: id, by: text };
const one = <K extends string, T extends z.ZodRawShape>(kind: K, shape: T) =>
  z.object({ ...head, kind: z.literal(kind), ...shape });

const charge = z.object({
  id,
  sessionId: id,
  pricePaise: paise,
  discountPaise: paise,
  duePaise: paise,
  complimentary: z.boolean(),
  reason: text,
  method: method.nullable(),
  state: z.enum(['waiting', 'confirmed', 'cancelled']),
  reference: text,
  refundedPaise: paise,
  receipt: text.nullable(),
  at: ms,
  packageName: text,
  station: id,
  confirmedAt: ms.nullable(),
});
const session = z.object({
  id,
  alias: text,
  packageId: id.nullable(),
  packageName: text,
  budgetMs: ms.nullable(),
  demo: z.boolean(),
  greeting: text,
  visitCode: text.nullable(),
});
const entry = z.object({ id, alias: text, packageId: id.nullable(), at: ms, greeting: text });

/** Every event the desk of this version writes. A file from elsewhere is believed in nothing else. */
const event = z.discriminatedUnion('kind', [
  one('session_created', { session, fromQueue: id.nullable() }),
  one('session_started', { sessionId: id }),
  one('session_paused', { sessionId: id, why }),
  one('session_resumed', { sessionId: id, why: why.optional() }),
  one('session_extended', { sessionId: id, ms, reason: text }),
  one('session_progress', { sessionId: id, playedMs: ms }),
  one('session_ended', {
    sessionId: id,
    why: z.enum(['time_up', 'operator', 'left', 'emergency', 'moved', 'lost_power']),
    playedMs: ms,
    reason: text.optional(),
  }),
  one('emergency', { on: z.boolean() }),
  one('station_command', {
    what: z.enum(['change_game', 'change_player', 'reset_station']),
    detail: text,
  }),
  one('round_played', {
    sessionId: id.nullable(),
    game: text,
    mode: text,
    level: text,
    score: z.number(),
    seconds: z.number().min(0),
    ended: z.enum(['done', 'failed', 'left', 'practice']),
    alias: text,
  }),
  one('interruption', {
    sessionId: id.nullable(),
    what: z.enum(['player_lost', 'camera', 'game_failed', 'app_restarted']),
    ms,
  }),
  one('performance', {
    game: text,
    renderFps: number,
    readingsPerSecond: number,
    latencyMs: number,
  }),
  one('charge_made', { charge }),
  one('payment_confirmed', { chargeId: id, method, reference: text, receipt: text }),
  one('charge_cancelled', { chargeId: id, reason: text }),
  one('method_corrected', { chargeId: id, from: method, method, reference: text, reason: text }),
  one('refunded', { chargeId: id, paise, method, reason: text }),
  one('queued', { entry }),
  one('queue_left', { entryId: id, reason: text }),
  one('queue_moved', { entryId: id, before: id.nullable() }),
  one('day_note', { text }),
  one('names_forgotten', { before: z.number(), codes: z.boolean() }),
  one('imported', { from: text, events: z.number() }),
  one('settings_changed', { what: z.array(text).max(50) }),
  ...(
    [
      'signed_in',
      'signed_out',
      'pin_refused',
      'pin_changed',
      'staff_removed',
      'recovery_asked',
      'recovery_cancelled',
    ] as const
  ).map((kind) => one(kind, { who: text })),
]);
const fileSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  stationId: id,
  stationName: text,
  from: ms,
  to: ms,
  entries: z
    .array(
      z.object({
        v: z.literal(1),
        station: id,
        seq: z.number().int().min(1),
        command: text.optional(),
        events: z.array(event).min(1).max(100),
      }),
    )
    .max(MOST_ENTRIES),
});

/** One file with everything that happened from `from` until before `to`. */
export async function exportDays(
  desk: Pick<DeskController, 'entries' | 'settings'>,
  from: number,
  to: number,
): Promise<{ readonly name: string; readonly text: string; readonly entries: number }> {
  const entries = await desk.entries(from, to);
  const { stationId, stationName } = desk.settings;
  const days = [...new Set([dayOf(from), dayOf(to - 1)])].join('-to-');
  const where = stationName.replace(/[^\p{L}\p{N}]+/gu, '-');
  return {
    name: `desk-${where}-${days}.json`,
    text: JSON.stringify({
      format: FORMAT,
      version: 1,
      stationId,
      stationName,
      from,
      to,
      entries,
    }),
    entries: entries.length,
  };
}

export type ImportAnswer =
  | { readonly ok: true; readonly station: string; readonly events: number }
  | { readonly ok: false; readonly why: 'no_file_of_ours' | 'not_saved' };

/** Adds another station's file. The same file twice, or two that overlap, count once. */
export async function importDays(
  desk: Pick<DeskController, 'takeIn' | 'settings' | 'change'>,
  file: string,
  who: Who | null,
): Promise<ImportAnswer> {
  let raw: unknown;
  try {
    raw = JSON.parse(file);
  } catch {
    return { ok: false, why: 'no_file_of_ours' };
  }
  const read = fileSchema.safeParse(raw);
  // An event can only speak for the station its entry belongs to.
  if (!read.success || read.data.entries.some((e) => e.events.some((v) => v.station !== e.station)))
    return { ok: false, why: 'no_file_of_ours' };
  try {
    const { entries, stationName, stationId } = read.data;
    const events = await desk.takeIn(entries as readonly DeskEntry[], stationName, who);
    const { settings } = desk;
    if (stationId !== settings.stationId)
      desk.change({
        otherStations: [
          ...settings.otherStations.filter((s) => s.id !== stationId),
          { id: stationId, name: stationName.slice(0, 30) },
        ].slice(-50),
      });
    return { ok: true, station: stationName, events };
  } catch (error) {
    console.error('[desk] import', error);
    return { ok: false, why: 'not_saved' };
  }
}

/** What a server of the studio would offer. There is none, and nothing in the app calls it. */
export interface DeskSync {
  /** Takes entries in; an entry it has already (station and seq) is no error. */
  push(entries: readonly DeskEntry[]): Promise<void>;
  /** Entries of the other stations behind the place where the last answer ended. */
  pull(
    after: string | null,
  ): Promise<{ readonly entries: readonly DeskEntry[]; readonly at: string }>;
}
const SENT = 'outbox';
/**
 * What a server does not have yet, oldest first. The place is kept only after `push` has answered,
 * so a broken line sends some entries twice and never leaves one out.
 */
export async function sendOutbox(
  log: Pick<DeskBackend, 'read'>,
  keep: Pick<DeskBackend, 'get' | 'put'>,
  sync: Pick<DeskSync, 'push'>,
  station: string,
): Promise<number> {
  let sent = 0;
  for (let at = Number((await keep.get(SENT)) ?? 0); ;) {
    const { items } = await log.read(at);
    if (!items.length) return sent;
    const own = items.map((i) => i.entry).filter((e) => e.station === station);
    if (own.length) await sync.push(own);
    sent += own.length;
    at = items.at(-1)!.n;
    await keep.put(SENT, at);
  }
}
