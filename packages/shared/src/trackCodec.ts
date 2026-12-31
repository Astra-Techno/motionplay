/**
 * Compact encoding of tracking results for the `track` message (phone -> host).
 *
 * The phone runs the tracking model itself and sends only landmark numbers, never video.
 * Values are fixed-point int16 (1/10000 units), little-endian, base64. One body with its
 * 3D points is 114 bytes (152 base64 characters); two hands are 512 bytes.
 *
 * Layout per detection:
 * - body: only the joints the game reads. {@link TRACK_BODY_JOINTS} x (x, y, visibility),
 *   then, if `world`, {@link TRACK_BODY_WORLD_JOINTS} x (x, y, z) in metres. Decoding gives
 *   all 33 points back; the ones not sent are zero with visibility 0.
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
/**
 * Body points sent, as MediaPipe pose indices: the joints of motion-core's `BODY`
 * (nose, shoulders, elbows, wrists, hips, knees, ankles). A test keeps the two in step.
 */
export const TRACK_BODY_JOINTS: readonly number[] = [
  0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28,
];
/** Body 3D points sent: shoulders, elbows and wrists (punch detection reads only these). */
export const TRACK_BODY_WORLD_JOINTS: readonly number[] = [11, 12, 13, 14, 15, 16];
/**
 * At most this many detections per message: two bodies (the player and someone else in the
 * picture, so the computer can tell which one is the player) or two hands.
 */
export const TRACK_MAX_DETECTIONS: Readonly<Record<TrackTask, number>> = { body: 2, hand: 2 };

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
  readonly ap?: readonly number[];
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
  readonly ap?: (number[] | null)[] | undefined;
}

/** Longest `d` the protocol accepts (two hands with world points, plus room). */
export const TRACK_MAX_DATA_LENGTH = 1400;

function valuesPerDetection(task: TrackTask, world: boolean): number {
  return task === 'body'
    ? TRACK_BODY_JOINTS.length * 3 + (world ? TRACK_BODY_WORLD_JOINTS.length * 3 : 0)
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
  const unit = (v: number | undefined): number => toFixed(Math.min(1, Math.max(0, v ?? 0)));
  for (const det of list) {
    if (input.task === 'body') {
      for (const j of TRACK_BODY_JOINTS) {
        const p = det.landmarks[j]!;
        values[i++] = toFixed(p.x);
        values[i++] = toFixed(p.y);
        values[i++] = unit(p.visibility);
      }
      if (world) {
        for (const j of TRACK_BODY_WORLD_JOINTS) {
          const p = det.worldLandmarks![j]!;
          values[i++] = toFixed(p.x);
          values[i++] = toFixed(p.y);
          values[i++] = toFixed(p.z);
        }
      }
      continue;
    }
    const hand = det as TrackHand;
    values[i++] = hand.handedness === 'Right' ? 1 : 0;
    values[i++] = unit(hand.confidence);
    for (const p of [...det.landmarks, ...(world ? (det.worldLandmarks ?? []) : [])]) {
      values[i++] = toFixed(p.x);
      values[i++] = toFixed(p.y);
      values[i++] = toFixed(p.z);
    }
  }
  // Int16Array is platform-endian; write little-endian explicitly.
  const bytes = new Uint8Array(values.length * 2);
  const view = new DataView(bytes.buffer);
  values.forEach((v, k) => view.setInt16(k * 2, v, true));
  const ap =
    input.task === 'body'
      ? (list as readonly TrackBody[]).map((body) => (body.ap ? [...body.ap] : null))
      : [];
  return {
    n: list.length,
    wl: world,
    d: bytesToBase64(bytes),
    ...(ap.some(Boolean) ? { ap } : {}),
  };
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
  const read = (count: number): TrackPoint[] => {
    const out: TrackPoint[] = [];
    for (let k = 0; k < count; k++) out.push({ x: next(), y: next(), z: next() });
    return out;
  };
  if (task === 'body') {
    const empty = (): TrackPoint[] =>
      Array.from({ length: TRACK_BODY_POINTS }, () => ({ x: 0, y: 0, z: 0, visibility: 0 }));
    const detections: TrackBody[] = [];
    for (let k = 0; k < n; k++) {
      const landmarks = empty();
      for (const j of TRACK_BODY_JOINTS)
        landmarks[j] = { x: next(), y: next(), z: 0, visibility: next() };
      const ap = encoded.ap?.[k];
      const body = { landmarks, ...(ap ? { ap } : {}) };
      if (!wl) {
        detections.push(body);
        continue;
      }
      const worldLandmarks = empty();
      // A 3D point is as trustworthy as the same joint in the picture.
      for (const j of TRACK_BODY_WORLD_JOINTS)
        worldLandmarks[j] = {
          x: next(),
          y: next(),
          z: next(),
          visibility: landmarks[j]!.visibility,
        };
      detections.push({ ...body, worldLandmarks });
    }
    return { task, detections };
  }
  const detections: TrackHand[] = [];
  for (let k = 0; k < n; k++) {
    const side = view.getInt16(2 * i++, true);
    if (side !== 0 && side !== 1) return null;
    const confidence = next();
    const landmarks = read(TRACK_HAND_POINTS);
    const handedness = side === 1 ? 'Right' : 'Left';
    detections.push(
      wl
        ? { handedness, confidence, landmarks, worldLandmarks: read(TRACK_HAND_POINTS) }
        : { handedness, confidence, landmarks },
    );
  }
  return { task, detections };
}

function emptyDetections(task: TrackTask): TrackDetections {
  return task === 'body' ? { task, detections: [] } : { task, detections: [] };
}
