/**
 * The desk of this device: the one place where sessions, money and the queue change. Every change
 * is an event that is safe on the disk before the answer is "ok"; the state is worked out from them
 * (`ledger.ts`). The operator's page, the game page, and an operator's phone all use this one.
 *
 * Two windows of one browser (the desk on the laptop, the game on the TV) share the same log: each
 * reads on when the other has written, and orders to the game reach it in the other window.
 */
import { ref, shallowRef, type Ref } from 'vue';
import { exportDiagnostics, type DiagnosticsExport } from '../diag/collector';
import { dayOf } from '../exhibition/tally';
import { createStore, type LocalStore, type Store } from '../store/local';
import { forgetAliases } from './boards';
import {
  bestBackend,
  filling,
  isEntry,
  memoryBackend,
  type DeskBackend,
  type DeskEntry,
  type DeskRoom,
} from './backend';
import { apply, emptyLedger, type Ledger } from './ledger';
import {
  forgetCode,
  forgetNames,
  keepNames,
  loadNames,
  Names,
  renameAll,
  withName,
  withoutName,
  type NameBits,
} from './names';
import { decide } from './rules';
import { Seqs } from './seqs';
import { defaultStudio, sellable, STUDIO_KEY, studioSchema, type StudioSettings } from './settings';
import { dropSnapshot, loadDays, loadSnapshot, saveSnapshot, touchedDays } from './snapshot';
import { studioStore } from './store';
import type {
  CommandAnswer,
  DeskCommand,
  DeskEvent,
  DeskEventBody,
  DeskState,
  Role,
  StationView,
  StudioSession,
  WaitReason,
} from './types';

export type Who = { readonly role: Role; readonly name: string };
export type DeskChange = 'session' | 'queue' | 'money' | 'settings' | 'command';
/** What only the game page knows, told about once a second while it is open. */
export interface StationLive {
  readonly sessionId: string | null;
  /** What the group's clock says now. */
  readonly playedMs: number;
  readonly waiting: readonly WaitReason[];
  readonly camera: StationView['camera'];
  readonly game: StationView['game'];
  readonly warnings: readonly string[];
}
/** Why the desk can't be trusted to remember: shown in red on every page of it. */
export type DeskTrouble =
  | ''
  /** The last change could not be written. */
  | 'not_saved'
  /** This device keeps nothing at all: it works until the page is closed. */
  | 'memory_only'
  /** What was written can't be read. */
  | 'broken';

export interface DeskController {
  /** The events are read, and the state is the real one. */
  readonly ready: Promise<void>;
  readonly state: Readonly<Ref<DeskState>>;
  /** Reactive. Changed with `change`. */
  readonly settings: Readonly<StudioSettings>;
  readonly trouble: Readonly<Ref<DeskTrouble>>;
  /** False: it works now, but could not be remembered. */
  change(change: Partial<StudioSettings>, who?: Who | null): boolean;
  /** This station's current one, with the time played until now. */
  session(): StudioSession | null;
  view(): StationView;
  /** `commandId`: the same one twice does nothing the second time, also after a restart. */
  run(command: DeskCommand, who: Who | null, commandId?: string): Promise<CommandAnswer>;
  /** What happens by itself: rounds, interruptions, progress, the end of the time. */
  note(body: DeskEventBody, who?: Who | null): void;
  /** The game page says how it is. Nothing for five seconds means no game is open. */
  live(now: StationLive | null): void;
  setLicence(licence: StationView['licence']): void;
  onChange(cb: (what: DeskChange, command?: DeskCommand) => void): () => void;
  /** Everything noted so far is written, or has failed. */
  settled(): Promise<void>;
  /**
   * Older days are left on the disk until somebody looks at them. After this, those of the span
   * are in the state. Nothing to do for the last weeks: they are always there.
   */
  reach(span: { readonly from: number; readonly to: number }): Promise<void>;
  /** The trail of one day (yyyy-mm-dd), of every station known here, oldest first. */
  trail(day: string): Promise<readonly DeskEvent[]>;
  /** The entries of the log with an event in this time, without names. */
  entries(from: number, to: number): Promise<readonly DeskEntry[]>;
  /** Takes in entries of this or another station; those known already are left out. */
  takeIn(entries: readonly DeskEntry[], from: string, who?: Who | null): Promise<number>;
  /** Deletes aliases and greetings older than `before`, and with `codes` the visit codes too. */
  forget(before: number, codes: boolean, who?: Who | null): Promise<void>;
  forgetVisitCode(code: string, who?: Who | null): Promise<void>;
  /** The number of the first entry that was changed from outside; null: the log is whole. */
  verify(): Promise<number | null>;
  /** Small values beside the log, such as the PINs. */
  readonly keep: Pick<DeskBackend, 'get' | 'put' | 'del'>;
  readonly storage: () => DeskBackend['kind'] | null;
  /** How full the place is where all of this is kept; null where nobody can say. */
  readonly room: Readonly<Ref<DeskRoom | null>>;
}

/** What BroadcastChannel gives; a test passes its own. */
export interface DeskChannel {
  postMessage(message: unknown): void;
  onmessage: ((e: MessageEvent) => void) | null;
}
export interface DeskOptions {
  readonly backend?: () => Promise<DeskBackend>;
  /** The device's shared settings, or a storage to read them from. */
  readonly settings?: LocalStore<StudioSettings>;
  readonly store?: Store;
  readonly now?: () => number;
  readonly id?: () => string;
  readonly games?: () => readonly { readonly id: string; readonly name: string }[];
  readonly app?: string;
  readonly channel?: DeskChannel | null;
  readonly diagnostics?: () => DiagnosticsExport | null;
  /** How long after a failed write the notes are tried again, ms. */
  readonly retryMs?: number;
  /** How long between two pieces of closing old months, ms. */
  readonly tidyMs?: number;
}

const COMMANDS_KEPT = 400;
const SNAPSHOT_AFTER = 300;
const LIVE_MS = 5000;
/** A session nobody touched for so long was cut off by a power cut or a closing time. */
export const LOST_MS = 12 * 3600_000;
/** The first day of last month: from here on everything is in the state from the start. */
export function recentDay(now: number): string {
  const d = new Date(now);
  return dayOf(new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime());
}
/** One window of this browser at a time; where the browser can't say, there is only one. */
async function alone<T>(name: string, work: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks as LockManager | undefined;
  return locks ? await locks.request(name, work) : work();
}
const PROGRESS = 'progress';
const SETTINGS = 'settings';
const NO_LIVE: StationLive = {
  sessionId: null,
  playedMs: 0,
  waiting: [],
  camera: { state: 'off', line: '' },
  game: null,
  warnings: [],
};

export function randomId(): string {
  const c = globalThis.crypto as Crypto;
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  // A page on a plain http address has no randomUUID, but the same random numbers.
  return [...c.getRandomValues(new Uint8Array(16))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const MONEY: readonly DeskEvent['kind'][] = [
  'charge_made',
  'payment_confirmed',
  'charge_cancelled',
  'method_corrected',
  'refunded',
];
const QUEUE: readonly DeskEvent['kind'][] = ['queued', 'queue_left', 'queue_moved'];

export function createDesk(options: DeskOptions = {}): DeskController {
  const now = options.now ?? (() => Date.now());
  const id = options.id ?? randomId;
  const games = options.games ?? (() => []);
  const channel = options.channel ?? null;
  const diagnostics = options.diagnostics ?? exportDiagnostics;
  const kept =
    options.settings ??
    createStore<StudioSettings>(STUDIO_KEY, studioSchema, defaultStudio, options.store ?? null);
  const settings = kept.state;

  let backend: DeskBackend = memoryBackend();
  let opened = false;
  let ledger: Ledger = emptyLedger(settings.stationId);
  const state = shallowRef<DeskState>(ledger);
  const trouble = ref<DeskTrouble>('');
  let names = new Names();
  let seqs = new Seqs();
  let commands: string[] = [];
  let known = new Set<string>();
  /** The events taken in last, and of those the ones that waited and are on the disk now. */
  const recent = new Set<string>();
  const arrived = new Set<string>();
  /** The last write gave no answer or failed: look first whether it arrived. */
  let unsure = false;
  /** The first and the last entry of each day, to find a day again. */
  let days: Record<string, [number, number]> = {};
  /** The last entry of the log that is in the state. */
  let n = 0;
  let snapshotAt = 0;
  const dirty = new Set<string>();
  /** Older days that are on the disk but not in the state. */
  let unread = new Set<string>();
  /** An older day could not be read, so a new snapshot would leave something out: none is made. */
  let patchy = false;
  let licence: StationView['licence'] = { state: 'off', until: null };
  const room = ref<DeskRoom | null>(null);
  const livePart = shallowRef<{ now: StationLive; at: number }>({ now: NO_LIVE, at: 0 });
  const listeners = new Set<(what: DeskChange, command?: DeskCommand) => void>();
  /** Notes that are not on the disk yet, in order. */
  const notes: { readonly event: DeskEvent; applied: boolean }[] = [];
  let retry: ReturnType<typeof setTimeout> | undefined;

  const tell = (what: DeskChange, command?: DeskCommand): void => {
    for (const cb of [...listeners]) {
      try {
        cb(what, command);
      } catch (error) {
        console.error('[desk]', error);
      }
    }
  };
  const show = (): void => void (state.value = { ...ledger, firstVisits: names.firstVisits });
  const byOf = (who: Who | null | undefined): string =>
    who ? `${who.role}:${who.name}` : 'system';
  const eventOf = (body: DeskEventBody, by: string, at = now()): DeskEvent => ({
    id: id(),
    at,
    station: settings.stationId,
    by,
    ...body,
  });
  const live = (): StationLive =>
    now() - livePart.value.at <= LIVE_MS ? livePart.value.now : NO_LIVE;
  const currentSession = (): StudioSession | null =>
    ledger.currentId === null ? null : (ledger.sessions.get(ledger.currentId) ?? null);
  function playedNow(): number | null {
    const s = currentSession();
    const l = livePart.value.now;
    return s && l.sessionId === s.id ? Math.round(l.playedMs) : null;
  }
  const aliasOf = (event: DeskEvent): string =>
    event.kind === 'round_played' && event.sessionId !== null
      ? (ledger.sessions.get(event.sessionId)?.alias ?? '')
      : '';

  /** One event into the state. Answers what it changed. */
  function takeEvent(event: DeskEvent): DeskChange | null {
    for (const d of touchedDays(ledger, event)) {
      dirty.add(d);
      patchy ||= unread.has(d); // it could not be read when it was needed
    }
    apply(ledger, withName(event, names, aliasOf(event)));
    recent.add(event.id);
    if (recent.size > 2000) recent.delete(recent.values().next().value!);
    if (MONEY.includes(event.kind)) return 'money';
    if (QUEUE.includes(event.kind)) return 'queue';
    return 'session';
  }
  /** One entry of the log into the state; false when it was there already. */
  function take(entry: DeskEntry, number: number): Set<DeskChange> {
    const changes = new Set<DeskChange>();
    n = Math.max(n, number);
    if (!isEntry(entry) || !seqs.add(entry.station, entry.seq)) return changes;
    if (entry.command !== undefined) {
      commands.push(entry.command);
      known.add(entry.command);
      if (commands.length > COMMANDS_KEPT) known.delete(commands.shift()!);
    }
    for (const event of entry.events) {
      const day = dayOf(event.at);
      const range = days[day] ?? [number, number];
      days[day] = [Math.min(range[0], number), Math.max(range[1], number)];
      // A note counts already while it waits to be written; here it has arrived.
      if (recent.has(event.id)) {
        arrived.add(event.id);
        continue;
      }
      const what = takeEvent(event);
      if (what) changes.add(what);
    }
    return changes;
  }
  function changed(changes: ReadonlySet<DeskChange>): void {
    if (!changes.size) return;
    show();
    for (const what of changes) tell(what);
  }

  /** These older days into the state. The log is read on first where the snapshot is newer. */
  async function readDays(wanted: readonly string[]): Promise<void> {
    const find = wanted.filter((d) => unread.has(d));
    if (!find.length) return;
    try {
      for (let tries = 0; !(await loadDays(backend, ledger, find, n, unread)); tries++) {
        if (tries > 3) throw new Error('the snapshot is always newer');
        await catchUp();
      }
    } catch (error) {
      // The log has it all: without this snapshot the next start reads everything from there.
      patchy = true;
      await dropSnapshot(backend).catch(() => undefined);
      throw error;
    }
    renameAll(ledger, names);
    show();
  }
  /**
   * Whatever these events change has to be in the state before they are counted: a refund for a
   * session of last spring, or another station's file with old days.
   */
  async function makeRoomFor(events: readonly DeskEvent[]): Promise<void> {
    if (!unread.size) return;
    const days = new Set<string>();
    const made = new Set<string>();
    for (const e of events) {
      days.add(dayOf(e.at));
      if (e.kind === 'session_created') made.add(e.session.id);
      if (e.kind === 'charge_made') made.add(e.charge.id);
    }
    await readDays([...days]);
    const known = (e: DeskEvent): boolean => {
      const session = 'sessionId' in e ? e.sessionId : null;
      const charge = 'chargeId' in e ? e.chargeId : null;
      return (
        (session === null || made.has(session) || ledger.sessions.has(session)) &&
        (charge === null || made.has(charge) || ledger.charges.has(charge))
      );
    };
    // Nobody knows its day: the newest first, a month at a time.
    while (unread.size && !events.every(known)) {
      const month = [...unread].sort().at(-1)!.slice(0, 7);
      await readDays([...unread].filter((d) => d.startsWith(month)));
    }
  }

  /** What another window wrote meanwhile. */
  async function catchUp(): Promise<void> {
    const changes = new Set<DeskChange>();
    let renamed = false;
    for (let more = true; more;) {
      const got = await backend.read(n);
      if (got.items.length && !renamed) {
        names = await loadNames(backend);
        renamed = true;
      }
      for (const { n: number, entry } of got.items) {
        if (unread.size && isEntry(entry)) await makeRoomFor(entry.events);
        for (const c of take(entry, number)) changes.add(c);
      }
      more = got.more && got.items.length > 0;
    }
    changed(changes);
  }

  /** Names first: an event whose name was lost would be a session of nobody. */
  async function write(events: readonly DeskEvent[], command?: string): Promise<'ok' | 'behind'> {
    const found: { id: string; bits: NameBits }[] = [];
    const plain = events.map((e) => {
      const without = withoutName(e, aliasOf(e));
      if (without.bits) found.push({ id: without.id, bits: without.bits });
      return without.event;
    });
    const entry: DeskEntry = {
      v: 1,
      station: settings.stationId,
      seq: seqs.next(settings.stationId),
      ...(command === undefined ? {} : { command }),
      events: plain,
    };
    await makeRoomFor(plain);
    await keepNames(backend, events[0]!.at, found);
    unsure = true;
    const number = await backend.append(entry, n);
    unsure = false;
    if (number === 'behind') return 'behind';
    for (const f of found) names.set(f.id, f.bits);
    if (trouble.value === 'not_saved') trouble.value = '';
    const changes = take(entry, number);
    channel?.postMessage({ t: 'entries' });
    changed(changes);
    return 'ok';
  }

  /** Everything that changes the log, one after the other. */
  let line: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const next = line.then(work, work);
    line = next.catch(() => undefined);
    return next;
  };
  function failed(error: unknown): void {
    console.error('[desk] not saved', error);
    if (trouble.value === '') trouble.value = 'not_saved';
    if (notes.length && retry === undefined)
      retry = setTimeout(() => {
        retry = undefined;
        void inTurn(flush).catch(() => undefined);
      }, options.retryMs ?? 5000);
  }

  /** The notes onto the disk. Throws when that fails; they still count in the state, and wait. */
  async function flush(): Promise<void> {
    if (!opened) throw new Error('the log can not be read');
    try {
      if (unsure) await catchUp();
      while (notes.length) {
        if (arrived.delete(notes[0]!.event.id)) {
          notes.shift();
          continue;
        }
        const batch = notes.slice(0, 20).map((w) => w.event);
        if ((await write(batch)) === 'behind') await catchUp();
        else {
          for (const e of batch) arrived.delete(e.id);
          notes.splice(0, batch.length);
        }
      }
    } catch (error) {
      for (const note of notes)
        if (!note.applied) {
          note.applied = true;
          const what = takeEvent(note.event);
          if (what) changed(new Set([what]));
        }
      failed(error);
      throw error;
    }
  }

  async function obey(
    command: DeskCommand,
    who: Who | null,
    commandId: string,
  ): Promise<CommandAnswer> {
    await ready;
    if (known.has(commandId)) return { ok: true };
    try {
      await flush();
      // Money of a day that was not looked at yet: a refund from the operator's phone, say.
      if ('chargeId' in command && !ledger.charges.has(command.chargeId))
        await makeRoomFor([{ ...command, kind: 'charge_cancelled' } as unknown as DeskEvent]);
      for (let tries = 0; tries < 8; tries++) {
        const was = currentSession()?.id ?? null;
        const at = now();
        const decision = decide(ledger, command, who, {
          settings,
          licence: licence.state,
          now: at,
          id,
          games: games().map((g) => g.id),
          playedMs: playedNow(),
        });
        if (!decision.ok) return decision;
        if (decision.events.length) {
          const by = who ? byOf(who) : 'visitor';
          const events = decision.events.map((body) => eventOf(body, by, at));
          if ((await write(events, commandId)) === 'behind') {
            await catchUp();
            if (known.has(commandId)) return { ok: true };
            continue;
          }
        }
        tell('command', command);
        channel?.postMessage({ t: 'command', command: JSON.parse(JSON.stringify(command)) });
        if (was !== null && ledger.currentId === null) afterSession();
        return { ok: true };
      }
      return { ok: false, why: 'not_saved' };
    } catch (error) {
      failed(error);
      // Perhaps only the answer was lost: then the next try finds it and does nothing twice.
      await catchUp().catch(() => undefined);
      return known.has(commandId) ? { ok: true } : { ok: false, why: 'not_saved' };
    }
  }

  /** As the table of names does it: whole days, those before the day of `before`. */
  function forgetOnBoards(before: number): void {
    const until = dayOf(before);
    forgetAliases((r) => dayOf(r.at) < until, options.store);
  }
  let tidied = '';
  /** Names that are old enough go by themselves: at the start, and each day a device stays on. */
  async function forgetOld(): Promise<void> {
    const today = dayOf(now());
    if (settings.forgetDays <= 0 || tidied === today) return;
    const before = now() - settings.forgetDays * 86_400_000;
    names = await forgetNames(backend, before, false, now());
    forgetOnBoards(before);
    tidied = today;
    renameAll(ledger, names);
    show();
  }

  // ---- The log's old months, and the room that is left
  let packing: ReturnType<typeof setTimeout> | undefined;
  /**
   * Closes the months before the last one into packs, a small piece at a time and only while nobody
   * plays. Everything that reads the log reads through them, so the trail, the files and the
   * numbers stay as they were.
   */
  function tidyLog(): void {
    clearTimeout(packing);
    packing = setTimeout(
      () =>
        void inTurn(async () => {
          room.value = (await backend.room?.()) ?? null;
          if (!backend.pack || ledger.currentId !== null || snapshotAt === 0) return;
          const keep = recentDay(now());
          // The days overlap a little in the log: nothing of a day that stays is taken.
          const before = Math.min(
            snapshotAt,
            ...Object.entries(days).map(([day, [first]]) => (day >= keep ? first - 1 : Infinity)),
          );
          if ((await backend.pack(before)) > 0) tidyLog();
        }).catch((error: unknown) => console.warn('[desk] the old months', error)),
      options.tidyMs ?? 3000,
    );
  }

  /** A session is over: how well the game ran, and now and then a new snapshot. */
  function afterSession(): void {
    const d = diagnostics();
    if (d)
      note({
        kind: 'performance',
        game: d.game,
        renderFps: d.session.renderFps?.avg ?? null,
        readingsPerSecond: d.session.readingsPerSecond?.avg ?? null,
        latencyMs: d.session.latencyEstimateMs?.avg ?? null,
      });
    void inTurn(forgetOld).catch((error: unknown) => console.warn('[desk] names', error));
    // The line above is a note that waits to be written, and a snapshot takes no notes in.
    void inTurn(async () => {
      await flush();
      await snapshotNow();
      tidyLog();
    }).catch((error: unknown) => console.warn('[desk] snapshot', error));
  }
  async function snapshotNow(): Promise<void> {
    if (!opened || n - snapshotAt < SNAPSHOT_AFTER || notes.length || patchy) return;
    const changedDays = new Set(dirty);
    dirty.clear();
    try {
      const now = { ledger, n, seqs: seqs.toJSON(), commands, days, unread };
      // Another window may be at it too; then its snapshot does, and ours comes the next time.
      const saved = await alone('motionplay.desk.snapshot', () =>
        saveSnapshot(backend, now, changedDays),
      );
      if (saved) snapshotAt = n;
      else for (const d of changedDays) dirty.add(d);
    } catch (error) {
      for (const d of changedDays) dirty.add(d);
      throw error;
    }
  }

  function note(body: DeskEventBody, who?: Who | null): void {
    if (body.kind === 'session_progress') return noteProgress(body.sessionId, body.playedMs);
    const event = eventOf(body, byOf(who));
    void ready.then(() => {
      const ended = body.kind === 'session_ended' && body.sessionId === ledger.currentId;
      notes.push({ event, applied: false });
      void inTurn(flush)
        .then(() => ended && afterSession())
        .catch(() => undefined);
    });
  }
  /**
   * Written over and over in one small place and not into the log, which would otherwise be mostly
   * this. Every pause, extension and end carries the time into the log.
   */
  const progress = (sessionId: string, playedMs: number): boolean =>
    apply(ledger, eventOf({ kind: 'session_progress', sessionId, playedMs }, 'system'));
  function noteProgress(sessionId: string, playedMs: number): void {
    void ready.then(() => {
      progress(sessionId, playedMs);
      show();
      void inTurn(() => backend.put(PROGRESS, { sessionId, playedMs, at: now() })).catch(failed);
    });
  }

  async function open(): Promise<void> {
    try {
      backend = await (options.backend ?? bestBackend)();
      if (backend.kind === 'memory' && !options.backend) trouble.value = 'memory_only';
      // The settings have a second copy beside the log: one of the two may have been lost.
      const copy = await backend.get(SETTINGS);
      if (!settings.stationId && copy) Object.assign(settings, studioSchema.parse(copy));
      if (!settings.stationId) settings.stationId = id();
      kept.save();
      await backend.put(SETTINGS, settings);
      names = await loadNames(backend);
      const old = await loadSnapshot(backend, settings.stationId, recentDay(now())).catch(
        () => null,
      );
      ledger = old?.ledger ?? emptyLedger(settings.stationId);
      if (old) {
        n = snapshotAt = old.n;
        seqs = new Seqs(old.seqs);
        commands = [...old.commands];
        known = new Set(commands);
        days = { ...old.days } as typeof days;
        unread = old.unread;
        renameAll(ledger, names);
      }
      await catchUp();
      const last = (await backend.get(PROGRESS)) as {
        sessionId: string;
        playedMs: number;
        at: number;
      } | null;
      if (last) progress(last.sessionId, last.playedMs);
      opened = true;
      show();
      const s = currentSession();
      const heard = Math.max(
        s?.createdAt ?? 0,
        last?.sessionId === s?.id ? (last?.at ?? 0) : 0,
        ...ledger.rounds.slice(-1).map((r) => r.at),
      );
      if (s && now() - heard > LOST_MS) {
        const body = { kind: 'session_ended', sessionId: s.id, why: 'lost_power' } as const;
        notes.push({
          event: eventOf({ ...body, playedMs: s.playedMs }, 'system'),
          applied: false,
        });
        await flush().catch(() => undefined);
      }
      await forgetOld();
      await snapshotNow().catch((error: unknown) => console.warn('[desk] snapshot', error));
      tidyLog();
    } catch (error) {
      console.error('[desk] the log can not be read', error);
      trouble.value = 'broken';
    }
  }
  const ready = open();

  if (channel)
    channel.onmessage = (e) => {
      const m = e.data as { t?: string; command?: DeskCommand; live?: StationLive | null };
      if (m.t === 'entries') void ready.then(() => inTurn(catchUp)).catch(failed);
      else if (m.t === 'command' && m.command) {
        const { command } = m;
        // First the state, then the order that came from it.
        void ready.then(() => inTurn(catchUp)).then(() => tell('command', command), failed);
      } else if (m.t === 'live') livePart.value = { now: m.live ?? NO_LIVE, at: now() };
      else if (m.t === 'settings') {
        kept.reload();
        tell('settings');
      }
    };

  function view(): StationView {
    const l = live();
    const own = state.value;
    const s = session();
    const names = games();
    const offered = settings.games.length
      ? names.filter((g) => settings.games.includes(g.id))
      : names;
    return {
      station: {
        id: settings.stationId,
        name: settings.stationName,
        app: options.app ?? '',
      },
      at: now(),
      camera: l.camera,
      game: l.game,
      session: s && {
        id: s.id,
        alias: s.alias,
        packageName: s.packageName,
        state: s.state,
        demo: s.demo,
        budgetMs: s.budgetMs,
        playedMs: s.playedMs,
        remainingMs: s.budgetMs === null ? null : Math.max(0, s.budgetMs - s.playedMs),
        waiting: [...new Set([...own.pausedBy, ...(l.sessionId === s.id ? l.waiting : [])])],
        unpaid: [...own.charges.values()].some(
          (c) => c.sessionId === s.id && c.state === 'waiting',
        ),
      },
      queue: own.queue,
      games: offered.map(({ id, name }) => ({ id, name })),
      packages: settings.packages.filter(sellable).map((p) => ({ ...p })),
      emergency: own.emergency,
      licence,
      warnings: [
        ...(trouble.value ? [`storage:${trouble.value}`] : []),
        ...(filling(room.value) ? ['storage:filling'] : []),
        ...l.warnings,
      ],
    };
  }
  function session(): StudioSession | null {
    const { currentId, sessions } = state.value;
    const s = currentId === null ? undefined : sessions.get(currentId);
    if (!s) return null;
    const playedMs = Math.max(s.playedMs, playedNow() ?? 0);
    const over = s.state === 'running' && s.budgetMs !== null && playedMs >= s.budgetMs;
    return { ...s, playedMs, state: over ? 'ending' : s.state };
  }

  const running = new Map<string, Promise<CommandAnswer>>();
  async function entriesBetween(from: number, to: number): Promise<DeskEntry[]> {
    const ranges = Object.entries(days)
      .filter(([day]) => day >= dayOf(from) && day <= dayOf(to))
      .map(([, range]) => range);
    const found: DeskEntry[] = [];
    const last = Math.max(0, ...ranges.map((r) => r[1]));
    for (let at = Math.min(last, ...ranges.map((r) => r[0] - 1)); at < last;) {
      const got = await backend.read(at);
      if (!got.items.length) break;
      for (const { n: number, entry } of got.items) {
        at = number;
        if (number <= last && isEntry(entry) && entry.events.some((e) => e.at >= from && e.at < to))
          found.push(entry);
      }
    }
    return found;
  }

  return {
    ready,
    state,
    settings,
    trouble,
    change(change, who) {
      const was = JSON.stringify(settings);
      const ok = kept.set(change);
      if (JSON.stringify(settings) === was) return ok;
      void ready.then(() => inTurn(() => backend.put(SETTINGS, settings))).catch(failed);
      channel?.postMessage({ t: 'settings' });
      note({ kind: 'settings_changed', what: Object.keys(change) }, who);
      tell('settings');
      return ok;
    },
    session,
    view,
    run(command, who, commandId = id()) {
      const going = running.get(commandId);
      if (going) return going;
      const answer = ready
        .then(() => inTurn(() => obey(command, who, commandId)))
        .finally(() => running.delete(commandId));
      running.set(commandId, answer);
      return answer;
    },
    note,
    live(l) {
      livePart.value = { now: l ?? NO_LIVE, at: now() };
      channel?.postMessage({ t: 'live', live: l });
    },
    setLicence(l) {
      licence = l;
      show();
    },
    onChange(cb) {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    settled: async () => {
      await ready;
      await new Promise((done) => setTimeout(done, 0));
      await line;
    },
    reach: async ({ from, to }) => {
      await ready;
      const [first, last] = [dayOf(from), dayOf(to - 1)];
      const wanted = (): string[] => [...unread].filter((d) => d >= first && d <= last);
      if (wanted().length) await inTurn(() => readDays(wanted()));
    },
    room,
    async trail(day) {
      await ready;
      const [y, m, d] = day.split('-').map(Number) as [number, number, number];
      const from = new Date(y, m - 1, d).getTime();
      const to = new Date(y, m - 1, d + 1).getTime();
      return (await entriesBetween(from, to))
        .flatMap((e) => e.events)
        .filter((e) => e.at >= from && e.at < to)
        .map((e) => withName(e, names, aliasOf(e)));
    },
    async entries(from, to) {
      await ready;
      return entriesBetween(from, to);
    },
    takeIn: (entries, from, who) =>
      inTurn(async () => {
        await ready;
        await flush();
        let events = 0;
        const changes = new Set<DeskChange>();
        for (const entry of entries) {
          if (seqs.has(entry.station, entry.seq)) continue;
          await makeRoomFor(entry.events);
          let number = await backend.append(entry, n);
          while (number === 'behind') {
            await catchUp();
            number = await backend.append(entry, n);
          }
          for (const c of take(entry, number)) changes.add(c);
          events += entry.events.length;
        }
        channel?.postMessage({ t: 'entries' });
        changed(changes);
        if (events) note({ kind: 'imported', from, events }, who);
        return events;
      }),
    forget: (before, codes, who) =>
      inTurn(async () => {
        await ready;
        names = await forgetNames(backend, before, codes, now());
        forgetOnBoards(before);
        renameAll(ledger, names);
        show();
        note({ kind: 'names_forgotten', before, codes }, who);
        tell('session');
      }),
    forgetVisitCode: (code, who) =>
      inTurn(async () => {
        await ready;
        // Somebody else with the same made-up name loses it on the lists too: better than one left.
        const theirs = new Set([...names.values()].filter((b) => b.c === code).map((b) => b.a));
        names = await forgetCode(backend, code);
        forgetAliases((r) => theirs.has(r.alias), options.store);
        renameAll(ledger, names);
        show();
        note({ kind: 'names_forgotten', before: 0, codes: true }, who);
        tell('session');
      }),
    verify: async () => {
      await ready;
      return backend.verify();
    },
    keep: {
      get: async (key) => (await ready, backend.get(key)),
      put: async (key, value) => (await ready, backend.put(key, value)),
      del: async (key) => (await ready, backend.del(key)),
    },
    storage: () => (opened ? backend.kind : null),
  };
}

let about: Pick<DeskOptions, 'games' | 'app'> = {};
/** The app says once which games it has. */
export const setDeskApp = (app: Pick<DeskOptions, 'games' | 'app'>): void => void (about = app);

let shared: DeskController | null = null;
/** The desk of this device. Opening it reads the events; nothing is read before. */
export function desk(): DeskController {
  shared ??= createDesk({
    settings: studioStore,
    games: () => about.games?.() ?? [],
    ...(about.app === undefined ? {} : { app: about.app }),
    channel:
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('motionplay.desk'),
  });
  return shared;
}
