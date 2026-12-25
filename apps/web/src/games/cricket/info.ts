import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Cricket Swing Test',
  description:
    'Six balls and no bat: hold an imaginary one in both hands and swing as the ring closes.',
  // The player stands side-on and swings an imaginary bat.
  batting: true,
  autoResume: true,
  order: 3,
  cover,
  coverSmall,
});
