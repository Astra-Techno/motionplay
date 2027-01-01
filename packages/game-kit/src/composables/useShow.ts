/** A game page in exhibition or studio mode: whose turn it is, what comes next, and the best scores. */
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import type { SessionPhase, SessionView } from '@mp/motion-core';
import {
  Director,
  type DirectorAction,
  type DirectorInput,
  type DirectorView,
} from '../exhibition/director';
import type { ExhibitionSettings } from '../exhibition/settings';
import { exhibition, inStudio } from '../exhibition/store';
import { noteGroup, noteRound } from '../exhibition/tally';
import { onRoundReport } from '../game/report';
import type { GameEntry } from '../game/types';
import { SHOW_SECONDS } from '../venue/attract';
import { boardRows, boardsOf, noteBoard, type BoardOf } from '../venue/boards';
import { groupClock } from '../venue/playClock';
import { listOf, useStudio, type StudioPage } from '../venue/useStudio';

/** What a game decides by itself in a hall, in place of the organiser's page. */
export type HallRules = Partial<Pick<ExhibitionSettings, 'sessionMinutes' | 'resetSeconds'>>;

export function useShow(entry: GameEntry, page: StudioPage) {
  const game = entry.id;
  const on = exhibition.on;
  /** Commercial Studio Mode: a game belongs to whoever has a session from the desk. */
  const studio = inStudio() ? useStudio(entry, page) : null;
  let own: HallRules = {};
  const group = groupClock();
  const director = new Director(
    () => ({
      ...exhibition,
      ...own,
      // Every slide of the studio is seen before the next game comes.
      ...(studio && exhibition.demoSeconds
        ? { demoSeconds: Math.max(exhibition.demoSeconds, SHOW_SECONDS) }
        : {}),
    }),
    group.clock,
  );
  const view = shallowRef<DirectorView>(director.view());
  /** The organiser stopped everything. */
  const held = ref(false);
  /** The list of the last round; before the first one here, the one played last today. */
  let list: BoardOf | null = on ? (boardsOf(game, 'day', Date.now())[0] ?? null) : null;
  const scores = (): readonly number[] =>
    list ? boardRows(list, 'day', Date.now()).map((r) => r.score) : [];
  const best = shallowRef<readonly number[]>(scores());
  /** The last round's place among today's best, and its own score: everybody sees how they did. */
  const place = ref<number | null>(null);
  const lastScore = ref<number | null>(null);
  let lastMs: number | null = null;
  let playingMs = 0;
  let round = -1;

  // The game says what was played and how hard; rounds of another kind stand on another list.
  const stopReports =
    on && !studio
      ? onRoundReport((report) => {
          if (report.game !== game || report.ended === 'left') return;
          list = listOf(report);
          place.value = noteBoard({ ...report, ...list }, '', Date.now()).day;
          best.value = scores();
        })
      : null;
  onBeforeUnmount(() => stopReports?.());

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
    studio,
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
      if (studio?.startClosed(phase)) return true;
      if (studio?.busy) return held.value;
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
      if (studio?.busy) studio.played(dtMs, true);
      else group.tick(dtMs, true);
    },
    phaseChanged(phase: SessionPhase, before: SessionPhase, score: number): void {
      if (!on) return;
      if (before !== 'paused' && (phase === 'countdown' || phase === 'playing')) {
        place.value = null;
        lastScore.value = null;
      }
      if (phase === 'playing' && !studio?.busy) follow(() => director.begin());
      if (phase !== 'finished') return;
      lastScore.value = score;
      noteRound(game, score, playingMs / 1000, Date.now());
    },
    update(input: DirectorInput, nowMs: number): DirectorAction {
      const dt = lastMs === null ? 0 : nowMs - lastMs;
      lastMs = nowMs;
      if (!on || held.value) return 'none';
      // A session of the desk has its own rules; a walk-up group from before is over.
      if (studio?.busy) {
        if (director.view().mode !== 'attract') follow(() => director.restart());
        return 'none';
      }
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
