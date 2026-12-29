import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';

export default defineInfo({
  title: 'Paint Your World',
  category: 'relaxation',
  description:
    'Transform your movements into breathtaking digital artwork. Paint with light, create galaxies, grow magical gardens and design beautiful patterns using only your hands.',
  // Calm sessions with screens of their own, worked with a hand: no raised hand, no 3-2-1.
  handMenu: true,
  autoResume: true,
  // Painters lean, turn and sit; people stand around them.
  dancing: true,
  crowd: true,
  ownPicture: true,
  order: 3,
  cover,
  coverSmall,
});
