/// <reference lib="webworker" />
/**
 * Module worker running one landmarker (hand or body) off the main thread. Receives
 * transferable ImageBitmaps, replies with detections. Uses the ES-module
 * wasm loader (importScripts is unavailable in module workers).
 */
import { TrackingInitError, type LandmarkerHandle } from './handLandmarker';
import { createLandmarkerForTask, type AnyDetection } from './landmarkerTask';
import type { HandDetection } from '../types';
import type { BodyDetection } from '../body/types';
import type { WorkerRequest, WorkerResponse } from './landmarkerProtocol';

const ctx = self as unknown as DedicatedWorkerGlobalScope;
let handle: LandmarkerHandle<AnyDetection> | null = null;
let light: number | undefined;

function post(msg: WorkerResponse): void {
  ctx.postMessage(msg);
}

ctx.onmessage = (ev: MessageEvent<WorkerRequest>): void => {
  const msg = ev.data;
  if (msg.type === 'init') {
    createLandmarkerForTask(msg.task, {
      config: msg.config,
      delegate: msg.delegate,
      allowCpuFallback: msg.allowCpuFallback,
      useModuleLoader: true,
      ...(msg.wasmBasePath ? { wasmBasePath: msg.wasmBasePath } : {}),
      ...(msg.modelPath ? { modelPath: msg.modelPath } : {}),
      ...(msg.torsoColor ? { torsoColor: true, onLight: (v: number) => void (light = v) } : {}),
    }).then(
      (h) => {
        handle = h;
        post({ type: 'ready', delegate: h.delegate, fallbackReason: h.fallbackReason });
      },
      (err: unknown) => {
        const code = err instanceof TrackingInitError ? err.code : 'unknown';
        post({
          type: 'init_error',
          code,
          message: err instanceof Error ? err.message : String(err),
        });
      },
    );
  } else if (msg.type === 'detect') {
    light = undefined;
    try {
      if (!handle) throw new Error('not initialised');
      const detections = handle.detect(msg.image, msg.timestampMs, {
        sourceWidth: msg.sourceWidth,
        sourceHeight: msg.sourceHeight,
      });
      post({
        type: 'result',
        id: msg.id,
        detections: detections as HandDetection[] | BodyDetection[],
        ...(light === undefined ? {} : { light }),
      });
    } catch (err) {
      post({
        type: 'detect_error',
        id: msg.id,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      msg.image.close();
    }
  } else {
    handle?.close();
    handle = null;
  }
};
