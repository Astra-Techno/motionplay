import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';

export default defineInfo({
  title: 'Motion Warriors',
  category: 'gaming',
  description:
    'One-to-one fighting with your whole body: punch, block, duck and unleash your power. No controller, just you.',
  // Children wander off: the game waits, and goes on by itself when they are back.
  autoResume: true,
  order: 1.5,
  cover,
  coverSmall,
});
