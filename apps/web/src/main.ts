import {
  BRAND,
  gamesFromFolders,
  startGameApp,
  type GameDefinition,
  type GameInfo,
} from '@mp/game-kit/app';
import '@mp/game-kit/styles.css';

startGameApp({
  title: BRAND.name,
  ...(import.meta.env.VITE_BUILD ? { version: String(import.meta.env.VITE_BUILD) } : {}),
  tagline: BRAND.tagline,
  // Every folder in games/ is a game: nothing to register.
  games: gamesFromFolders(
    import.meta.glob<GameInfo>('./games/*/info.ts', { eager: true, import: 'default' }),
    import.meta.glob<GameDefinition>('./games/*/game.ts', { import: 'default' }),
  ),
  routes: [
    // The daylight arena is a development comparison scene, not a game:
    // dev-only, so production bundles tree-shake it (and its 2 MB HDR) away.
    // The hand tracking of before is kept for comparison and its tests, in the same way.
    ...(import.meta.env.DEV
      ? [
          { path: '/arena', component: () => import('./arena/Arena.vue') },
          { path: '/playground', component: () => import('./pages/PlaygroundPage.vue') },
        ]
      : []),
    { path: '/body', redirect: () => ({ path: '/', query: {} }) },
  ],
});
