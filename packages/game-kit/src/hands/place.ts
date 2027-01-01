/** Where hands may work, and what they may do there. Pure: one place to read all of it. */
import type { SessionPhase } from '@mp/motion-core';

/** The pages a hand may work, and the only ones a link may lead a hand to. */
export const HAND_PAGES: readonly string[] = ['home', 'setup', 'settings', 'game'];

export interface PlaceFacts {
  /** Switched on in the settings. */
  readonly on: boolean;
  readonly page: string;
  /** A hall or a studio: its menu and settings are the organiser's. */
  readonly show: boolean;
  /** The game that is open and has a camera; null without one. */
  readonly game: {
    readonly phase: SessionPhase;
    /** The organiser stopped everything. */
    readonly stopped: boolean;
    /** It has hand-controlled screens of its own. */
    readonly ownHands: boolean;
    readonly pauseSign: boolean;
  } | null;
}
export interface Place {
  /** The page's own camera feeds the cursor. */
  readonly menu: boolean;
  /** Buttons may be pressed. */
  readonly press: boolean;
  /** A round runs: only the crossed arms count. */
  readonly pause: boolean;
}
const NOTHING: Place = { menu: false, press: false, pause: false };

export function placeFor(f: PlaceFacts): Place {
  if (!f.on || !HAND_PAGES.includes(f.page)) return NOTHING;
  if (f.page !== 'game') return f.show ? NOTHING : { menu: true, press: true, pause: false };
  const g = f.game;
  if (!g || g.ownHands || g.stopped) return NOTHING;
  const running = g.phase === 'playing' || g.phase === 'countdown';
  if (running) return { menu: false, press: false, pause: g.pauseSign && g.phase === 'playing' };
  return { menu: false, press: true, pause: false };
}
