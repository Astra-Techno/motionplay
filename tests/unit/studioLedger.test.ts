import { describe, expect, it } from 'vitest';
import { memoryBackend } from '../../packages/game-kit/src/venue/backend';
import { createDesk, type Who } from '../../packages/game-kit/src/venue/controller';
import {
  apply,
  emptyLedger,
  receiptNumber,
  receiptText,
  replay,
  type Ledger,
} from '../../packages/game-kit/src/venue/ledger';
import { cleanReference, decide, type RuleContext } from '../../packages/game-kit/src/venue/rules';
import { Seqs } from '../../packages/game-kit/src/venue/seqs';
import {
  defaultPackages,
  defaultStudio,
  upiLink,
  type StudioSettings,
} from '../../packages/game-kit/src/venue/settings';
import type {
  DeskCommand,
  DeskEvent,
  DeskEventBody,
  PayMethod,
} from '../../packages/game-kit/src/venue/types';

const owner: Who = { role: 'owner', name: 'Owner' };
const op: Who = { role: 'operator', name: 'Ravi' };
const T0 = new Date(2027, 0, 9, 11).getTime();

const settings = (over: Partial<StudioSettings> = {}): StudioSettings => ({
  ...defaultStudio,
  stationId: 'here',
  packages: defaultPackages.map((p) => (p.demo ? p : { ...p, active: true, pricePaise: 150_00 })),
  refundLimitPaise: 50_00,
  visitCodesOn: true,
  ...over,
});

/** The rules and the ledger without any storage: what a command makes is taken in at once. */
function table(over: Partial<StudioSettings> = {}) {
  const events: DeskEvent[] = [];
  const ledger: Ledger = emptyLedger('here');
  const set = settings(over);
  let now = T0;
  let id = 0;
  let licence: RuleContext['licence'] = 'off';
  const add = (body: DeskEventBody, by = 'system'): void => {
    const e = { id: `e${++id}`, at: now, station: 'here', by, ...body } as DeskEvent;
    events.push(e);
    apply(ledger, e);
  };
  return {
    events,
    ledger,
    add,
    settings: set,
    pass: (ms: number) => (now += ms),
    licence: (l: RuleContext['licence']) => (licence = l),
    run(command: DeskCommand, who: Who | null = op, playedMs: number | null = null): string {
      const d = decide(ledger, command, who, {
        settings: set,
        licence,
        now,
        id: () => `i${++id}`,
        games: ['skybound', 'cricket'],
        playedMs,
      });
      if (!d.ok) return d.why;
      for (const body of d.events) add(body, who?.name ?? 'visitor');
      return 'ok';
    },
    get session() {
      return ledger.currentId === null ? null : ledger.sessions.get(ledger.currentId)!;
    },
    get charge() {
      return [...ledger.charges.values()].at(-1)!;
    },
  };
}
const start = (over: Partial<DeskCommand & { do: 'start' }> = {}): DeskCommand => ({
  do: 'start',
  packageId: 'm20',
  alias: 'Blue Falcon',
  pay: { how: 'paid', method: 'cash', reference: '' },
  ...over,
});
const takings = (l: Ledger): number => l.money.reduce((n, m) => n + m.paise, 0);

describe('money', () => {
  it('a UPI payment waits until somebody has seen the money', () => {
    const t = table();
    expect(t.run(start({ pay: { how: 'later', method: 'upi' } }))).toBe('ok');
    expect(t.charge).toMatchObject({ state: 'waiting', method: 'upi', receipt: null });
    expect(takings(t.ledger)).toBe(0);
    const confirm: DeskCommand = {
      do: 'confirm_payment',
      chargeId: t.charge.id,
      method: 'upi',
      reference: '...4821',
    };
    expect(t.run(confirm)).toBe('ok');
    expect(t.charge).toMatchObject({ state: 'confirmed', receipt: 'S1-00001' });
    expect(t.run(confirm)).toBe('unknown'); // and only once
    expect(takings(t.ledger)).toBe(150_00);
  });

  it('a discount needs the right, a reason, and never goes below nothing', () => {
    const t = table();
    const less = { discountPaise: 50_00, discountReason: 'Birthday' };
    expect(t.run(start(less), op)).toBe('not_allowed');
    expect(t.run(start({ ...less, discountReason: ' ' }), owner)).toBe('reason_missing');
    expect(t.run(start({ ...less, discountPaise: 150_01 }), owner)).toBe('too_much');
    expect(t.run(start({ ...less, discountPaise: -1 }), owner)).toBe('unknown');
    expect(t.run(start({ ...less, discountPaise: 0.5 }), owner)).toBe('unknown');
    expect(t.run(start(less), owner)).toBe('ok');
    expect(t.charge).toMatchObject({ duePaise: 100_00, reason: 'Birthday', complimentary: false });
    expect(table({ discounts: 'nobody' }).run(start(less), owner)).toBe('not_allowed');
  });

  it('a session for nothing needs a reason and gets no receipt number', () => {
    const t = table({ discounts: 'everyone' });
    expect(t.run(start({ pay: { how: 'free', reason: '' } }))).toBe('reason_missing');
    expect(t.run(start({ pay: { how: 'free', reason: 'School visit' } }))).toBe('ok');
    expect(t.charge).toMatchObject({ duePaise: 0, complimentary: true, receipt: null });
    expect(t.ledger.lastReceipt).toBe(0);
  });

  it('a refund never goes above what was paid, and above the limit only the owner gives it', () => {
    const t = table();
    t.run(start());
    const back = (paise: number): DeskCommand => ({
      do: 'refund',
      chargeId: t.charge.id,
      paise,
      method: 'cash',
      reason: 'Left early',
    });
    expect(t.run(back(50_00), op)).toBe('ok');
    expect(t.run(back(1_00), op)).toBe('not_allowed'); // many small ones are no way around it
    expect(t.run(back(100_01), owner)).toBe('too_much');
    expect(t.run(back(0), owner)).toBe('unknown');
    expect(t.run({ ...back(1_00), reason: '' } as DeskCommand, owner)).toBe('reason_missing');
    expect(t.run(back(100_00), owner)).toBe('ok');
    expect(t.run(back(1), owner)).toBe('too_much');
    expect(takings(t.ledger)).toBe(0);
  });

  it('a wrong method is put right by a new line, and the total stays', () => {
    const t = table();
    t.run(start());
    const right: DeskCommand = {
      do: 'correct_method',
      chargeId: t.charge.id,
      method: 'upi',
      reference: '',
      reason: 'Pressed the wrong one',
    };
    expect(t.run(right)).toBe('ok');
    const by = (m: PayMethod) =>
      t.ledger.money.filter((l) => l.method === m).reduce((n, l) => n + l.paise, 0);
    expect([by('cash'), by('upi')]).toEqual([0, 150_00]);
    expect(t.charge.receipt).toBe('S1-00001');
  });

  it('never keeps a whole card number', () => {
    expect(cleanReference('card 4111 1111 1111 1234')).toBe('card …1234');
    expect(cleanReference('UPI 403812345678')).toBe('UPI 403812345678');
  });

  it('draws the studio’s own UPI address, and nothing without one', () => {
    const studio = { upiId: 'my.studio@okbank', studioName: 'Play & Move' };
    expect(upiLink(studio, 150_00, 'Station 1, 20 minutes')).toBe(
      'upi://pay?pa=my.studio@okbank&pn=Play%20%26%20Move&am=150.00&cu=INR&tn=Station%201%2C%2020%20minutes',
    );
    expect(upiLink({ ...studio, upiId: 'nobody' }, 150_00, '')).toBeNull();
    expect(upiLink(studio, 0, '')).toBeNull();
  });
});

describe('sessions', () => {
  it('takes the next one from the queue with everything they said', () => {
    const t = table();
    t.run({ do: 'queue_add', alias: 'Red Kite', packageId: 'm10', greeting: 'Happy birthday!' });
    t.run({ do: 'queue_add', alias: 'Green Deer', packageId: null });
    const [first, second] = t.ledger.queue;
    t.run({ do: 'queue_move', entryId: second!.id, before: first!.id });
    expect(t.ledger.queue.map((q) => q.alias)).toEqual(['Green Deer', 'Red Kite']);
    expect(t.run(start({ alias: '', queueId: first!.id }))).toBe('ok');
    expect(t.session).toMatchObject({ alias: 'Red Kite', greeting: 'Happy birthday!' });
    expect(t.ledger.queue.map((q) => q.alias)).toEqual(['Green Deer']);
    expect(t.run({ do: 'queue_remove', entryId: 'nobody', reason: '' })).toBe('unknown');
  });

  it('goes on after the time was up, with the minutes counted from now', () => {
    const t = table();
    t.run(start({ packageId: 'm10' }));
    const { id } = t.session!;
    t.add({ kind: 'session_ended', sessionId: id, why: 'time_up', playedMs: 620_000 });
    expect(t.session).toBeNull();
    expect(t.run({ do: 'extend', minutes: 10, reason: '' })).toBe('reason_missing');
    expect(t.run({ do: 'extend', minutes: 10, reason: 'One more round' })).toBe('ok');
    expect(t.session).toMatchObject({ id, budgetMs: 1_220_000, state: 'running', endedAt: null });
    // Sold time: what it costs and how long it is come from the package.
    expect(
      t.run({
        do: 'extend',
        minutes: 1,
        reason: '',
        packageId: 'm30',
        pay: { how: 'paid', method: 'card', reference: '' },
      }),
    ).toBe('ok');
    expect(t.session!.budgetMs).toBe(1_220_000 + 1_800_000);
    expect(takings(t.ledger)).toBe(300_00);
    t.run({ do: 'end', reason: 'left' });
    expect(t.ledger.sessions.get(id)?.endReason).toBe('left');
    expect(t.run({ do: 'extend', minutes: 10, reason: 'Again' })).toBe('no_session');
  });

  it('anybody may stop everything, and only staff goes on', () => {
    const t = table();
    t.run(start());
    expect(t.run({ do: 'pause' }, null)).toBe('not_signed_in');
    expect(t.run({ do: 'emergency' }, null, 42_000)).toBe('ok');
    expect(t.ledger).toMatchObject({ emergency: true, pausedBy: ['operator'] });
    expect(t.session).toMatchObject({ state: 'paused', playedMs: 42_000 });
    expect(t.run({ do: 'resume' }, null)).toBe('not_signed_in');
    expect(t.run({ do: 'resume' })).toBe('ok');
    expect(t.ledger.emergency).toBe(false);
    expect(t.session!.state).toBe('running');
  });

  it('a lost player coming back does not end the operator’s pause', () => {
    const t = table();
    t.run(start());
    const sessionId = t.session!.id;
    t.run({ do: 'pause' });
    t.add({ kind: 'session_paused', sessionId, why: 'player_lost' });
    t.add({ kind: 'session_resumed', sessionId, why: 'player_lost' });
    expect(t.session!.state).toBe('paused');
    t.run({ do: 'resume' });
    expect(t.session!.state).toBe('running');
  });

  it('without a licence only demonstrations begin, and a running session is left alone', () => {
    const t = table();
    t.run(start());
    t.licence('ended');
    expect(t.run({ do: 'extend', minutes: 5, reason: 'Trouble' })).toBe('ok');
    t.run({ do: 'end', reason: '' });
    expect(t.run(start())).toBe('not_licensed');
    expect(t.run(start({ packageId: 'demo' }))).toBe('ok');
  });

  it('only games the studio offers can be asked for', () => {
    const t = table({ games: ['cricket'] });
    expect(t.run({ do: 'change_game', game: 'cricket' })).toBe('ok');
    expect(t.run({ do: 'change_game', game: 'skybound' })).toBe('unknown');
  });
});

/** mulberry32 */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const plain = (l: Ledger) =>
  JSON.parse(
    JSON.stringify({ ...l, sessions: [...l.sessions], charges: [...l.charges] }),
  ) as object;

describe('whatever is pressed in whatever order', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('the numbers hold (seed %i)', (seed) => {
    const random = seeded(seed);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
    const t = table({ discounts: pick(['owner', 'everyone', 'nobody'] as const) });
    const methods: PayMethod[] = ['cash', 'upi', 'card', 'other'];
    let played: number;
    for (let i = 0; i < 600; i++) {
      t.pass(Math.floor(random() * 120_000));
      const charges = [...t.ledger.charges.values()];
      const chargeId = charges.length ? pick(charges).id : 'none';
      const entryId = t.ledger.queue.length ? pick(t.ledger.queue).id : 'none';
      const method = pick(methods);
      const reason = pick(['', 'Because', 'left', 'moved']);
      const paise = pick([-5, 0, 0.5, 1, 50_00, 100_00, 150_00, 400_00]);
      const command = pick<DeskCommand>([
        start({
          packageId: pick(['m10', 'm20', 'open', 'demo', 'nothing']),
          pay: pick([
            { how: 'paid', method, reference: '' },
            { how: 'later', method },
            { how: 'free', reason },
          ] as const),
          discountPaise: paise,
          discountReason: reason,
          ...(random() < 0.3 ? { queueId: entryId } : {}),
        }),
        start({ packageId: 'm10', pay: { how: 'paid', method, reference: '' } }),
        { do: 'pause' },
        { do: 'resume' },
        { do: 'emergency' },
        { do: 'extend', minutes: pick([-1, 0, 5, 9999]), reason },
        {
          do: 'extend',
          minutes: 0,
          reason,
          packageId: 'm10',
          pay: { how: 'paid', method, reference: '' },
        },
        { do: 'end', reason },
        { do: 'confirm_payment', chargeId, method, reference: '' },
        { do: 'cancel_charge', chargeId, reason },
        { do: 'correct_method', chargeId, method, reference: '', reason },
        { do: 'refund', chargeId, paise, method, reason },
        { do: 'queue_add', alias: 'Kite', packageId: null },
        { do: 'queue_remove', entryId, reason },
        { do: 'queue_move', entryId, before: null },
      ]);
      const s = t.session;
      played = s && random() < 0.5 ? s.playedMs + Math.floor(random() * 60_000) : 0;
      if (s && random() < 0.1)
        t.add({
          kind: pick(['session_progress', 'session_ended'] as const),
          sessionId: s.id,
          why: 'time_up',
          // Also a late or a broken note.
          playedMs: pick([played, 0, -50, Number.NaN]),
        } as DeskEventBody);
      const before = t.session?.playedMs ?? 0;
      t.run(command, pick([owner, op, null]), played);
      if (t.session && t.session.id === s?.id)
        expect(t.session.playedMs).toBeGreaterThanOrEqual(before);
    }
    const l = t.ledger;
    const charges = [...l.charges.values()];
    const paid = charges.filter((c) => c.state === 'confirmed' && !c.complimentary);
    expect(paid.length).toBeGreaterThan(3);
    expect(takings(l)).toBe(paid.reduce((n, c) => n + c.duePaise - c.refundedPaise, 0));
    for (const c of charges) {
      expect(c.duePaise).toBeGreaterThanOrEqual(0);
      expect(c.refundedPaise).toBeGreaterThanOrEqual(0);
      expect(c.refundedPaise).toBeLessThanOrEqual(c.duePaise);
      expect(c.discountPaise === 0 || c.reason !== '').toBe(true);
    }
    const receipts = paid.map((c) => receiptNumber(c.receipt!)).sort((a, b) => a - b);
    expect(receipts).toEqual(receipts.map((_, i) => i + 1));
    for (const s of l.sessions.values()) {
      expect(s.playedMs).toBeGreaterThanOrEqual(0);
      expect(s.budgetMs === null || s.budgetMs >= 0).toBe(true);
    }
    expect([...l.sessions.values()].filter((s) => s.state !== 'ended').length).toBeLessThan(2);
    expect(plain(replay(t.events, 'here'))).toEqual(plain(l));
  });
});

describe('months of it', () => {
  it('starts from a snapshot and not from the first day', async () => {
    const backend = memoryBackend();
    let now = T0;
    let id = 0;
    const kept = new Map<string, string>();
    const open = async () => {
      const desk = createDesk({
        backend: async () => backend,
        store: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) },
        now: () => now,
        id: () => `i${++id}`,
        channel: null,
        diagnostics: () => null,
      });
      await desk.ready;
      return desk;
    };
    const desk = await open();
    desk.change({ packages: settings().packages });
    for (let day = 0; day < 40; day++) {
      for (let s = 0; s < 6; s++) {
        await desk.run(start({ alias: `Kite ${s}` }), op);
        desk.note({
          kind: 'session_ended',
          sessionId: desk.session()!.id,
          why: 'time_up',
          playedMs: 9,
        });
        await desk.settled();
        now += 1_800_000;
      }
      now += 21 * 3600_000;
    }
    await desk.settled();
    const all = backend.log.length;
    let read = 0;
    const { read: really } = backend;
    backend.read = async (after) => {
      const got = await really(after);
      read += got.items.length;
      return got;
    };
    const next = await open();
    expect(next.state.value.sessions.size).toBe(240);
    expect(next.state.value.lastReceipt).toBe(240);
    expect(read).toBeLessThan(all * 0.7);
    // The names of the last days are there, the old ones were deleted (30 days).
    const aliases = [...next.state.value.sessions.values()].map((s) => s.alias);
    expect(aliases.at(-1)).toBe('Kite 5');
    expect(aliases[0]).toBe('');
    // A damaged snapshot is no loss: the log is read from its beginning.
    await backend.put('snap', { v: 1, self: 'x' });
    expect((await open()).state.value.sessions.size).toBe(240);
    // No name is anywhere in the log.
    expect(JSON.stringify(backend.log)).not.toContain('Kite');
  });

  it('knows entries that come twice, in any order', () => {
    const s = new Seqs();
    expect([1, 2, 5, 4, 2].map((n) => s.add('a', n))).toEqual([true, true, true, true, false]);
    expect(s.toJSON()).toEqual({
      a: [
        [1, 2],
        [4, 5],
      ],
    });
    expect([s.next('a'), s.next('b')]).toEqual([6, 1]);
    expect(new Seqs(s.toJSON()).has('a', 4)).toBe(true);
    expect(receiptNumber(receiptText('S1', 42))).toBe(42);
  });
});
