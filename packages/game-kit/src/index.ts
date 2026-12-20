/** @mp/game-kit: everything a game needs. See docs/new-game.md. */
// Vite can evaluate eagerly discovered game info before the app entry point.
import './zodConfig';
export * from './game/types';
export { logicalToWorld, WORLD_HEIGHT, WORLD_WIDTH } from './stage/logicalToWorld';
export type { Stage } from './stage/createStage';
export { createBodyFigure, type BodyFigure } from './body/bodyFigure';
export { createHero, type Hero, type HeroOptions } from './body/hero';
export { loadModel } from './stage/loadModel';
export { createRoom } from './stage/room';
export { MOVES, moveKey, type MoveKey } from './body/moves';
export type { BodyEvent, BodyMove, BodySide, BodyState, SessionPhase } from '@mp/motion-core';
export { enableHavokPhysics } from './stage/physics';
