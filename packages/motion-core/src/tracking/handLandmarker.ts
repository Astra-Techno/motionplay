/**
 * MediaPipe Hand Landmarker wrapper (blueprint §6.1). Loads only local assets
 * (/wasm, /models), maps raw model output to the frozen HandDetection type and
 * guarantees strictly increasing timestamps for detectForVideo.
 *
 * No mirroring happens here and no per-landmark confidence is invented: the
 * only score is the handedness classification score.
 */
import type { Landmark } from '../types';
import { isHandLandmarks, type HandDetection, type HandLandmarks } from '../types';
import type { TrackingConfig } from '../config';

export type HandLandmarkerConfig = Pick<
  TrackingConfig,
  'numHands' | 'minDetectionConfidence' | 'minPresenceConfidence' | 'minTrackingConfidence'
>;

export type PoseLandmarkerConfig = Pick<
  TrackingConfig,
  'minDetectionConfidence' | 'minPresenceConfidence' | 'minTrackingConfidence'
> & { readonly numPoses: number };

export type Delegate = 'GPU' | 'CPU';

export type TrackingInitErrorCode =
  | 'wasm_load_failed'
  | 'model_load_failed'
  | 'gpu_unavailable'
  | 'worker_failed'
  | 'unsupported'
  | 'unknown';

export class TrackingInitError extends Error {
  readonly code: TrackingInitErrorCode;
  constructor(code: TrackingInitErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'TrackingInitError';
    this.code = code;
  }
}

/** Raw shapes of HandLandmarkerResult that this wrapper reads (subset of the real type). */
export interface RawHandResult {
  readonly landmarks: readonly (readonly { x: number; y: number; z: number }[])[];
  readonly worldLandmarks?: readonly (readonly { x: number; y: number; z: number }[])[];
  readonly handedness: readonly (readonly { score: number; categoryName: string }[])[];
}

export interface RawLandmarker {
  detectForVideo(image: unknown, timestampMs: number): RawHandResult;
  close(): void;
}

/** Raw shape of PoseLandmarkerResult that the body mapper reads (subset of the real type). */
export interface RawPoseResult {
  readonly landmarks: readonly (readonly RawPosePoint[])[];
  readonly worldLandmarks?: readonly (readonly RawPosePoint[])[];
}
export interface RawPosePoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly visibility?: number;
}

/** A created model, whatever it detects. */
export interface RawModel<R> {
  detectForVideo(image: unknown, timestampMs: number): R;
  close(): void;
}

export interface WasmFilesetLike {
  wasmLoaderPath: string;
  wasmBinaryPath: string;
}

/** Thin seam over @mediapipe/tasks-vision so tests can stub it. */
export interface VisionApi {
  forVisionTasks(basePath: string, useModule: boolean): Promise<WasmFilesetLike>;
  createHandLandmarker(
    fileset: WasmFilesetLike,
    options: {
      modelPath: string;
      delegate: Delegate;
      config: HandLandmarkerConfig;
    },
  ): Promise<RawLandmarker>;
  createPoseLandmarker?(
    fileset: WasmFilesetLike,
    options: {
      modelPath: string;
      delegate: Delegate;
      config: PoseLandmarkerConfig;
    },
  ): Promise<RawModel<RawPoseResult>>;
}

export async function loadVisionApi(): Promise<VisionApi> {
  const mp = await import('@mediapipe/tasks-vision');
  return {
    forVisionTasks: (basePath, useModule) => mp.FilesetResolver.forVisionTasks(basePath, useModule),
    createHandLandmarker: (fileset, o) =>
      mp.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: o.modelPath, delegate: o.delegate },
        runningMode: 'VIDEO',
        numHands: o.config.numHands,
        minHandDetectionConfidence: o.config.minDetectionConfidence,
        minHandPresenceConfidence: o.config.minPresenceConfidence,
        minTrackingConfidence: o.config.minTrackingConfidence,
      }),
    createPoseLandmarker: (fileset, o) =>
      mp.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: o.modelPath, delegate: o.delegate },
        runningMode: 'VIDEO',
        numPoses: o.config.numPoses,
        minPoseDetectionConfidence: o.config.minDetectionConfidence,
        minPosePresenceConfidence: o.config.minPresenceConfidence,
        minTrackingConfidence: o.config.minTrackingConfidence,
      }),
  };
}

export interface CreateLandmarkerOptions<C> {
  config: C;
  /** Preferred delegate (default 'GPU'). */
  delegate?: Delegate;
  /** If the preferred GPU delegate fails, retry on CPU (default true). */
  allowCpuFallback?: boolean;
  /**
   * Load the ES-module wasm loader (vision_wasm_module_internal.js). Required in a
   * module Worker, where the classic loader (importScripts) is unavailable.
   * Main thread uses the classic script-tag loader.
   */
  useModuleLoader?: boolean;
  wasmBasePath?: string;
  modelPath?: string;
  api?: VisionApi;
}

export type CreateHandLandmarkerOptions = CreateLandmarkerOptions<HandLandmarkerConfig>;

export interface SourceDims {
  readonly sourceWidth: number;
  readonly sourceHeight: number;
}

export interface LandmarkerHandle<D> {
  /** Delegate that actually runs. */
  readonly delegate: Delegate;
  /** Why GPU was not used, if a fallback happened. */
  readonly fallbackReason: string | null;
  /** Hands or bodies rejected so far because the model output was malformed. */
  readonly malformedCount: number;
  detect(image: unknown, timestampMs: number, dims?: SourceDims): D[];
  close(): void;
}

export type HandLandmarkerHandle = LandmarkerHandle<HandDetection>;

export const DEFAULT_WASM_BASE_PATH = '/wasm';
export const DEFAULT_MODEL_PATH = '/models/hand_landmarker.task';

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function classify(err: unknown, delegate: Delegate): TrackingInitError {
  if (err instanceof TrackingInitError) return err;
  const msg = messageOf(err);
  if (/wasm|\.js\b|script|import|loader|module/i.test(msg) && !/model|\.task/i.test(msg)) {
    return new TrackingInitError('wasm_load_failed', msg, { cause: err });
  }
  if (/model|\.task|fetch|404|network|load/i.test(msg)) {
    return new TrackingInitError('model_load_failed', msg, { cause: err });
  }
  if (delegate === 'GPU' && /gpu|webgl|egl|gl\b|canvas/i.test(msg)) {
    return new TrackingInitError('gpu_unavailable', msg, { cause: err });
  }
  return new TrackingInitError('unknown', msg, { cause: err });
}

function toLandmarks(raw: readonly { x: number; y: number; z: number }[]): HandLandmarks | null {
  const out: Landmark[] = [];
  for (const p of raw) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) return null;
    out.push({ x: p.x, y: p.y, z: p.z });
  }
  return isHandLandmarks(out) ? out : null;
}

/**
 * Maps one model result to detections. Malformed hands (not 21 finite landmarks,
 * missing or unknown handedness, bad score) are skipped and counted.
 */
export function mapHandResult(
  result: RawHandResult,
  timestampMs: number,
  dims: SourceDims,
): { detections: HandDetection[]; malformed: number } {
  const detections: HandDetection[] = [];
  let malformed = 0;
  for (let i = 0; i < result.landmarks.length; i++) {
    const lm = toLandmarks(result.landmarks[i] ?? []);
    const cat = result.handedness[i]?.[0];
    if (
      !lm ||
      !cat ||
      (cat.categoryName !== 'Left' && cat.categoryName !== 'Right') ||
      !Number.isFinite(cat.score) ||
      cat.score < 0 ||
      cat.score > 1
    ) {
      malformed++;
      continue;
    }
    const worldRaw = result.worldLandmarks?.[i];
    const world = worldRaw ? toLandmarks(worldRaw) : null;
    detections.push({
      timestampMs,
      landmarks: lm,
      ...(world ? { worldLandmarks: world } : {}),
      handedness: cat.categoryName,
      confidence: cat.score,
      sourceWidth: dims.sourceWidth,
      sourceHeight: dims.sourceHeight,
    });
  }
  return { detections, malformed };
}

function dimsOf(image: unknown): SourceDims {
  const i = image as Record<string, unknown>;
  const num = (k: string): number | undefined => (typeof i[k] === 'number' ? i[k] : undefined);
  return {
    sourceWidth: num('videoWidth') ?? num('displayWidth') ?? num('width') ?? 0,
    sourceHeight: num('videoHeight') ?? num('displayHeight') ?? num('height') ?? 0,
  };
}

export function createHandLandmarker(
  options: CreateHandLandmarkerOptions,
): Promise<HandLandmarkerHandle> {
  return createLandmarker(options, DEFAULT_MODEL_PATH, mapHandResult, (api, fileset, o) =>
    api.createHandLandmarker(fileset, o),
  );
}

/** Shared creation: local wasm, GPU with CPU fallback, increasing timestamps, warm-up frame. */
export async function createLandmarker<C, R, D>(
  options: CreateLandmarkerOptions<C>,
  defaultModelPath: string,
  map: (result: R, timestampMs: number, dims: SourceDims) => { detections: D[]; malformed: number },
  build: (
    api: VisionApi,
    fileset: WasmFilesetLike,
    o: { modelPath: string; delegate: Delegate; config: C },
  ) => Promise<RawModel<R>>,
): Promise<LandmarkerHandle<D>> {
  const preferred: Delegate = options.delegate ?? 'GPU';
  const allowFallback = options.allowCpuFallback ?? true;
  const modelPath = options.modelPath ?? defaultModelPath;

  let api: VisionApi;
  let fileset: WasmFilesetLike;
  try {
    api = options.api ?? (await loadVisionApi());
    fileset = await api.forVisionTasks(
      options.wasmBasePath ?? DEFAULT_WASM_BASE_PATH,
      options.useModuleLoader ?? false,
    );
  } catch (err) {
    throw new TrackingInitError('wasm_load_failed', messageOf(err), { cause: err });
  }

  const create = (delegate: Delegate): Promise<RawModel<R>> =>
    build(api, fileset, { modelPath, delegate, config: options.config });

  let delegate: Delegate = preferred;
  let fallbackReason: string | null = null;
  let landmarker: RawModel<R>;
  try {
    landmarker = await create(preferred);
  } catch (err) {
    if (preferred === 'GPU' && allowFallback) {
      fallbackReason = messageOf(err);
      delegate = 'CPU';
      try {
        landmarker = await create('CPU');
      } catch (err2) {
        throw classify(err2, 'CPU');
      }
    } else {
      const e = classify(err, preferred);
      throw preferred === 'GPU' && e.code === 'unknown'
        ? new TrackingInitError('gpu_unavailable', e.message, { cause: err })
        : e;
    }
  }

  let lastTs = -1;
  let malformedCount = 0;
  let closed = false;

  // MediaPipe's WebGL GPU delegate compiles shaders lazily on the first detectForVideo()
  // call (up to ~10 s on ANGLE/D3D11). Run one tiny dummy frame during init so live
  // tracking does not appear frozen when the player raises their hands.
  if (!options.api && delegate === 'GPU' && typeof OffscreenCanvas !== 'undefined') {
    try {
      const oc = new OffscreenCanvas(16, 16);
      const ctx = oc.getContext('2d');
      ctx?.fillRect(0, 0, 16, 16);
      lastTs = 0;
      landmarker.detectForVideo(oc, 0);
    } catch {
      // Best-effort warmup; real frames will still proceed.
    }
  }

  return {
    delegate,
    fallbackReason,
    get malformedCount() {
      return malformedCount;
    },
    detect(image, timestampMs, dims) {
      if (closed) throw new Error('Landmarker is closed');
      // MediaPipe requires strictly increasing integer-ms timestamps in VIDEO mode.
      const mpTs = Math.max(Math.floor(timestampMs), lastTs + 1);
      lastTs = mpTs;
      const result = landmarker.detectForVideo(image, mpTs);
      const mapped = map(result, timestampMs, dims ?? dimsOf(image));
      malformedCount += mapped.malformed;
      return mapped.detections;
    },
    close() {
      if (closed) return;
      closed = true;
      landmarker.close();
    },
  };
}
