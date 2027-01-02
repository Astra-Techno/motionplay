/**
 * Made-up people walk about in a made-up room (see fixtures/people.ts) while the lock is on, at the
 * rates of a slow phone, a phone and a webcam. Nobody else may ever be passed on as the player.
 * Simulated: how a real pose model behaves in a real crowd is for the device test to show.
 */
import { describe, expect, it } from 'vitest';
import {
  BLUE,
  GREEN,
  RED,
  WHITE,
  play,
  walk,
  type Outcome,
  type Scene,
  type Somebody,
} from './fixtures/people';

const RATES = [7, 15, 30] as const;
const SEEDS = [1, 2, 3, 4, 5, 6];

const child: Somebody = { name: 'player', x: 0, z: 2.2, height: 1.15, shirt: RED };
const other = (o: Partial<Somebody>): Somebody => ({
  name: 'other',
  x: 1,
  z: 3,
  height: 1.7,
  shirt: BLUE,
  ...o,
});
const plain = (p: Somebody): Somebody => {
  const copy = { ...p };
  delete (copy as { shirt?: unknown }).shirt;
  return copy;
};
/** The same scene where the camera gives no colours at all. */
const withoutColours = (s: Scene): Scene => ({ ...s, at: (t) => s.at(t).map(plain) });

function each(scene: Scene, hz: number, check: (o: Outcome, where: string) => void): void {
  for (const seed of SEEDS) check(play(scene, hz, seed), `${hz} Hz, run ${seed}`);
}

describe.each(RATES)('who is followed at %i readings a second', (hz) => {
  /** One reading can fall either side of a moment, and two are needed after doubt. */
  const slack = 3 * (1000 / hz);

  const passing: Record<string, Scene> = {
    'a parent walks behind the child': {
      ms: 5000,
      at: (t) => [child, other({ x: walk(t, 500, 4500, 2, -2) })],
    },
    'a parent walks in front of the child': {
      ms: 5000,
      at: (t) => [child, other({ z: 1.7, x: walk(t, 500, 4500, 1.3, -1.3) })],
    },
    'two children cross': {
      ms: 5000,
      at: (t) => [
        { ...child, x: walk(t, 1000, 3000, -0.5, 0.5) },
        other({ z: 1.9, height: 1.15, x: walk(t, 1000, 3000, 0.5, -0.5) }),
      ],
    },
    'another child passes in front': {
      ms: 5000,
      at: (t) => [child, other({ z: 1.9, height: 1.15, x: walk(t, 500, 4000, 1.4, -1.4) })],
    },
  };
  for (const [name, scene] of Object.entries(passing))
    for (const [kind, s] of [
      ['', scene],
      [', without colours', withoutColours(scene)],
      [
        ', all in the same shirt',
        { ...scene, at: (t: number) => scene.at(t).map((p) => ({ ...p, shirt: RED })) },
      ],
    ] as const)
      it(`${name}${kind}: never the other one, and the game goes on`, () => {
        each(s, hz, (o, where) => {
          expect(o.wrong, where).toBe(0);
          expect(o.end.certainty, where).toBe('sure');
          expect(o.longestWaitMs, where).toBeLessThan(900);
          expect([...o.ids], where).toEqual(['p1']);
        });
      });

  it('a parent who stops in front of the child is waited for, and never taken', () => {
    const scene: Scene = {
      ms: 9000,
      at: (t) => [
        child,
        other({
          z: 1.7,
          x: t < 4000 ? walk(t, 500, 2500, 1.3, 0) : walk(t, 5000, 6500, 0, -1.5),
        }),
      ],
    };
    for (const s of [scene, withoutColours(scene)])
      each(s, hz, (o, where) => {
        expect(o.wrong, where).toBe(0);
        expect(o.waits, where).toBe(1);
        expect(o.end.certainty, where).toBe('sure');
      });
  });

  it('a spectator steps up close and waves while the player dodges: no stop at all', () => {
    const scene: Scene = {
      ms: 6000,
      at: (t) => [
        { ...child, x: 0.3 * Math.sin(t / 300) },
        other({ z: 2.2, height: 1.25, handUp: true, x: walk(t, 500, 2000, 1.5, 0.65) }),
      ],
    };
    for (const s of [scene, withoutColours(scene)])
      each(s, hz, (o, where) => {
        expect(o.wrong, where).toBe(0);
        expect(o.waits, where).toBe(0);
      });
  });

  it('two people in front hide the player: nobody is followed', () => {
    const scene: Scene = {
      ms: 8000,
      at: (t) => [
        child,
        other({ z: 1.6, x: walk(t, 500, 3500, 1.2, -1.2) }),
        other({ name: 'third', shirt: GREEN, z: 1.5, x: walk(t, 1500, 5500, -1.1, 1.1) }),
      ],
    };
    for (const s of [scene, withoutColours(scene)])
      each(s, hz, (o, where) => expect(o.wrong, where).toBe(0));
  });

  it('the player walks out and comes back to the spot: taken back without a button', () => {
    const scene: Scene = {
      ms: 9000,
      at: (t) => [
        { ...child, x: t < 4000 ? walk(t, 500, 2500, 0, -3) : walk(t, 5000, 7000, -3, 0) },
      ],
    };
    for (const s of [scene, withoutColours(scene), { ...scene, colourEveryMs: 500 }])
      each(s, hz, (o, where) => {
        expect(o.end.certainty, where).toBe('sure');
        // At the spot at 7 s; sparse colours cost up to one more sample.
        expect(o.firstAfter(4000), where).toBeLessThan(7000 + 600 + slack);
        expect([...o.ids], where).toEqual(['p1']);
      });
  });

  it('coming back somewhere else waits for a raised hand, then it is the same player', () => {
    const scene: Scene = {
      ms: 12_000,
      at: (t) => [
        {
          ...child,
          x: t < 4000 ? walk(t, 500, 2500, 0, -3) : walk(t, 5000, 6000, 3, 1.2),
          handUp: t > 9000,
        },
      ],
    };
    for (const s of [scene, withoutColours(scene)])
      each(s, hz, (o, where) => {
        expect(o.firstAfter(4000), where).toBeGreaterThan(9000 + 500);
        expect(o.firstAfter(4000), where).toBeLessThan(9000 + 600 + slack);
        expect([...o.ids], where).toEqual(['p1']);
      });
  });

  it('a stranger in another shirt on the spot is never taken, not even with a hand up', () => {
    const scene: Scene = {
      ms: 12_000,
      at: (t) =>
        t < 3000
          ? [{ ...child, x: walk(t, 500, 2500, 0, -3) }]
          : [other({ height: 1.15, z: 2.2, x: walk(t, 4000, 6000, 3, 0), handUp: t > 8000 })],
    };
    // Also when the tracker reads the shirt of one person only twice a second (audit C1).
    for (const s of [scene, { ...scene, colourEveryMs: 500 }])
      each(s, hz, (o, where) => {
        expect(o.wrong, where).toBe(0);
        expect(o.end.certainty, where).toBe('lost');
        expect(o.end.wait, where).toBe(true);
      });
  });

  it('an adult in the same shirt on the child’s spot is not the child', () => {
    each(
      {
        ms: 9000,
        at: (t) =>
          t < 3000
            ? [{ ...child, x: walk(t, 500, 2500, 0, -3) }]
            : [other({ shirt: RED, z: 2.2, x: walk(t, 4000, 6000, 3, 0) })],
      },
      hz,
      (o, where) => expect(o.wrong, where).toBe(0),
    );
  });

  it('known limit: a stranger of the same size in the same shirt on the same spot is taken', () => {
    // Nothing a body shows tells these two apart. Kept as a test so that nobody claims otherwise.
    each(
      {
        ms: 9000,
        at: (t) =>
          t < 3000
            ? [{ ...child, x: walk(t, 500, 2500, 0, -3) }]
            : [other({ shirt: RED, height: 1.15, z: 2.2, x: walk(t, 4000, 6000, 3, 0) })],
      },
      hz,
      (o, where) => {
        expect(o.wrong, where).toBeGreaterThan(0);
        expect(o.longestWaitMs, where).toBeGreaterThan(3000); // not at once: the round had paused
      },
    );
  });

  it('a hidden shoulder is no reason to lose the player', () => {
    const scene: Scene = {
      ms: 4000,
      at: (t) => [{ ...child, hideLeftShoulder: t > 1000 && t < 2500 }],
    };
    each(scene, hz, (o, where) => {
      expect(o.waits, where).toBe(0);
      expect(o.right, where).toBe(o.readings);
    });
  });

  it('a player the model is unsure of pauses the game; the clear person beside them is not taken', () => {
    const scene: Scene = {
      ms: 5000,
      at: (t) => [
        { ...child, visibility: t > 1000 && t < 2500 ? 0.35 : 0.9 },
        other({ x: 1.2, handUp: true }),
      ],
    };
    for (const s of [scene, withoutColours(scene)])
      each(s, hz, (o, where) => {
        expect(o.wrong, where).toBe(0);
        expect(o.waits, where).toBe(1);
        expect(o.end.certainty, where).toBe('sure');
      });
  });

  it.each([0.9, 1.15, 1.5, 1.85])('works the same for somebody %f m tall', (height) => {
    const scene: Scene = {
      ms: 6000,
      at: (t) => [
        { ...child, height, z: 2.6, shirt: WHITE, x: 0.25 * height * Math.sin(t / 350) },
        other({ height: 2.6 - height, x: walk(t, 1000, 5000, 2, -2) }),
      ],
    };
    each(scene, hz, (o, where) => {
      expect(o.wrong, where).toBe(0);
      expect(o.right / o.readings, where).toBeGreaterThan(0.9);
    });
  });

  it('two people wander about freely in different shirts: never the other one', () => {
    for (const k of [1, 2, 3, 4, 5]) {
      const wander = (n: number, amp: number) => (t: number) =>
        (amp *
          (Math.sin(t / 700 + n) + Math.sin(t / 430 + 2.1 * n) + Math.sin(t / 270 + 3.3 * n))) /
        2.6;
      const a = wander(k, 0.9);
      const b = wander(k * 1.7 + 2, 1.1);
      const scene: Scene = {
        ms: 12_000,
        at: (t) => [
          { ...child, x: a(t) - a(0) },
          other({ z: k % 2 ? 1.8 : 2.7, height: 1.2, x: b(t) - b(0) + (k % 2 ? 1 : -1) }),
        ],
      };
      for (const seed of [1, 2]) expect(play(scene, hz, seed).wrong, `walk ${k}`).toBe(0);
    }
  });

  it('"Find me again" takes the player at once, and anybody else only with a hand up', () => {
    const press = (at: number): Scene['act'] => {
      let done = false;
      return (lock, t) => {
        if (done || t < at) return;
        done = true;
        lock.findPlayer();
      };
    };
    for (const seed of SEEDS) {
      // Somewhere else, no hand: the button is enough for the right shirt.
      const own = play(
        {
          ms: 9000,
          at: (t) => [{ ...child, x: t < 3000 ? walk(t, 500, 2500, 0, -3) : 0.9 }],
          act: press(5000),
        },
        hz,
        seed,
      );
      expect(own.firstAfter(3000)).toBeGreaterThan(5000 - slack);
      expect(own.firstAfter(3000)).toBeLessThan(5000 + 2 * slack);
      // The jacket came off: asked to raise a hand, and the same player goes on.
      const changed = play(
        {
          ms: 12_000,
          at: (t) => [
            {
              ...child,
              shirt: t < 3000 ? RED : WHITE,
              x: t < 3000 ? walk(t, 500, 2500, 0, -3) : 0.2,
              handUp: t > 8000,
            },
          ],
          act: press(5000),
        },
        hz,
        seed,
      );
      expect(changed.firstAfter(3000)).toBeGreaterThan(8000 + 500);
      expect(changed.end.certainty).toBe('sure');
      expect([...changed.ids]).toEqual(['p1']);
    }
  });
});
