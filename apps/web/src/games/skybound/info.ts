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
  cover,
  coverSmall,
});
