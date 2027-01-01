/** The way from screen to screen, as the player walks it. */
import { reactive } from 'vue';
import type { PaintMode } from '../core/types';
import { inShow } from '../exhibition/event';
import { act, settings, tools, view, type Screen } from '../state';

export const flow = reactive({
  /** A camera follows the hands. */
  camera: false,
  /** The mode that waits behind the reach finder and the tutorial. */
  mode: null as PaintMode | null,
  /** Where Settings and Gallery were opened. */
  from: 'welcome' as Screen,
  reachFrom: 'modes' as Screen,
  /** The arrows of a remote were used last: only then a new screen takes the focus. */
  remote: false,
});

/** A card was chosen. The first time, the canvas is fitted to the player and shows how it works. */
export function choose(mode: PaintMode): void {
  flow.mode = mode;
  if (flow.camera && !settings.reachSeen && !inShow()) {
    flow.reachFrom = 'modes';
    act.go('reach');
  } else afterReach();
}
export function findReachAgain(): void {
  flow.reachFrom = 'settings';
  act.go('reach');
}
export function afterReach(): void {
  if (view.screen === 'reach') {
    settings.reachSeen = true;
    if (flow.reachFrom === 'settings') return act.go('settings');
  }
  if (!settings.tutorialSeen && !inShow()) startTour();
  else act.begin(flow.mode ?? 'free');
}
/** The tour paints on a canvas of its own; the player's picture must be done with before. */
export function startTour(): void {
  act.begin('free');
  act.go('tutorial');
}
export function endTour(): void {
  settings.tutorialSeen = true;
  act.begin(flow.mode ?? 'free');
}
/** Shows it now, or with the next painting when there is one to lose. */
export function tourAgain(): boolean {
  settings.tutorialSeen = false;
  if (view.unsaved || !view.empty) return false;
  flow.mode ??= tools.mode;
  startTour();
  return true;
}
export function visit(screen: 'settings' | 'gallery' | 'event'): void {
  flow.from = view.screen;
  act.go(screen);
}
export const leave = (): void => act.go(flow.from);
