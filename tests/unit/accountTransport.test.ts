import { describe, expect, it } from 'vitest';
import type {
  AccountMessage,
  NativeLink,
  NativeMessage,
} from '../../packages/game-kit/src/input/nativeApp';
import { KEYS } from '../../packages/game-kit/src/account/keys';
import {
  errorOf,
  nativeTransport,
  oneAtATime,
  webTransport,
} from '../../packages/game-kit/src/account/transport';
import { memory } from './helpers/accountStore';

interface Asked {
  readonly url: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}
type Reply = { status: number; body?: unknown; text?: string } | 'offline' | 'hangs';

function browser(reply: (a: Asked, n: number) => Reply, store = memory(), locks?: boolean) {
  const asked: Asked[] = [];
  const out: string[] = [];
  const t = webTransport({
    api: 'https://api.example.org/v1',
    store,
    install: () => 'install-1',
    device: 'tv-browser',
    lang: () => 'ta',
    now: () => Date.now(),
    alone: oneAtATime(store, locks ? undefined : { request: (_n, work) => work() }, Date.now, () =>
      Promise.resolve(),
    ),
    onSignedOut: (why) => out.push(why),
    timeoutMs: 30,
    fetch: (async (url: string, init: RequestInit) => {
      const a: Asked = {
        url: String(url).replace('https://api.example.org/v1', ''),
        method: init.method!,
        headers: init.headers as Record<string, string>,
        body: init.body === undefined ? undefined : JSON.parse(init.body as string),
      };
      asked.push(a);
      expect(init.credentials).toBe('include');
      const r = reply(a, asked.length);
      if (r === 'offline') throw new TypeError('Failed to fetch');
      if (r === 'hangs')
        return new Promise((_, no) =>
          init.signal!.addEventListener('abort', () => no(new Error('aborted'))),
        );
      return new Response(r.text ?? JSON.stringify(r.body), { status: r.status });
    }) as unknown as typeof fetch,
  });
  return { t, asked, out, store };
}
const ok = { status: 200, body: { ok: true } };
const signIn = { status: 401, body: { ok: false, error: 'sign_in' } };

describe('a browser page asks the account server', () => {
  it('with the headers of the contract, and hides PATCH and DELETE in a POST', async () => {
    const { t, asked } = browser(() => ok);
    await t.request('GET', '/config');
    await t.request('PATCH', '/account', { name: 'A' });
    await t.request('DELETE', '/account/devices/1');
    expect(asked[0]).toMatchObject({ url: '/config', method: 'GET' });
    expect(asked[0]!.body).toBeUndefined();
    expect(asked[0]!.headers).toMatchObject({
      'X-Client': 'web',
      'X-Install': 'install-1',
      'X-Device': 'tv-browser',
      'X-Lang': 'ta',
    });
    expect(asked[0]!.headers['X-App-Version']).toBeUndefined();
    expect(asked[1]).toMatchObject({ method: 'POST', body: { name: 'A' } });
    expect(asked[1]!.headers['X-HTTP-Method-Override']).toBe('PATCH');
    expect(asked[2]).toMatchObject({ method: 'POST', body: {} });
    expect(asked[2]!.headers['X-HTTP-Method-Override']).toBe('DELETE');
  });

  it('tells refusals from a server that is not there', async () => {
    const answers: Record<string, Reply> = {
      '/a': { status: 422, body: { ok: false, error: 'invalid', fields: { name: 'required' } } },
      '/b': 'offline',
      '/c': 'hangs',
      '/d': { status: 200, text: '<html>Welcome to the hotel' },
      '/e': { status: 503, body: { ok: false, error: 'accounts_off' } },
    };
    const { t } = browser((a) => answers[a.url]!);
    expect(await t.request('GET', '/a')).toMatchObject({ ok: false, status: 422 });
    expect(await t.request('GET', '/b')).toEqual({ problem: 'offline' });
    expect(await t.request('GET', '/c')).toEqual({ problem: 'timeout' });
    expect(await t.request('GET', '/d')).toEqual({ problem: 'offline' });
    expect(await t.request('GET', '/e')).toEqual({ problem: 'off' });
    expect(errorOf(await t.request('GET', '/a'))).toBe('invalid');
  });

  it('renews the session once, for everybody who waits, and asks again', async () => {
    let fresh = false;
    const { t, asked, out } = browser((a) => {
      if (a.url === '/auth/refresh') {
        fresh = true;
        return ok;
      }
      return fresh ? ok : signIn;
    });
    const all = await Promise.all(['/account', '/profiles', '/x'].map((p) => t.request('GET', p)));
    expect(all.map(errorOf)).toEqual(['', '', '']);
    expect(asked.filter((a) => a.url === '/auth/refresh')).toHaveLength(1);
    expect(asked).toHaveLength(7);
    expect(out).toEqual([]);
  });

  it('does not renew when another tab has just done it', async () => {
    const store = memory();
    let first = true;
    const { t, asked } = browser((a) => {
      if (a.url === '/auth/refresh') throw new Error('not needed');
      if (!first) return ok;
      first = false;
      return signIn;
    }, store);
    const get = store.getItem;
    let looks = 0;
    // Between the two looks the other tab writes its note.
    store.getItem = (k) => (k === KEYS.refresh && ++looks === 2 ? 'other' : get(k));
    expect(errorOf(await t.request('GET', '/account'))).toBe('');
    expect(asked.map((a) => a.url)).toEqual(['/account', '/account']);
  });

  it('a renewal that gets no answer signs nobody out', async () => {
    for (const reply of ['offline', 'hangs'] as const) {
      const { t, out } = browser((a) => (a.url === '/auth/refresh' ? reply : signIn));
      const a = await t.request('GET', '/account');
      expect('problem' in a).toBe(true);
      expect(out).toEqual([]);
    }
    const busy = browser((a) =>
      a.url === '/auth/refresh'
        ? { status: 503, body: { ok: false, error: 'unavailable' } }
        : signIn,
    );
    expect(errorOf(await busy.t.request('GET', '/account'))).toBe('unavailable');
    expect(busy.out).toEqual([]);
  });

  it('the server’s own word signs out, and says why', async () => {
    const { t, out } = browser((a) =>
      a.url === '/auth/refresh'
        ? { status: 401, body: { ok: false, error: 'signed_out', why: 'device' } }
        : signIn,
    );
    expect(errorOf(await t.request('GET', '/account'))).toBe('sign_in');
    expect(out).toEqual(['device']);
  });

  it('an older browser without locks: one tab after the other, and no tab waits for a dead one', async () => {
    const store = memory();
    const order: string[] = [];
    let time = 1000;
    const pause = async (): Promise<void> => {
      time += 50;
      await new Promise((go) => setTimeout(go, 0));
    };
    const one = () => oneAtATime(store, undefined, () => time, pause);
    const job = (name: string) => async () => {
      order.push(`${name} in`);
      await new Promise((go) => setTimeout(go, 1));
      order.push(`${name} out`);
    };
    await Promise.all([one()(job('a')), one()(job('b'))]);
    expect(order).toHaveLength(4);
    expect(order[0]!.slice(0, 1)).toBe(order[1]!.slice(0, 1));
    store.setItem(`${KEYS.refresh}.lease`, `dead ${time + 10_000}`);
    await one()(job('c'));
    expect(order.at(-1)).toBe('c out');
  });
});

describe('the page inside the Android app', () => {
  function app() {
    const sent: Record<string, unknown>[] = [];
    let listen: (m: NativeMessage, at: number) => void = () => undefined;
    const link: NativeLink = {
      send: (m) => void sent.push(m),
      subscribe(l) {
        listen = l;
        return () => undefined;
      },
    };
    return { link, sent, answer: (m: AccountMessage) => listen(m, 0) };
  }

  it('hands over paths only and never sees a token', async () => {
    const { link, sent, answer } = app();
    const t = nativeTransport(link, () => 'ta');
    const a = t.request('POST', '/auth/email/verify', { code: '123456' });
    const b = t.request('GET', '/games');
    expect(sent).toEqual([
      {
        t: 'account',
        do: 'call',
        id: 1,
        method: 'POST',
        path: '/auth/email/verify',
        body: { code: '123456' },
        lang: 'ta',
      },
      { t: 'account', do: 'call', id: 2, method: 'GET', path: '/games', lang: 'ta' },
    ]);
    answer({ t: 'account', id: 2, problem: 'offline' });
    answer({ t: 'account', id: 1, status: 200, body: { ok: true, tokens: { access: 'x' }, n: 1 } });
    answer({ t: 'account', id: 9, status: 200, body: {} });
    expect(await a).toEqual({ ok: true, status: 200, body: { ok: true, n: 1 } });
    expect(await b).toEqual({ problem: 'offline' });
  });

  it('gives up by itself, and takes the question back', async () => {
    const { link, sent } = app();
    const t = nativeTransport(link, () => 'en', 10);
    expect(await t.request('GET', '/games')).toEqual({ problem: 'timeout' });
    expect(sent.at(-1)).toEqual({ t: 'account', do: 'cancel', id: 1 });
  });

  it('opens Android’s Google window, and closes it again', async () => {
    const { link, sent, answer } = app();
    const t = nativeTransport(link);
    const a = t.google(false);
    expect(sent[0]).toMatchObject({ do: 'google', id: 1, link: false });
    t.cancelGoogle();
    expect(sent[1]).toEqual({ t: 'account', do: 'cancel', id: 1 });
    answer({ t: 'account', id: 1, problem: 'cancelled' });
    expect(await a).toEqual({ problem: 'cancelled' });
    t.cancelGoogle();
    expect(sent).toHaveLength(2);
  });
});
