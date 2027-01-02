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
export {
  Pool,
  addDistanceLOD,
  applyTrimSheet,
  freezeStatic,
  lodTierScale,
  makeBillboard,
  optimiseScene,
  quantizePositions,
  quantizeUnit,
  dequantizeUnit,
  scatter,
  trimRect,
  type OptimiseReport,
  type ScatterPoint,
  type TrimRect,
} from './stage/optimise';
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
  CalibrationReport,
  BodyState,
  SessionPhase,
  SwingReading,
  SwingStroke,
} from '@mp/motion-core';
export { default as PositionGuide } from './body/PositionGuide.vue';
export { guideView, type GuideView, type GuideLevel } from './body/positionGuide';
export { usePlacement } from './composables/usePlacement';
export { default as CameraHelp } from './body/CameraHelp.vue';
export {
  CAMERA_HELP_KEY,
  noCameraHelp,
  useCameraHelp,
  type CameraHelp as CameraHelpView,
} from './composables/useCameraHelp';
export { default as CalibrationOutline } from './calibration/CalibrationOutline.vue';
export { useCalibration, type CalibrationView } from './calibration/useCalibration';
export { exportDiagnostics, type DiagnosticsExport } from './diag/collector';
export { useQrDataUrl } from './composables/useQrDataUrl';
export { vFitScreen, fitElement, MIN_FIT_SCALE } from './composables/fitScreen';
export { usePlayerPhoto, headBox, type PictureBox, type TakePhoto } from './body/photo';
export { getVoice, type Voice, type ListenOptions } from './input/voice';
export * from './voice';
export type { RecordOptions, Studio } from './studio/studio';
export type { ClipFormat, ClipSize } from './studio/clip';
export type { Clip } from './studio/recorder';
export type { SongProblem } from './studio/song';
export { enableHavokPhysics } from './stage/physics';
export { cleanName, nameFromSpeech, nameLength } from './players/names';
/** Choosing with a hand that rests on a button; the menus use it, and a game with own screens may. */
export { Dwell, buttonAt, type Box } from './hands/dwell';
export { useRemoteRows } from './composables/useRemoteRows';
export { nothingFocused } from './composables/remoteFocus';
export type { PlayerRecords } from './store/players';
export { EVENING_GAP_MS, stillToday } from './store/today';
export { BRAND } from './brand';
export { chooseLanguage, chosenLanguage, language } from './i18n';
/** Exhibition mode: no names, no photos, nobody at the remote. */
export { exhibition } from './exhibition/store';
export {
  changeStyle,
  defaultStyle,
  PLAY_LEVELS,
  playStyle,
  type PlayLevel,
  type PlayStyle,
} from './player/style';
/** Who plays: keep what belongs to one player under `currentPlayer.id` ('guest' without a player). */
export {
  choosePlayer,
  currentPlayer,
  newPlayerIn,
  onPlayerSwitch,
  type CurrentPlayer,
} from './profiles/store';
export {
  lastRoundReport,
  onRoundReport,
  type RoundEnd,
  type RoundReport,
  type RoundResult,
} from './game/report';
/** A game's own words in two languages, and the settings it keeps. */
export { inWords, withTamil } from './i18n';
export { createStore, type LocalStore } from './store/local';
/** What a player can reach in a game: its `goals.ts`, and whether an extra of it is there. */
export { defineGoals, type GameGoals } from './progress/types';
export { hasExtra } from './progress/store';
