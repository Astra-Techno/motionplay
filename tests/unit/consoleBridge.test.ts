import { beforeEach, describe, expect, it } from 'vitest';
import { createNativeLink } from '../../packages/game-kit/src/input/nativeApp';
import {
  createConsoleBridge,
  SIGNED_IN_MS,
  type ConsoleAnswer,
  type ConsoleWho,
} from '../../packages/game-kit/src/venue/consoleBridge';
import { createDesk } from '../../packages/game-kit/src/venue/controller';
import { memoryBackend } from '../../packages/game-kit/src/venue/backend';
import type { DeskCommand } from '../../packages/game-kit/src/venue/types';

/** The app's side of the bridge, with two paired phones, and the real desk behind the page. */
async function setUp(allowed = true) {
  let now = 1_800_000_000_000;
  const sent: Record<string, unknown>[] = [];
  let give: (m: object) => void = () => undefined;
  const link = createNativeLink(
    {
      postMessage: (m) => void sent.push(JSON.parse(m) as Record<string, unknown>),
      addEventListener: (_t, listener) => (give = (m) => listener({ data: JSON.stringify(m) })),
    },
    () => 0,
  );
  const desk = createDesk({
    backend: () => Promise.resolve(memoryBackend()),
    store: { getItem: () => null, setItem: () => undefined },
    channel: null,
    now: () => now,
    games: () => [{ id: 'cricket', name: 'Cricket' }],
  });
  await desk.ready;
  desk.setLicence({ state: 'ok', until: null });
  desk.change({
    packages: desk.settings.packages.map((p) => (p.id === 'm20' ? { ...p, pricePaise: 18000 } : p)),
  });
  const ran: [DeskCommand, ConsoleWho | null, string][] = [];
  const bridge = createConsoleBridge({
    link,
    view: () => desk.view(),
    run: (command, who, id) => {
      ran.push([command, who, id]);
      return desk.run(command, who, id);
    },
    checkPin: (pin) =>
      Promise.resolve(
        pin === '4711'
          ? { ok: true, who: { role: 'operator', name: 'Anu' } }
          : { ok: false, waitMs: 3000 },
      ),
    allowed: () => allowed,
    now: () => now,
  });
  const phones = ['one', 'two'].map((id) => ({ id, name: `Phone ${id}`, since: now }));
  give({ t: 'consoleState', state: 'on', url: 'http://192.168.1.9:47823/#c=abc', phones });
  let id = 0;
  async function ask(phone: string, q: object | string): Promise<ConsoleAnswer> {
    const mine = ++id;
    give({
      t: 'console',
      id: mine,
      phone,
      name: 'x',
      ask: typeof q === 'string' ? q : JSON.stringify(q),
    });
    for (let i = 0; i < 200; i++) {
      const got = sent.find((m) => m['id'] === mine && 'answer' in m);
      if (got) return JSON.parse(String(got['answer'])) as ConsoleAnswer;
      await new Promise((r) => setTimeout(r, 1));
    }
    throw new Error('no answer');
  }
  return {
    ask,
    bridge,
    desk,
    ran,
    sent,
    phones,
    give: (m: object) => give(m),
    later: (ms: number) => (now += ms),
  };
}
type Set = Awaited<ReturnType<typeof setUp>>;
let s: Set;
beforeEach(async () => void (s = await setUp()));
const start = {
  do: 'start',
  packageId: 'm20',
  alias: 'Kavi',
  pay: { how: 'paid', method: 'cash', reference: '' },
};
const run = (phone: string, cmd: object, id = `command-${Math.random()}`) =>
  s.ask(phone, { a: 'do', id, cmd });

describe('the desk on a phone', () => {
  it('shows what goes on, without licence or money of the day', async () => {
    const got = await s.ask('one', { a: 'state' });
    if (got.a !== 'state') throw new Error(got.a);
    expect(got.who).toBeNull();
    expect(got.view.mayStart).toBe(true);
    expect(got.view.packages.map((p) => p.id)).toEqual(['m20', 'demo']);
    expect(JSON.stringify(got)).not.toMatch(/licen[cs]e|charge|money|receipt/i);
    s.desk.setLicence({ state: 'ended', until: 1 });
    expect(await s.ask('one', { a: 'state' })).toMatchObject({ view: { mayStart: false } });
  });

  it('needs a PIN for everything but the stop', async () => {
    expect(await run('one', start)).toEqual({ a: 'done', ok: false, why: 'not_signed_in' });
    expect(await s.ask('one', { a: 'pin', pin: '1111' })).toEqual({
      a: 'pin',
      who: null,
      waitMs: 3000,
    });
    expect(await s.ask('one', { a: 'pin', pin: '4711' })).toMatchObject({ who: { name: 'Anu' } });
    expect(await run('one', start)).toEqual({ a: 'done', ok: true });
    expect(s.desk.session()).toMatchObject({ alias: 'Kavi', state: 'running' });
    // The other phone is still nobody, but may stop everything, and not go on.
    expect(await run('two', { do: 'pause' })).toMatchObject({ why: 'not_signed_in' });
    expect(await run('two', { do: 'emergency' })).toMatchObject({ ok: true });
    expect(await s.ask('two', { a: 'state' })).toMatchObject({ view: { emergency: true } });
    expect(await run('two', { do: 'resume' })).toMatchObject({ ok: false });
    expect(await run('one', { do: 'resume' })).toMatchObject({ ok: true });
  });

  it('does a command once, however often a bad Wi-Fi sends it', async () => {
    await s.ask('one', { a: 'pin', pin: '4711' });
    await run('one', start);
    const more = { do: 'extend', minutes: 10, reason: 'Problem with the game' };
    await Promise.all([1, 2, 3].map(() => run('one', more, 'the-same-id')));
    expect(s.desk.session()?.budgetMs).toBe(30 * 60_000);
    expect(s.ran.filter(([c]) => c.do === 'extend').every(([, , id]) => id === 'the-same-id')).toBe(
      true,
    );
  });

  it('leaves money that was taken to the desk, and nonsense to nobody', async () => {
    await s.ask('one', { a: 'pin', pin: '4711' });
    for (const cmd of [
      { do: 'refund', chargeId: 'x', paise: 1, method: 'cash', reason: 'x' },
      { do: 'cancel_charge', chargeId: 'x', reason: 'x' },
      { do: 'reset_station' },
      { do: 'start', packageId: 'm20' },
      { do: 'extend', minutes: 9999, reason: 'x' },
      null,
    ])
      expect(await run('one', cmd as object)).toEqual({ a: 'done', ok: false, why: 'unknown' });
    expect(s.ran).toEqual([]);
    for (const q of ['', '{', '[]', '{"a":"pin","pin":"12 34"}'])
      expect(await s.ask('one', q)).toMatchObject({ ok: false });
  });

  it('signs a phone out: by hand, after half an hour, and with its pairing', async () => {
    const signIn = () => s.ask('one', { a: 'pin', pin: '4711' });
    await signIn();
    expect(await s.ask('one', { a: 'out' })).toMatchObject({ who: null });
    expect(s.bridge.who('one')).toBeNull();
    await signIn();
    s.later(SIGNED_IN_MS - 1);
    await run('one', { do: 'change_player' }); // a command counts as being there, a look does not
    s.later(SIGNED_IN_MS - 1);
    await s.ask('one', { a: 'state' });
    expect(s.bridge.who('one')?.name).toBe('Anu');
    s.later(1);
    expect(s.bridge.who('one')).toBeNull();
    await signIn();
    s.give({ t: 'consoleState', state: 'on', phones: s.phones.slice(1) });
    expect(s.bridge.who('one')).toBeNull();
  });
});

describe('switching it on at the desk', () => {
  it('shows the code and the phones, and ends one', () => {
    expect(s.bridge.status).toMatchObject({
      known: true,
      state: 'on',
      url: 'http://192.168.1.9:47823/#c=abc',
      phones: s.phones,
    });
    s.bridge.end('two');
    expect(s.sent.at(-1)).toEqual({ t: 'console', do: 'end', phone: 'two' });
    s.bridge.off();
    expect(s.sent.at(-1)).toEqual({ t: 'console', do: 'off' });
    s.give({ t: 'consoleState', state: 'on', url: 'http://evil.example/#c=abc', phones: [] });
    expect(s.bridge.status.url).toBeNull();
  });

  it('stays off without the licence for it', async () => {
    const without = await setUp(false);
    expect(without.bridge.on()).toBe(false);
    expect(without.sent.some((m) => m['do'] === 'on')).toBe(false);
  });
});
