import {
  gamesFromFolders,
  startGameApp,
  type GameDefinition,
  type GameInfo,
} from '@mp/game-kit/app';
import '@mp/game-kit/styles.css';

startGameApp({
  title: 'MotionPlay',
  ...(import.meta.env.VITE_BUILD ? { version: String(import.meta.env.VITE_BUILD) } : {}),
  tagline: 'You are the controller.',
  // Every folder in games/ is a game: nothing to register.
  games: gamesFromFolders(
    import.meta.glob<GameInfo>('./games/*/info.ts', { eager: true, import: 'default' }),
    import.meta.glob<GameDefinition>('./games/*/game.ts', { import: 'default' }),
  ),
  routes: [
    // The daylight arena is a development comparison scene, not a game:
    // dev-only, so production bundles tree-shake it (and its 2 MB HDR) away.
    ...(import.meta.env.DEV
      ? [{ path: '/arena', component: () => import('./arena/Arena.vue') }]
      : []),
    { path: '/body', redirect: () => ({ path: '/', query: {} }) },
    // Hand tracking, kept for comparison; not linked from the menu.
    { path: '/playground', component: () => import('./pages/PlaygroundPage.vue') },
  ],
});
