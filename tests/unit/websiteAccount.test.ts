import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import contractKinds from '../../website/contracts/devices.json';
import {
  accountClient,
  AccountError,
  avatars,
  backFrom,
  browserOf,
  clock,
  digitsOf,
  googleLink,
  mailFits,
  type Around,
} from '../../website/src/account/api';
import { accountWords, fill, problemIn } from '../../website/src/account/words';
import { word } from '../../packages/game-kit/src/account/words';

interface Asked {
  readonly url: string;
  readonly method: string;
  readonly head: Record<string, string>;
  readonly body: Record<string, unknown> | null;
}
type Answer = readonly [status: number, body: unknown] | 'offline';

/** A browser, its tabs' shared storage, and a server that answers as the test says. */
function around(answer: (asked: Asked, n: number) => Answer | Promise<Answer>) {
  const asked: Asked[] = [];
  let at = 1000;
  let renewed = 0;
  let line: Promise<unknown> = Promise.resolve();
  const it: Around = {
    fetch: async (url, init) => {
      const one: Asked = {
        url,
        method: init.method ?? 'GET',
        head: init.headers as Record<string, string>,
        body: typeof init.body === 'string' ? JSON.parse(init.body) : null,
      };
      asked.push(one);
      const a = await answer(one, asked.length);
      if (a === 'offline') throw new TypeError('Failed to fetch');
      const text = typeof a[1] === 'string' ? a[1] : JSON.stringify(a[1]);
      return new Response(text, { status: a[0] });
    },
    install: () => '3b241101-e2bb-4255-8caf-4136c566a962',
    device: () => 'desktop-browser',
    lang: () => 'ta',
    alone: (work) => {
      const now = line.then(work);
      line = now.catch(() => undefined);
      return now;
    },
    renewed: { get: () => renewed, set: (t) => (renewed = t) },
    now: () => at++,
  };
  return { it, asked, paths: () => asked.map((a) => a.url.replace('/api/v1', '')) };
}
const refused = (error: string, more: object = {}): object => ({ ok: false, error, ...more });
const customer = { id: 'c', email: 'asha@example.com', providers: ['email'] };
const error = async (work: Promise<unknown>): Promise<AccountError> => {
  const e = await work.then(
    () => null,
    (x: unknown) => x,
  );
  expect(e).toBeInstanceOf(AccountError);
  return e as AccountError;
};

describe('the account’s requests', () => {
  it('say who asks, and hold no token', async () => {
    const b = around(() => [200, { ok: true, customer }]);
    expect(await accountClient(b.it).account()).toEqual(customer);
    expect(b.asked[0]).toMatchObject({ url: '/api/v1/account', method: 'GET', body: null });
    expect(b.asked[0]!.head).toMatchObject({
      'X-Client': 'web',
      'X-Install': '3b241101-e2bb-4255-8caf-4136c566a962',
      'X-Device': 'desktop-browser',
      'X-Lang': 'ta',
    });
    expect(Object.keys(b.asked[0]!.head)).not.toContain('Authorization');
  });

  it('send PATCH and DELETE as POST, because shared hostings refuse them', async () => {
    const b = around((a) => [
      200,
      { ok: true, customer, device: { id: 'd', name: 'x' }, a: a.url },
    ]);
    const c = accountClient(b.it);
    await c.change({ name: 'Asha' });
    await c.renameDevice('d-1', 'Living room');
    await c.dropDevice('d-1');
    await c.dropPlayer('p-1');
    expect(b.asked.map((a) => [a.method, a.head['X-HTTP-Method-Override'], a.url])).toEqual([
      ['POST', 'PATCH', '/api/v1/account'],
      ['POST', 'PATCH', '/api/v1/account/devices/d-1'],
      ['POST', 'DELETE', '/api/v1/account/devices/d-1'],
      ['POST', 'DELETE', '/api/v1/profiles/p-1'],
    ]);
    // The server takes JSON only, also for a change that says nothing more.
    for (const a of b.asked) expect(a.head['Content-Type']).toBe('application/json');
    expect(b.asked[2]!.body).toEqual({});
  });

  it('get new cookies once and try once more, also for several at the same time', async () => {
    let fresh = false;
    const b = around((a) => {
      if (a.url.endsWith('/auth/refresh')) {
        fresh = true;
        return [200, { ok: true }];
      }
      return fresh ? [200, { ok: true, items: [], customer }] : [401, refused('sign_in')];
    });
    const c = accountClient(b.it);
    await Promise.all([c.devices(), c.players(), c.history()]);
    expect(b.paths().filter((p) => p === '/auth/refresh')).toHaveLength(1);
    expect(b.asked).toHaveLength(7);
  });

  it('give up after the one second try', async () => {
    const b = around((a) =>
      a.url.endsWith('/auth/refresh') ? [200, { ok: true }] : [401, refused('sign_in')],
    );
    expect((await error(accountClient(b.it).account())).code).toBe('sign_in');
    expect(b.paths()).toEqual(['/account', '/auth/refresh', '/account']);
  });

  it('do not use a token twice when another tab was faster', async () => {
    const b = around((_, n) => {
      if (n > 1) return [200, { ok: true, customer }];
      // While this one was on its way, the other tab got new cookies.
      b.it.renewed.set(5000);
      return [401, refused('sign_in')];
    });
    expect(await accountClient(b.it).account()).toEqual(customer);
    expect(b.paths()).toEqual(['/account', '/account']);
  });

  it('say why somebody was signed out', async () => {
    const b = around((a) =>
      a.url.endsWith('/auth/refresh')
        ? [401, refused('signed_out', { why: 'reused' })]
        : [401, refused('sign_in')],
    );
    const e = await error(accountClient(b.it).account());
    expect([e.code, e.more.why]).toEqual(['signed_out', 'reused']);
    expect(b.asked).toHaveLength(2);
  });

  it('a lost connection signs nobody out', async () => {
    const b = around((a) =>
      a.url.endsWith('/auth/refresh') ? 'offline' : [401, refused('sign_in')],
    );
    expect((await error(accountClient(b.it).account())).code).toBe('offline');
    const c = around(() => [502, '<html>Bad gateway</html>']);
    expect((await error(accountClient(c.it).account())).code).toBe('unavailable');
    const d = around(() => [200, '[]']);
    expect((await error(accountClient(d.it).account())).code).toBe('unavailable');
  });

  it('a wrong code is no reason for new cookies', async () => {
    const b = around(() => [422, refused('code_wrong', { left: 3 })]);
    const device = { name: 'Chrome, Windows', os: 'Windows' };
    const e = await error(accountClient(b.it).enterCode('x', '123456', device));
    expect([e.code, e.more.left]).toEqual(['code_wrong', 3]);
    expect(b.paths()).toEqual(['/auth/email/verify']);
    expect(b.asked[0]!.body).toEqual({ challenge: 'x', code: '123456', device });
  });

  it('the proof from Google goes along with the request for a code', async () => {
    const b = around(() => [
      200,
      { ok: true, challenge: 'x', email: 'a@b.in', expiresIn: 300, resendIn: 60, digits: 6 },
    ]);
    const c = accountClient(b.it);
    expect(await c.askCode('a@b.in', 'proof')).toEqual({
      challenge: 'x',
      email: 'a@b.in',
      expiresIn: 300,
      resendIn: 60,
    });
    await c.askCode('a@b.in');
    expect(b.asked.map((a) => a.body)).toEqual([
      { email: 'a@b.in', lang: 'ta', link: 'proof' },
      { email: 'a@b.in', lang: 'ta' },
    ]);
  });

  it('a deletion needs no sign-in, only the code', async () => {
    const b = around((a) =>
      a.url.endsWith('request')
        ? [200, { ok: true, challenge: 'x', email: 'a@b.in' }]
        : [200, { ok: true, deleted: true }],
    );
    const c = accountClient(b.it);
    await c.askDeletion('a@b.in');
    await c.deleteAccount('x', '123456', false);
    expect(b.paths()).toEqual(['/account/delete/request', '/account']);
    expect(b.asked[0]!.body).toEqual({ lang: 'ta', email: 'a@b.in' });
    expect(b.asked[1]).toMatchObject({
      head: { 'X-HTTP-Method-Override': 'DELETE' },
      body: { challenge: 'x', code: '123456' },
    });
  });

  it('the file with everything holds what the server gives and no more', async () => {
    const all = { account: { email: 'a@b.in' }, players: [] };
    const b = around(() => [200, { ok: true, export: all }]);
    expect(await accountClient(b.it).everything()).toEqual(all);
  });
});

describe('what is typed and shown', () => {
  it('finds the six digits in what was pasted', () => {
    for (const [text, code] of [
      ['123456', '123456'],
      [' 123 456 ', '123456'],
      ['123-456', '123456'],
      ['Your code: 123456.', '123456'],
      ['Code of 2027: 654321', '654321'],
      ['12', '12'],
      ['1234567', '123456'],
      ['abc', ''],
    ] as const)
      expect(digitsOf(text)).toBe(code);
  });
  it('catches a slip in an address', () => {
    for (const good of ['a@b.in', ' asha.r+x@mail.example.com ']) expect(mailFits(good)).toBe(true);
    for (const bad of [
      '',
      'asha',
      'a@b',
      'a b@c.in',
      'a@b..in',
      'a@b.in, c@d.in',
      `${'a'.repeat(160)}@b.in`,
    ])
      expect(mailFits(bad)).toBe(false);
  });
  it('counts down', () => {
    expect([65, 59.2, 0, -3].map(clock)).toEqual(['1:05', '1:00', '0:00', '0:00']);
  });
  it('leads to Google over our own server only', () => {
    const link = googleLink('https://example.com/ta/account/', 'abc', 'ta');
    expect(link.startsWith('/api/v1/auth/google/web?')).toBe(true);
    expect(Object.fromEntries(new URLSearchParams(link.split('?')[1]))).toEqual({
      return: 'https://example.com/ta/account/',
      install: 'abc',
      lang: 'ta',
    });
  });
  it('reads what came back from Google, and trusts none of it', () => {
    expect(backFrom('')).toBeNull();
    expect(backFrom('#players')).toBeNull();
    expect(backFrom('#signin=ok')).toEqual({ how: 'ok' });
    expect(backFrom('#signin=cancelled')).toEqual({ how: 'cancelled' });
    expect(backFrom('#signin=<b>')).toEqual({ how: 'refused' });
    expect(backFrom('#signin=prove_email&email=a%2Bx%40b.in&link=L1')).toEqual({
      how: 'prove_email',
      email: 'a+x@b.in',
      link: 'L1',
    });
    expect(backFrom('#signin=prove_email&email=a%40b.in')).toEqual({ how: 'refused' });
  });
  it('names the browser and nothing more exact', () => {
    const on = (agent: string, touch = 0) => {
      const b = browserOf(agent, touch);
      return [b.kind, b.device.name];
    };
    const [win, mac] = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    ];
    const chrome = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36';
    expect(on(`${win} ${chrome}`)).toEqual(['desktop-browser', 'Chrome, Windows']);
    expect(on(`${win} ${chrome} Edg/147.0`)).toEqual(['desktop-browser', 'Edge, Windows']);
    expect(on(`${mac} AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15`)).toEqual([
      'desktop-browser',
      'Safari, macOS',
    ]);
    expect(on(`${mac} AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15`, 5)).toEqual([
      'mobile-browser',
      'Safari, iPadOS',
    ]);
    expect(
      on(`Mozilla/5.0 (Linux; Android 10; K) ${chrome.replace('Safari', 'Mobile Safari')}`),
    ).toEqual(['mobile-browser', 'Chrome, Android']);
    expect(on('')).toEqual(['desktop-browser', '']);
  });
});

/** Every place where something is said, with the places that are filled in. */
function said(value: unknown, at = ''): [string, string][] {
  if (typeof value === 'string') return [[at, value]];
  return Object.entries(value as object).flatMap(([k, v]) => said(v, `${at}.${k}`));
}
describe('the words of the account', () => {
  const [en, ta] = [said(accountWords.en), said(accountWords.ta)];
  it('say the same things in both languages, with the same places to fill in', () => {
    expect(ta.map(([at]) => at)).toEqual(en.map(([at]) => at));
    const places = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect(ta.map(([at, s]) => at + places(s))).toEqual(en.map(([at, s]) => at + places(s)));
  });
  it('are quiet, name no brand, and have no dashes', () => {
    for (const [at, s] of [...en, ...ta]) {
      expect(s.trim(), at).not.toBe('');
      expect(s, at).not.toMatch(/!|[\u2013\u2014]| {2}/);
      expect(s, at).not.toMatch(/movenwow|motionplay|prime ?axis/i);
    }
  });
  it('have a name for every kind of device and every character', () => {
    for (const w of [accountWords.en, accountWords.ta]) {
      expect(Object.keys(w.devices.kinds).sort()).toEqual(Object.keys(contractKinds.kinds).sort());
      expect(Object.keys(w.players.avatars).sort()).toEqual([...avatars].sort());
    }
  });
  it('say what to do about a refusal', () => {
    const w = accountWords.en;
    const say = (code: string, more = {}) => problemIn(w, new AccountError(code, 400, more));
    expect(say('code_wrong', { left: 2 })).toContain('Tries left: 2');
    expect(say('code_wrong', { left: 0 })).toBe(w.problem.code_wrong_last);
    expect(accountWords.ta.problem.code_wrong_last).not.toContain('{');
    expect(say('code_wrong')).not.toContain('{');
    expect(say('rate_limited', { retryAfter: 600 })).toContain('10 minutes');
    expect(say('rate_limited', { retryAfter: 40 })).toContain('in a minute');
    expect(say('rate_limited')).not.toContain('{');
    expect(say('invalid', { fields: { email: 'invalid' } })).toBe(w.problem.email);
    expect(say('invalid', { fields: { name: 'too_long' } })).toBe(w.problem.too_long);
    expect(say('invalid', { fields: { name: 'strange' } })).toBe(w.problem.invalid);
    expect(say('something_new')).toBe(w.problem.unavailable);
    expect(fill('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
});

describe('the website around the account', () => {
  it('only the running server opens accounts, never a built page', async () => {
    const { layOver, settings } = await import('../../website/src/settings');
    const { site } = await import('../../website/site.config');
    expect(site.accounts.on).toBe(false);
    expect(settings.accounts.on).toBe(false);
    expect(layOver(site, { accounts: { on: true } }).accounts.on).toBe(true);
    for (const odd of [{ on: 'yes' }, { on: 1 }, [], 'on', null])
      expect(layOver(site, { accounts: odd }).accounts.on).toBe(false);
  });
  it('searches find how to delete an account, and not the account', async () => {
    const { headLines } = await import('../../website/src/head');
    for (const lang of ['', '/ta']) {
      expect(headLines(`${lang}/account/`)).toContain('noindex');
      expect(headLines(`${lang}/account/delete/`)).not.toContain('noindex');
    }
  });
});

it('the Google button looks and reads the same as in the app', () => {
  const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
  expect(file('website/src/parts/GoogleMark.vue')).toBe(
    file('packages/game-kit/src/account/GoogleMark.vue'),
  );
  for (const lang of ['en', 'ta'] as const)
    expect(accountWords[lang].signIn.google).toBe(word('withGoogle', lang));
});
