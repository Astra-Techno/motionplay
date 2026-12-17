/** Scripted hand input for `?mock=1` (no camera). Logical 1280x720 coordinates. */
import { EMPTY_HAND, type HandView, type HandsSnapshot } from './handInput';

export interface MockHand {
  readonly x: number;
  readonly y: number;
  readonly fist?: boolean;
  /** Default true. */
  readonly present?: boolean;
}

export interface MockHands {
  readonly left?: MockHand | null;
  readonly right?: MockHand | null;
}

export function mockHandView(h: MockHand | null | undefined): HandView {
  if (!h) return EMPTY_HAND;
  const present = h.present ?? true;
  const aim = { x: h.x, y: h.y };
  return {
    present,
    tracking: present ? 'tracked' : 'lost',
    aim,
    predicted: present ? aim : null,
    shape: present ? (h.fist ? 'fist' : 'open') : 'none',
    gesture: present ? (h.fist ? 'READY' : 'NEUTRAL') : 'LOST',
  };
}

export function mockSnapshot(hands: MockHands): HandsSnapshot {
  return {
    left: mockHandView(hands.left),
    right: mockHandView(hands.right),
    stats: { trackingHz: 0, inferenceMs: 0 },
  };
}

export interface MockStore {
  set(hands: MockHands): void;
  get(): HandsSnapshot;
}

export function createMockStore(initial: MockHands = {}): MockStore {
  let snap = mockSnapshot(initial);
  return {
    set(hands): void {
      snap = mockSnapshot(hands);
    },
    get: () => snap,
  };
}
