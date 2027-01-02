import { describe, expect, it } from 'vitest';
import type { Store } from '../../packages/game-kit/src/account/keys';
import type { Answer, ApiTransport } from '../../packages/game-kit/src/account/transport';
import { createVisits, type Visit } from '../../packages/game-kit/src/account/visits';
import { usageEvent } from '../../packages/game-kit/src/account/usage';
import { createBox } from '../../packages/game-kit/src/feedback/box';
import { createPrompt } from '../../packages/game-kit/src/feedback/prompt';
import { stepLevel } from '../../packages/game-kit/src/commands/everywhere';

const DAY = 86_400_000;
function memory(): Store & { readonly all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (k) => all.get(k) ?? null,
    setItem: (k, v) => void all.set(k, v),
    removeItem: (k) => void all.delete(k),
  };
}

describe('"Did you have a WOW moment?"', () => {
  const rules = { days: 7, rounds: 3 };
  it('waits for the third round, then for a week', () => {
    const store = memory();
    const t = { ms: 100 * DAY };
    const p = createPrompt(store, 'p', () => t.ms);
    expect(p.due(rules)).toBe(null);
    p.played('cricket');
    p.played('cricket');
    expect(p.due(rules)).toBe(null);
    p.played('skybound');
    expect(p.due(rules)).toBe('skybound');
    p.asked();
    expect(p.due(rules)).toBe(null);
    p.played('cricket');
    t.ms += 6.9 * DAY;
    expect(p.due(rules)).toBe(null);
    t.ms += 0.2 * DAY;
    expect(p.due(rules)).toBe('cricket');
  });
  it('does not ask whoever has not played in this visit, nor after a clock went back', () => {
    const store = memory();
    const t = { ms: 100 * DAY };
    const p = createPrompt(store, 'p', () => t.ms);
    for (let i = 0; i < 5; i++) p.played('cricket');
    expect(createPrompt(store, 'p', () => t.ms).due(rules)).toBe(null);
    p.asked();
    p.played('cricket');
    t.ms -= 30 * DAY;
    expect(p.due(rules)).toBe(null);
  });
});

function post(answers: Answer[]) {
  const sent: Record<string, unknown>[] = [];
  const transport: ApiTransport = {
    request(_m, _p, body) {
      sent.push({ ...body });
      return Promise.resolve(answers.shift() ?? { ok: true, status: 200, body: {} });
    },
  };
  return { sent, transport };
}
const offline: Answer = { problem: 'offline' };

describe('a message to us', () => {
  const make = (answers: Answer[], who = { id: null as string | null }) => {
    const store = memory();
    const t = { ms: 100 * DAY };
    const p = post(answers);
    const box = createBox({
      store,
      key: 'f',
      transport: p.transport,
      now: () => t.ms,
      random: () => 0,
      who: () => who.id,
    });
    return { ...p, box, store, t, who };
  };
  it('goes out without empty fields', async () => {
    const m = make([]);
    expect(
      await m.box.send({ kind: 'problem', words: ' The ball ', category: 'general', game: '' }),
    ).toBe('sent');
    const { id, ...rest } = m.sent[0]!;
    expect(rest).toEqual({ kind: 'problem', words: 'The ball' });
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(m.store.all.size).toBe(0);
  });
  it('waits for the internet, and keeps its number', async () => {
    const m = make([offline]);
    expect(await m.box.send({ kind: 'idea', words: 'Badminton' })).toBe('kept');
    m.t.ms += DAY;
    await m.box.flush();
    expect([m.sent.length, m.sent[0]!['id'] === m.sent[1]!['id'], m.box.waiting()]).toEqual([
      2,
      true,
      0,
    ]);
  });
  it('gives up after a month', async () => {
    const m = make([offline]);
    await m.box.send({ kind: 'idea', words: 'Badminton' });
    m.t.ms += 31 * DAY;
    await m.box.flush();
    expect([m.sent.length, m.box.waiting()]).toEqual([1, 0]);
  });
  it('says when the server does not want it', async () =>
    expect(
      await make([{ ok: false, status: 422, body: {} }]).box.send({ kind: 'idea', words: 'x' }),
    ).toBe('refused'));
  it('never hangs on the account of somebody who signed in later', async () => {
    const m = make([offline], { id: 'asha' });
    await m.box.send({ kind: 'help', words: 'x', answer: true });
    expect(m.sent[0]).toMatchObject({ answer: true });
    expect(m.sent[0]).not.toHaveProperty('who');
    m.who.id = 'bala';
    m.t.ms += DAY;
    await m.box.flush();
    expect(m.sent[1]).not.toHaveProperty('answer');
  });
  it('still counts when they were signed out on the way', async () => {
    const m = make([{ ok: false, status: 401, body: { error: 'sign_in' } }], { id: 'asha' });
    expect(await m.box.send({ kind: 'help', words: 'x', answer: true })).toBe('sent');
    expect(m.sent[1]).not.toHaveProperty('answer');
  });
  it('has only the stars of a child', async () => {
    const m = make([], { id: 'asha' });
    await m.box.send({
      kind: 'rating',
      rating: 5,
      game: 'cricket',
      child: true,
      words: 'I am Meena',
      answer: true,
      details: { fps: 30 },
    });
    expect(Object.keys(m.sent[0]!).sort()).toEqual(['child', 'game', 'id', 'kind', 'rating']);
  });
});

describe('how long the app was used', () => {
  const make = (store = memory(), t = { ms: 1000 * DAY }, yes = { on: true }) => {
    const ended: Visit[] = [];
    const v = createVisits({
      store,
      key: 'v',
      now: () => t.ms,
      may: () => yes.on,
      ended: (x) => void ended.push(x),
    });
    const run = (seconds: number, o: { used?: boolean; hidden?: boolean } = {}): void => {
      for (let s = 0; s < seconds; s += 30) {
        t.ms += 30_000;
        if (o.used) v.used();
        v.look(o.hidden === true);
      }
    };
    return { store, t, yes, ended, v, run };
  };
  it('counts use, not a screen that stands there', () => {
    const a = make();
    a.v.used();
    a.run(300, { used: true });
    a.run(600);
    a.run(60, { hidden: true });
    a.v.round();
    a.v.closing();
    a.t.ms += 10 * 60_000;
    const b = make(a.store, a.t);
    b.v.begin();
    expect(b.ended).toEqual([
      { active: 420, away: 60, rounds: 1, end: 'closed', at: 1000 * DAY + 300_000 },
    ]);
  });
  it('goes on when the page was only loaded again', () => {
    const a = make();
    a.v.used();
    a.run(60, { used: true });
    a.v.closing();
    a.t.ms += 20_000;
    const b = make(a.store, a.t);
    b.v.begin();
    b.v.used();
    b.run(60, { used: true });
    expect(b.ended).toEqual([]);
  });
  it('does not guess when the power went', () => {
    const a = make();
    a.v.used();
    a.run(90, { used: true });
    a.t.ms += DAY;
    const b = make(a.store, a.t);
    b.v.begin();
    expect(b.ended).toMatchObject([{ active: 90, end: 'unknown', at: 1000 * DAY + 90_000 }]);
  });
  it('ends after half an hour of nothing, and a sleeping device counts as nothing', () => {
    const a = make();
    a.v.used();
    a.run(60, { used: true });
    a.t.ms += 20 * 60_000;
    a.v.look(false);
    a.run(1200);
    expect(a.ended).toMatchObject([{ active: 60, end: 'rested' }]);
  });
  it('keeps nothing without a yes, and forgets after a no', () => {
    const a = make();
    a.yes.on = false;
    a.v.used();
    a.run(60, { used: true });
    expect(a.store.all.size).toBe(0);
    a.yes.on = true;
    a.v.used();
    a.run(60, { used: true });
    expect(a.store.all.size).toBe(1);
    a.yes.on = false;
    a.v.look(false);
    expect([a.store.all.size, a.ended]).toEqual([0, []]);
  });
});

describe('the new usage events', () => {
  const ev = (type: string, data: Record<string, unknown>) =>
    usageEvent({ id: '11111111-1111-4111-8111-111111111111', type, at: 'x', data } as never, false)
      ?.data;
  it('knows what the contract knows, and never words', () => {
    const done = { result: 'done', command: 'GO_HOME', lang: 'ta', engine: 'app', ms: 12 };
    expect(ev('voice_used', done)).toEqual(done);
    expect(ev('voice_used', { result: 'unknown', said: 'call my mother' })).toEqual({
      result: 'unknown',
    });
    const visit = { active: 60, away: 0, rounds: 1, end: 'closed' };
    expect(ev('app_session', visit)).toEqual(visit);
  });
});

it('goes one step easier or harder', () =>
  expect([
    stepLevel(null, 1),
    stepLevel('normal', -1),
    stepLevel('easy', -1),
    stepLevel('advanced', 1),
    stepLevel('adaptive', 1),
  ]).toEqual(['advanced', 'easy', null, null, 'advanced']));
