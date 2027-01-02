import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Six Ball Challenge',
  calledAlso: ['cricket', 'six ball', 'six balls', 'கிரிக்கெட்', 'கிரிக்கட்', 'சிக்ஸ் பால் சேலஞ்ச்'],
  category: 'gaming',
  shelves: ['quick', 'sports'],
  // True everywhere, also in a hall where no bat is allowed; the game's own title says more.
  description:
    'Cricket in your room: empty hands are enough. Swing as the ring closes on the ball.',
  descriptionTa: 'உங்கள் அறையில் கிரிக்கெட்: கையில் எதுவும் வேண்டாம். வளையம் பந்தின் மேல் சுருங்கும்போது வீசுங்கள்.',
  // The player stands side-on and swings a bat, real or imaginary.
  batting: true,
  levels: ['easy', 'normal', 'advanced', 'adaptive'],
  // Both hands hold a bat, real or not, and wait with it in front of the chest.
  pauseSign: false,
  autoResume: true,
  // Played in halls and at parties: people stand behind the player and wave.
  crowd: true,
  order: 3,
  players: {
    keys: ['cricket.board.v1'],
    load: async () => (await import('./players')).default,
  },
  goals: async () => (await import('./goals')).default,
  suits: ['noJump', 'noSquat', 'slower'],
  cover,
  coverSmall,
});
