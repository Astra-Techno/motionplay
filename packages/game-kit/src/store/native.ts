/**
 * The Android app's own storage, for what must not get lost when a TV box is unplugged: sessions,
 * settings of the operator, logs. An answer comes after the data is on the disk (NativeStore.java).
 * In a browser, or in an older app, `available()` is false and every call fails with "unavailable":
 * the caller decides whether localStorage is good enough there.
 *
 *   put('sessions', id, session)      any JSON value under a key
 *   append('log.sessions', 'started', {...})   names that begin with "log." are only added to
 *
 * "licence", "money" and "native" (also after "log.") can be read here, but only the app itself
 * writes them: the app answers "reserved".
 */
import { getNativeLink, type NativeLink, type StoredMessage } from '../input/nativeApp';

export type StoreProblem =
  /** No app, or one without this storage. */
  | 'unavailable'
  /** No answer in time. The data may have been written all the same. */
  | 'timeout'
  | 'reserved'
  | 'append_only'
  | 'not_a_log'
  | 'bad_name'
  | 'bad_key'
  | 'no_value'
  /** More than 256 kB as JSON. */
  | 'too_big'
  /** The device has no room left. */
  | 'full'
  /** The stored file, or this value in it, can't be read. */
  | 'broken'
  /** An older app does not know this question. */
  | 'unknown'
  | 'failed';

export class NativeStoreError extends Error {
  constructor(
    readonly code: StoreProblem,
    what: string,
  ) {
    super(`native store: ${what}: ${code}`);
    this.name = 'NativeStoreError';
  }
}

export interface StoredItem {
  /** The key; in a log the entry's number, counted from 1. */
  readonly key: string;
  /** When it was written, epoch ms on the device's clock. */
  readonly at: number;
  /** In a log: what append() was given. */
  readonly kind?: string;
  readonly value: unknown;
}

export interface StoredList {
  readonly items: readonly StoredItem[];
  /** There is more: ask again with `after` set to the last key. */
  readonly more: boolean;
}

export interface NativeStore {
  /** Whether the app has this storage. The app says so right after the page is loaded. */
  available(): Promise<boolean>;
  /** null when there is nothing under the key. */
  get(ns: string, key: string): Promise<unknown>;
  put(ns: string, key: string, value: unknown): Promise<void>;
  del(ns: string, key: string): Promise<void>;
  /** In order of the keys. prefix: only keys that begin so; in a log, only entries of that kind. */
  list(ns: string, options?: { prefix?: string; after?: string }): Promise<StoredList>;
  /** Adds to a log and says which number the entry got. */
  append(ns: string, kind: string, value: unknown): Promise<{ n: number; at: number }>;
  /**
   * Presses the oldest entries of a log together, one piece of them, at most up to number `upTo`.
   * They are listed as before. Answers how many; 0: none are left, or an older app that can't.
   */
  pack(ns: string, upTo: number): Promise<number>;
  /** Bytes used and allowed; null from an older app. */
  room(): Promise<{ readonly used: number; readonly most: number } | null>;
}

export interface NativeStoreOptions {
  /** How long an answer may take, ms (default 5000: a slow memory card). */
  readonly timeoutMs?: number;
  /** How long to wait for the app to say what it can do, ms (default 1500). */
  readonly helloMs?: number;
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
}

const PROBLEMS: readonly StoreProblem[] = [
  'reserved',
  'append_only',
  'not_a_log',
  'bad_name',
  'bad_key',
  'no_value',
  'too_big',
  'full',
  'broken',
  'unknown',
];

/** One per page, like the link: two would use the same numbers for their questions. */
let lastId = 0;

/** link: a function, because the app's link may not be there yet when a module is loaded. */
export function createNativeStore(
  link: () => NativeLink | null,
  options: NativeStoreOptions = {},
): NativeStore {
  const timeoutMs = options.timeoutMs ?? 5000;
  const helloMs = options.helloMs ?? 1500;
  const setTimer = options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer =
    options.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));
  let known: Promise<boolean> | null = null;

  function available(): Promise<boolean> {
    const l = link();
    if (!l) return Promise.resolve(false);
    known ??= new Promise((resolve) => {
      const now = l.appInfo?.();
      if (now) return resolve(now.can.includes('store'));
      const finish = (can: boolean): void => {
        clearTimer(timer);
        unsub();
        resolve(can);
      };
      const unsub = l.subscribe((m) => {
        if (m.t === 'app') finish(m.can.includes('store'));
      });
      const timer = setTimer(() => finish(false), helloMs); // an older app says nothing
    });
    return known;
  }

  async function ask(
    op: string,
    ns: string,
    fields: { key?: string; value?: string },
  ): Promise<string | undefined> {
    const what = `${op} ${ns}`;
    const l = link();
    if (!l || !(await available())) throw new NativeStoreError('unavailable', what);
    const id = ++lastId;
    const answer = await new Promise<StoredMessage | null>((resolve) => {
      const finish = (m: StoredMessage | null): void => {
        clearTimer(timer);
        unsub();
        resolve(m);
      };
      const unsub = l.subscribe((m) => {
        if (m.t === 'stored' && m.id === id) finish(m);
      });
      const timer = setTimer(() => finish(null), timeoutMs);
      l.send({ t: 'store', id, op, ns, ...fields });
    });
    if (!answer) throw new NativeStoreError('timeout', what);
    if (!answer.ok)
      throw new NativeStoreError(PROBLEMS.find((p) => p === answer.code) ?? 'failed', what);
    return answer.value;
  }

  /** undefined and functions have no JSON: a mistake of the caller, told at once. */
  function text(value: unknown, what: string): string {
    const json = JSON.stringify(value) as string | undefined;
    if (json === undefined) throw new NativeStoreError('no_value', what);
    return json;
  }

  function parse(json: string, what: string): unknown {
    try {
      return JSON.parse(json);
    } catch {
      throw new NativeStoreError('broken', what);
    }
  }

  const older = (error: unknown): undefined => {
    if (error instanceof NativeStoreError && error.code === 'unknown') return undefined;
    throw error;
  };

  return {
    available,
    async get(ns, key) {
      const json = await ask('get', ns, { key });
      return json === undefined ? null : parse(json, `get ${ns}`);
    },
    async put(ns, key, value) {
      await ask('put', ns, { key, value: text(value, `put ${ns}`) });
    },
    async del(ns, key) {
      await ask('del', ns, { key });
    },
    async list(ns, { prefix, after } = {}) {
      const what = `list ${ns}`;
      const json = await ask('list', ns, {
        key: prefix ?? '',
        ...(after === undefined ? {} : { value: after }),
      });
      const got = parse(json ?? '', what) as {
        items: { key: string; at: number; kind?: string; value: string }[];
        more: boolean;
      };
      return {
        items: got.items.map((i) => ({ ...i, value: parse(i.value, what) })),
        more: got.more,
      };
    },
    async append(ns, kind, value) {
      const json = await ask('append', ns, { key: kind, value: text(value, `append ${ns}`) });
      const { n, at } = parse(json ?? '', `append ${ns}`) as { n: number; at: number };
      return { n, at };
    },
    async pack(ns, upTo) {
      const json = await ask('pack', ns, { key: String(upTo) }).catch(older);
      return json === undefined ? 0 : Number(json);
    },
    async room() {
      const json = await ask('room', 'native', {}).catch(older);
      return json === undefined
        ? null
        : (parse(json, 'room') as { readonly used: number; readonly most: number });
    },
  };
}

export const nativeStore: NativeStore = createNativeStore(getNativeLink);
