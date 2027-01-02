import { describe, expect, it } from 'vitest';
import {
  memoryBackend,
  type DeskBackend,
  type DeskEntry,
} from '../../packages/game-kit/src/venue/backend';
import {
  createDesk,
  LOST_MS,
  type DeskController,
  type DeskOptions,
  type Who,
} from '../../packages/game-kit/src/venue/controller';
import { boardRows, noteBoard } from '../../packages/game-kit/src/venue/boards';
import { defaultPackages } from '../../packages/game-kit/src/venue/settings';
import type { DeskCommand } from '../../packages/game-kit/src/venue/types';

const owner: Who = { role: 'owner', name: 'Owner' };
const op: Who = { role: 'operator', name: 'Ravi' };
const T0 = new Date(2027, 0, 9, 11).getTime();

/** A device whose storage and clock a test can look into. */
function device(backend: DeskBackend = memoryBackend()) {
  const kept = new Map<string, string>();
  const store = {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  };
  let now = T0;
  let id = 0;
  const open = async (more: DeskOptions = {}): Promise<DeskController> => {
    const desk = createDesk({
      backend: async () => backend,
      store,
      now: () => now,
      id: () => `id${++id}`,
      games: () => [
        { id: 'skybound', name: 'Skybound' },
        { id: 'cricket', name: 'Cricket' },
      ],
      channel: null,
      diagnostics: () => null,
      retryMs: 5,
      ...more,
    });
    await desk.ready;
    return desk;
  };
  return { backend, kept, open, pass: (ms: number) => (now += ms), now: () => now };
}
/** Prices of the test only: the app has none of its own. */
const priced = (desk: DeskController): boolean =>
  desk.change({
    packages: defaultPackages.map((p) => (p.demo ? p : { ...p, pricePaise: 100_00, active: true })),
  });
const start = (over: Partial<DeskCommand & { do: 'start' }> = {}): DeskCommand => ({
  do: 'start',
  packageId: 'm20',
  alias: 'Blue Falcon',
  pay: { how: 'paid', method: 'cash', reference: '' },
  ...over,
});

describe('the desk of a station', () => {
  it('sells nothing before the owner has set a price, but shows a demonstration', async () => {
    const desk = await device().open();
    expect(await desk.run(start(), owner)).toEqual({ ok: false, why: 'no_price' });
    expect(await desk.run(start({ packageId: 'demo' }), op)).toEqual({ ok: true });
    expect(desk.session()).toMatchObject({ demo: true, alias: 'Blue Falcon', state: 'running' });
    expect(desk.state.value.charges.size).toBe(0);
  });

  it('keeps one session at a time, and everything over a restart', async () => {
    const d = device();
    const desk = await d.open();
    priced(desk);
    expect(await desk.run(start(), op)).toEqual({ ok: true });
    expect(await desk.run(start(), op)).toEqual({ ok: false, why: 'busy' });
    desk.note({ kind: 'session_progress', sessionId: desk.session()!.id, playedMs: 65_000 });
    await desk.settled();
    const again = await d.open();
    expect(again.session()).toMatchObject({ playedMs: 65_000, budgetMs: 1_200_000 });
    expect(again.view().session?.remainingMs).toBe(1_135_000);
    expect([...again.state.value.charges.values()]).toMatchObject([
      { state: 'confirmed', method: 'cash', receipt: 'S1-00001', duePaise: 100_00 },
    ]);
  });

  it('does a command once, however often it arrives, also after a restart', async () => {
    const d = device();
    const desk = await d.open();
    priced(desk);
    await desk.run(start(), op);
    const more: DeskCommand = { do: 'extend', minutes: 10, reason: 'Camera trouble' };
    const both = await Promise.all([desk.run(more, op, 'c1'), desk.run(more, op, 'c1')]);
    expect(both).toEqual([{ ok: true }, { ok: true }]);
    const again = await d.open();
    expect(await again.run(more, op, 'c1')).toEqual({ ok: true });
    expect(again.session()?.budgetMs).toBe(1_800_000);
  });

  it('says so when nothing can be written, and changes nothing', async () => {
    const backend = memoryBackend();
    const d = device(backend);
    const desk = await d.open();
    priced(desk);
    await desk.settled();
    const { append } = backend;
    backend.append = () => Promise.reject(new Error('full'));
    expect(await desk.run(start(), op)).toEqual({ ok: false, why: 'not_saved' });
    expect(desk.session()).toBeNull();
    expect(desk.trouble.value).toBe('not_saved');
    expect(desk.view().warnings).toEqual(['storage:not_saved']);
    backend.append = append;
    expect(await desk.run(start(), op)).toEqual({ ok: true });
    expect(desk.trouble.value).toBe('');
  });

  it('a round noted while the disk fails is counted once, and written later', async () => {
    const backend = memoryBackend();
    const d = device(backend);
    const desk = await d.open();
    const { append } = backend;
    backend.append = () => Promise.reject(new Error('full'));
    const round = {
      kind: 'round_played',
      sessionId: null,
      game: 'skybound',
      mode: '',
      level: 'normal',
      score: 9,
      seconds: 60,
      ended: 'done',
      alias: '',
    } as const;
    desk.note(round);
    await desk.settled();
    expect(desk.state.value.rounds).toHaveLength(1);
    backend.append = append;
    await expect.poll(() => backend.log.length).toBe(1);
    expect(desk.state.value.rounds).toHaveLength(1);
    expect((await d.open()).state.value.rounds).toHaveLength(1);
  });

  it('a write whose answer was lost is found again and not done twice', async () => {
    const backend = memoryBackend();
    const d = device(backend);
    const desk = await d.open();
    priced(desk);
    await desk.settled();
    const { append } = backend;
    backend.append = async (entry: DeskEntry, after: number) => {
      await append(entry, after);
      backend.append = append;
      throw new Error('no answer');
    };
    expect(await desk.run(start(), op, 'c9')).toEqual({ ok: true });
    expect(desk.state.value.money).toHaveLength(1);
    expect(desk.state.value.lastReceipt).toBe(1);
  });

  it('two windows of one computer share the log, and orders reach the game', async () => {
    const d = device();
    const heard: string[] = [];
    type Port = { postMessage(m: unknown): void; onmessage: ((e: MessageEvent) => void) | null };
    const a: Port = { onmessage: null, postMessage: (m) => b.onmessage?.({ data: m } as never) };
    const b: Port = { onmessage: null, postMessage: (m) => a.onmessage?.({ data: m } as never) };
    const game = await d.open({ channel: a });
    const desk = await d.open({ channel: b });
    priced(desk);
    game.onChange((what, command) => what === 'command' && heard.push(command!.do));
    // Both write at the same moment: one of them looks again and follows.
    const answers = await Promise.all([desk.run(start(), op), game.run({ do: 'emergency' }, null)]);
    expect(answers).toContainEqual({ ok: true });
    await desk.run({ do: 'resume' }, op);
    if (!desk.session()) await desk.run(start(), op);
    await expect.poll(() => heard.at(-1)).toMatch(/start|resume/);
    await game.settled();
    await desk.settled();
    expect(game.session()?.id).toBe(desk.session()?.id);
    game.live({
      sessionId: game.session()!.id,
      playedMs: 30_000,
      waiting: ['menu'],
      camera: { state: 'ok', line: 'Camera ready' },
      game: { id: 'skybound', name: 'Skybound', phase: 'playing' },
      warnings: [],
    });
    expect(desk.view()).toMatchObject({
      camera: { state: 'ok' },
      session: { playedMs: 30_000, waiting: ['menu'] },
    });
    d.pass(6000);
    expect(desk.view().game).toBeNull(); // that window was closed
  });

  it('a deleted name is gone from the lists on the big screen too', async () => {
    const d = device();
    const store = {
      getItem: (k: string) => d.kept.get(k) ?? null,
      setItem: (k: string, v: string) => void d.kept.set(k, v),
    };
    const list = { game: 'cricket', mode: '', level: 'normal' };
    const names = () => boardRows(list, 'week', T0, store).map((r) => r.alias);
    const played = (alias: string, score: number) =>
      noteBoard({ ...list, score, ended: 'done' }, alias, d.now(), store);
    const desk = await d.open();
    priced(desk);
    desk.change({ visitCodesOn: true, forgetDays: 1 });
    await desk.run(start({ alias: 'Kite', visitCode: 'KITE7' }), op);
    played('Kite', 9);
    played('Fox', 8);
    await desk.forgetVisitCode('KITE7', owner);
    expect(names()).toEqual(['', 'Fox']);
    await desk.forget(d.now() + 86_400_000, true, owner);
    expect(names()).toEqual(['', '']);
    // By themselves after the chosen days, while the scores of the week stay.
    played('Owl', 7);
    d.pass(2 * 86_400_000);
    await d.open();
    expect(names()).toEqual(['', '', '']);
    expect([...d.kept.values()].join()).not.toMatch(/Kite|Fox|Owl/);
  });

  it('a session from yesterday is closed with the time that was played', async () => {
    const d = device();
    const desk = await d.open();
    priced(desk);
    await desk.run(start(), op);
    desk.note({ kind: 'session_progress', sessionId: desk.session()!.id, playedMs: 5000 });
    await desk.settled();
    d.pass(LOST_MS + 60_000);
    const next = await d.open();
    expect(next.session()).toBeNull();
    expect([...next.state.value.sessions.values()]).toMatchObject([
      { endReason: 'lost_power', playedMs: 5000 },
    ]);
  });
});
