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
import { extractTorsoAppearance } from '../body/appearance';
import { brightness } from '../body/light';

/** The light in a room changes slowly. */
const LIGHT_EVERY_MS = 1000;

export type AnyDetection = HandDetection | BodyDetection;

export async function createLandmarkerForTask(
  task: LandmarkerTask,
  options: CreateLandmarkerOptions<HandLandmarkerConfig | PoseLandmarkerConfig> & {
    torsoColor?: boolean;
    onLight?: (light: number) => void;
  },
): Promise<LandmarkerHandle<AnyDetection>> {
  if (task === 'hand')
    return createHandLandmarker(options as CreateLandmarkerOptions<HandLandmarkerConfig>);
  const handle = await createBodyLandmarker(
    options as CreateLandmarkerOptions<PoseLandmarkerConfig>,
  );
  if (!options.torsoColor || typeof OffscreenCanvas === 'undefined') return handle;
  let canvas: OffscreenCanvas | undefined;
  let lightAt = -Infinity;
  return {
    ...handle,
    get malformedCount() {
      return handle.malformedCount;
    },
    close: () => handle.close(),
    detect(image, timestampMs, dims) {
      const bodies = handle.detect(image, timestampMs, dims);
      // Also without a body: a dark room is a reason for that.
      const lightDue = !!options.onLight && timestampMs - lightAt >= LIGHT_EVERY_MS;
      if (!(bodies.length || lightDue) || !(image instanceof ImageBitmap)) return bodies;
      try {
        // Use the exact bitmap the detector saw. At 6 Hz the live preview
        // can already show a passer in a different place.
        const scale = Math.min(1, 96 / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        canvas ??= new OffscreenCanvas(width, height);
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return bodies;
        ctx.drawImage(image, 0, 0, width, height);
        const data = ctx.getImageData(0, 0, width, height).data;
        if (lightDue) {
          lightAt = timestampMs;
          options.onLight!(brightness(data));
        }
        return bodies.map((body) => {
          const appearance = extractTorsoAppearance({ data, width, height }, body);
          return appearance ? { ...body, appearance } : body;
        });
      } catch {
        return bodies;
      }
    },
  };
}
