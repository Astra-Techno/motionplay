/** Ties the event's sessions to the game: who is there, what the screens show, what happens next. */
import { exhibition, type Game } from '@mp/game-kit';
import { act, settings, view, type Screen, type Settings } from '../state';
import { count, event, inShow } from './event';
import { Show, type ShowInput } from './session';

/** Seconds without a touch until nobody is there, where no camera looks. */
const QUIET_S = 25;
const kinds: Partial<Record<Screen, ShowInput['screen']>> = {
  welcome: 'start',
  modes: 'choose',
  create: 'paint',
  tutorial: 'paint',
  finish: 'reveal',
};

export interface ShowHost {
  /** Everything of the last visitor goes, and the canvas waits for the next one. */
  next(): void;
  /** The kit has begun afresh by itself. */
  reset(): void;
  saved(): void;
  frame(dtMs: number, seen: { readonly body: boolean; readonly lifted: boolean }): void;
  dispose(): void;
  /** For the tests: time goes this many times faster. */
  pace: number;
}

export function createShow(game: Game): ShowHost {
  // A hall has its own page for the minutes; an event that runs says it here.
  const minutes = (): number =>
    event.on || !exhibition.on ? event.minutes : exhibition.sessionMinutes;
  const show = new Show(() => ({ minutes: minutes(), stay: event.stay }));
  const camera = game.cameraControls === true;
  let touched = -1e9;
  let clock = 0;
  let counted = 0;
  /** How the organiser set the studio up: a visitor's changes end with the visitor. */
  let before: Settings | null = null;
  const onTouch = (): void => void (touched = clock);
  const kindsOfTouch = ['pointerdown', 'pointermove', 'keydown'] as const;
  for (const k of kindsOfTouch) window.addEventListener(k, onTouch, { passive: true });

  function close(): void {
    if (show.time > counted) count({ seconds: (show.time - counted) / 1000 });
    counted = 0;
    show.restart();
    if (before) Object.assign(settings, before);
    before = null;
    view.show.held = false;
  }
  const host: ShowHost = {
    pace: 1,
    next() {
      close();
      if (game.hall) game.hall.next();
      else act.go('welcome');
    },
    reset: close,
    saved() {
      if (inShow()) count({ pictures: 1 });
    },
    frame(dtMs, seen) {
      clock += dtMs / 1000;
      const on = inShow();
      if (view.show.on !== on) {
        view.show.on = on;
        close();
        // The hall's own clock would cut the picture that stays, and say goodbye over it.
        game.hall?.setRules(on ? { sessionMinutes: 0, resetSeconds: 300 } : {});
      }
      if (!on) return;
      const held =
        view.show.held || (exhibition.on && camera && game.phase === 'paused' && seen.body);
      const quiet = clock - touched > (camera ? 4 : QUIET_S / host.pace);
      const was = show.view().state;
      const action = show.update(
        {
          screen: kinds[view.screen] ?? 'other',
          present: seen.body || !quiet,
          lifted: seen.lifted,
          held,
          busy: view.saving || view.film.state === 'making',
          empty: view.empty,
        },
        dtMs * host.pace,
      );
      const now = show.view();
      if (was === 'attract' && now.state !== 'attract') {
        before = { ...settings };
        count({ sessions: 1 });
      } else if (was !== 'attract' && now.state === 'attract') close();
      // Written only when it changed: every write wakes the screens.
      const s = view.show;
      if (s.state !== now.state) s.state = now.state;
      if (s.left !== now.left) [s.left, s.share] = [now.left, now.share];
      if (s.keep !== now.keep) s.keep = now.keep;
      if (s.notice !== now.notice) s.notice = now.notice;
      if (s.lesson !== now.lesson) s.lesson = now.lesson;
      if (s.over !== now.over) s.over = now.over;
      if (action === 'reset') host.next();
      else if (action === 'finish') act.finish();
      else if (action === 'begin') {
        if (event.on) act.begin('celebration');
        else if (view.screen === 'welcome') act.go('modes');
        else act.begin('free');
      }
    },
    dispose() {
      close();
      for (const k of kindsOfTouch) window.removeEventListener(k, onTouch);
      game.hall?.setRules({});
      Object.assign(view.show, { on: false, operator: false, held: false });
    },
  };
  return host;
}
