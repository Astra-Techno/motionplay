/**
 * Where the desk's events are kept. Three places, one shape:
 *   native     the Android app's own storage (`log.desk`), chained and added to by the app itself
 *   indexeddb  a browser's database; every entry holds the SHA-256 of the one before, where the
 *              browser can work one out (a page on https or localhost)
 *   memory     tests, and a browser that lets nothing be kept (the desk says so loudly)
 *
 * The log can only be added to. Beside it is a small store of names and values: snapshots for a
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
}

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
  const write = async (store: 'log' | 'kv', work: (s: IDBObjectStore) => void): Promise<void> => {
    const tx = db.transaction(store, 'readwrite', { durability: 'strict' });
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('database'));
    });
    work(tx.objectStore(store));
    await done;
  };
  const from = (store: 'log' | 'kv') => db.transaction(store).objectStore(store);
  const lastRow = (s: IDBObjectStore, then: (row: Row | null) => void): void => {
    const cursor = s.openCursor(null, 'prev');
    cursor.onsuccess = () => then((cursor.result?.value as Row | undefined) ?? null);
  };
  const PAGE = 500;
  const rows = async (after: number): Promise<readonly Row[]> =>
    (await answer(from('log').getAll(IDBKeyRange.lowerBound(after, true), PAGE))) as Row[];
  return {
    kind: 'indexeddb',
    async read(after) {
      const got = await rows(after);
      return { items: got.map((r) => ({ n: r.n, entry: r.value })), more: got.length === PAGE };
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
        if (got.length < PAGE) return null;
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
