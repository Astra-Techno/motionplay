import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
import { bestKeys } from './play';
export default defineInfo({
  levels: ['easy', 'normal', 'advanced', 'adaptive'],
  title: 'Wall Volley',
  calledAlso: ['volley', 'volleyball', 'wall ball', 'வால் வாலி', 'வாலிபால்', 'சுவர் பந்து'],
  category: 'gaming',
  shelves: ['quick', 'sports', 'family'],
  description:
    'Keep a volleyball rally going against the wall: set, bump, smash and dig, and hit the glowing rings.',
  // No Tamil reader has checked it yet.
  descriptionTa: 'பந்து தரையில் விழாமல் சுவரில் அடித்துக்கொண்டே இருங்கள். ஒளிரும் வளையங்களைக் குறிவையுங்கள்.',
  // Where the player stands moves the character, so the standing spot must not drift.
  positionSteering: true,
  // Children wander off: the game waits, and goes on by itself when they are back.
  autoResume: true,
  order: 1.9,
  players: {
    keys: ['wallvolley.turns.v1', 'wallvolley.profiles.v1', 'wallvolley.teams.v1', ...bestKeys],
    load: async () => (await import('./players')).default,
  },
  goals: async () => (await import('./goals')).default,
  suits: ['noJump', 'noSquat', 'seated', 'slower'],
  cover,
  coverSmall,
});
