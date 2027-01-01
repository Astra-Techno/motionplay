/**
 * How the app talks to the account server (docs/account-growth-platform/API_CONTRACTS.md). A browser
 * page asks by itself, with cookies that no script reads. In the Android app the native part asks
 * and keeps the tokens; the page only hands over a path and gets the answer.
 *
 * A server that can't be reached is a `problem`, never an error and never a sign-out.
 */
import type { AccountProblem, NativeLink } from '../input/nativeApp';
import { KEYS, fieldsOf, isFields, newId, type Fields, type Store } from './keys';
import type { DeviceKind } from './shapes';

export type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';
export interface Answered {
  readonly ok: boolean;
  readonly status: number;
  readonly body: Fields;
}
/** `off`: the server has no accounts at the moment. */
export type Problem = 'offline' | 'timeout' | 'off';
export type Answer = Answered | { readonly problem: Problem };

export interface ApiTransport {
  request(method: Method, path: string, body?: Fields): Promise<Answer>;
}

export const answered = (a: Answer): a is Answered => 'status' in a;
/** The server's word for what went wrong; '' for a good answer. */
export const errorOf = (a: Answer): string =>
  !answered(a) ? a.problem : a.ok ? '' : String(a.body['error'] ?? 'unavailable');

const TIMEOUT_MS = 12_000;

function judge(status: number, body: Fields): Answer {
  if (status === 503 && body['error'] === 'accounts_off') return { problem: 'off' };
  return { ok: status >= 200 && status < 300 && body['ok'] !== false, status, body };
}

// ---------------------------------------------------------------------------
// A browser
// ---------------------------------------------------------------------------

/** One at a time in all tabs of this browser. */
export type OneAtATime = (work: () => Promise<void>) => Promise<void>;

interface Locks {
  request(name: string, work: () => Promise<void>): Promise<void>;
}
const LEASE_MS = 15_000;
const wait = (ms: number): Promise<void> => new Promise((go) => setTimeout(go, ms));

/** With the browser's own locks; an older browser leaves a note in the storage instead. */
export function oneAtATime(
  store: Store,
  locks: Locks | undefined,
  now: () => number,
  pause: (ms: number) => Promise<void> = wait,
): OneAtATime {
  if (locks) return (work) => locks.request(KEYS.refresh, work);
  const key = `${KEYS.refresh}.lease`;
  return async (work) => {
    const me = newId();
    for (;;) {
      const [who, until] = (store.getItem(key) ?? '').split(' ');
      if (!who || who === me || !(Number(until) > now() && Number(until) <= now() + LEASE_MS)) {
        store.setItem(key, `${me} ${now() + LEASE_MS}`);
        await pause(40); // two tabs at once: the one whose note stays goes first
        if (store.getItem(key)?.startsWith(me)) break;
      }
      await pause(120);
    }
    try {
      await work();
    } finally {
      if (store.getItem(key)?.startsWith(me)) store.removeItem(key);
    }
  };
}

export interface WebTransportOptions {
  readonly api: string;
  readonly fetch: typeof fetch;
  readonly store: Store;
  readonly install: () => string;
  readonly device: DeviceKind;
  readonly lang: () => string;
  readonly now: () => number;
  readonly alone: OneAtATime;
  /** The server ended the session; `why` as in the contract. */
  readonly onSignedOut: (why: string) => void;
  readonly timeoutMs?: number;
}

export function webTransport(o: WebTransportOptions): ApiTransport {
  async function once(method: Method, path: string, body?: Fields): Promise<Answer> {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), o.timeoutMs ?? TIMEOUT_MS);
    // Shared hostings often refuse these two, so they travel as a POST.
    const hidden = method === 'PATCH' || method === 'DELETE';
    try {
      const res = await o.fetch(o.api + path, {
        method: hidden ? 'POST' : method,
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
        signal: stop.signal,
        headers: {
          Accept: 'application/json',
          'X-Client': 'web',
          'X-Install': o.install(),
          'X-Device': o.device,
          'X-Lang': o.lang(),
          ...(hidden ? { 'X-HTTP-Method-Override': method } : {}),
          ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(method === 'GET' ? {} : { body: JSON.stringify(body ?? {}) }),
      });
      const text = await res.json().catch(() => null);
      // A hotel's sign-in page or a proxy answered, not our server.
      if (!isFields(text)) return { problem: 'offline' };
      return judge(res.status, text);
    } catch {
      return { problem: stop.signal.aborted ? 'timeout' : 'offline' };
    } finally {
      clearTimeout(timer);
    }
  }

  let refreshing: Promise<Answer | null> | null = null;
  /** Null: there are new cookies, made here or by another tab meanwhile. */
  async function refresh(): Promise<Answer | null> {
    const before = o.store.getItem(KEYS.refresh);
    let out: Answer | null = null;
    await o.alone(async () => {
      if (o.store.getItem(KEYS.refresh) !== before) return;
      const a = await once('POST', '/auth/refresh');
      if (answered(a) && a.ok) o.store.setItem(KEYS.refresh, `${o.now()} ${newId()}`);
      else out = a;
    });
    return out;
  }

  return {
    async request(method, path, body) {
      const first = await once(method, path, body);
      if (!answered(first) || first.status !== 401 || first.body['error'] !== 'sign_in')
        return first;
      const failed = await (refreshing ??= refresh().finally(() => (refreshing = null)));
      if (failed === null) return once(method, path, body);
      if (!answered(failed)) return failed; // no connection: still signed in
      if (failed.status === 401) {
        o.onSignedOut(String(failed.body['why'] ?? ''));
        return first;
      }
      return failed;
    },
  };
}

// ---------------------------------------------------------------------------
// The Android app
// ---------------------------------------------------------------------------

export interface NativeTransport extends ApiTransport {
  /** Android's own window for a Google account. */
  google(link: boolean): Promise<Answered | { readonly problem: AccountProblem }>;
  cancelGoogle(): void;
}

/** A little longer than the app itself waits. */
const NATIVE_MS = 30_000;
/** Somebody looks for a password or adds an account meanwhile. */
const GOOGLE_MS = 5 * 60_000;

export function nativeTransport(
  link: NativeLink,
  lang: () => string = () => 'en',
  timeoutMs = NATIVE_MS,
): NativeTransport {
  let last = 0;
  let googleId = 0;
  const waiting = new Map<number, (a: Answered | { readonly problem: AccountProblem }) => void>();
  link.subscribe((m) => {
    if (m.t !== 'account' || !('id' in m)) return;
    const done = waiting.get(m.id);
    if (!done) return;
    if ('problem' in m) return done({ problem: m.problem });
    const body: Fields = { ...m.body };
    delete body['tokens']; // the app keeps them; should one ever slip through, it stops here
    done({
      ok: m.status >= 200 && m.status < 300 && body['ok'] !== false,
      status: m.status,
      body,
    });
  });
  function ask(
    id: number,
    message: Fields,
    ms: number,
  ): Promise<Answered | { readonly problem: AccountProblem }> {
    return new Promise((done) => {
      const timer = setTimeout(() => {
        link.send({ t: 'account', do: 'cancel', id });
        finish({ problem: 'timeout' });
      }, ms);
      const finish = (a: Answered | { readonly problem: AccountProblem }): void => {
        clearTimeout(timer);
        waiting.delete(id);
        done(a);
      };
      waiting.set(id, finish);
      link.send({ t: 'account', ...message, id, lang: lang() });
    });
  }
  return {
    async request(method, path, body) {
      const a = await ask(
        ++last,
        { do: 'call', method, path, ...(body ? { body } : {}) },
        timeoutMs,
      );
      if ('problem' in a) return { problem: a.problem === 'timeout' ? 'timeout' : 'offline' };
      return judge(a.status, a.body);
    },
    google(linkAccount) {
      googleId = ++last;
      return ask(googleId, { do: 'google', link: linkAccount }, GOOGLE_MS);
    },
    cancelGoogle() {
      if (waiting.has(googleId)) link.send({ t: 'account', do: 'cancel', id: googleId });
    },
  };
}

/** For answers whose shape is not checked elsewhere. */
export const bodyOf = (a: Answer): Fields => (answered(a) ? fieldsOf(a.body) : {});
