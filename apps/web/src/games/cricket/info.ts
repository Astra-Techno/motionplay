import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Six Ball Challenge',
  description:
    'Cricket without a bat: hold an imaginary one in both hands and swing as the ring closes.',
  // The player stands side-on and swings an imaginary bat.
  batting: true,
  autoResume: true,
  // Played in halls and at parties: people stand behind the player and wave.
  crowd: true,
  order: 3,
  cover,
  coverSmall,
});
