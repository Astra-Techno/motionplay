import { describe, expect, it } from 'vitest';
import {
  Fight,
  breakMs,
  downMs,
  fullPower,
  handMs,
  roundMs,
  rounds,
  strikeMs,
  type FightEvent,
} from '../../apps/web/src/games/ring-rivals/fight';
import { RIVALS, answerTo, nextRival, rivals } from '../../apps/web/src/games/ring-rivals/rivals';

const { hitLook } = await import('../../apps/web/src/games/ring-rivals/ring');

const seeded = (n: number) => () => {
  n = (n * 1664525 + 1013904223) % 4294967296;
  return n / 4294967296;
};
interface Player {
  /** Share of the attacks they answer in time. */
  sees: number;
  /** ms between two punches. */
  every: number;
  /** Punches only into an opening. */
  waits: boolean;
}
function play(id: (typeof RIVALS)[number], p: Player, seed = 1) {
  const log: FightEvent[] = [];
  const luck = seeded(seed + 77);
  let reacts = false;
  const f = new Fight(rivals[id], seeded(seed), (e) => {
    log.push(e);
    if (e.type === 'windup') reacts = luck() < p.sees;
  });
  f.begin();
  let t = 0,
    last = 0;
  while (f.phase !== 'over' && t < 400_000) {
    f.advance(16);
    t += 16;
    if (reacts && f.phase === 'strike') f.answer(f.attack!.answer);
    if (t - last >= p.every && (f.phase === 'open' || (!p.waits && f.phase === 'guard'))) {
      last = t;
      f.punch('side', (t / 16) % 2 ? 'left' : 'right');
    }
  }
  return { f, log, t };
}
const good: Player = { sees: 0.9, every: 420, waits: true };

describe('Ring Rivals', () => {
  it('glows first, swings, and is open once it has missed', () => {
    const log: FightEvent[] = [];
    const f = new Fight(rivals.tinker, seeded(3), (e) => log.push(e));
    f.begin();
    while (f.phase !== 'windup') f.advance(16);
    expect(f.attack?.answer).toBe(answerTo[f.attack!.blow]);
    f.advance(rivals.tinker.windup + 20);
    expect(f.phase).toBe('strike');
    f.answer(f.attack!.answer);
    f.advance(strikeMs);
    expect(f.phase).toBe('open');
    expect(f.you).toBe(1);
    expect(f.meter).toBe(1);
    expect(log.map((e) => e.type)).toEqual(['round', 'windup', 'strike', 'avoided']);
  });

  it('hurts who stands still or makes the wrong move, and says which move it was', () => {
    const log: FightEvent[] = [];
    const f = new Fight(rivals.tinker, seeded(3), (e) => log.push(e));
    f.begin();
    while (f.phase !== 'strike') f.advance(16);
    const wrong = f.attack!.answer === 'duck' ? 'dodge' : 'duck';
    f.answer(wrong);
    f.advance(strikeMs);
    expect(f.you).toBeCloseTo(1 - rivals.tinker.power / 100);
    expect(log.at(-1)).toMatchObject({ type: 'hurt', wrong });
  });

  it('takes an answer made a little early, but not one from long before', () => {
    for (const [before, safe] of [
      [600, true],
      [1500, false],
    ] as const) {
      const f = new Fight(rivals.tinker, seeded(5));
      f.begin();
      while (f.phase !== 'windup') f.advance(16);
      f.advance(rivals.tinker.windup + strikeMs - before);
      f.answer(f.attack!.answer);
      f.advance(before + 40);
      expect(f.you === 1, `${before} ms before`).toBe(safe);
    }
  });

  it('gives little for punches on the guard, more for an opening, and most for a full meter', () => {
    const lost = (phase: 'guard' | 'open', meter: number) => {
      const f = new Fight(rivals.volt, seeded(1));
      f.begin();
      f.phase = phase;
      f.meter = meter;
      f.punch('side', 'left');
      return 1 - f.robot;
    };
    expect(lost('guard', 0)).toBeLessThan(lost('open', 0) / 2);
    expect(lost('open', fullPower)).toBeGreaterThan(3 * lost('open', 0));
    expect(lost('guard', fullPower)).toBe(lost('guard', 0));
  });

  it('does not count one arm twice at once', () => {
    const f = new Fight(rivals.volt, seeded(1));
    f.begin();
    f.phase = 'open';
    f.punch('side', 'left');
    const once = f.robot;
    f.punch('side', 'left');
    expect(f.robot).toBe(once);
    f.punch('side', 'right');
    expect(f.robot).toBeLessThan(once);
    f.advance(handMs);
    const twice = f.robot;
    f.punch('side', 'left');
    expect(f.robot).toBeLessThan(twice);
  });

  it('ends on its own, whoever plays', () => {
    const most = rounds * (roundMs + 6000) + (rounds - 1) * breakMs + downMs;
    for (const id of RIVALS)
      for (const p of [
        good,
        { sees: 0, every: 1e9, waits: true },
        { sees: 1, every: 1e9, waits: true },
      ]) {
        const { f, t, log } = play(id, p);
        expect(f.phase).toBe('over');
        expect(t).toBeLessThan(most);
        expect(log.filter((e) => e.type === 'over')).toHaveLength(1);
      }
  });

  it('is won by who moves and punches, and lost by who only stands there', () => {
    const won = (id: (typeof RIVALS)[number], p: Player) =>
      Array.from({ length: 40 }, (_, i) => play(id, p, i + 1).f.result!).filter((r) => r.won)
        .length / 40;
    for (const id of RIVALS) {
      expect(won(id, good), id).toBeGreaterThan(0.85);
      expect(won(id, { sees: 0, every: 1e9, waits: true }), id).toBe(0);
    }
    // A small child who only punches and rarely ducks still beats the first robot now and then.
    const child: Player = { sees: 0.45, every: 600, waits: false };
    expect(won('tinker', child)).toBeGreaterThan(0.7);
    expect(won('crown', child)).toBeLessThan(0.3);
  });

  it('takes a good player one to three rounds, longer on every step of the ladder', () => {
    const time = RIVALS.map((id) => {
      const all = Array.from({ length: 30 }, (_, i) => play(id, good, i + 1).t);
      return all.reduce((a, b) => a + b) / 30_000;
    });
    expect(time[0]).toBeGreaterThan(20);
    expect(time[3]).toBeGreaterThan(time[0]!);
    expect(Math.max(...time)).toBeLessThan(150);
  });

  it('has a next robot after each but the champion, and only the champion sweeps', () => {
    expect(RIVALS.map(nextRival)).toEqual(['volt', 'anvil', 'crown', null]);
    expect(RIVALS.filter((id) => rivals[id].blows.sweep)).toEqual(['crown']);
  });
});

it('a hit without a flash and with few sparks, for who wants a calm picture', () => {
  expect(hitLook(14, false, false)).toEqual({ flash: true, sparks: 14 });
  expect(hitLook(14, false, true)).toEqual({ flash: false, sparks: 6 });
});
