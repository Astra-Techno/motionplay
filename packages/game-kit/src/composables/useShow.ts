/** A game page in exhibition mode: whose turn it is, when the next game comes, and the day's numbers. */
import { computed, ref, shallowRef } from 'vue';
import type { SessionPhase, SessionView } from '@mp/motion-core';
import {
  Director,
  type DirectorAction,
  type DirectorInput,
  type DirectorView,
} from '../exhibition/director';
import type { ExhibitionSettings } from '../exhibition/settings';
import { exhibition } from '../exhibition/store';
import { bestToday, noteGroup, noteRound } from '../exhibition/tally';
import { groupClock } from '../venue/playClock';

/** What a game decides by itself in a hall, in place of the organiser's page. */
export type HallRules = Partial<Pick<ExhibitionSettings, 'sessionMinutes' | 'resetSeconds'>>;

export function useShow(game: string) {
  const on = exhibition.on;
  let own: HallRules = {};
  const group = groupClock();
  const director = new Director(() => ({ ...exhibition, ...own }), group.clock);
  const view = shallowRef<DirectorView>(director.view());
  /** The organiser stopped everything. */
  const held = ref(false);
  const best = shallowRef<readonly number[]>(on ? bestToday(game, Date.now()) : []);
  /** The last round's place among today's best, and its own score: everybody sees how they did. */
  const place = ref<number | null>(null);
  const lastScore = ref<number | null>(null);
  let lastMs: number | null = null;
  let playingMs = 0;
  let round = -1;

  /** Whatever the director does, the clock, the day's numbers and the screen know it at once. */
  function follow<T>(act: () => T): T {
    const was = group.clock.running;
    const result = act();
    if (group.clock.running !== was) group.save();
    const next = director.view();
    if (next.groups > view.value.groups) noteGroup(Date.now());
    view.value = next;
    return result;
  }

  return {
    on,
    setRules: (rules: HallRules) => void (own = rules),
    held,
    view,
    best,
    place,
    lastScore,
    /** Nobody can go on now. */
    closed: computed(() => held.value || view.value.mode === 'goodbye'),
    /** Nobody can start here now. When the time is over a round that runs may still go on. */
    startClosed(phase: SessionPhase): boolean {
      if (held.value || view.value.mode === 'goodbye') return true;
      return on && group.clock.closing && (phase === 'ready' || phase === 'finished');
    },
    /** Every drawn frame that was not held: `playing` when the player really played in it. */
    played(now: SessionView, dtMs: number, playing: boolean): void {
      if (now.round !== round) {
        round = now.round;
        playingMs = 0;
      }
      if (!on || !playing) return;
      playingMs += Math.min(Math.max(0, dtMs), 1000);
      group.tick(dtMs, true);
    },
    phaseChanged(phase: SessionPhase, before: SessionPhase, score: number): void {
      if (!on) return;
      if (before !== 'paused' && (phase === 'countdown' || phase === 'playing')) {
        place.value = null;
        lastScore.value = null;
      }
      if (phase === 'playing') follow(() => director.begin());
      if (phase !== 'finished') return;
      lastScore.value = score;
      place.value = noteRound(game, score, playingMs / 1000, Date.now());
      best.value = bestToday(game, Date.now());
    },
    update(input: DirectorInput, nowMs: number): DirectorAction {
      const dt = lastMs === null ? 0 : nowMs - lastMs;
      lastMs = nowMs;
      if (!on || held.value) return 'none';
      return follow(() => director.update(input, dt));
    },
    restart(): void {
      director.restart();
      group.save();
      view.value = director.view();
      place.value = null;
      lastScore.value = null;
    },
  };
}
