import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
export default defineInfo({
  title: 'Ring Rivals',
  calledAlso: ['rings', 'ring rival', 'ரிங் ரைவல்ஸ்', 'வளையம்'],
  category: 'gaming',
  shelves: ['sports', 'adventure'],
  description: 'Box against a robot: duck and step aside when its glove glows, then punch.',
  descriptionTa: 'ரோபோவுடன் குத்துச்சண்டை: கை ஒளிரும்போது குனியுங்கள், விலகுங்கள். பிறகு குத்துங்கள்.',
  autoResume: true,
  // Played in halls and at parties: people stand behind the player and wave.
  crowd: true,
  order: 4,
  levels: ['easy', 'normal', 'advanced', 'adaptive'],
  players: {
    keys: ['motionplay.ring-rivals'],
    load: async () => (await import('./players')).default,
  },
  // The test app made for this game opens with it (.github/workflows/android.yml).
  featured: import.meta.env.VITE_FEATURED === 'ring-rivals',
  goals: async () => (await import('./goals')).default,
  suits: ['noJump', 'noSquat', 'seated', 'slower'],
  cover,
  coverSmall,
});
