import { defineInfo } from '@mp/game-kit';
import cover from './cover.jpg';
import coverSmall from './cover-small.jpg';
import { laneEdge } from './run';
export default defineInfo({
  title: 'Skybound',
  category: 'gaming',
  description:
    'Race across a broken jungle bridge. Change lanes, leap across gaps and slide under gates.',
  // Play asks for the keyboard, the webcam or a phone. The keyboard still starts instantly.
  instantKeyboard: true,
  positionSteering: true,
  protectPlayer: true,
  positionGuide: { laneEdge },
  order: 1.85,
  players: {
    keys: [
      'skybound.party.v1',
      'skybound.party.photos.v1',
      'skybound.distance.v1',
      'skybound.easy.v1',
    ],
    load: async () => (await import('./players')).default,
  },
  cover,
  coverSmall,
});
