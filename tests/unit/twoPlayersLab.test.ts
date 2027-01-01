import { describe, expect, it } from 'vitest';
import { TwoPlayers, type BodyDetection, type BodySide } from '@mp/motion-core';
import { encodeTrack, trackDataBytes } from '../../packages/shared/src';
import {
  bodyDetectionsFromNative,
  parseNativeMessage,
} from '@mp/game-kit/internal/input/nativeApp';
import { bodyDetectionsFromTrack } from '@mp/game-kit/internal/input/phonePipeline';
import { BubbleField } from '@mp/game-kit/internal/lab/bubbles';
import { labLine, labWords } from '@mp/game-kit/internal/lab/words';
import {
  BLUE,
  RED,
  bodyOf,
  seeded,
  type Somebody,
} from '../../packages/motion-core/test/fixtures/people';

const random = seeded(3);
const person = (name: string, x: number, more: Partial<Somebody> = {}): Somebody => ({
  name,
  x,
  z: 2.5,
  height: 1.4,
  ...more,
});
/** As the Android app writes it: four decimals, flat arrays. */
const flat = (d: BodyDetection) =>
  d.landmarks.flatMap((p) => [p.x, p.y, p.z, p.visibility].map((v) => Math.round(v * 1e4) / 1e4));
const colours = (d: BodyDetection) => {
  const a = d.appearance!;
  return [...a.hueBins, ...a.chroma, a.neutralShare, a.neutralLuma].map(
    (v) => Math.round(v * 1e4) / 1e4,
  );
};

describe('two bodies on the way from the cameras', () => {
  const both = (t: number) => [
    bodyOf(person('two', 0.7, { shirt: BLUE }), t, random),
    bodyOf(person('one', -0.7, { shirt: RED }), t, random),
  ];

  it('the app message carries both, each with its shirt, and both seats know theirs', () => {
    const players = new TwoPlayers();
    for (let t = 0; t <= 1500; t += 66) {
      const bodies = both(t);
      const raw = JSON.stringify({
        t: 'pose',
        seq: t + 1,
        cap: 1_000_000 + t,
        ms: 20,
        w: 1280,
        h: 720,
        p: bodies.map(flat),
        ap: bodies.map(colours),
      });
      const m = parseNativeMessage(raw);
      if (m?.t !== 'pose') throw new Error('not a pose');
      const back = bodyDetectionsFromNative(m, t);
      expect(back).toHaveLength(2);
      players.note(back, t);
    }
    const [l, r] = (['left', 'right'] as const).map((s) => players.getSeat(s));
    expect(l!.state.hint).toBe('ok');
    expect(r!.state.hint).toBe('ok');
    expect(l!.playerId).not.toBe(r!.playerId);
    // The camera's picture is the other way round: the left seat has the body at +0.7.
    expect(players.lock.getIdentity(0)!.appearance!.hueBins).not.toEqual(
      players.lock.getIdentity(1)!.appearance!.hueBins,
    );
  });

  it('the phone message carries both in a few hundred bytes', () => {
    const bodies = both(0).map((d) => ({ landmarks: d.landmarks, worldLandmarks: d.landmarks }));
    const packed = encodeTrack({ task: 'body', detections: bodies });
    expect(trackDataBytes('body', 2, true)).toBe(228); // the number in TWO_PLAYER_ARCHITECTURE.md
    const back = bodyDetectionsFromTrack({ task: 'body', w: 1280, h: 720, ...packed } as never, 0);
    expect(back).toHaveLength(2);
  });
});

describe('the bubbles of the test', () => {
  const none = { left: [], right: [] };
  const run = (f: BubbleField, active: readonly BodySide[], ms = 600) => {
    for (let t = 0; t < ms; t += 50) f.update(50, active, none, []);
  };

  it('a hand pops on its own half only, and a jump bubble needs a jump', () => {
    const f = new BubbleField(seeded(1));
    run(f, ['left', 'right']);
    const left = f.bubbles.find((b) => b.side === 'left')!;
    expect(left.x).toBeLessThan(640);
    // The other one reaches over: nothing.
    expect(f.update(16, ['left', 'right'], { left: [], right: [left] }, [])).toEqual([]);
    expect(f.update(16, ['left', 'right'], { left: [left], right: [] }, [])).toEqual([left]);
    let jump = f.bubbles.find((b) => b.side === 'left' && b.kind === 'jump');
    for (let i = 0; i < 5 && !jump; i++) {
      run(f, ['left']);
      const b = f.bubbles.find((o) => o.side === 'left')!;
      if (b.kind === 'jump') jump = b;
      else f.update(16, ['left'], { left: [b], right: [] }, []);
    }
    expect(f.update(16, ['left'], { left: [jump!], right: [] }, [])).toEqual([]);
    expect(f.update(16, ['left'], none, ['right'])).toEqual([]);
    expect(f.update(16, ['left'], none, ['left'])).toEqual([jump]);
  });

  it('the side that waits keeps its bubble, and every bubble is within reach on the screen', () => {
    const f = new BubbleField(seeded(2));
    run(f, ['left', 'right']);
    const right = f.bubbles.find((b) => b.side === 'right')!;
    expect(f.update(16, ['left'], { left: [], right: [right] }, [])).toEqual([]);
    expect(f.bubbles).toContain(right);
    for (let i = 0; i < 60; i++) {
      const b = f.bubbles.find((o) => o.side === 'left');
      if (b) {
        expect(b.x - b.r).toBeGreaterThan(0);
        expect(b.x + b.r).toBeLessThan(640);
        expect(b.y - b.r).toBeGreaterThan(0);
        f.update(16, ['left'], { left: [b], right: [] }, ['left']);
      }
      run(f, ['left']);
    }
  });
});

describe('what the two read', () => {
  it('says where to stand, then to raise hands; each has words in both languages', () => {
    const players = new TwoPlayers();
    const say = () =>
      labLine(players.getRound(), {
        left: players.getSeat('left'),
        right: players.getSeat('right'),
      });
    expect(say()).toBe(labWords.sides);
    for (let t = 0; t <= 1500; t += 50) {
      players.note([bodyOf(person('a', -0.7), t, random), bodyOf(person('b', 0.7), t, random)], t);
      players.update(50);
    }
    expect(say()).toBe(labWords.hands);
    for (const w of Object.values(labWords)) {
      expect(w.en).not.toBe('');
      expect(w.ta).toMatch(/[\u0b80-\u0bff]/);
    }
  });
});
