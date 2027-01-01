/** Commercial Studio Mode around the pages: which games are shown, and who brings a session its game. */
import { watch } from 'vue';
import type { Router } from 'vue-router';
import { rotationOf } from '../exhibition/settings';
import { changeExhibition, exhibition, inStudio } from '../exhibition/store';
import type { AppInfo } from '../game/registry';
import { desk, setDeskApp } from './controller';
import { studio } from './store';

/** The games shown in turn: what the studio offers, or what the organiser of a hall chose. */
export const showRotation = (all: readonly string[]): readonly string[] =>
  rotationOf(inStudio() ? { games: studio.games } : exhibition, all);

/** The desk has the one switch. The show follows it, with everything a hall has. */
function follow(): void {
  const { on } = studio;
  if (on && !inStudio()) changeExhibition({ on: true, mode: 'studio' });
  else if (!on && exhibition.mode === 'studio') changeExhibition({ on: false, mode: 'exhibition' });
}

/** A phone that is the camera, and the page that pairs it, must not be sent away. */
const NEVER = ['camera', 'setup', 'game'];

/**
 * A session that begins on the desk's own page, or an order from a phone, brings this screen to a
 * game. Another window that shows the game already does it itself.
 */
export function watchStudio(
  router: Router,
  info: Pick<AppInfo, 'games' | 'version'>,
  start: () => Promise<string | null>,
): void {
  setDeskApp({
    games: () => info.games.map((g) => ({ id: g.id, name: g.title })),
    ...(info.version === undefined ? {} : { app: info.version }),
  });
  watch(() => studio.on, follow, { immediate: true, flush: 'sync' });
  /** Only where it is a studio: anywhere else nothing of the desk is opened or read. */
  watch(
    () => studio.on,
    (on) => on && bring(router, start),
    { immediate: true },
  );
}

let watching = false;
function bring(router: Router, start: () => Promise<string | null>): void {
  if (watching) return;
  watching = true;
  const station = desk();
  let last: string | null = null;
  void station.ready.then(() => (last = station.session()?.id ?? null));
  station.onChange(() => {
    const now = station.session()?.id ?? null;
    const begins = now !== null && now !== last;
    last = now;
    const name = String(router.currentRoute.value.name ?? '');
    if (!begins || !inStudio() || NEVER.includes(name) || station.view().game) return;
    void start().then((to) => {
      if (to && router.currentRoute.value.name === name) void router.push(to);
    });
  });
}
