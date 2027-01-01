/** A game page in exhibition mode: whose turn it is, when the next game comes, and the day's numbers. */
import { computed, ref, shallowRef } from 'vue';
import type { SessionPhase } from '@mp/motion-core';
import { Director, type DirectorAction, type DirectorView } from '../exhibition/director';
import type { ExhibitionSettings } from '../exhibition/settings';
import { exhibition } from '../exhibition/store';
import { bestToday, noteGroup, noteRound } from '../exhibition/tally';

/** What a game decides by itself in a hall, in place of the organiser's page. */
export type HallRules = Partial<Pick<ExhibitionSettings, 'sessionMinutes' | 'resetSeconds'>>;

export function useShow(game: string) {
  const on = exhibition.on;
  let own: HallRules = {};
  const director = new Director(() => ({ ...exhibition, ...own }));
  const view = shallowRef<DirectorView>(director.view());
  /** The organiser stopped everything. */
  const held = ref(false);
  const best = shallowRef<readonly number[]>(on ? bestToday(game, Date.now()) : []);
  /** The last round's place among today's best. */
  const place = ref<number | null>(null);
  let lastMs: number | null = null;
  let playingMs = 0;

  return {
    on,
    setRules: (rules: HallRules) => void (own = rules),
    held,
    view,
    best,
    place,
    /** Nobody can start now. */
    closed: computed(() => held.value || view.value.mode === 'goodbye'),
    phaseChanged(phase: SessionPhase, before: SessionPhase, score: number): void {
      if (!on) return;
      if (phase === 'countdown' && before !== 'paused') {
        place.value = null;
        playingMs = 0;
      }
      if (phase !== 'finished') return;
      place.value = noteRound(game, score, playingMs / 1000, Date.now());
      best.value = bestToday(game, Date.now());
    },
    update(
      input: { phase: SessionPhase; present: boolean; starting: boolean },
      nowMs: number,
    ): DirectorAction {
      const dt = lastMs === null ? 0 : nowMs - lastMs;
      lastMs = nowMs;
      if (!on || held.value) return 'none';
      if (input.phase === 'playing') playingMs += dt;
      const action = director.update(input, dt);
      const next = director.view();
      if (next.groups > view.value.groups) noteGroup(Date.now());
      view.value = next;
      return action;
    },
    restart(): void {
      director.restart();
      view.value = director.view();
      place.value = null;
    },
  };
}
