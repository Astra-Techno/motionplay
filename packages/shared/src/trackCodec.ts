/**
 * Compact encoding of tracking results for the `track` message (phone -> host).
 *
 * The phone runs the tracking model itself and sends only landmark numbers, never video.
 * Values are fixed-point int16 (1/10000 units), little-endian, base64. One body with its
 * 3D points is 528 bytes (704 base64 characters); two hands are 512 bytes.
 *
 * Layout per detection:
 * - body: 33 x (x, y, z, visibility), then, if `world`, 33 x (x, y, z, visibility) in metres.
 * - hand: (handedness 0 = Left / 1 = Right, confidence), 21 x (x, y, z), then, if `world`,
 *   21 x (x, y, z) in metres.
 *
 * Pure: no DOM or Node APIs beyond `btoa`/`atob` (present in browsers and Node 18+).
 */

/** What the phone tracks. */
export const TRACK_TASKS = ['body', 'hand'] as const;
export type TrackTask = (typeof TRACK_TASKS)[number];

/** Fixed-point scale: 1 unit = 1/10000. */
export const TRACK_SCALE = 10_000;
const INT16_MAX = 32_767;

export const TRACK_BODY_POINTS = 33;
export const TRACK_HAND_POINTS = 21;
/** At most this many detections per message (one body, two hands). */
export const TRACK_MAX_DETECTIONS: Readonly<Record<TrackTask, number>> = { body: 1, hand: 2 };

/** A landmark as the model reports it. `visibility` is used for bodies only. */
export interface TrackPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly visibility?: number;
}

export interface TrackBody {
  readonly landmarks: readonly TrackPoint[];
  readonly worldLandmarks?: readonly TrackPoint[];
}

export interface TrackHand {
  readonly handedness: 'Left' | 'Right';
  readonly confidence: number;
  readonly landmarks: readonly TrackPoint[];
  readonly worldLandmarks?: readonly TrackPoint[];
}

export type TrackDetections =
  | { readonly task: 'body'; readonly detections: readonly TrackBody[] }
  | { readonly task: 'hand'; readonly detections: readonly TrackHand[] };

/** Encoded form carried by the `track` message. */
export interface EncodedTrack {
  /** Number of detections. */
  readonly n: number;
  /** True if every detection carries its 3D (world) points. */
  readonly wl: boolean;
  /** base64 of the int16 values. Empty when n is 0. */
  readonly d: string;
}

/** Longest `d` the protocol accepts (two hands with world points, plus room). */
export const TRACK_MAX_DATA_LENGTH = 1400;

function valuesPerDetection(task: TrackTask, world: boolean): number {
  return task === 'body'
    ? TRACK_BODY_POINTS * 4 * (world ? 2 : 1)
    : 2 + TRACK_HAND_POINTS * 3 * (world ? 2 : 1);
}

/** Bytes of int16 data for `n` detections. */
export function trackDataBytes(task: TrackTask, n: number, world: boolean): number {
  return n * valuesPerDetection(task, world) * 2;
}

function toFixed(value: number | undefined): number {
  const v = Math.round((Number.isFinite(value) ? (value as number) : 0) * TRACK_SCALE);
  return v > INT16_MAX ? INT16_MAX : v < -INT16_MAX ? -INT16_MAX : v;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x2000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x2000));
  }
  return btoa(bin);
}

function base64ToBytes(text: string): Uint8Array | null {
  let bin: string;
  try {
    bin = atob(text);
  } catch {
    return null;
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Packs detections. Detections beyond {@link TRACK_MAX_DETECTIONS} and ones with the wrong
 * number of points are skipped. World points are sent only if every detection has them.
 */
export function encodeTrack(input: TrackDetections): EncodedTrack {
  const limit = TRACK_MAX_DETECTIONS[input.task];
  const points = input.task === 'body' ? TRACK_BODY_POINTS : TRACK_HAND_POINTS;
  const list = (input.detections as readonly (TrackBody | TrackHand)[])
    .filter((d) => d.landmarks.length === points)
    .slice(0, limit);
  if (list.length === 0) return { n: 0, wl: false, d: '' };
  const world = list.every((d) => d.worldLandmarks?.length === points);
  const values = new Int16Array(list.length * valuesPerDetection(input.task, world));
  let i = 0;
  const put = (p: TrackPoint, withVisibility: boolean): void => {
    values[i++] = toFixed(p.x);
    values[i++] = toFixed(p.y);
    values[i++] = toFixed(p.z);
    if (withVisibility) values[i++] = toFixed(Math.min(1, Math.max(0, p.visibility ?? 0)));
  };
  for (const det of list) {
    const body = input.task === 'body';
    if (!body) {
      const hand = det as TrackHand;
      values[i++] = hand.handedness === 'Right' ? 1 : 0;
      values[i++] = toFixed(Math.min(1, Math.max(0, hand.confidence)));
    }
    for (const p of det.landmarks) put(p, body);
    if (world) for (const p of det.worldLandmarks ?? []) put(p, body);
  }
  // Int16Array is platform-endian; write little-endian explicitly.
  const bytes = new Uint8Array(values.length * 2);
  const view = new DataView(bytes.buffer);
  values.forEach((v, k) => view.setInt16(k * 2, v, true));
  return { n: list.length, wl: world, d: bytesToBase64(bytes) };
}

/**
 * Unpacks a `track` payload. Returns null if the data does not have exactly the size `n`,
 * `wl` and the task imply, so a damaged or hostile message is dropped as a whole.
 */
export function decodeTrack(task: TrackTask, encoded: EncodedTrack): TrackDetections | null {
  const { n, wl } = encoded;
  if (!Number.isInteger(n) || n < 0 || n > TRACK_MAX_DETECTIONS[task]) return null;
  if (n === 0) return encoded.d === '' ? emptyDetections(task) : null;
  const bytes = base64ToBytes(encoded.d);
  if (!bytes || bytes.length !== trackDataBytes(task, n, wl)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let i = 0;
  const next = (): number => view.getInt16(2 * i++, true) / TRACK_SCALE;
  const read = (count: number, withVisibility: boolean): TrackPoint[] => {
    const out: TrackPoint[] = [];
    for (let k = 0; k < count; k++) {
      const x = next();
      const y = next();
      const z = next();
      out.push(withVisibility ? { x, y, z, visibility: next() } : { x, y, z });
    }
    return out;
  };
  if (task === 'body') {
    const detections: TrackBody[] = [];
    for (let k = 0; k < n; k++) {
      const landmarks = read(TRACK_BODY_POINTS, true);
      detections.push(
        wl ? { landmarks, worldLandmarks: read(TRACK_BODY_POINTS, true) } : { landmarks },
      );
    }
    return { task, detections };
  }
  const detections: TrackHand[] = [];
  for (let k = 0; k < n; k++) {
    const side = view.getInt16(2 * i++, true);
    if (side !== 0 && side !== 1) return null;
    const confidence = next();
    const landmarks = read(TRACK_HAND_POINTS, false);
    const handedness = side === 1 ? 'Right' : 'Left';
    detections.push(
      wl
        ? { handedness, confidence, landmarks, worldLandmarks: read(TRACK_HAND_POINTS, false) }
        : { handedness, confidence, landmarks },
    );
  }
  return { task, detections };
}

function emptyDetections(task: TrackTask): TrackDetections {
  return task === 'body' ? { task, detections: [] } : { task, detections: [] };
}
