import { defineInfo } from '@mp/game-kit/info';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
import { bestKeys } from './bests';
import { laneEdge } from './run';
export default defineInfo({
  title: 'Skybound',
  calledAlso: ['sky bound', 'flying', 'ஸ்கைபவுண்ட்', 'ஸ்கை பவுண்ட்'],
  category: 'gaming',
  shelves: ['quick', 'adventure', 'family'],
  description:
    'Race across a broken jungle bridge. Change lanes, leap across gaps and slide under gates.',
  descriptionTa:
    'உடைந்த காட்டுப் பாலத்தில் ஓடுங்கள். பாதை மாறுங்கள், பள்ளத்தைத் தாண்டுங்கள், வாசலுக்குக் கீழே சறுக்குங்கள்.',
  // Play asks for the keyboard, the webcam or a phone. The keyboard still starts instantly.
  instantKeyboard: true,
  positionSteering: true,
  protectPlayer: true,
  positionGuide: { laneEdge },
  order: 1.85,
  levels: ['easy', 'normal', 'advanced', 'adaptive'],
  players: {
    keys: ['skybound.party.v1', 'skybound.party.photos.v1', 'skybound.progress.v1', ...bestKeys],
    load: async () => (await import('./players')).default,
  },
  goals: async () => (await import('./goals')).default,
  suits: ['noJump', 'noSquat', 'seated', 'slower'],
  cover,
  coverSmall,
});
