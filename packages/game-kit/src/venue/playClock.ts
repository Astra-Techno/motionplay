/**
 * The one clock of this device's group. It lives outside the pages and is written down every moment
 * or so, so changing the game, choosing a camera, a reload or a power cut never gives a group its
 * time again and never counts it twice.
 */
import '../zodConfig';
import { shallowRef } from 'vue';
import { z } from 'zod';
import { createStore, type Store, defaultStore } from '../store/local';
import { PlayClock, stoppedClock, type ClockState } from './clock';

export const CLOCK_KEY = 'motionplay.playClock.v1';
/** Written down this often while it runs: the most a power cut can give back. */
const SAVE_EVERY_MS = 2000;
/** After a longer break the group is somebody else. */
export const SAME_GROUP_MS = 10 * 60_000;

const ms = z.number().min(0);
const schema = z.object({
  running: z.boolean().catch(false),
  budgetMs: ms.nullable().catch(null),
  playedMs: ms.catch(0),
  overMs: ms.catch(0),
  session: z.number().int().min(0).catch(0),
  /** When this was written, by the device's own clock. */
  at: z.number().catch(0),
});

/** For a test, or for the one shared clock below. */
export function createGroupClock(
  store: Store | null = defaultStore(),
  now: () => number = () => Date.now(),
) {
  const kept = createStore(CLOCK_KEY, schema, { ...stoppedClock, at: 0 }, store);
  const { at, ...was } = kept.state;
  const same = was.running && Math.abs(now() - at) <= SAME_GROUP_MS;
  const clock = new PlayClock({}, same ? { ...was } : { ...stoppedClock, session: was.session });
  const view = shallowRef<ClockState>(clock.toState());
  let unsaved = 0;
  const save = (): void => {
    unsaved = 0;
    view.value = clock.toState();
    kept.set({ ...clock.toState(), at: now() });
  };
  return {
    clock,
    /** Reactive, a few times a minute: for a screen that shows the time use `clock` itself. */
    view,
    start(budgetMs: number | null): void {
      clock.start(budgetMs);
      save();
    },
    stop(): void {
      if (!clock.running) return;
      clock.stop();
      save();
    },
    extend(more: number): void {
      clock.extend(more);
      save();
    },
    tick(dtMs: number, counting: boolean): void {
      if (!clock.running) return;
      const before = clock.closing;
      clock.tick(dtMs, counting);
      unsaved += Math.max(0, dtMs);
      if (unsaved >= SAVE_EVERY_MS || clock.closing !== before) save();
    },
    save,
  };
}
export type GroupClock = ReturnType<typeof createGroupClock>;

let shared: GroupClock | null = null;
/** The group at this device now, whatever game they play. */
export function groupClock(): GroupClock {
  if (!shared) {
    const made = (shared = createGroupClock());
    // The last moments before the page goes away.
    if (typeof window !== 'undefined')
      window.addEventListener('pagehide', () => {
        if (made.clock.running) made.save();
      });
  }
  return shared;
}
