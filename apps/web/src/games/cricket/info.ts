import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Six Ball Challenge',
  category: 'gaming',
  description:
    'Cricket in your room: hold a light bat, a stick or nothing at all, and swing as the ring closes.',
  // The player stands side-on and swings a bat, real or imaginary.
  batting: true,
  autoResume: true,
  // Played in halls and at parties: people stand behind the player and wave.
  crowd: true,
  order: 3,
  players: {
    keys: ['cricket.board.v1'],
    load: async () => (await import('./players')).default,
  },
  cover,
  coverSmall,
});
