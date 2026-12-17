import { describe, expect, it } from 'vitest';
import {
  HandIdentityTracker,
  createDefaultCalibrationProfile,
  type TrackingFrame,
} from '@mp/motion-core';
import { steadySequence } from '../../packages/motion-core/test/fixtures/hands';
import { createHandInput } from '../../packages/game-kit/src/input/handInput';
import { createMockStore, mockHandView } from '../../packages/game-kit/src/input/mockHands';
import {
  ORB_ABSENT_SCALE,
  ORB_FIST_SCALE,
  approach,
  orbLook,
} from '../../apps/web/src/playground/orbs';

describe('createHandInput', () => {
  it('turns tracking frames into logical aim, then loses hands when frames stop', () => {
    let now = 1000;
    const input = createHandInput(
      createDefaultCalibrationProfile('mock:fixture', 16 / 9, 'webcam'),
      () => now,
    );
    const tracker = new HandIdentityTracker();
    for (const f of steadySequence({ frames: 30, hz: 20 })) {
      now = f.timestampMs;
      const frame: TrackingFrame = tracker.update(f);
      input.process(frame);
    }
    const snap = input.getSnapshot({ trackingHz: 20, inferenceMs: 12 });
    for (const id of ['left', 'right'] as const) {
      const h = snap[id];
      expect(h.present).toBe(true);
      expect(h.aim).not.toBeNull();
      expect(h.aim!.x).toBeGreaterThanOrEqual(0);
      expect(h.aim!.x).toBeLessThanOrEqual(1280);
      expect(h.aim!.y).toBeGreaterThanOrEqual(0);
      expect(h.aim!.y).toBeLessThanOrEqual(720);
      expect(h.shape).toBe('open');
    }
    // Mirroring is applied once: the player's right hand (image left) ends up on screen right.
    expect(snap.right.aim!.x).toBeGreaterThan(snap.left.aim!.x);
    expect(snap.stats.trackingHz).toBe(20);

    now += 5000;
    input.tick();
    const later = input.getSnapshot({ trackingHz: 0, inferenceMs: 0 });
    expect(later.left.present).toBe(false);
    expect(later.right.present).toBe(false);
    expect(later.left.shape).toBe('none');
  });
});

describe('createHandInput.setProfile', () => {
  it('switching to the portrait profile remaps the same palm and resets the hands', () => {
    let now = 1000;
    const input = createHandInput(
      createDefaultCalibrationProfile('webrtc:phone', 16 / 9, 'webrtc'),
      () => now,
    );
    const tracker = new HandIdentityTracker();
    const feed = (): void => {
      for (const f of steadySequence({ frames: 30, hz: 20 })) {
        now = f.timestampMs;
        input.process(tracker.update(f));
      }
    };
    feed();
    const landscape = input.getSnapshot({ trackingHz: 20, inferenceMs: 1 }).right.aim!;
    input.setProfile(createDefaultCalibrationProfile('webrtc:phone', 9 / 16, 'webrtc'));
    const cleared = input.getSnapshot({ trackingHz: 0, inferenceMs: 0 });
    expect(cleared.right.present).toBe(false);
    expect(cleared.right.aim).toBeNull();
    tracker.reset();
    feed();
    const portrait = input.getSnapshot({ trackingHz: 20, inferenceMs: 1 }).right.aim!;
    expect(portrait.y).not.toBeCloseTo(landscape.y, 0);
  });
});

describe('mock hands', () => {
  it('builds views and a store', () => {
    expect(mockHandView(null).present).toBe(false);
    expect(mockHandView({ x: 10, y: 20, fist: true }).shape).toBe('fist');
    const store = createMockStore();
    expect(store.get().left.present).toBe(false);
    store.set({ left: { x: 100, y: 200 } });
    expect(store.get().left.aim).toEqual({ x: 100, y: 200 });
    expect(store.get().right.present).toBe(false);
  });
});

describe('orb look', () => {
  it('grows and brightens on fist, shrinks when absent', () => {
    const open = orbLook(mockHandView({ x: 0, y: 0 }));
    const fist = orbLook(mockHandView({ x: 0, y: 0, fist: true }));
    const gone = orbLook(mockHandView({ x: 0, y: 0, present: false }));
    expect(open.scale).toBe(1);
    expect(fist.scale).toBe(ORB_FIST_SCALE);
    expect(fist.glow).toBeGreaterThan(open.glow);
    expect(gone.scale).toBe(ORB_ABSENT_SCALE);
  });

  it('eases toward the target independent of frame rate', () => {
    const one = approach(0, 1, 100);
    let two = 0;
    two = approach(two, 1, 50);
    two = approach(two, 1, 50);
    expect(two).toBeCloseTo(one, 9);
    expect(approach(0.5, 1, 0)).toBe(0.5);
  });
});
