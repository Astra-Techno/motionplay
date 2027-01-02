import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';

export default defineInfo({
  title: 'Motion Warriors',
  calledAlso: ['warriors', 'fight', 'fighting', 'மோஷன் வாரியர்ஸ்', 'சண்டை'],
  category: 'gaming',
  shelves: ['quick', 'adventure'],
  description:
    'One-to-one fighting with your whole body: punch, block, duck and unleash your power. No controller, just you.',
  descriptionTa:
    'முழு உடலாலும் ஒருவருக்கு ஒருவர் சண்டை: குத்துங்கள், தடுங்கள், குனியுங்கள், சக்தியை விடுங்கள். கையில் எதுவும் வேண்டாம்.',
  // Children wander off: the game waits, and goes on by itself when they are back.
  autoResume: true,
  order: 1.5,
  levels: ['easy', 'normal', 'advanced', 'adaptive'],
  players: {
    keys: ['motion-warriors.save'],
    load: async () => (await import('./players')).default,
  },
  goals: async () => (await import('./goals')).default,
  // Blocking and stepping aside answer every blow; nobody has to duck.
  suits: ['noJump', 'noSquat', 'seated', 'slower'],
  cover,
  coverSmall,
});
