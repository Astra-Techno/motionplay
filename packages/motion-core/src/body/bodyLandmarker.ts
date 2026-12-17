/** MediaPipe Pose Landmarker: local model, output mapped to `BodyDetection`. */
import {
  createLandmarker,
  type CreateLandmarkerOptions,
  type LandmarkerHandle,
  type PoseLandmarkerConfig,
  type RawPosePoint,
  type RawPoseResult,
  type SourceDims,
} from '../tracking/handLandmarker';
import { BODY_LANDMARK_COUNT, type BodyDetection, type BodyLandmark } from './types';

export const DEFAULT_BODY_MODEL_PATH = '/models/pose_landmarker_lite.task';

function toBody(raw: readonly RawPosePoint[]): BodyLandmark[] | null {
  if (raw.length !== BODY_LANDMARK_COUNT) return null;
  const out: BodyLandmark[] = [];
  for (const p of raw) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return null;
    const v = p.visibility ?? 0;
    out.push({ x: p.x, y: p.y, z: p.z, visibility: Number.isFinite(v) ? v : 0 });
  }
  return out;
}

/** Bodies without 33 finite points are skipped and counted. */
export function mapPoseResult(
  result: RawPoseResult,
  timestampMs: number,
  dims: SourceDims,
): { detections: BodyDetection[]; malformed: number } {
  const detections: BodyDetection[] = [];
  let malformed = 0;
  result.landmarks.forEach((raw, i) => {
    const landmarks = toBody(raw);
    if (!landmarks) {
      malformed++;
      return;
    }
    const worldRaw = result.worldLandmarks?.[i];
    const world = worldRaw ? toBody(worldRaw) : null;
    detections.push({
      timestampMs,
      landmarks,
      ...(world ? { worldLandmarks: world } : {}),
      sourceWidth: dims.sourceWidth,
      sourceHeight: dims.sourceHeight,
    });
  });
  return { detections, malformed };
}

export function createBodyLandmarker(
  options: CreateLandmarkerOptions<PoseLandmarkerConfig>,
): Promise<LandmarkerHandle<BodyDetection>> {
  return createLandmarker(options, DEFAULT_BODY_MODEL_PATH, mapPoseResult, (api, fileset, o) => {
    if (!api.createPoseLandmarker) throw new Error('body model not supported by this build');
    return api.createPoseLandmarker(fileset, o);
  });
}
