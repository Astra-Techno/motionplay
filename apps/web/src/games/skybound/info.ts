import { defineInfo } from '@mp/game-kit';
import cover from '../hop-kingdom/art/valley.png';
import { laneEdge } from './run';
export default defineInfo({
  title: 'Skybound',
  description:
    'Race across a crumbling aqueduct. Change lanes, leap across gaps and slide under gates.',
  // Play asks for the keyboard, the webcam or a phone. The keyboard still starts instantly.
  instantKeyboard: true,
  positionSteering: true,
  positionGuide: { laneEdge },
  order: 1.85,
  cover,
  coverSmall: cover,
});
