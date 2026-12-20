import { describe, expect, it } from 'vitest';
import { BODY, defaultMotionConfig } from '../../packages/motion-core/src/index';
import {
  CLIENT_MESSAGE_SENDERS,
  TRACK_BODY_JOINTS,
  TRACK_BODY_POINTS,
  TRACK_BODY_WORLD_JOINTS,
  TRACK_HAND_POINTS,
  TRACK_MAX_DATA_LENGTH,
  TRACK_MAX_DETECTIONS,
  TRACK_SCALE,
  decodeTrack,
  encodeMessage,
  encodeTrack,
  parseClientMessage,
  parseServerMessage,
  trackDataBytes,
  type TrackBody,
  type TrackHand,
  type TrackPoint,
  PROTOCOL_VERSION,
} from '../../packages/shared/src/index';

const STEP = 1 / TRACK_SCALE;

function points(count: number, seed: number, withVisibility: boolean): TrackPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    x: ((i * 37 + seed) % 100) / 100,
    y: ((i * 53 + seed * 3) % 100) / 100,
    z: (((i * 11 + seed) % 40) - 20) / 100,
    ...(withVisibility ? { visibility: ((i * 7 + seed) % 10) / 10 } : {}),
  }));
}

const body = (seed: number, world = true): TrackBody => ({
  landmarks: points(TRACK_BODY_POINTS, seed, true),
  ...(world ? { worldLandmarks: points(TRACK_BODY_POINTS, seed + 1, true) } : {}),
});
const hand = (side: 'Left' | 'Right', seed: number, world = true): TrackHand => ({
  handedness: side,
  confidence: 0.93,
  landmarks: points(TRACK_HAND_POINTS, seed, false),
  ...(world ? { worldLandmarks: points(TRACK_HAND_POINTS, seed + 1, false) } : {}),
});

function expectClose(a: readonly TrackPoint[], b: readonly TrackPoint[]): void {
  expect(a).toHaveLength(b.length);
  a.forEach((p, i) => {
    const q = b[i]!;
    expect(Math.abs(p.x - q.x)).toBeLessThanOrEqual(STEP);
    expect(Math.abs(p.y - q.y)).toBeLessThanOrEqual(STEP);
    expect(Math.abs(p.z - q.z)).toBeLessThanOrEqual(STEP);
    if (q.visibility !== undefined) {
      expect(Math.abs((p.visibility ?? -1) - q.visibility)).toBeLessThanOrEqual(STEP);
    }
  });
}

describe('track codec', () => {
  it('round-trips one body with 3D points within 1/10000', () => {
    const input = body(3);
    const enc = encodeTrack({ task: 'body', detections: [input] });
    expect(enc.n).toBe(1);
    expect(enc.wl).toBe(true);
    expect(enc.d.length).toBe(152); // 114 bytes
    const out = decodeTrack('body', enc);
    expect(out?.task).toBe('body');
    const d = out!.detections[0] as TrackBody;
    expect(d.landmarks).toHaveLength(TRACK_BODY_POINTS);
    expect(d.worldLandmarks).toHaveLength(TRACK_BODY_POINTS);
    // Sent joints come back as x, y and visibility (the picture's z is not sent).
    const flat = (ps: readonly TrackPoint[], at: readonly number[]) =>
      at.map((j) => ({ ...ps[j]!, z: 0 }));
    expectClose(flat(d.landmarks, TRACK_BODY_JOINTS), flat(input.landmarks, TRACK_BODY_JOINTS));
    // 3D points: x, y, z for the arm joints, with the picture's visibility.
    TRACK_BODY_WORLD_JOINTS.forEach((j) => {
      const p = d.worldLandmarks![j]!;
      expectClose(
        [{ x: p.x, y: p.y, z: p.z }],
        [input.worldLandmarks![j]!].map(({ x, y, z }) => ({ x, y, z })),
      );
      expect(p.visibility).toBe(d.landmarks[j]!.visibility);
    });
    // Joints that are not sent are empty and never count as visible.
    const unsent = d.landmarks.filter((_, j) => !TRACK_BODY_JOINTS.includes(j));
    expect(unsent).toHaveLength(TRACK_BODY_POINTS - TRACK_BODY_JOINTS.length);
    for (const p of unsent) expect(p).toEqual({ x: 0, y: 0, z: 0, visibility: 0 });
    expect(d.worldLandmarks![BODY.leftHip]).toEqual({ x: 0, y: 0, z: 0, visibility: 0 });
  });

  it('sends exactly the body joints motion-core reads', () => {
    expect([...TRACK_BODY_JOINTS].sort((a, b) => a - b)).toEqual(
      Object.values(BODY).sort((a, b) => a - b),
    );
    const arms = [
      BODY.leftShoulder,
      BODY.rightShoulder,
      BODY.leftElbow,
      BODY.rightElbow,
      BODY.leftWrist,
      BODY.rightWrist,
    ];
    expect([...TRACK_BODY_WORLD_JOINTS].sort()).toEqual(arms.sort());
  });

  it('round-trips a body without 3D points', () => {
    const enc = encodeTrack({ task: 'body', detections: [body(5, false)] });
    expect(enc.wl).toBe(false);
    expect(enc.d.length).toBe(104); // 78 bytes
    const d = decodeTrack('body', enc)!.detections[0] as TrackBody;
    expect(d.worldLandmarks).toBeUndefined();
    expect(
      Math.abs(d.landmarks[BODY.nose]!.x - body(5).landmarks[BODY.nose]!.x),
    ).toBeLessThanOrEqual(STEP);
  });

  it('round-trips two hands with handedness and confidence', () => {
    const enc = encodeTrack({ task: 'hand', detections: [hand('Left', 1), hand('Right', 9)] });
    expect(enc.n).toBe(2);
    const out = decodeTrack('hand', enc);
    const [a, b] = out!.detections as TrackHand[];
    expect(a!.handedness).toBe('Left');
    expect(b!.handedness).toBe('Right');
    expect(Math.abs(a!.confidence - 0.93)).toBeLessThanOrEqual(STEP);
    expectClose(b!.landmarks, hand('Right', 9).landmarks);
    expectClose(b!.worldLandmarks!, hand('Right', 9).worldLandmarks!);
  });

  it('sends 3D points only when every detection has them', () => {
    const enc = encodeTrack({
      task: 'hand',
      detections: [hand('Left', 1), hand('Right', 2, false)],
    });
    expect(enc.wl).toBe(false);
    const out = decodeTrack('hand', enc)!;
    expect((out.detections[0] as TrackHand).worldLandmarks).toBeUndefined();
  });

  it('encodes no detections as an empty message', () => {
    const enc = encodeTrack({ task: 'body', detections: [] });
    expect(enc).toEqual({ n: 0, wl: false, d: '' });
    expect(decodeTrack('body', enc)).toEqual({ task: 'body', detections: [] });
  });

  it('skips detections with the wrong point count and caps the count per task', () => {
    const bad: TrackBody = { landmarks: points(5, 1, true) };
    expect(encodeTrack({ task: 'body', detections: [bad] }).n).toBe(0);
    expect(encodeTrack({ task: 'body', detections: [body(1), body(2), body(3)] }).n).toBe(2);
    expect(
      encodeTrack({
        task: 'hand',
        detections: [hand('Left', 1), hand('Right', 2), hand('Left', 3)],
      }).n,
    ).toBe(2);
  });

  it('clamps out-of-range and non-finite values instead of wrapping', () => {
    const lm = points(TRACK_BODY_POINTS, 1, true).map((p, i) =>
      i === 0 ? { x: 99, y: -99, z: Number.NaN, visibility: 5 } : p,
    );
    const out = decodeTrack(
      'body',
      encodeTrack({ task: 'body', detections: [{ landmarks: lm }] }),
    )!;
    const p = (out.detections[0] as TrackBody).landmarks[0]!;
    expect(p.x).toBeCloseTo(3.2767, 4);
    expect(p.y).toBeCloseTo(-3.2767, 4);
    expect(p.z).toBe(0);
    expect(p.visibility).toBe(1);
  });

  it('drops a message whose size does not match exactly', () => {
    const enc = encodeTrack({ task: 'body', detections: [body(1)] });
    expect(decodeTrack('body', { ...enc, wl: false })).toBeNull(); // too long for no 3D points
    expect(decodeTrack('hand', enc)).toBeNull(); // wrong task
    expect(decodeTrack('body', { ...enc, n: 2 })).toBeNull(); // says two, carries one
    expect(decodeTrack('body', { ...enc, n: 3 })).toBeNull(); // over the cap
    expect(decodeTrack('body', { ...enc, d: enc.d.slice(0, 100) })).toBeNull();
    expect(decodeTrack('body', { n: 0, wl: false, d: 'AAAA' })).toBeNull();
    expect(decodeTrack('body', { ...enc, d: '***' })).toBeNull();
  });

  it('drops a hand whose handedness value is not 0 or 1', () => {
    const enc = encodeTrack({ task: 'hand', detections: [hand('Left', 1, false)] });
    const bytes = Uint8Array.from(atob(enc.d), (c) => c.charCodeAt(0));
    bytes[0] = 7;
    const d = btoa(String.fromCharCode(...bytes));
    expect(decodeTrack('hand', { ...enc, d })).toBeNull();
  });

  it('round-trips two bodies, so the computer can tell the player from a passer-by', () => {
    const enc = encodeTrack({ task: 'body', detections: [body(1), body(2)] });
    const out = decodeTrack('body', enc)!;
    expect(out.detections).toHaveLength(2);
    const nose = (d: unknown) => (d as TrackBody).landmarks[BODY.nose]!.x;
    expect(nose(out.detections[0])).toBeCloseTo(body(1).landmarks[BODY.nose]!.x, 3);
    expect(nose(out.detections[1])).toBeCloseTo(body(2).landmarks[BODY.nose]!.x, 3);
  });

  it('carries every body the pose model looks for', () => {
    expect(TRACK_MAX_DETECTIONS.body).toBeGreaterThanOrEqual(defaultMotionConfig.tracking.numPoses);
  });

  it('fits the largest payloads within the protocol limit', () => {
    const maxBody = Math.ceil(trackDataBytes('body', TRACK_MAX_DETECTIONS.body, true) / 3) * 4;
    const maxHands = Math.ceil(trackDataBytes('hand', 2, true) / 3) * 4;
    expect(Math.max(maxBody, maxHands)).toBeLessThanOrEqual(TRACK_MAX_DATA_LENGTH);
  });
});

describe('tracking messages in the protocol', () => {
  const track = (over: Record<string, unknown> = {}) => ({
    v: PROTOCOL_VERSION,
    type: 'track',
    task: 'body',
    seq: 4,
    t: 12345.5,
    w: 640,
    h: 480,
    ms: 21,
    ...encodeTrack({ task: 'body', detections: [body(1)] }),
    ...over,
  });

  it('accepts valid track_request, track_status and track messages', () => {
    expect(
      parseClientMessage({ v: PROTOCOL_VERSION, type: 'track_request', task: 'hand' }).ok,
    ).toBe(true);
    expect(parseClientMessage({ v: PROTOCOL_VERSION, type: 'track_request', task: 'off' }).ok).toBe(
      true,
    );
    expect(
      parseClientMessage({
        v: PROTOCOL_VERSION,
        type: 'track_status',
        task: 'body',
        state: 'running',
        hz: 24,
      }).ok,
    ).toBe(true);
    expect(
      parseClientMessage({
        v: PROTOCOL_VERSION,
        type: 'track_status',
        task: 'body',
        state: 'unavailable',
        reason: 'too_slow',
      }).ok,
    ).toBe(true);
    expect(parseClientMessage(track()).ok).toBe(true);
    expect(parseServerMessage(track()).ok).toBe(true);
    // the encoded text form goes through the same checks
    expect(parseClientMessage(encodeMessage({ type: 'track_request', task: 'body' })).ok).toBe(
      true,
    );
  });

  it('rejects malformed tracking messages', () => {
    const bad = (m: unknown): boolean => parseClientMessage(m).ok;
    expect(bad({ v: PROTOCOL_VERSION, type: 'track_request', task: 'face' })).toBe(false);
    expect(bad({ v: PROTOCOL_VERSION, type: 'track_status', task: 'body', state: 'great' })).toBe(
      false,
    );
    expect(bad(track({ n: 3 }))).toBe(false); // three bodies
    expect(bad(track({ task: 'hand', n: 3 }))).toBe(false);
    expect(bad(track({ d: 'A'.repeat(TRACK_MAX_DATA_LENGTH + 4) }))).toBe(false);
    expect(bad(track({ d: 'not base64!' }))).toBe(false);
    expect(bad(track({ w: 0 }))).toBe(false);
    expect(bad(track({ seq: -1 }))).toBe(false);
    expect(bad(track({ seq: 1.5 }))).toBe(false);
    expect(bad(track({ extra: 1 }))).toBe(false);
  });

  it('lets only the host request tracking and only the phone send results', () => {
    expect(CLIENT_MESSAGE_SENDERS.track_request).toEqual(['host']);
    expect(CLIENT_MESSAGE_SENDERS.track_status).toEqual(['phone']);
    expect(CLIENT_MESSAGE_SENDERS.track).toEqual(['phone']);
  });
});
