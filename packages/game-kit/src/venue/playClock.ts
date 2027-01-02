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
  /** The paid session it belongs to; '' for a group of a hall. */
  owner: z.string().max(80).catch(''),
  /** When this was written, by the device's own clock. */
  at: z.number().catch(0),
});

/** A paid session keeps its own clock: what a hall's group does with the other one never touches it. */
export const STUDIO_CLOCK_KEY = 'motionplay.studioClock.v1';

const moment = { ...stoppedClock, owner: '', at: 0 };

/** For a test, or for the one shared studio clock below. */
export function createStudioClock(
  store: Store | null = defaultStore(),
  now: () => number = () => Date.now(),
) {
  const kept = createStore(STUDIO_CLOCK_KEY, schema, moment, store);
  const clock = new PlayClock();
  let owner = '';
  let unsaved = 0;
  const save = (): void => {
    unsaved = 0;
    kept.set({ ...clock.toState(), owner, at: now() });
  };
  return {
    clock,
    /** Whose time this is; '' while nobody has it. */
    get owner(): string {
      return owner;
    },
    /**
     * The session begins, or goes on after a reload or a power cut, however long that took. The
     * session's own record says how long was played; what was written down here is at most two
     * seconds old, and newer. Returns how long the app was away from it, null for a new one.
     */
    take(session: {
      readonly id: string;
      readonly budgetMs: number | null;
      readonly playedMs: number;
    }): number | null {
      const mine = kept.state.owner === session.id ? { ...kept.state } : null;
      owner = session.id;
      clock.adopt(
        mine ? mine.budgetMs : session.budgetMs,
        Math.max(session.playedMs, mine?.playedMs ?? 0),
      );
      clock.setBudget(session.budgetMs); // an extension given meanwhile
      const away = mine ? Math.max(0, now() - mine.at) : null;
      save();
      return away;
    },
    leave(): void {
      if (!owner) return;
      owner = '';
      clock.stop();
      save();
    },
    setBudget(budgetMs: number | null): void {
      if (clock.toState().budgetMs === budgetMs) return;
      clock.setBudget(budgetMs);
      save();
    },
    tick(dtMs: number, counting: boolean): void {
      if (!clock.running || !counting) return;
      const before = clock.closing;
      clock.tick(dtMs, true);
      unsaved += Math.max(0, dtMs);
      if (unsaved >= SAVE_EVERY_MS || clock.closing !== before) save();
    },
    save,
  };
}
export type StudioClock = ReturnType<typeof createStudioClock>;

/** For a test, or for the one shared clock below. */
export function createGroupClock(
  store: Store | null = defaultStore(),
  now: () => number = () => Date.now(),
) {
  const kept = createStore(CLOCK_KEY, schema, moment, store);
  const { at, owner, ...was } = kept.state;
  const same = was.running && Math.abs(now() - at) <= SAME_GROUP_MS;
  const clock = new PlayClock({}, same ? { ...was } : { ...stoppedClock, session: was.session });
  const view = shallowRef<ClockState>(clock.toState());
  let unsaved = 0;
  const save = (): void => {
    unsaved = 0;
    view.value = clock.toState();
    kept.set({ ...clock.toState(), owner, at: now() });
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

let studio: StudioClock | null = null;
/** The paid session at this device now. */
export function studioClock(): StudioClock {
  if (!studio) {
    const made = (studio = createStudioClock());
    if (typeof window !== 'undefined')
      window.addEventListener('pagehide', () => {
        if (made.owner) made.save();
      });
  }
  return studio;
}
