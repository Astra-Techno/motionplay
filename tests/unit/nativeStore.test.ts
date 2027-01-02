import { describe, expect, it } from 'vitest';
import {
  createNativeLink,
  type NativeBridgeLike,
} from '../../packages/game-kit/src/input/nativeApp';
import {
  createNativeStore,
  nativeStore,
  NativeStoreError,
} from '../../packages/game-kit/src/store/native';

interface Ask {
  t: string;
  id: number;
  op: string;
  ns: string;
  key?: string;
  value?: string;
}

/** An app with a small store; `app: false`: an older one, which says nothing about itself. */
function fakeApp(options: { app?: boolean; old?: boolean; can?: string[]; silent?: boolean } = {}) {
  const data = new Map<string, string>();
  const asked: Ask[] = [];
  let listener: (e: { data: unknown }) => void = () => {};
  const say = (m: unknown): void => listener({ data: JSON.stringify(m) });
  const bridge: NativeBridgeLike = {
    addEventListener: (_t, l) => (listener = l),
    postMessage(raw) {
      const m = JSON.parse(raw) as Ask;
      if (m.t === 'hello' && options.app !== false) {
        queueMicrotask(() =>
          say({ t: 'app', v: 2, id: 'a', name: 'n', build: 1, can: options.can ?? ['store'] }),
        );
      }
      if (m.t !== 'store') return;
      asked.push(m);
      if (options.silent) return;
      const at = `${m.ns}/${m.key}`;
      const answer = (rest: object): void =>
        queueMicrotask(() => say({ t: 'stored', id: m.id, ...rest }));
      if (m.ns === 'money' && m.op !== 'get') answer({ ok: false, code: 'reserved' });
      else if (m.op === 'put') {
        data.set(at, m.value!);
        answer({ ok: true });
      } else if (m.op === 'del') {
        data.delete(at);
        answer({ ok: true });
      } else if (m.op === 'get') {
        answer({ ok: true, ...(data.has(at) ? { value: data.get(at) } : {}) });
      } else if (m.op === 'pack' || m.op === 'room') {
        // An app from before the packs answers as it does to any question it does not know.
        if (options.old) answer({ ok: false, code: 'unknown' });
        else answer({ ok: true, value: m.op === 'pack' ? '500' : '{"used":5,"most":9}' });
      } else if (m.op === 'append') {
        answer({ ok: true, value: '{"n":7,"at":5,"hash":"ab"}' });
      } else {
        answer({
          ok: true,
          value: JSON.stringify({
            items: [{ key: '1', at: 5, kind: 'started', value: '{"who":"Anbu"}' }],
            more: true,
          }),
        });
      }
    },
  };
  const link = createNativeLink(bridge, () => 0);
  const timers = new Map<number, () => void>();
  let n = 0;
  const store = createNativeStore(() => link, {
    setTimer: (fn) => {
      timers.set(++n, fn);
      return n;
    },
    clearTimer: (h) => timers.delete(h as number),
  });
  return { store, asked, data, timers, say };
}

const code = (p: Promise<unknown>): Promise<unknown> =>
  p.then(
    () => 'no error',
    (e: unknown) => (e instanceof NativeStoreError ? e.code : e),
  );

describe('the app’s own storage', () => {
  it('keeps any JSON value, and answers null for nothing', async () => {
    const { store, asked, timers } = fakeApp();
    expect(await store.available()).toBe(true);
    await store.put('sessions', 'a', { players: ['அன்பு'], minutes: 30 });
    expect(await store.get('sessions', 'a')).toEqual({ players: ['அன்பு'], minutes: 30 });
    await store.del('sessions', 'a');
    expect(await store.get('sessions', 'a')).toBeNull();
    expect(new Set(asked.map((a) => a.id)).size).toBe(asked.length);
    expect(timers.size).toBe(0);
  });

  it('lists in parts and adds to logs', async () => {
    const { store, asked } = fakeApp();
    expect(await store.list('log.sessions', { prefix: 'started', after: '3' })).toEqual({
      items: [{ key: '1', at: 5, kind: 'started', value: { who: 'Anbu' } }],
      more: true,
    });
    expect(asked[0]).toMatchObject({ op: 'list', key: 'started', value: '3' });
    expect(await store.append('log.sessions', 'ended', null)).toEqual({ n: 7, at: 5 });
    expect(asked[1]).toMatchObject({ op: 'append', key: 'ended', value: 'null' });
  });

  it('says why something was not stored', async () => {
    const { store, asked, data } = fakeApp();
    expect(await code(store.put('money', 'x', 1))).toBe('reserved');
    expect(await code(store.put('sessions', 'x', undefined))).toBe('no_value');
    expect(asked).toHaveLength(1);
    data.set('sessions/bad', '{oops');
    expect(await code(store.get('sessions', 'bad'))).toBe('broken');
  });

  it('gives up on an app that does not answer', async () => {
    const { store, timers, say, asked } = fakeApp({ silent: true });
    expect(await store.available()).toBe(true);
    const put = code(store.put('sessions', 'x', 1));
    await new Promise((r) => setTimeout(r, 0));
    expect(timers.size).toBe(1);
    say({ t: 'stored', id: asked[0]!.id + 1, ok: true }); // the answer to somebody else
    for (const fire of [...timers.values()]) fire();
    expect(await put).toBe('timeout');
  });

  it('is not there in a browser, in an older app and in an app without it', async () => {
    expect(await nativeStore.available()).toBe(false);
    expect(await code(nativeStore.get('a', 'b'))).toBe('unavailable');
    const other = fakeApp({ can: ['say'] });
    expect(await other.store.available()).toBe(false);
    const older = fakeApp({ app: false });
    const answer = older.store.available();
    for (const fire of [...older.timers.values()]) fire();
    expect(await answer).toBe(false);
    expect(await code(older.store.put('a', 'b', 1))).toBe('unavailable');
    expect(older.asked).toHaveLength(0);
  });

  it('presses old entries together and says how full it is; an older app can do neither', async () => {
    const now = fakeApp();
    expect(await now.store.pack('log.desk', 1200)).toBe(500);
    expect(await now.store.room()).toEqual({ used: 5, most: 9 });
    expect(now.asked.map(({ op, ns, key }) => [op, ns, key])).toEqual([
      ['pack', 'log.desk', '1200'],
      ['room', 'native', undefined],
    ]);
    const old = fakeApp({ old: true });
    expect(await old.store.pack('log.desk', 1200)).toBe(0);
    expect(await old.store.room()).toBeNull();
  });
});
