/** Two made-up players (and sometimes a third person) in the made-up room of `people.ts`. */
import {
  MultiPlayerLock,
  type BodyDetection,
  type MultiPlayerLockConfig,
  type SlotPick,
} from '../../src';
import { bodyOf, seeded, seen, type Somebody } from './people';

export interface PairScene {
  /** Everybody in the room, `t` ms after the start of the round. "one" stands left in the picture. */
  readonly at: (t: number) => readonly Somebody[];
  readonly ms: number;
  readonly lock?: Partial<MultiPlayerLockConfig>;
  /** How many bodies the model looks for. */
  readonly most?: number;
  /** Share of bodies the model misses for no reason. */
  readonly misses?: number;
  readonly act?: (lock: MultiPlayerLock, t: number) => void;
}

export interface PairOutcome {
  readings: number;
  /** Readings in which a player was given the other player's body. */
  swapped: number;
  /** ...or somebody else's. */
  stranger: number;
  right: [number, number];
  /** Readings in which both were sure and both right. */
  bothRight: number;
  /** Separate times somebody was not sure, and for how long both had to wait at most. */
  waits: number;
  longestWaitMs: number;
  /** Ended with both sure and right. */
  ended: boolean;
  /** Hands on their own sides settled it. */
  sorted: number;
  ids: (string | null)[];
  certainties: Set<string>;
  /** Waiting for a hand at the end. */
  asks: boolean;
}

const ZONES = [
  { minX: 0, maxX: 0.5 },
  { minX: 0.5, maxX: 1 },
];
const NAMES = ['one', 'two'] as const;

/** Both stand there for two seconds, then a locked round in which the scene is played. */
export function playPair(scene: PairScene, hz: number, seed: number): PairOutcome {
  const random = seeded(seed);
  const lock = new MultiPlayerLock({ slots: 2, zones: ZONES, ...scene.lock });
  const step = 1000 / hz;
  const read = (t: number, people: readonly Somebody[]) => {
    const names = new Map<BodyDetection, string>();
    const bodies = seen(people, scene.most ?? 2)
      .filter(() => random() >= (scene.misses ?? 0))
      .map((p) => {
        const d = bodyOf(p, t, random);
        names.set(d, p.name);
        return d;
      });
    if (random() < 0.5) bodies.reverse();
    const picks: SlotPick[] = lock.pick(bodies, t);
    return { picks, who: picks.map((p) => (p.detection ? names.get(p.detection)! : null)) };
  };
  const warm = 2000;
  let t = seed * 3;
  for (; t < warm; t += step)
    read(
      t,
      scene.at(0).filter((p) => p.name === 'one' || p.name === 'two'),
    );
  lock.lock();
  const out: PairOutcome = {
    readings: 0,
    swapped: 0,
    stranger: 0,
    right: [0, 0],
    bothRight: 0,
    waits: 0,
    longestWaitMs: 0,
    ended: false,
    sorted: 0,
    ids: [],
    certainties: new Set(),
    asks: false,
  };
  let waiting = 0;
  for (; t < warm + scene.ms; t += step * (0.9 + 0.2 * random())) {
    const now = t - warm;
    scene.act?.(lock, now);
    const { picks, who } = read(t, scene.at(now));
    out.readings++;
    who.forEach((name, slot) => {
      if (name === NAMES[slot]) out.right[slot as 0 | 1]++;
      else if (name === NAMES[1 - slot]) out.swapped++;
      else if (name) out.stranger++;
    });
    const both = who[0] === 'one' && who[1] === 'two';
    if (both) out.bothRight++;
    out.ended = both;
    out.ids = picks.map((p) => p.playerId);
    out.asks = picks.some((p) => p.ask !== null);
    for (const p of picks) {
      out.certainties.add(p.certainty);
      if (p.sorted) out.sorted++;
    }
    if (picks.some((p) => p.certainty !== 'sure')) {
      if (!waiting) out.waits++;
      waiting += step;
      out.longestWaitMs = Math.max(out.longestWaitMs, waiting);
    } else waiting = 0;
  }
  return out;
}
