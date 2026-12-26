/** @mp/game-kit: everything a game needs. See docs/new-game.md. */
// Vite can evaluate eagerly discovered game info before the app entry point.
import './zodConfig';
export * from './game/types';
export type { Band, Note, Part, Song } from './game/band';
export { logicalToWorld, WORLD_HEIGHT, WORLD_WIDTH } from './stage/logicalToWorld';
export type { Stage } from './stage/createStage';
export { createBodyFigure, type BodyFigure } from './body/bodyFigure';
export { createHero, type Hero, type HeroOptions } from './body/hero';
export { loadModel } from './stage/loadModel';
export { createRoom } from './stage/room';
export { MOVES, moveKey, type MoveKey } from './body/moves';
export type {
  BatLook,
  BatState,
  BattingState,
  BodyEvent,
  BodyMove,
  BodyPlacement,
  BodySide,
  BodySkeleton,
  BodyState,
  SessionPhase,
  SwingReading,
  SwingStroke,
} from '@mp/motion-core';
export { default as PositionGuide } from './body/PositionGuide.vue';
export { guideView, type GuideView, type GuideLevel } from './body/positionGuide';
export { usePlacement } from './composables/usePlacement';
export { useQrDataUrl } from './composables/useQrDataUrl';
export { vFitScreen, fitElement, MIN_FIT_SCALE } from './composables/fitScreen';
export { usePlayerPhoto, headBox, type PictureBox, type TakePhoto } from './body/photo';
export { getVoice, type Voice, type ListenOptions } from './input/voice';
export { enableHavokPhysics } from './stage/physics';
export { cleanName, nameFromSpeech, nameLength } from './players/names';
export { useRemoteRows } from './composables/useRemoteRows';
