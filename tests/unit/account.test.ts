import { describe, expect, it } from 'vitest';
import {
  FRESH_MS,
  createAccount,
  type AccountOptions,
} from '../../packages/game-kit/src/account/account';
import { KEYS, type Fields } from '../../packages/game-kit/src/account/keys';
import { builtInSettings } from '../../packages/game-kit/src/account/settings';
import type { Answer, ApiTransport } from '../../packages/game-kit/src/account/transport';
import games from '../../website/contracts/games.json';
import { memory } from './helpers/accountStore';

const ANU = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
const INSTALL = '33333333-3333-4333-8333-333333333333';
const player = (id: string, name: string, ageGroup: string | null = null) => ({
  id,
  name,
  avatar: 'fox',
  ageGroup,
  lang: null,
  difficulty: null,
  access: {},
});
const customer = (over: Fields = {}): Fields => ({
  id: '55555555-5555-4555-8555-555555555555',
  email: 'family@example.org',
  name: 'Family',
  lang: 'en',
  country: 'IN',
  marketing: null,
  analytics: null,
  providers: ['email'],
  plan: { code: 'free', name: 'Free' },
  badges: [],
  ...over,
});
const fine = (body: Fields = {}): Answer => ({
  ok: true,
  status: 200,
  body: { ok: true, ...body },
});
const no = (status: number, error: string): Answer => ({
  ok: false,
  status,
  body: { ok: false, error },
});
const entry = (id: string, over: Fields = {}) => ({
  id,
  enabled: true,
  access: 'free',
  early: false,
  promoUntil: null,
  minVersion: null,
  devices: [],
  status: 'released',
  ...over,
});

/** A server that says what the tests want, and remembers what it was asked. */
function server() {
  const asked: { method: string; path: string; body: Fields | undefined }[] = [];
  const says: Record<string, (body: Fields) => Answer> = {
    'GET /config': () =>
      fine({
        settings: builtInSettings,
        signIn: { email: true },
        serverTime: new Date(clock.now).toISOString(),
      }),
    'GET /games': () => fine({ items: games.ids.map((id) => entry(id)) }),
    'GET /entitlements': () => fine({ games: {}, document: null }),
    'GET /announcements': () => fine({ items: [] }),
    'GET /account': () => fine({ customer: customer() }),
    'GET /profiles': () => fine({ items: [player(ANU, 'Anu'), player(BOB, 'Bob')], most: 0 }),
    'GET /progress': () => fine({ items: [] }),
    'POST /progress/sync': (b) => fine({ items: b['items'] }),
    'POST /game-sessions': () => fine({ kept: 1 }),
    'POST /analytics/batch': () => fine({ kept: 1 }),
    'POST /auth/logout': () => fine(),
  };
  const clock = { now: Date.parse('2027-01-10T00:00:00Z') };
  let there = true;
  const transport: ApiTransport = {
    request(method, path, body) {
      asked.push({ method, path, body });
      if (!there) return Promise.resolve({ problem: 'offline' });
      const say = says[`${method} ${path.split('?')[0]}`];
      return Promise.resolve(say ? say(body ?? {}) : no(404, 'not_found'));
    },
  };
  return {
    asked,
    says,
    clock,
    transport,
    paths: () => asked.map((a) => `${a.method} ${a.path}`),
    offline: (off = true) => void (there = !off),
  };
}
function device(
  s: ReturnType<typeof server>,
  store = memory(),
  over: Partial<AccountOptions> = {},
) {
  const on = { busy: false, inGame: false, hall: false };
  const opened = new Set<string>();
  const make = () =>
    createAccount({
      transport: s.transport,
      store,
      config: { offlineKeys: {} },
      install: INSTALL,
      app: { version: '1.4', device: 'android-tv' },
      games: games.ids,
      now: () => s.clock.now,
      random: () => 0.5,
      subtle: undefined,
      deviceLang: 'en',
      busy: () => on.busy,
      inGame: () => on.inGame,
      opened: () => opened,
      hall: () => on.hall,
      ...over,
    });
  return { account: make(), make, store, on, opened };
}
const signedIn = () => memory({ [KEYS.hints]: JSON.stringify({ signedIn: true, lang: 'en' }) });
const round = (over: object = {}) => ({
  game: 'cricket',
  startedAt: Date.parse('2027-01-09T23:50:00Z'),
  endedAt: Date.parse('2027-01-09T23:51:00Z'),
  seconds: 55,
  score: 12,
  result: 'completed' as const,
  controls: 'camera' as const,
  level: null,
  lost: 0,
  smoothness: null,
  paused: 0,
  pauses: 0,
  exit: null,
  ...over,
});
const settled = () => new Promise((go) => setTimeout(go, 5));

describe('the account of a device', () => {
  it('without a server everything opens, and nothing about anybody is kept', async () => {
    const s = server();
    s.offline();
    const { account, store } = device(s);
    for (const id of games.ids) expect(account.mayPlay(id).allowed).toBe(true);
    await account.look();
    for (const id of games.ids) expect(account.mayPlay(id).allowed).toBe(true);
    expect(account.state).toMatchObject({ online: 'no', ready: true, signedIn: false });
    expect(s.paths()).toEqual(['GET /config']);
    expect(store.data.size).toBe(0);
    await account.look();
    expect(s.asked).toHaveLength(1);
    s.clock.now += 60_000; // and soon again, because nobody answered
    await account.look();
    expect(s.asked).toHaveLength(2);
  });

  it('asks a guest’s questions only, and at most every quarter of an hour', async () => {
    const s = server();
    const { account } = device(s);
    await account.look();
    expect(s.paths()).toEqual([
      'GET /config',
      'GET /games',
      'GET /entitlements',
      'GET /announcements',
    ]);
    await account.look();
    s.clock.now += FRESH_MS - 1;
    await account.look();
    expect(s.asked).toHaveLength(4);
    s.clock.now += 1;
    await account.look();
    expect(s.asked).toHaveLength(8);
  });

  it('never asks while a game is on the screen', async () => {
    const s = server();
    const { account, on } = device(s);
    on.inGame = true;
    await account.look(true);
    on.inGame = false;
    on.busy = true;
    await account.look(true);
    await account.send();
    expect(s.asked).toEqual([]);
  });

  it('a game that the team has closed stays closed without internet, and opens again with it', async () => {
    const s = server();
    s.says['GET /games'] = () =>
      fine({ items: [entry('cricket', { enabled: false }), entry('skybound')] });
    s.says['GET /entitlements'] = () =>
      fine({
        games: {
          cricket: { allowed: false, code: 'disabled', detail: 'switched_off' },
          skybound: { allowed: true, code: 'allowed', detail: 'free_for_all' },
        },
      });
    const d = device(s);
    await d.account.look();
    expect(d.account.mayPlay('cricket').detail).toBe('switched_off');
    s.offline();
    const later = d.make();
    expect(later.mayPlay('cricket').detail).toBe('switched_off');
    expect(later.mayPlay('skybound').allowed).toBe(true);
    s.offline(false);
    s.says['GET /games'] = () => fine({ items: [entry('cricket')] });
    s.says['GET /entitlements'] = () =>
      fine({ games: { cricket: { allowed: true, code: 'allowed', detail: 'free_for_all' } } });
    await later.look();
    expect(later.mayPlay('cricket').allowed).toBe(true);
  });

  it('a server whose accounts are off closes nothing', async () => {
    const s = server();
    const store = memory({
      [KEYS.server]: JSON.stringify({
        settings: { ...builtInSettings, login_required: true, guest_play_enabled: false },
        games: [entry('cricket')],
      }),
    });
    const { account } = device(s, store);
    expect(account.mustSignIn()).toBe(true);
    expect(account.mayPlay('cricket').code).toBe('sign_in_required');
    s.says['GET /config'] = () => ({ problem: 'off' });
    await account.look();
    expect(account.mustSignIn()).toBe(false);
    expect(account.mayPlay('cricket').allowed).toBe(true);
  });

  it('settings that contradict themselves are not taken; the last good ones stay', async () => {
    const s = server();
    const d = device(s);
    await d.account.look();
    s.says['GET /config'] = () =>
      fine({ settings: { login_required: true, guest_play_enabled: true } });
    await d.account.look(true);
    expect(d.account.mustSignIn()).toBe(false);
  });

  it('signing in brings the players, and remembers no address', async () => {
    const s = server();
    const { account, store } = device(s);
    await account.enter({ customer: customer(), isNew: true });
    await settled();
    expect(account.state.signedIn).toBe(true);
    expect(account.state.players.map((p) => p.name)).toEqual(['Anu', 'Bob']);
    expect(s.paths()).toContain('GET /account');
    expect(JSON.stringify([...store.data])).not.toContain('family@example.org');
  });

  it('no internet is no sign-out: the players are there, and their rounds wait', async () => {
    const s = server();
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(ANU);
    await settled();
    s.offline();
    const a = d.make();
    await a.look();
    expect(a.state).toMatchObject({ signedIn: true, playerId: ANU, online: 'no' });
    a.listener.ended(round());
    await a.send();
    s.offline(false);
    s.asked.length = 0;
    await a.look(true);
    await a.send();
    const sent = s.asked.filter((x) => x.path === '/game-sessions');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.body!['items']).toEqual([
      {
        id: expect.any(String),
        game: 'cricket',
        profile: ANU,
        startedAt: '2027-01-09T23:50:00Z',
        endedAt: '2027-01-09T23:51:00Z',
        seconds: 55,
        score: 12,
        result: 'completed',
      },
    ]);
    expect(s.asked.find((x) => x.path === '/progress/sync')!.body).toMatchObject({
      profile: ANU,
      items: [{ game: 'cricket', data: { best: { score: 12 } } }],
    });
    s.asked.length = 0;
    await a.send();
    expect(s.asked).toEqual([]); // nothing new, nothing sent
  });

  it('what two players did without internet is sent for both', async () => {
    const s = server();
    const { account } = device(s, signedIn());
    await account.look();
    s.offline();
    for (const id of [ANU, BOB]) {
      account.choosePlayer(id);
      account.listener.ended(round());
    }
    await settled();
    s.offline(false);
    s.asked.length = 0;
    await account.look(true);
    await account.send();
    const whose = s.asked.filter((a) => a.path === '/progress/sync').map((a) => a.body!['profile']);
    expect([...new Set(whose)].sort()).toEqual([ANU, BOB]);
  });

  it('a guest’s rounds never leave the device', async () => {
    const s = server();
    const { account } = device(s);
    await account.look();
    s.asked.length = 0;
    account.listener.started('cricket', 'camera', null, 1);
    account.listener.ended(round());
    await account.send();
    expect(s.asked).toEqual([]);
  });

  it('usage figures: only after a yes, and a child’s are marked', async () => {
    const s = server();
    s.says['GET /profiles'] = () => fine({ items: [player(ANU, 'Anu', '8to12')], most: 0 });
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(ANU);
    d.account.listener.ended(round());
    await d.account.send();
    expect(s.paths()).not.toContain('POST /analytics/batch');
    s.says['PATCH /account'] = () => fine({ customer: customer({ analytics: true }) });
    expect(await d.account.change({ analytics: true })).toBe('');
    d.account.listener.ended(
      round({ lost: 2, smoothness: { fps: 58.6, processedHz: 24, inferenceMs: 21, tier: 'lite' } }),
    );
    await d.account.send();
    const batch = s.asked.find((a) => a.path === '/analytics/batch')!.body!;
    expect(batch['consent']).toBe(true);
    const items = batch['items'] as Fields[];
    expect(items.map((i) => i['type'])).toEqual(['game_completed', 'tracking_lost', 'performance']);
    for (const i of items) expect(i['child']).toBe(true);
    expect(items[2]!['data']).toEqual({ fps: 59, readings: 24, modelMs: 21, tier: 'lite' });
    expect(JSON.stringify(batch)).not.toContain(ANU);
  });

  it('a guest’s own yes counts on this device, and a no empties what waits', async () => {
    const s = server();
    const { account, store } = device(s);
    account.setGuestUsage(true);
    account.noteOpened();
    expect(store.data.has(KEYS.usage)).toBe(true);
    account.setGuestUsage(false);
    expect(store.data.has(KEYS.usage)).toBe(false);
    account.noteOpened();
    expect(store.data.has(KEYS.usage)).toBe(false);
  });

  it('a "no" holds at once, also without internet, and the server hears it later', async () => {
    const s = server();
    let analytics: boolean | null = true;
    s.says['GET /account'] = () => fine({ customer: customer({ analytics }) });
    s.says['PATCH /account'] = (b) => {
      analytics = b['analytics'] as boolean;
      return fine({ customer: customer({ analytics }) });
    };
    const d = device(s, signedIn());
    await d.account.look();
    d.account.noteOpened();
    expect(d.store.data.has(KEYS.usage)).toBe(true);
    s.offline();
    expect(await d.account.change({ analytics: false })).toBe('offline');
    expect(d.store.data.has(KEYS.usage)).toBe(false);
    expect(d.account.state.customer!.analytics).toBe(false);
    d.account.noteOpened();
    // The app is closed and opened again before there is internet.
    const later = d.make();
    later.noteOpened();
    expect(d.store.data.has(KEYS.usage)).toBe(false);
    s.offline(false);
    s.asked.length = 0;
    await later.look(true);
    await later.send();
    expect(analytics).toBe(false);
    expect(later.state.customer!.analytics).toBe(false);
    expect(s.paths()).not.toContain('POST /analytics/batch');
    // A yes after that is a yes again.
    expect(await later.change({ analytics: true })).toBe('');
    later.noteOpened();
    expect(d.store.data.has(KEYS.usage)).toBe(true);
  });

  it('a guest’s "no" while figures are being sent: nothing more goes out', async () => {
    const s = server();
    const { account, store } = device(s);
    account.setGuestUsage(true);
    for (let i = 0; i < 120; i++) account.noteOpened();
    s.says['POST /analytics/batch'] = () => {
      account.setGuestUsage(false);
      return fine({ kept: 50 });
    };
    await account.send();
    expect(s.paths().filter((p) => p === 'POST /analytics/batch')).toHaveLength(1);
    expect(store.data.has(KEYS.usage)).toBe(false);
  });

  it('asks a guest about figures once: after a finished round, and never again', async () => {
    const s = server();
    const d = device(s);
    await d.account.look();
    expect(d.account.mayAskUsage()).toBe(false);
    d.account.listener.ended(round({ result: 'left' }));
    expect(d.account.mayAskUsage()).toBe(false);
    d.account.listener.ended(round());
    expect(d.account.mayAskUsage()).toBe(true);
    expect(d.make().mayAskUsage()).toBe(false); // not before the server has been asked
    expect(await d.account.answerUsage(false)).toBe('');
    expect(d.account.mayAskUsage()).toBe(false);
    const later = d.make();
    await later.look();
    expect(later.mayAskUsage()).toBe(false);
    expect(later.state.guestUsage).toBe(false);
    // Somebody who signs in on this device after that "no" is not asked again either.
    await later.enter({ customer: customer() });
    await settled();
    expect(later.mayAskUsage()).toBe(false);
  });

  it('asks an account once for all of its devices, and the answer goes to the server', async () => {
    const s = server();
    s.says['PATCH /account'] = (b) => fine({ customer: customer(b) });
    const d = device(s, signedIn());
    await d.account.look();
    d.account.listener.ended(round());
    expect(d.account.mayAskUsage()).toBe(true);
    expect(await d.account.answerUsage(true)).toBe('');
    expect(s.asked.find((a) => a.method === 'PATCH')!.body).toEqual({ analytics: true });
    expect(d.account.mayAskUsage()).toBe(false);
    s.says['GET /account'] = () => fine({ customer: customer({ analytics: false }) });
    const tv = device(s, signedIn());
    await tv.account.look();
    tv.account.listener.ended(round());
    expect(tv.account.mayAskUsage()).toBe(false);
  });

  it('never asks a child, a hall, or when an answer would change nothing', async () => {
    const s = server();
    s.says['GET /profiles'] = () =>
      fine({ items: [player(ANU, 'Anu', '8to12'), player(BOB, 'Bob')], most: 0 });
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(BOB);
    d.account.listener.ended(round());
    expect(d.account.mayAskUsage()).toBe(true);
    d.account.choosePlayer(ANU);
    expect(d.account.mayAskUsage()).toBe(false);
    d.account.choosePlayer(BOB);
    d.on.hall = true;
    expect(d.account.mayAskUsage()).toBe(false);
    d.on.hall = false;
    s.says['GET /config'] = () =>
      fine({ settings: { ...builtInSettings, analytics_enabled: false } });
    await d.account.look(true);
    expect(d.account.mayAskUsage()).toBe(false);
    s.says['GET /config'] = () => ({ problem: 'off' });
    await d.account.look(true);
    expect(d.account.mayAskUsage()).toBe(false);
    // A round in a hall is nobody's first round.
    const hall = device(server());
    hall.on.hall = true;
    hall.account.listener.ended(round());
    expect(hall.account.state.played).toBe(false);
  });

  it('errors go out as a short word, each once, three at most until the next round', async () => {
    const s = server();
    const { account } = device(s);
    account.listener.error('stage', 'not_started'); // nobody has said yes
    account.setGuestUsage(true);
    for (let i = 0; i < 100; i++) account.listener.error('game', 'type');
    for (const code of ['range', 'wasm', 'network', 'other']) account.listener.error('page', code);
    account.listener.started('cricket', 'camera', null, 1);
    account.listener.error('game', 'type');
    await account.send();
    const items = s.asked.find((a) => a.path === '/analytics/batch')!.body!['items'] as Fields[];
    expect(items.map((i) => [i['type'], i['data']])).toEqual([
      ['app_error', { where: 'game', code: 'type' }],
      ['app_error', { where: 'page', code: 'range' }],
      ['app_error', { where: 'page', code: 'wasm' }],
      ['game_started', { input: 'camera', nth: 1 }],
      ['app_error', { where: 'game', code: 'type' }],
    ]);
  });

  it('a level goes along only where the game has one', async () => {
    const s = server();
    const { account } = device(s, signedIn());
    s.says['GET /account'] = () => fine({ customer: customer({ analytics: true }) });
    await account.look();
    s.asked.length = 0;
    account.listener.started('skybound', 'camera', 'easy', 1);
    account.listener.ended(round({ game: 'skybound', level: 'easy' }));
    account.listener.started('cricket', 'camera', null, 1);
    account.listener.ended(round());
    await account.send();
    const of = (path: string) =>
      s.asked.find((a) => a.path === path)!.body!['items'] as (Fields & { data: Fields })[];
    expect(of('/game-sessions').map((r) => r['difficulty'])).toEqual(['easy', undefined]);
    expect(of('/analytics/batch').map((e) => e.data['difficulty'])).toEqual([
      'easy',
      'easy',
      undefined,
      undefined,
    ]);
  });

  it('achievements follow from what the games saved, and are sent once with their day', async () => {
    const s = server();
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(ANU);
    await settled();
    d.store.setItem('motionplay.ring-rivals', '{"best":{"crown":90},"beaten":["crown"]}');
    d.account.listener.ended(round({ game: 'ring-rivals' }));
    expect(d.account.state.achieved[ANU]).toEqual([
      'ring-rivals first-robot',
      'ring-rivals champion',
    ]);
    s.asked.length = 0;
    await d.account.send();
    const sent = () => s.asked.filter((a) => a.path === '/progress/sync').map((a) => a.body!);
    expect(sent()[0]!['achievements']).toEqual([
      { game: 'ring-rivals', code: 'first-robot', at: '2027-01-10T00:00:00Z' },
      { game: 'ring-rivals', code: 'champion', at: '2027-01-10T00:00:00Z' },
    ]);
    s.asked.length = 0;
    s.clock.now += 86_400_000;
    await d.account.send();
    expect(sent()).toEqual([]);
    expect(d.make().state.achieved[ANU]).toHaveLength(2); // also after a start without internet
    d.account.choosePlayer(BOB);
    expect(d.account.state.achieved[BOB]).toEqual([]);
  });

  it('the team can switch usage figures off for everybody', async () => {
    const s = server();
    s.says['GET /config'] = () =>
      fine({ settings: { ...builtInSettings, analytics_enabled: false } });
    const { account, store } = device(s);
    account.setGuestUsage(true);
    await account.look();
    account.noteOpened();
    expect(store.data.has(KEYS.usage)).toBe(false);
  });

  it('a hall belongs to nobody: no question, no round, no figure, and everything opens', async () => {
    const s = server();
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(ANU);
    await settled();
    s.asked.length = 0;
    d.store.setItem('wallvolley.rally.v1', '9');
    d.on.hall = true;
    d.account.settle();
    d.store.setItem('wallvolley.rally.v1', '77');
    d.account.listener.started('wall-volley', 'camera', null, 1);
    d.account.listener.ended(round({ game: 'wall-volley', score: 77 }));
    await d.account.look(true);
    await d.account.send();
    expect(s.asked).toEqual([]);
    expect(d.account.mayPlay('anything').allowed).toBe(true);
    d.on.hall = false;
    d.account.settle();
    expect(d.store.getItem('wallvolley.rally.v1')).toBe('9');
  });

  it('why the server ended a session is still said after the app was closed, until the next sign-in', async () => {
    const s = server();
    const d = device(s, signedIn());
    d.account.signedOut('suspended');
    expect(d.make().state).toMatchObject({ signedIn: false, signedOutWhy: 'suspended' });
    await d.account.enter({ customer: customer() });
    d.account.signedOut('deleted'); // that page was told once
    expect(d.make().state).toMatchObject({ signedIn: false, signedOutWhy: '' });
  });

  it('signed out from elsewhere in the middle of a game: the records change hands afterwards', async () => {
    const s = server();
    const d = device(s, signedIn());
    d.store.setItem('wallvolley.rally.v1', '5');
    await d.account.look();
    d.account.choosePlayer(ANU);
    await settled();
    d.opened.add('wall-volley');
    d.on.inGame = true;
    d.store.setItem('wallvolley.rally.v1', '30');
    d.account.signedOut('device');
    expect(d.account.state).toMatchObject({
      signedIn: false,
      signedOutWhy: 'device',
      playerId: null,
    });
    expect(d.store.getItem('wallvolley.rally.v1')).toBe('30'); // the game is still running
    d.on.inGame = false;
    expect(d.account.mustReload()).toBe(true); // it has Anu's records in its memory
    expect(d.store.getItem('wallvolley.rally.v1')).toBe('5');
  });

  it('without the server nobody is told that they are signed out', async () => {
    const s = server();
    const d = device(s, signedIn());
    await d.account.look();
    s.offline();
    expect(await d.account.signOut(false)).toBe('offline');
    expect(d.account.state.signedIn).toBe(true);
    s.offline(false);
    expect(await d.account.signOut(false)).toBe('');
    expect(d.account.state).toMatchObject({ signedIn: false, players: [], customer: null });
    for (const [, text] of d.store.data) expect(text).not.toContain(ANU);
  });

  it('a paused account can’t play, and says so', async () => {
    const s = server();
    s.says['GET /account'] = () => no(403, 'suspended');
    s.says['GET /entitlements'] = () => no(403, 'suspended');
    const d = device(s, signedIn());
    await d.account.look();
    expect(d.account.state.suspended).toBe(true);
    expect(d.account.mayPlay('cricket').detail).toBe('account_suspended');
    s.offline();
    expect(d.make().mayPlay('cricket').detail).toBe('account_suspended');
  });

  it('asks once whose a guest’s records are', async () => {
    const s = server();
    const d = device(s);
    d.store.setItem('wallvolley.rally.v1', '12');
    await d.account.enter({ customer: customer() });
    await settled();
    expect(d.account.state.question).toBe(true);
    d.account.answerQuestion(BOB);
    d.account.choosePlayer(BOB);
    await settled();
    expect(d.store.getItem('wallvolley.rally.v1')).toBe('12');
    expect(s.asked.filter((a) => a.path === '/progress/sync').at(-1)!.body).toMatchObject({
      profile: BOB,
    });
    await d.account.look(true);
    expect(d.account.state.question).toBe(false);
  });

  it('a player who was removed on another device makes room for the guest', async () => {
    const s = server();
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(ANU);
    s.says['GET /profiles'] = () => fine({ items: [player(BOB, 'Bob')], most: 0 });
    await d.account.look(true);
    expect(d.account.state.playerId).toBeNull();
    expect(d.account.player()).toBeNull();
  });

  it('a clock that is wrong by hours is measured against the server’s', async () => {
    const s = server();
    const real = s.clock.now;
    s.says['GET /config'] = () =>
      fine({ settings: builtInSettings, serverTime: new Date(real).toISOString() });
    s.clock.now = real - 6 * 3_600_000;
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(ANU);
    d.account.listener.ended(round({ startedAt: s.clock.now - 60_000, endedAt: s.clock.now }));
    await d.account.send();
    const items = s.asked.find((a) => a.path === '/game-sessions')!.body!['items'] as Fields[];
    expect(items[0]!['endedAt']).toBe('2027-01-10T00:00:00Z');
  });

  it('the account deleted: what the active player did stays here as the guest’s', async () => {
    const s = server();
    s.says['DELETE /account'] = () => fine({ deleted: true });
    const d = device(s, signedIn());
    await d.account.look();
    d.account.choosePlayer(ANU);
    await settled();
    d.store.setItem('wallvolley.rally.v1', '21');
    await d.account.deleteAccount('c', '123456');
    expect(d.account.state).toMatchObject({ signedIn: false, signedOutWhy: 'deleted' });
    expect(d.store.getItem('wallvolley.rally.v1')).toBe('21');
    for (const [, text] of d.store.data) expect(text).not.toContain(ANU);
  });
});
