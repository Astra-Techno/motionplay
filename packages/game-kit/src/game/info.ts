/**
 * For a game's `info.ts` alone. The menu loads these files of all games at once, so nothing with the
 * 3D engine may come along: importing from '@mp/game-kit' itself would bring 2.5 MB of it.
 */
export { defineInfo } from './types';
export type { GameInfo } from './types';
