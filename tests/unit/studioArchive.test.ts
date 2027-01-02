import { describe, expect, it, vi } from 'vitest';
import { memoryBackend, type DeskBackend } from '../../packages/game-kit/src/venue/backend';
import { recentDay, type DeskController } from '../../packages/game-kit/src/venue/controller';
import { chargesCsv, roundsCsv, sessionsCsv } from '../../packages/game-kit/src/venue/csv';
import { replay } from '../../packages/game-kit/src/venue/ledger';
import { monthSpan, numbers, takings } from '../../packages/game-kit/src/venue/numbers';
import type { DeskState } from '../../packages/game-kit/src/venue/types';
import { busyStudio } from './helpers/busyStudio';

/** Years of a busy studio: old days stay on the disk, and not one number changes by it. */

const WHO = { role: 'owner', name: 'Test' } as const;
const START = new Date(2026, 0, 1, 10).getTime();
const month = (m: number) => monthSpan(new Date(2026, m, 5).getTime());
const plain = (id: string): string => id;
const sheet = (state: DeskState, m: number) => ({
  numbers: numbers(state, month(m)),
  takings: takings(state, month(m)),
  // Names are forgotten after 30 days and not in the log: the tables without them.
  sessions: sessionsCsv(state, month(m), plain).replace(/Guest \d+/g, ''),
  charges: chargesCsv(state, month(m), plain),
  rounds: roundsCsv(state, month(m), plain).replace(/Guest \d+/g, ''),
});

interface Year {
  readonly backend: ReturnType<typeof memoryBackend>;
  readonly studio: ReturnType<typeof busyStudio>;
  /** Everything worked out from the log alone. */
  truth(): DeskState;
}
/** From January to the middle of May, three sessions a day. */
async function months(): Promise<Year> {
  const backend = memoryBackend();
  const studio = busyStudio(backend, { first: START });
  for (let d = 0; d < 135; d++) await studio.day(3);
  const truth = () =>
    replay(
      backend.log.flatMap((e) => e.events),
      'busy-1',
    );
  return { backend, studio, truth };
}
const copyOf = async (from: Year): Promise<DeskBackend> => {
  const to = memoryBackend();
  to.log.push(...from.backend.log);
  for (const [k, v] of await from.backend.all('')) await to.put(k, v);
  return to;
};
const open = async (year: Year, backend: DeskBackend): Promise<DeskController> => {
  const s = busyStudio(backend, { first: year.studio.clock.now, seed: 99 });
  await s.desk.ready;
  return s.desk;
};

describe('the desk after months of work', () => {
  it('starts with the last weeks, and an old month comes when it is looked at: the same totals', async () => {
    const year = await months();
    const truth = year.truth();
    const desk = await open(year, year.backend);
    const first = recentDay(year.studio.clock.now);
    expect(first).toBe('2026-04-01');
    const all = truth.sessions.size;
    expect(all).toBe(405);
    expect(desk.state.value.sessions.size).toBeLessThan(all * 0.4);
    expect(sheet(desk.state.value, 4)).toEqual(sheet(truth, 4));
    expect(numbers(desk.state.value, month(1)).sessions).toBe(0);

    for (const m of [1, 0, 2, 3]) {
      await desk.reach(month(m));
      expect(sheet(desk.state.value, m), `month ${m + 1}`).toEqual(sheet(truth, m));
    }
    expect(desk.state.value.sessions.size).toBe(all);
    expect(desk.state.value.lastReceipt).toBe(truth.lastReceipt);
    expect(desk.trouble.value).toBe('');
  }, 60_000);

  it('gives money back for a day it had not read, and a restart knows it', async () => {
    const year = await months();
    const old = [...year.truth().charges.values()].find((c) => c.state === 'confirmed')!;
    const desk = await open(year, year.backend);
    expect(desk.state.value.charges.has(old.id)).toBe(false);
    const refund = { do: 'refund', chargeId: old.id, paise: 1000, method: 'cash', reason: 'Late' };
    expect(await desk.run(refund as never, WHO)).toEqual({ ok: true });
    expect(desk.state.value.charges.get(old.id)?.refundedPaise).toBe(old.refundedPaise + 1000);
    await desk.settled();

    // Enough happens for a new snapshot. It must hold the whole old day and not only the refund.
    const busy = busyStudio(year.backend, { first: year.studio.clock.now, seed: 5 });
    for (let d = 0; d < 8; d++) await busy.day(8);
    const last = { ...year, studio: busy };
    const next = await open(last, year.backend);
    const truth = year.truth();
    // The refund of May names a charge of January: its day came with it.
    expect(next.state.value.charges.get(old.id)?.refundedPaise).toBe(old.refundedPaise + 1000);
    for (const m of [0, 4]) {
      await next.reach(month(m));
      expect(sheet(next.state.value, m), `month ${m + 1}`).toEqual(sheet(truth, m));
    }
  }, 60_000);

  it('another window gives the money back: this one reads the old day before it counts it', async () => {
    const year = await months();
    const old = [...year.truth().charges.values()].find((c) => c.state === 'confirmed')!;
    const [here, there] = [await open(year, year.backend), year.studio.again()];
    await there.ready;
    const refund = { do: 'refund', chargeId: old.id, paise: 700, method: 'cash', reason: 'Late' };
    expect(await there.run(refund as never, WHO)).toEqual({ ok: true });
    await here.run({ do: 'queue_add', alias: '', packageId: null } as never, WHO);
    expect(here.state.value.charges.get(old.id)?.refundedPaise).toBe(old.refundedPaise + 700);
    await here.reach(month(0));
    expect(sheet(here.state.value, 0)).toEqual(sheet(year.truth(), 0));
  }, 60_000);

  it('money nobody has paid yet is there from the start, however old', async () => {
    const backend = memoryBackend();
    const studio = busyStudio(backend, { first: START });
    await studio.desk.ready;
    const later = { how: 'later' };
    await studio.desk.run(
      { do: 'start', packageId: 'm10', alias: 'Anu', greeting: '', pay: later } as never,
      WHO,
    );
    await studio.desk.run({ do: 'end', reason: '' } as never, WHO);
    const owed = [...studio.desk.state.value.charges.values()].filter((c) => c.state === 'waiting');
    for (let d = 0; d < 70; d++) await studio.day(3);
    const next = studio.again();
    await next.ready;
    expect(next.state.value.sessions.size).toBeLessThan(200);
    expect(owed).toHaveLength(1);
    expect(next.state.value.charges.get(owed[0]!.id)?.state).toBe('waiting');
  }, 60_000);

  it('takes in a file with old days without losing what those days had', async () => {
    const year = await months();
    const other = memoryBackend();
    const guest = busyStudio(other, { first: START, seed: 3 });
    for (let d = 0; d < 20; d++) await guest.day(2);
    const desk = await open(year, year.backend);
    const file = other.log.map((e) => ({
      ...e,
      station: 'busy-2',
      events: e.events.map((v) => ({ ...v, station: 'busy-2' })),
    }));
    expect(await desk.takeIn(file, 'The other one', WHO)).toBeGreaterThan(100);
    await desk.reach(month(0));
    expect(sheet(desk.state.value, 0)).toEqual(sheet(year.truth(), 0));
    expect(takings(desk.state.value, month(0)).byStation).toHaveLength(2);
  }, 60_000);

  it('a part that is gone is said, and the next start reads the log instead', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const year = await months();
    const backend = await copyOf(year);
    const part = [...(await backend.all('snap.2026-02')).keys()][0]!;
    await backend.del(part);
    const desk = await open(year, backend);
    await expect(desk.reach(month(1))).rejects.toThrow(part);
    await desk.settled();
    const next = await open(year, backend);
    await next.reach(month(1));
    expect(sheet(next.state.value, 1)).toEqual(sheet(year.truth(), 1));
    quiet.mockRestore();
  }, 60_000);

  it('makes a new snapshot while the device stays on, not only at a start', async () => {
    const backend = memoryBackend();
    const studio = busyStudio(backend, { first: START });
    for (let d = 0; d < 6; d++) await studio.day(20);
    const head = (await backend.get('snap')) as { n: number } | null;
    expect(head?.n).toBeGreaterThan(backend.log.length - 320);
  }, 60_000);

  it('closes the months before the last one, only while nobody plays, and warns in time', async () => {
    const backend = memoryBackend();
    const asked: number[] = [];
    let left = 2;
    const room = { used: 10, most: 100 };
    const place: DeskBackend = {
      ...backend,
      pack: async (upTo) => (asked.push(upTo), left-- > 0 ? 500 : 0),
      room: async () => ({ ...room }),
    };
    const studio = busyStudio(place, { first: START });
    for (let d = 0; d < 75; d++) await studio.day(3);
    const idle = async (desk: DeskController): Promise<void> => {
      for (let i = 0; i < 10; i++) {
        await new Promise((done) => setTimeout(done, 2));
        await desk.settled();
      }
    };
    await idle(studio.desk);
    asked.length = 0;
    left = 2;
    const next = studio.again(); // the middle of March: January may go
    await next.ready;
    await idle(next);
    expect(asked).toHaveLength(3);
    const last = backend.log[asked[0]! - 1]!;
    const first = backend.log[asked[0]!]!;
    expect(new Date(last.events[0]!.at).getMonth()).toBe(0);
    expect(new Date(first.events[0]!.at).getMonth()).toBe(1);
    expect(next.view().warnings).toEqual([]);

    // Somebody plays: nothing is pressed now.
    await next.run(
      { do: 'start', packageId: 'demo', alias: '', pay: { how: 'free', reason: 'To show' } },
      WHO,
    );
    asked.length = 0;
    left = 2;
    room.used = 71;
    const during = studio.again();
    await during.ready;
    await idle(during);
    expect(asked).toEqual([]);
    expect(during.room.value).toEqual({ used: 71, most: 100 });
    expect(during.view().warnings).toContain('storage:filling');
  }, 60_000);
});
