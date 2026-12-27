import { describe, expect, it } from 'vitest';
import type { BodyMotionOptions } from '@mp/motion-core';
import { GameRuntime } from '../../packages/game-kit/src/game/runtime';
import { slowPhone, type Seen } from './helpers/slowPhone';

/** How each game reads the body (see `bodyCamera.ts`). */
const games: Readonly<Record<string, BodyMotionOptions>> = {
  'Wall Volley': {},
  Skybound: { config: { asideHoldMaxMs: Infinity } },
  Cricket: { batting: true, config: { heightHoldMaxMs: Infinity } },
  'Dance Twin and Brain Jump': { dancing: true },
};
/** Made-up shakes, the same every time. */
const shaky =
  (size: number) =>
  (t: number): Seen => ({
    x: size * Math.sin(t / 170) + size * 0.5 * Math.sin(t / 61),
    y: size * Math.cos(t / 230),
  });

describe('"hold still" on a phone that plays alone', () => {
  for (const [game, motion] of Object.entries(games)) {
    it(`finishes with slow and late readings: ${game}`, () => {
      for (const [every, delay] of [
        [33, 450], // quick, but the page is far behind
        [143, 300], // seven a second, as the owner's phone gave
        [250, 350],
        [400, 400],
        [700, 500],
      ] as const) {
        const p = slowPhone({ every, delay }, motion);
        p.run(12_000);
        expect(p.readyAt(), `${every} ms apart, ${delay} ms late`).toBeLessThan(4000);
        // And it stays: at every tick the player was lost for a moment before.
        const after = p.states.filter((s) => s.t > p.readyAt()!);
        expect(after.every((s) => s.state.hint === 'ok')).toBe(true);
      }
    });
  }

  it('finishes with uneven readings and stalls', () => {
    const p = slowPhone({
      every: [60, 90, 520, 70, 80, 640, 110],
      delay: [90, 260, 480, 120, 300, 90, 410],
    });
    p.run(12_000);
    expect(p.readyAt()).toBeLessThan(5000);
  });

  it('finishes when the clock was set back after the page opened', () => {
    const p = slowPhone({ every: 50, delay: 80, clockBack: 900 });
    p.run(8000);
    expect(p.readyAt()).toBeLessThan(2000);
  });

  it('finishes on a phone that shakes a little, and knows where the player stands', () => {
    for (const every of [50, 143, 300]) {
      const p = slowPhone({ every, delay: 200 });
      p.run(10_000, shaky(0.15));
      expect(p.readyAt(), `${every} ms apart`).toBeLessThan(6000);
      const ready = p.states.find((s) => s.state.hint === 'ok')!.state;
      expect(Math.abs(ready.placement!.home! - 0.5)).toBeLessThan(0.15 * 0.15);
    }
  });

  it('leaves out single bad readings', () => {
    let n = 0;
    const p = slowPhone({ every: 143, delay: 150 });
    p.run(8000, () => (n++ % 4 === 2 ? { x: 1.2, y: -0.4 } : {}));
    expect(p.readyAt()).toBeLessThan(3500);
    const ready = p.states.find((s) => s.state.hint === 'ok')!.state;
    expect(ready.placement!.home).toBeCloseTo(0.5, 1);
  });

  it('never measures somebody who walks past', () => {
    for (const every of [50, 143, 300, 600]) {
      const p = slowPhone({ every, delay: 200 });
      p.run(9000, (t) => ({ x: ((t / 1000) % 6) - 3 }));
      expect(p.readyAt(), `${every} ms apart`).toBeNull();
    }
  });

  it('shows progress that only grows while the player stands still', () => {
    const p = slowPhone({ every: 143, delay: 300 });
    p.run(1300);
    const seen = p.states.map((s) => s.state.readyProgress);
    expect(seen.every((v, i) => i === 0 || v >= seen[i - 1]!)).toBe(true);
    expect(Math.max(...seen)).toBeGreaterThan(0.5);
  });

  it('starts the round with a raised hand at two readings a second', () => {
    const p = slowPhone({ every: 480, delay: 400 });
    const r = new GameRuntime({});
    p.run(
      12_000,
      (t) => ({ hand: t > 5000 }),
      (s) => r.tick(s, 5),
    );
    expect(r.getView().phase).toBe('playing');
  });
});

describe('when it cannot finish, it says why', () => {
  const reason = (p: ReturnType<typeof slowPhone>) => p.states.at(-1)!.state.trouble ?? null;

  it('something keeps moving', () => {
    const p = slowPhone({ every: 60, delay: 100 });
    p.run(2500, shaky(0.6));
    expect(reason(p)).toBeNull(); // not at once
    p.run(8000, shaky(0.6));
    expect(p.readyAt()).toBeNull();
    expect(reason(p)).toBe('moving');
  });

  it('the body keeps leaving the picture', () => {
    const p = slowPhone({ every: 60, delay: 100 });
    p.run(9000, (t) => (t % 1500 < 200 ? {} : { hips: false }));
    expect(p.readyAt()).toBeNull();
    expect(reason(p)).toBe('hidden');
  });

  it('too few readings', () => {
    const p = slowPhone({ every: 1300, delay: 300 });
    p.run(9000);
    expect(p.readyAt()).toBeNull();
    expect(reason(p)).toBe('slow');
  });

  it('one long pause (a game loads) is not a slow camera, silence is', () => {
    const p = slowPhone({ every: [...Array<number>(29).fill(60), 1200, 5000], delay: 100 });
    p.run(3400);
    expect(p.states.some((s) => s.state.hint === 'no_body' && s.t > 2500)).toBe(true);
    expect(p.states.some((s) => s.state.trouble)).toBe(false);
    p.run(6000);
    expect(reason(p)).toBe('slow');
  });

  it('and nothing once the player is measured', () => {
    const p = slowPhone({ every: 143, delay: 300 });
    p.run(6000);
    expect(reason(p)).toBeNull();
  });
});

describe('the start button on a phone', () => {
  const round = (ready: number, press: number, until: number) => {
    const p = slowPhone({ every: 143, delay: 300 });
    const r = new GameRuntime({});
    let pressed = false;
    p.run(
      until,
      (t) => (t < ready ? null : {}),
      (s) => {
        if (!pressed && p.states.at(-1)!.t >= press) {
          pressed = true;
          r.requestStart();
        }
        r.tick(s, 5);
      },
    );
    return r.getView().phase;
  };
  it('counts when pressed before the player is measured', () => {
    expect(round(3000, 500, 6000)).toBe('countdown');
  });
  it('is forgotten after a while with nobody there', () => {
    expect(round(18_000, 500, 22_000)).toBe('ready');
  });
});
