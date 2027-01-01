import { describe, expect, it } from 'vitest';
import contract from '../../website/contracts/usage.json';
import { newId, utc } from '../../packages/game-kit/src/account/keys';
import { createQueue, restMs, type Queued } from '../../packages/game-kit/src/account/queue';
import type { Answer } from '../../packages/game-kit/src/account/transport';
import { usageEvent, type UsageType } from '../../packages/game-kit/src/account/usage';
import { memory } from './helpers/accountStore';

const DAY = 86_400_000;
const answer = (status: number, body: object = {}): Answer => ({
  ok: status < 300,
  status,
  body: { ok: status < 300, ...body },
});
function queue(reply: (items: readonly Queued[], n: number) => Answer, over: object = {}) {
  const store = memory();
  const sent: string[][] = [];
  const clock = { now: Date.parse('2027-01-10T00:00:00Z') };
  const q = createQueue({
    store,
    key: 'q',
    when: 'at',
    now: () => clock.now,
    random: () => 1,
    batch: 3,
    bytes: 10_000,
    most: 8,
    oldestMs: 14 * DAY,
    send: (items) => {
      sent.push(items.map((i) => i.id));
      return Promise.resolve(reply(items, sent.length));
    },
    ...over,
  });
  const add = (id: string, agoMs = 0) => q.add({ id, at: utc(clock.now - agoMs) });
  return { q, add, sent, store, clock };
}
const go = () => true;

describe('things that wait for a good moment', () => {
  it('sends in batches, each once, and leaves nothing behind', async () => {
    const { q, add, sent, store } = queue(() => answer(200, { kept: 3 }));
    for (const id of 'abcdefg') add(id);
    await Promise.all([q.flush(go), q.flush(go)]);
    expect(sent).toEqual([['a', 'b', 'c'], ['d', 'e', 'f'], ['g']]);
    expect(store.data.size).toBe(0);
  });

  it('stops at once when a round begins', async () => {
    let free = 1;
    const { q, add, sent } = queue(() => answer(200));
    for (const id of 'abcdefg') add(id);
    await q.flush(() => free-- > 0);
    expect(sent).toHaveLength(1);
    expect(q.size()).toBe(4);
  });

  it('waits longer and longer without an answer, and keeps everything', async () => {
    const { q, add, sent, clock } = queue(() => ({ problem: 'offline' }));
    add('a');
    await q.flush(go);
    await q.flush(go);
    expect(sent).toHaveLength(1);
    const first = q.nextTry() - clock.now;
    clock.now = q.nextTry();
    await q.flush(go);
    expect(sent).toHaveLength(2);
    expect(q.nextTry() - clock.now).toBe(first * 2);
    expect(q.size()).toBe(1);
    expect(restMs(50, 1)).toBe(3_600_000);
    expect(restMs(1, 0)).toBe(restMs(1, 1) / 2);
  });

  it('rests as long as the server asks for', async () => {
    const { q, add, clock } = queue(() => answer(429, { error: 'rate_limited', retryAfter: 90 }));
    add('a');
    await q.flush(go);
    expect(q.nextTry()).toBe(clock.now + 90_000);
    expect(q.size()).toBe(1);
  });

  it('finds the one that will never do, and loses only that', async () => {
    const kept: string[] = [];
    const { q, add } = queue((items) => {
      if (items.some((i) => i.id === 'bad')) return answer(422, { error: 'invalid' });
      kept.push(...items.map((i) => i.id));
      return answer(200);
    });
    for (const id of ['a', 'bad', 'c', 'd']) add(id);
    await q.flush(go);
    expect(q.size()).toBe(0);
    expect(kept).toEqual(['a', 'c', 'd']);
  });

  it('a "no" from the server empties it', async () => {
    const { q, add } = queue(() => answer(403, { error: 'no_consent' }));
    add('a');
    add('b');
    await q.flush(go);
    expect(q.size()).toBe(0);
  });

  it('has an end: in number, in bytes and in days', () => {
    const { q, add, store, clock } = queue(() => answer(200));
    add('old', 15 * DAY);
    for (const id of 'abcdefghij') add(id);
    expect(q.size()).toBe(8);
    expect(store.getItem('q')).not.toContain('"a"');
    clock.now += 15 * DAY;
    expect(q.size()).toBe(0);
    const big = queue(() => answer(200), { most: 1000 });
    for (let i = 0; i < 40; i++)
      big.q.add({ id: `n${i}`, at: utc(clock.now - DAY), x: 'x'.repeat(5000) });
    big.clock.now = clock.now;
    expect(big.store.getItem('q')!.length).toBeLessThan(125_000);
  });

  it('something broken in the storage is an empty queue', () => {
    const { q, add, store } = queue(() => answer(200));
    store.setItem('q', '{"a":1}');
    expect(q.size()).toBe(0);
    store.setItem('q', '[null, {"id":5}, {"id":"x","at":"never"}]');
    add('a');
    expect(q.size()).toBe(1);
  });
});

describe('usage figures', () => {
  const at = '2027-01-10T00:00:00Z';
  const make = (type: string, data: Record<string, unknown> = {}, game?: string, child = false) =>
    usageEvent(
      { id: newId(), type: type as UsageType, at, data, ...(game ? { game } : {}) },
      child,
    );
  it('lets through what the contract lists, and nothing else', () => {
    expect(
      make('game_completed', { seconds: 60, name: 'Anu', difficulty: 'hard' }, 'cricket'),
    ).toMatchObject({
      type: 'game_completed',
      game: 'cricket',
      data: { seconds: 60, difficulty: 'hard' },
    });
    expect(make('game_completed', { seconds: 9999 }, 'cricket')!['data']).toEqual({});
    expect(make('camera_failed', { why: 'because of Anu' }, 'cricket')!['data']).toEqual({});
    expect(make('app_error', { where: 'sync', code: 'two words' })!['data']).toEqual({
      where: 'sync',
    });
    expect(make('game_started')).toBeNull(); // which game?
    expect(make('app_opened', {}, 'cricket')).toBeNull();
    expect(make('toString')).toBeNull();
    for (const type of Object.keys(contract.types))
      expect(
        make(type, {}, contract.types[type as UsageType].game ? 'cricket' : undefined),
      ).not.toBeNull();
  });
  it('marks a child', () => {
    expect(make('app_opened', {}, undefined, true)!['child']).toBe(true);
    expect('child' in make('app_opened')!).toBe(false);
  });
});
