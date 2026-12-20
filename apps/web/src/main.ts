import {
  gamesFromFolders,
  startGameApp,
  type GameDefinition,
  type GameInfo,
} from '@mp/game-kit/app';
import '@mp/game-kit/styles.css';

startGameApp({
  title: 'MotionPlay',
  tagline: 'Jump, dodge, punch and kick to play.',
  // Every folder in games/ is a game: nothing to register.
  games: gamesFromFolders(
    import.meta.glob<GameInfo>('./games/*/info.ts', { eager: true, import: 'default' }),
    import.meta.glob<GameDefinition>('./games/*/game.ts', { import: 'default' }),
  ),
  routes: [
    { path: '/arena', component: () => import('./arena/Arena.vue') },
    { path: '/body', redirect: (to) => ({ path: '/play/practice', query: to.query }) },
    // Hand tracking, kept for comparison; not linked from the menu.
    { path: '/playground', component: () => import('./pages/PlaygroundPage.vue') },
  ],
});
