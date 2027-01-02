/**
 * Where the desk's events are kept. Three places, one shape:
 *   native     the Android app's own storage (`log.desk`), chained and added to by the app itself
 *   indexeddb  a browser's database; every entry holds the SHA-256 of the one before, where the
 *              browser can work one out (a page on https or localhost)
 *   memory     tests, and a browser that lets nothing be kept (the desk says so loudly)
 *
 * The log can only be added to. Old months are closed into packs (`pack`): the same entries, pressed
 * together to about a sixth, and read like all others. Beside the log is a small store of names and values: snapshots for a
 * fast start, the players' aliases (so that they can really be deleted), and a copy of the settings.
 */
import { nativeStore, NativeStoreError, type NativeStore } from '../store/native';
import type { DeskEvent } from './types';

/** What is written at once: one command makes all of its events, or none of them. */
export interface DeskEntry {
  readonly v: 1;
  /** The station it happened at, and its own count there: the same pair is the same entry. */
  readonly station: string;
  readonly seq: number;
  /** The command it answers. */
  readonly command?: string;
  readonly events: readonly DeskEvent[];
}
export interface LoggedEntry {
  /** Counted from 1 on this device. */
  readonly n: number;
  readonly entry: DeskEntry;
}
export interface DeskBackend {
  readonly kind: 'native' | 'indexeddb' | 'memory';
  /** In order, those behind number `after`. */
  read(after: number): Promise<{ readonly items: readonly LoggedEntry[]; readonly more: boolean }>;
  /**
   * Adds one, and answers when it is safe on the disk. `after`: the last number the caller knows.
   * 'behind': another window wrote meanwhile; read on first.
   */
  append(entry: DeskEntry, after: number): Promise<number | 'behind'>;
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
  /** Reads, changes and writes without anybody in between; null deletes. */
  change(key: string, edit: (was: unknown) => unknown): Promise<void>;
  del(key: string): Promise<void>;
  /** All under a prefix. */
  all(prefix: string): Promise<ReadonlyMap<string, unknown>>;
  /** The number of the first entry that does not follow from the one before; null: all do. */
  verify(): Promise<number | null>;
  /**
   * Presses some of the oldest entries together, up to number `upTo`: all of a piece or nothing, so
   * a power cut leaves the log as it was. Answers how many; 0: there are none left, or this place
   * can't. Entries that were changed from outside stay as they are, for `verify` to find.
   */
  pack?(upTo: number): Promise<number>;
  /** How much is used of what this place may take, bytes; null: it does not say. */
  room?(): Promise<DeskRoom | null>;
}
export interface DeskRoom {
  readonly used: number;
  readonly most: number;
}
/** The owner hears of it while there are still months left, at the busiest studio too. */
export const FILLING = 0.7;
export const filling = (room: DeskRoom | null): boolean =>
  room !== null && room.most > 0 && room.used / room.most >= FILLING;
/** So many entries make one pack: small enough for a TV box to do between two sessions. */
export const PACK = 500;

export const isEntry = (v: unknown): v is DeskEntry => {
  const e = v as Partial<DeskEntry> | null;
  return (
    typeof e === 'object' &&
    e !== null &&
    typeof e.station === 'string' &&
    Number.isSafeInteger(e.seq) &&
    Array.isArray(e.events)
  );
};

export function memoryBackend(): DeskBackend & { readonly log: DeskEntry[] } {
  const log: DeskEntry[] = [];
  const kv = new Map<string, string>();
  const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  const get = (key: string): unknown => JSON.parse(kv.get(key) ?? 'null') as unknown;
  const put = (key: string, value: unknown): void => void kv.set(key, JSON.stringify(value));
  const PAGE = 200;
  return {
    kind: 'memory',
    log,
    async read(after) {
      const items = log
        .slice(after, after + PAGE)
        .map((entry, i) => ({ n: after + i + 1, entry: copy(entry) }));
      return { items, more: log.length > after + PAGE };
    },
    async append(entry, after) {
      if (log.length !== after) return 'behind';
      return log.push(copy(entry));
    },
    get: async (key) => get(key),
    put: async (key, value) => put(key, value),
    async change(key, edit) {
      const next = edit(get(key));
      if (next === null) kv.delete(key);
      else put(key, next);
    },
    del: async (key) => void kv.delete(key),
    all: async (prefix) =>
      new Map([...kv.keys()].filter((k) => k.startsWith(prefix)).map((k) => [k, get(k)])),
    verify: async () => null,
  };
}

const LOG = 'log.desk';
const KV = 'desk';

export function nativeBackend(store: NativeStore = nativeStore): DeskBackend {
  let line: Promise<unknown> = Promise.resolve();
  /** One after the other: a change reads and writes, and nothing may come between. */
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const next = line.then(work, work);
    line = next.catch(() => undefined);
    return next;
  };
  async function read(after: number) {
    const got = await store.list(LOG, after > 0 ? { after: String(after) } : {});
    // An entry that can't be read is skipped by its number, never in silence: `verify` finds it.
    const items = got.items.map((i) => ({ n: Number(i.key), entry: i.value as DeskEntry }));
    return { items, more: got.more };
  }
  /** After no answer: was it written all the same? */
  async function find(entry: DeskEntry, after: number): Promise<number | null> {
    for (let from = after; ;) {
      const { items, more } = await read(from);
      const hit = items.find(
        (i) => isEntry(i.entry) && i.entry.station === entry.station && i.entry.seq === entry.seq,
      );
      if (hit) return hit.n;
      if (!more || !items.length) return null;
      from = items.at(-1)!.n;
    }
  }
  return {
    kind: 'native',
    read,
    append: (entry, after) =>
      inTurn(async () => {
        try {
          return (await store.append(LOG, 'entry', entry)).n;
        } catch (error) {
          if (!(error instanceof NativeStoreError) || error.code !== 'timeout') throw error;
          const n = await find(entry, after);
          if (n === null) throw error;
          return n;
        }
      }),
    get: (key) => store.get(KV, key),
    put: (key, value) => inTurn(() => store.put(KV, key, value)),
    change: (key, edit) =>
      inTurn(async () => {
        const next = edit(await store.get(KV, key));
        await (next === null ? store.del(KV, key) : store.put(KV, key, next));
      }),
    del: (key) => inTurn(() => store.del(KV, key)),
    async all(prefix) {
      const found = new Map<string, unknown>();
      for (let after: string | undefined; ;) {
        const got = await store.list(KV, { prefix, ...(after === undefined ? {} : { after }) });
        for (const i of got.items) found.set(i.key, i.value);
        after = got.items.at(-1)?.key;
        if (!got.more || after === undefined) return found;
      }
    },
    pack: (upTo) => inTurn(() => store.pack(LOG, upTo)),
    room: () => store.room(),
    // The app chains its logs itself and checks them on its own side.
    async verify() {
      for (let from = 0; ;) {
        const { items, more } = await read(from);
        for (const i of items) {
          if (i.n !== from + 1 || !isEntry(i.entry)) return from + 1;
          from = i.n;
        }
        if (!more || !items.length) return null;
      }
    },
  };
}

interface Row {
  readonly n: number;
  readonly at: number;
  readonly value: DeskEntry;
  readonly prev: string;
  /** '' where the browser can't work one out. */
  readonly hash: string;
}

async function hashOf(row: Omit<Row, 'hash'>): Promise<string> {
  const subtle = globalThis.crypto?.subtle as SubtleCrypto | undefined;
  if (!subtle) return '';
  const text = `${row.prev}|${row.n}|${row.at}|${JSON.stringify(row.value)}`;
  const bytes = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Entries of the log in one piece, under `pack.` and the last one's number. */
interface Pack {
  readonly from: number;
  readonly to: number;
  /** The rows as JSON, gzip. */
  readonly rows: Uint8Array<ArrayBuffer>;
}
const PACKS = 'pack.';
const packKey = (to: number): string => PACKS + String(to).padStart(12, '0');
const through = async (
  bytes: Uint8Array<ArrayBuffer>,
  by: CompressionStream | DecompressionStream,
): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(by)).arrayBuffer());

/** A database takes no reactive objects. */
const plainCopy = (v: unknown): unknown => JSON.parse(JSON.stringify(v)) as unknown;

const answer = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('database'));
  });

/** Rejects where the browser keeps nothing, for example in some private windows. */
export async function indexedDbBackend(name = 'motionplay-desk'): Promise<DeskBackend> {
  const opening = indexedDB.open(name, 1);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore('log', { keyPath: 'n' });
    opening.result.createObjectStore('kv');
  };
  const db = await answer(opening);
  /** Done means on the disk, not only handed over. */
  const write = async (
    stores: 'log' | 'kv' | readonly ('log' | 'kv')[],
    work: (...s: IDBObjectStore[]) => void,
  ): Promise<void> => {
    const names = typeof stores === 'string' ? [stores] : [...stores];
    const tx = db.transaction(names, 'readwrite', { durability: 'strict' });
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('database'));
    });
    work(...names.map((name) => tx.objectStore(name)));
    await done;
  };
  const from = (store: 'log' | 'kv') => db.transaction(store).objectStore(store);
  const lastRow = (s: IDBObjectStore, then: (row: Row | null) => void): void => {
    const cursor = s.openCursor(null, 'prev');
    cursor.onsuccess = () => then((cursor.result?.value as Row | undefined) ?? null);
  };
  const PAGE = 500;
  const behind = (log: IDBObjectStore, after: number): Promise<readonly Row[]> =>
    answer(log.getAll(IDBKeyRange.lowerBound(after, true), PAGE)) as Promise<Row[]>;
  const allPacks = IDBKeyRange.bound(PACKS, `${PACKS}\uffff`);
  const open = async (pack: Pack): Promise<readonly Row[]> =>
    JSON.parse(
      new TextDecoder().decode(await through(pack.rows, new DecompressionStream('gzip'))),
    ) as Row[];
  /** The next ones, from a pack or from the log; none: that was all. */
  async function rows(after: number): Promise<readonly Row[]> {
    // One look at both: another window may be moving entries from the one to the other.
    const tx = db.transaction(['log', 'kv']);
    const range = IDBKeyRange.bound(packKey(after + 1), `${PACKS}\uffff`);
    const [pack] = (await answer(tx.objectStore('kv').getAll(range, 1))) as Pack[];
    if (!pack) return behind(tx.objectStore('log'), after);
    return (await open(pack)).filter((r) => r.n > after);
  }
  const lastNumber = async (): Promise<number> =>
    (await new Promise<Row | null>((resolve) => lastRow(from('log'), resolve)))?.n ?? 0;
  return {
    kind: 'indexeddb',
    async read(after) {
      const got = await rows(after);
      // The end of a pack is never the end of the log.
      return {
        items: got.map((r) => ({ n: r.n, entry: r.value })),
        more: got.length === PAGE || (got.length > 0 && got.at(-1)!.n < (await lastNumber())),
      };
    },
    async append(entry, after) {
      const last = await new Promise<Row | null>((resolve) => lastRow(from('log'), resolve));
      if ((last?.n ?? 0) !== after) return 'behind';
      const plain = { n: after + 1, at: Date.now(), value: entry, prev: last?.hash ?? '' };
      const row: Row = { ...plain, hash: await hashOf(plain) };
      let behind = false;
      // Another window may have written while the hash was worked out: looked at once more inside.
      await write('log', (s) =>
        lastRow(s, (now) => {
          if ((now?.n ?? 0) !== after) behind = true;
          else s.add(row);
        }),
      );
      return behind ? 'behind' : row.n;
    },
    async pack(upTo) {
      if (typeof CompressionStream === 'undefined') return 0;
      const last = await lastNumber();
      const loose = await behind(from('log'), 0);
      const old = loose.filter((r) => r.n <= upTo && r.n < last).slice(0, PACK);
      if (!old.length) return 0;
      // Only what follows from the pack before, entry by entry, is put away.
      const before = await new Promise<Pack | null>((resolve, reject) => {
        const cursor = from('kv').openCursor(allPacks, 'prev');
        cursor.onsuccess = () => resolve((cursor.result?.value as Pack | undefined) ?? null);
        cursor.onerror = () => reject(cursor.error ?? new Error('database'));
      });
      let prev = before ? (await open(before)).at(-1)! : { n: 0, hash: '' };
      for (const { hash, ...row } of old) {
        if (row.n !== prev.n + 1 || row.prev !== prev.hash) return 0;
        if (hash && hash !== (await hashOf(row))) return 0;
        prev = { n: row.n, hash };
      }
      const text = JSON.stringify(old);
      const bytes = new TextEncoder().encode(text);
      const pack: Pack = {
        from: old[0]!.n,
        to: prev.n,
        rows: await through(bytes, new CompressionStream('gzip')),
      };
      if (JSON.stringify(await open(pack)) !== text) return 0;
      let gone = false;
      await write(['log', 'kv'], (log, kv) => {
        // Another window may have done the same while this one was pressing.
        const first = log.openKeyCursor();
        first.onsuccess = () => {
          if (first.result?.key !== pack.from) return void (gone = true);
          kv.put(pack, packKey(pack.to));
          log.delete(IDBKeyRange.bound(pack.from, pack.to));
        };
      });
      return gone ? 0 : old.length;
    },
    async room() {
      const { usage, quota } = (await navigator.storage?.estimate?.()) ?? {};
      return usage === undefined || !quota ? null : { used: usage, most: quota };
    },
    get: async (key) => ((await answer(from('kv').get(key))) as unknown) ?? null,
    put: (key, value) => write('kv', (s) => s.put(plainCopy(value), key)),
    change: (key, edit) =>
      write('kv', (s) => {
        const was = s.get(key);
        was.onsuccess = () => {
          const next = edit((was.result as unknown) ?? null);
          if (next === null) s.delete(key);
          else s.put(plainCopy(next), key);
        };
      }),
    del: (key) => write('kv', (s) => s.delete(key)),
    async all(prefix) {
      const s = from('kv');
      const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
      const [keys, values] = await Promise.all([
        answer(s.getAllKeys(range)),
        answer(s.getAll(range)),
      ]);
      return new Map(keys.map((k, i) => [String(k), values[i] as unknown]));
    },
    async verify() {
      let prev = '';
      for (let at = 0; ;) {
        const got = await rows(at);
        for (const { hash, ...row } of got) {
          if (row.n !== at + 1 || row.prev !== prev) return at + 1;
          if (hash && hash !== (await hashOf(row))) return row.n;
          prev = hash;
          at = row.n;
        }
        if (!got.length) return null;
      }
    },
  };
}

/** The best place this device has. */
export async function bestBackend(): Promise<DeskBackend> {
  if (await nativeStore.available()) return nativeBackend();
  try {
    if (typeof indexedDB !== 'undefined') return await indexedDbBackend();
  } catch (error) {
    console.error('[desk] no database', error);
  }
  return memoryBackend();
}
