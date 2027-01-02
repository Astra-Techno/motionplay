import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';

export default defineInfo({
  title: 'Paint Your World',
  calledAlso: ['paint', 'painting', 'draw', 'பெயின்ட் யுவர் வேர்ல்ட்', 'பெயிண்ட்', 'ஓவியம்', 'வரையலாம்'],
  category: 'relaxation',
  shelves: ['creativity', 'relaxation', 'family'],
  description:
    'Paint with light, create galaxies, grow magical gardens and design beautiful patterns using only your hands.',
  descriptionTa: 'வெறும் கைகளால் ஒளியில் வரையுங்கள்: விண்மீன் மண்டலங்கள், மாயத் தோட்டங்கள், அழகிய கோலங்கள்.',
  // Calm sessions with screens of their own, worked with a hand: no raised hand, no 3-2-1.
  handMenu: true,
  autoResume: true,
  // Painters lean, turn and sit; people stand around them.
  dancing: true,
  crowd: true,
  ownPicture: true,
  players: {
    keys: ['paintworld.settings.v1'],
    load: async () => (await import('./players')).default,
  },
  order: 3,
  // Its own test app opens with it (.github/workflows/paint-your-world.yml).
  featured: import.meta.env.VITE_FEATURED === 'paint-your-world',
  goals: async () => (await import('./goals')).default,
  suits: ['noJump', 'noSquat', 'seated', 'slower'],
  cover,
  coverSmall,
});
