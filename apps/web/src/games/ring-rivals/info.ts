import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Ring Rivals',
  category: 'gaming',
  description: 'Box against a robot: duck and step aside when its glove glows, then punch.',
  autoResume: true,
  // Played in halls and at parties: people stand behind the player and wave.
  crowd: true,
  order: 4,
  // The test app made for this game opens with it (.github/workflows/android.yml).
  featured: import.meta.env.VITE_FEATURED === 'ring-rivals',
  cover,
  coverSmall,
});
