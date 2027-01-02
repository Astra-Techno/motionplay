/**
 * What the account part keeps on a device. Nothing of it exists until accounts are switched on, and
 * nothing of it signs anybody in: tokens are in cookies no script reads, or with the Android app.
 */
export const KEYS = {
  /** Small hints: signed in or not, the language, whose turn it is, usage figures yes or no. */
  hints: 'motionplay.account.hints.v1',
  /** The browser installation's own random number. The app has its own. */
  install: 'motionplay.account.install.v1',
  /** The last settings, games and offline document from the server. */
  server: 'motionplay.account.server.v1',
  /** The family's players, for playing without internet. */
  players: 'motionplay.account.players.v1',
  /** How far each player got, and whose records the games have now. */
  records: 'motionplay.account.records.v1',
  rounds: 'motionplay.account.rounds.v1',
  usage: 'motionplay.account.usage.v1',
  /** Announcements somebody has closed. */
  news: 'motionplay.account.news.v1',
  refresh: 'motionplay.account.refresh.v1',
  /** The visit that goes on now; only after a yes to figures. */
  visit: 'motionplay.account.visit.v1',
  /** Messages to us that wait for the internet. */
  feedback: 'motionplay.account.feedback.v1',
  /** When the menu asked how it was, and after how many rounds. */
  prompt: 'motionplay.account.prompt.v1',
} as const;

export interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A storage that never throws; what cannot be kept is forgotten when the page closes. */
export function safeStore(real: () => Store | undefined): Store {
  const instead = new Map<string, string>();
  const inner = (): Store | null => {
    try {
      return real() ?? null;
    } catch {
      return null; // storage blocked
    }
  };
  return {
    getItem(key) {
      try {
        return instead.get(key) ?? inner()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        const store = inner();
        if (!store) throw new Error('no storage');
        store.setItem(key, value);
        instead.delete(key);
      } catch {
        instead.set(key, value); // full or blocked
      }
    },
    removeItem(key) {
      instead.delete(key);
      try {
        inner()?.removeItem(key);
      } catch {
        /* blocked: nothing is there */
      }
    },
  };
}

export function readJson(store: Pick<Store, 'getItem'>, key: string): unknown {
  try {
    return JSON.parse(store.getItem(key) ?? 'null') as unknown;
  } catch {
    return null;
  }
}

export type Fields = Record<string, unknown>;
export const isFields = (v: unknown): v is Fields =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
export const fieldsOf = (v: unknown): Fields => (isFields(v) ? v : {});
export const listOf = (v: unknown): readonly unknown[] => (Array.isArray(v) ? v : []);
export const textOf = (v: unknown, most = 200): string =>
  typeof v === 'string' ? v.slice(0, most) : '';
/** A time as the server writes it, in ms; null when there is none. */
export function timeOf(v: unknown): number | null {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
}
/** UTC in whole seconds, as in every message to the server. */
export const utc = (ms: number): string => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');

/** A random UUID, also on a page that is not secure (a TV box on the home network). */
export function newId(crypto: Pick<Crypto, 'getRandomValues'> = globalThis.crypto): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const hex = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}
