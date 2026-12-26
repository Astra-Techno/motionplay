/**
 * The Android app's camera on a phone of any speed: real pose messages through the real pipeline and
 * tracker, with the page's own 100 ms tick, on a made-up clock.
 */
import { createBodyTracking, type BodyMotionOptions, type BodyState } from '@mp/motion-core';
import {
  createNativePipeline,
  parseNativeMessage,
  type NativeLink,
  type NativeMessage,
} from '../../../packages/game-kit/src/input/nativeApp';

const origin = 1_700_000_000_000;
export const tickMs = 100;

/** What the camera sees: where the middle of the hips is, in torso lengths from the usual spot. */
export interface Seen {
  readonly x?: number;
  readonly y?: number;
  /** Hips in view (default true). */
  readonly hips?: boolean;
  /** Right hand above the head. */
  readonly hand?: boolean;
}

export interface Phone {
  /** Time between two readings, ms; a list repeats. */
  readonly every: number | readonly number[];
  /** Camera to game, ms; a list repeats. */
  readonly delay: number | readonly number[];
  /** The phone's clock was set back by this much after the page opened, ms. */
  readonly clockBack?: number;
}

const torso = 0.2;
const aspect = 640 / 480;
const rnd = (seed: number) => {
  let a = seed;
  return () => (a = (a * 16807) % 2147483647) / 2147483647 - 0.5;
};

function flat(seen: Seen, noise: () => number): number[] {
  const out = Array.from({ length: 33 }, () => [0.5, 0.3, 0, 0.9]);
  const set = (i: number, x: number, y: number, v = 0.95): void => {
    out[i] = [
      0.5 + (((seen.x ?? 0) + x + noise()) * torso) / aspect,
      0.55 + ((seen.y ?? 0) + y + noise()) * torso,
      0,
      v,
    ];
  };
  const hips = seen.hips === false ? 0.2 : 0.95;
  set(0, 0, -1.5);
  set(11, 0.35, -1);
  set(12, -0.35, -1);
  set(13, 0.5, -0.5);
  set(14, -0.5, seen.hand ? -1.5 : -0.5);
  set(15, 0.5, 0);
  set(16, -0.5, seen.hand ? -2.1 : 0);
  set(23, 0.25, 0, hips);
  set(24, -0.25, 0, hips);
  set(25, 0.25, 0.9);
  set(26, -0.25, 0.9);
  set(27, 0.25, 1.8);
  set(28, -0.25, 1.8);
  return out.flat();
}

export interface SlowPhone {
  readonly states: { readonly t: number; readonly state: BodyState }[];
  /** Runs until `t` ms; `look` says what the camera sees at a time. */
  run(untilMs: number, look?: (t: number) => Seen | null, each?: (s: BodyState) => void): void;
  /** When the hint first became `ok`, or null. */
  readyAt(): number | null;
}

export function slowPhone(phone: Phone, motion: BodyMotionOptions = {}, noise = 0.03): SlowPhone {
  let now = 0;
  let send: (m: NativeMessage, at: number) => void = () => undefined;
  const link: NativeLink = {
    send: () => undefined,
    subscribe: (l) => ((send = l), () => undefined),
  };
  const pipeline = createNativePipeline(link, {
    now: () => now,
    timeOrigin: origin,
    setTimer: () => null,
    clearTimer: () => undefined,
    reportEveryMs: 0,
  });
  const tracking = createBodyTracking(null, { motion, pipeline });
  void tracking.start();
  const pick = (v: number | readonly number[], i: number) =>
    typeof v === 'number' ? v : v[i % v.length]!;
  const random = rnd(7);
  const states: { t: number; state: BodyState }[] = [];
  let seq = 0;
  let nextCapture = 0;
  const flying: { at: number; cap: number }[] = [];
  return {
    states,
    run(untilMs, look = () => ({}), each) {
      for (; now < untilMs; now += 5) {
        if (now >= nextCapture) {
          flying.push({ at: now + pick(phone.delay, seq), cap: now });
          nextCapture = now + pick(phone.every, seq);
          seq++;
        }
        // The page's timer runs first: a pose waits while the page draws.
        if (now % tickMs === 0) tracking.tick(now);
        while (flying[0] && flying[0].at <= now) {
          const { cap } = flying.shift()!;
          const seen = look(cap);
          const m = parseNativeMessage({
            t: 'pose',
            seq: seq * 1000 + cap,
            cap: origin + cap - (phone.clockBack ?? 0),
            ms: 50,
            w: 640,
            h: 480,
            p: seen ? [flat(seen, () => random() * noise)] : [],
          });
          if (m) send(m, now);
        }
        const state = tracking.getState();
        states.push({ t: now, state });
        each?.(state);
      }
    },
    readyAt: () => states.find((s) => s.state.hint === 'ok')?.t ?? null,
  };
}
