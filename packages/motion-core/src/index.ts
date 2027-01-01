/**
 * @mp/motion-core: game-agnostic motion tracking: body moves (`body/`) and hands.
 *
 * Camera frames -> (worker) landmarks -> identity -> features -> gesture FSM /
 * calibration -> One Euro aim filter -> short prediction. See docs/architecture.md.
 */
export * from './types';
export * from './config';
export * from './oneEuro';
export * from './predict';

// Tracking pipeline (createHandTracking, identity, hand features)
export * from './tracking/index';
export * from './body/index';
export * from './tracking/frameScheduler';
export * from './tracking/pipeline';
export * from './tracking/remoteClock';
export * from './tracking/staleGate';
export * from './trackingProfile';
export * from './tracking/handLandmarker';
export * from './tracking/landmarkerClient';
export * from './tracking/handPose';

// Calibration, aim and gestures
export * from './tracking/calibration';
export * from './tracking/filter';
export * from './tracking/aimPipeline';
export * from './tracking/gestureFSM';
export * from './calibration/flow';
export * from './calibration/drill';
export * from './calibration/reach';
