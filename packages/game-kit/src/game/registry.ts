/** Finds the games of an app. Each folder with an `info.ts` and a `game.ts` is one game. */
import { inject, type InjectionKey } from 'vue';
import type { GameDefinition, GameEntry, GameInfo } from './types';

export function gamesFromFolders(
  infos: Readonly<Record<string, GameInfo>>,
  games: Readonly<Record<string, () => Promise<GameDefinition>>>,
): GameEntry[] {
  return Object.entries(infos)
    .map(([path, info]) => {
      const folder = path.replace(/\/info\.ts$/, '');
      const id = folder.split('/').at(-1)!;
      if (!/^[a-z0-9-]+$/.test(id) || id === 'setup') {
        throw new Error(`Game folder "${id}": use small letters, numbers and dashes only.`);
      }
      const load = games[`${folder}/game.ts`];
      if (!load) throw new Error(`Game "${id}" has no game.ts.`);
      return { ...info, id, load };
    })
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.title.localeCompare(b.title));
}

export interface AppInfo {
  readonly title: string;
  readonly tagline: string;
  readonly games: readonly GameEntry[];
  /** Shown in the settings, so a test can say what it tested. */
  readonly version?: string;
}

export const APP_INFO: InjectionKey<AppInfo> = Symbol('game-kit app');

export function useAppInfo(): AppInfo {
  const info = inject(APP_INFO);
  if (!info) throw new Error('Use startGameApp() to start the app.');
  return info;
}
