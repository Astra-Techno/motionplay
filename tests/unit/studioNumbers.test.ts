import { describe, expect, it } from 'vitest';
import { memoryBackend } from '../../packages/game-kit/src/venue/backend';
import { createDesk, type Who } from '../../packages/game-kit/src/venue/controller';
import {
  cell,
  chargesCsv,
  csv,
  roundsCsv,
  sessionsCsv,
} from '../../packages/game-kit/src/venue/csv';
import { daySpan, monthSpan, numbers, takings } from '../../packages/game-kit/src/venue/numbers';
import { defaultPackages, stationName } from '../../packages/game-kit/src/venue/settings';
import { exportDays, importDays, sendOutbox } from '../../packages/game-kit/src/venue/transfer';
import type { DeskCommand, PayMethod } from '../../packages/game-kit/src/venue/types';
import { dayOf } from '../../packages/game-kit/src/exhibition/tally';

const owner: Who = { role: 'owner', name: 'Owner' };
const T0 = new Date(2027, 0, 9, 11).getTime();

async function station(name: string, code: string) {
  const backend = memoryBackend();
  const kept = new Map<string, string>();
  const time = { now: T0 };
  let id = 0;
  const open = async () => {
    const desk = createDesk({
      backend: async () => backend,
      store: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) },
      now: () => time.now,
      id: () => `${code}-${++id}`,
      games: () => [{ id: 'skybound', name: 'Skybound' }],
      channel: null,
      diagnostics: () => null,
    });
    await desk.ready;
    return desk;
  };
  const desk = await open();
  desk.change({
    stationName: name,
    stationCode: code,
    visitCodesOn: true,
    packages: defaultPackages.map((p) => (p.demo ? p : { ...p, active: true, pricePaise: 100_00 })),
  });
  const play = async (
    alias: string,
    method: PayMethod,
    playedMs: number,
    more: Partial<DeskCommand & { do: 'start' }> = {},
  ) => {
    const pay = { how: 'paid', method, reference: '' } as const;
    await desk.run({ do: 'start', packageId: 'm10', alias, pay, ...more }, owner);
    const s = desk.session()!;
    desk.note({
      kind: 'round_played',
      sessionId: s.id,
      game: 'skybound',
      mode: 'run',
      level: 'normal',
      score: 120,
      seconds: playedMs / 1000,
      ended: playedMs > 60_000 ? 'done' : 'left',
      alias,
    });
    desk.note({
      kind: 'session_ended',
      sessionId: s.id,
      why: playedMs >= 600_000 ? 'time_up' : 'left',
      playedMs,
    });
    await desk.settled();
    return s;
  };
  return { backend, desk, open, play, time };
}

describe('the numbers of a day', () => {
  it('adds up money, play and visits', async () => {
    const { desk, play, time } = await station('Hall', 'H');
    await play('Kite', 'cash', 600_000, { visitCode: 'KITE7' });
    await play('Deer', 'upi', 30_000);
    await play('', 'cash', 180_000, { packageId: 'demo' });
    const charge = [...desk.state.value.charges.values()][0]!;
    await desk.run(
      { do: 'refund', chargeId: charge.id, paise: 40_00, method: 'cash', reason: 'Heat' },
      owner,
    );
    const today = daySpan(dayOf(T0));
    expect(takings(desk.state.value, today)).toMatchObject({
      byMethod: { cash: 60_00, upi: 100_00, card: 0, other: 0 },
      inPaise: 200_00,
      backPaise: 40_00,
      netPaise: 160_00,
      byPackage: [{ name: '10 minutes', sold: 2, paise: 160_00 }],
    });
    const n = numbers(desk.state.value, today);
    expect(n).toMatchObject({
      sessions: 2,
      demos: 1,
      completion: 0.5,
      averageMinutes: 5.3,
      ends: { time_up: 1, left: 2 },
      games: [{ game: 'skybound', rounds: 3, minutes: 14 }],
      visits: { withCode: 1, again: 0 },
    });
    expect(n.hours[11]).toBe(3);
    // The next day the same code comes again, and the day's money begins at nothing.
    time.now += 86_400_000;
    await play('Kite', 'cash', 600_000, { visitCode: 'kite 7' });
    const tomorrow = daySpan(dayOf(time.now));
    expect(numbers(desk.state.value, tomorrow).visits).toEqual({ withCode: 1, again: 1 });
    expect(takings(desk.state.value, tomorrow).netPaise).toBe(100_00);
    expect(takings(desk.state.value, monthSpan(T0)).netPaise).toBe(260_00);
    expect(numbers(desk.state.value, { from: 0, to: 1 }).averageMinutes).toBeNull();
  });
});

describe('files', () => {
  it('two stations are added together, and the same file twice counts once', async () => {
    const a = await station('Left', 'A');
    const b = await station('Right', 'B');
    await a.play('Kite', 'cash', 600_000);
    await b.play('Deer', 'upi', 600_000);
    await b.play('Hare', 'upi', 600_000);
    const file = await exportDays(b.desk, T0 - 3_600_000, T0 + 86_400_000);
    expect(file.name).toMatch(/^desk-Right-2027-01-09-to-2027-01-10\.json$/);
    for (const name of ['Deer', 'Hare']) expect(file.text).not.toContain(name);
    expect(await importDays(a.desk, file.text, owner)).toMatchObject({
      ok: true,
      station: 'Right',
    });
    expect(await importDays(a.desk, file.text, owner)).toMatchObject({ ok: true, events: 0 });
    const check = (desk: typeof a.desk) => {
      const t = takings(desk.state.value, daySpan(dayOf(T0)));
      expect(t.netPaise).toBe(300_00);
      expect(t.byStation.map((s) => [stationName(desk.settings, s.station), s.paise])).toEqual([
        ['Right', 200_00],
        ['Left', 100_00],
      ]);
      // The other station's receipts and sessions are not this one's.
      expect(desk.state.value.lastReceipt).toBe(1);
      expect(desk.session()).toBeNull();
    };
    check(a.desk);
    check(await a.open());
  });

  it('takes nothing from a file that is not one of ours', async () => {
    const { desk } = await station('Left', 'A');
    const refused = { ok: false, why: 'no_file_of_ours' };
    expect(await importDays(desk, 'hello', null)).toEqual(refused);
    expect(await importDays(desk, '{"format":"motionplay-desk","entries":[]}', null)).toEqual(
      refused,
    );
    const b = await station('Right', 'B');
    await b.play('Deer', 'upi', 600_000);
    const { text } = await exportDays(b.desk, 0, T0 + 1);
    expect(await importDays(desk, text.replace('"kind":"refunded"', ''), null)).toMatchObject({
      ok: true,
    });
    const evil = JSON.parse(text) as { entries: { events: { station: string }[] }[] };
    evil.entries[0]!.events[0]!.station = 'A-1';
    expect(await importDays(desk, JSON.stringify(evil), null)).toEqual(refused);
  });

  it('the outbox goes on where the last answer was, and sends only its own', async () => {
    const a = await station('Left', 'A');
    await a.play('Kite', 'cash', 600_000);
    const id = a.desk.settings.stationId;
    const got: number[] = [];
    const broken = { push: () => Promise.reject(new Error('no line')) };
    await expect(sendOutbox(a.backend, a.desk.keep, broken, id)).rejects.toThrow('no line');
    const server = {
      push: async (e: readonly { seq: number }[]) => void got.push(...e.map((x) => x.seq)),
    };
    await sendOutbox(a.backend, a.desk.keep, server, id);
    expect(got).toEqual(a.backend.log.map((e) => e.seq));
    expect(await sendOutbox(a.backend, a.desk.keep, server, id)).toBe(0);
  });
});

describe('tables', () => {
  it('no cell runs as a formula, and Tamil opens right', () => {
    expect(['=1+1', '+91', '-2', '@SUM', ' =x', '＝x', 'Anu'].map(cell)).toEqual([
      "'=1+1",
      "'+91",
      "'-2",
      "'@SUM",
      "' =x",
      "'＝x",
      'Anu',
    ]);
    expect(cell(-5)).toBe('-5');
    expect(cell('a "b", c')).toBe('"a ""b"", c"');
    expect(csv([['பெயர்', 1]])).toBe('\uFEFFபெயர்,1\r\n');
  });

  it('has one line for each session, payment and round', async () => {
    const { desk, play } = await station('Hall', 'H');
    await play('=CMD', 'cash', 600_000);
    await play('Deer', 'upi', 30_000, { pay: { how: 'later', method: 'upi' } });
    const span = daySpan(dayOf(T0));
    const name = (id: string) => stationName(desk.settings, id);
    const lines = (text: string) => text.trimEnd().split('\r\n');
    expect(lines(sessionsCsv(desk.state.value, span, name))).toHaveLength(3);
    const money = lines(chargesCsv(desk.state.value, span, name));
    expect(money[1]).toContain('Hall,H-00001,10 minutes,100,0,100,0,100,cash,confirmed');
    expect(money[2]).toContain(',,10 minutes,100,0,100,0,0,upi,waiting');
    expect(lines(roundsCsv(desk.state.value, span, name))[1]).toContain(",Hall,'=CMD,skybound,run");
  });
});

describe('forgetting', () => {
  it('goes on by itself on a device that is never switched off', async () => {
    const { desk, play, time } = await station('Hall', 'H');
    desk.change({ forgetDays: 7 });
    await play('Kite', 'cash', 600_000);
    time.now += 9 * 86_400_000;
    await play('Deer', 'cash', 600_000);
    await desk.settled();
    expect([...desk.state.value.sessions.values()].map((s) => s.alias)).toEqual(['', 'Deer']);
  });

  it('takes the names away for good and leaves the numbers', async () => {
    const { backend, desk, open, play, time } = await station('Hall', 'H');
    await play('Kite', 'cash', 600_000, { visitCode: 'KITE7', greeting: 'Happy birthday, Kite!' });
    time.now += 86_400_000;
    await play('Deer', 'cash', 600_000);
    await desk.forget(time.now, false, owner);
    const aliases = () => [...desk.state.value.sessions.values()].map((s) => s.alias);
    expect(aliases()).toEqual(['', 'Deer']);
    expect(desk.state.value.rounds.map((r) => r.alias)).toEqual(['', 'Deer']);
    expect([...desk.state.value.sessions.values()][0]!.visitCode).toBe('KITE7');
    await desk.forgetVisitCode('KITE7', owner);
    const everything = JSON.stringify([backend.log, [...(await backend.all(''))]]);
    expect(everything).not.toMatch(/Kite|KITE7/);
    expect(takings((await open()).state.value, monthSpan(T0)).netPaise).toBe(200_00);
  });
});
