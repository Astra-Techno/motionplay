/** Picks the model for a tracking task. The rest of the pipeline does not care which one runs. */
import type { HandDetection } from '../types';
import type { BodyDetection } from '../body/types';
import { createBodyLandmarker } from '../body/bodyLandmarker';
import {
  createHandLandmarker,
  type CreateLandmarkerOptions,
  type HandLandmarkerConfig,
  type LandmarkerHandle,
  type PoseLandmarkerConfig,
} from './handLandmarker';
import type { LandmarkerTask } from './landmarkerProtocol';

export type AnyDetection = HandDetection | BodyDetection;

export function createLandmarkerForTask(
  task: LandmarkerTask,
  options: CreateLandmarkerOptions<HandLandmarkerConfig | PoseLandmarkerConfig>,
): Promise<LandmarkerHandle<AnyDetection>> {
  return task === 'body'
    ? createBodyLandmarker(options as CreateLandmarkerOptions<PoseLandmarkerConfig>)
    : createHandLandmarker(options as CreateLandmarkerOptions<HandLandmarkerConfig>);
}
