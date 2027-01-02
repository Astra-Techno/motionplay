// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TrackFrameLoop } from '../../packages/game-kit/src/input/trackFrameLoop';
import { tuneSender } from '../../packages/game-kit/src/transport/peer';

afterEach(() => vi.unstubAllGlobals());
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 10));
const ownStop = vi.fn();
const track = {
  getSettings: () => ({ width: 720, height: 1280 }),
  clone: () => ({ stop: ownStop }),
} as unknown as MediaStreamTrack;

describe('TrackFrameLoop', () => {
  it('delivers upright frames, skips rotated ones and closes every frame', async () => {
    const make = (rotation: number) => ({
      displayWidth: 480,
      displayHeight: 854,
      rotation,
      close: vi.fn(),
    });
    const frames = [make(0), make(90), make(0)];
    vi.stubGlobal(
      'MediaStreamTrackProcessor',
      class {
        readable = new ReadableStream({
          start(c) {
            for (const f of frames) c.enqueue(f);
          },
        });
      },
    );
    const seen: number[] = [];
    const loop = new TrackFrameLoop(track, (f) => {
      expect((f.image as unknown as (typeof frames)[0]).close).not.toHaveBeenCalled();
      seen.push(f.height);
    });
    expect(loop.start()).toBe(true);
    await settle();
    expect(seen).toEqual([854, 854]);
    for (const f of frames) expect(f.close).toHaveBeenCalledTimes(1);
    loop.stop();
  });

  /** A track whose next picture comes when the test says so. */
  function slowTrack() {
    let bring: (frame: object) => void = () => undefined;
    const cancelled = vi.fn();
    vi.stubGlobal(
      'MediaStreamTrackProcessor',
      class {
        readable = new ReadableStream(
          { start: (c) => void (bring = (f) => c.enqueue(f)), cancel: cancelled },
          { highWaterMark: 0 },
        );
      },
    );
    const frame = () => ({ displayWidth: 480, displayHeight: 854, close: vi.fn() });
    return { bring: (f: object) => bring(f), cancelled, frame };
  }

  it('takes the picture that was on its way when it stopped, closes it, and only then lets go', async () => {
    const { bring, cancelled, frame } = slowTrack();
    const seen = vi.fn();
    const loop = new TrackFrameLoop(track, seen);
    loop.start();
    await settle();
    ownStop.mockClear();
    loop.stop();
    await settle();
    expect(cancelled).not.toHaveBeenCalled();
    expect(ownStop).not.toHaveBeenCalled();
    const last = frame();
    bring(last);
    await settle();
    expect(last.close).toHaveBeenCalledTimes(1);
    expect(seen).not.toHaveBeenCalled();
    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(ownStop).toHaveBeenCalledTimes(1); // or the camera's light would stay on
  });

  it('lets go of a camera that brings nothing more, and when a listener fails', async () => {
    const quiet = slowTrack();
    vi.useFakeTimers();
    const loop = new TrackFrameLoop(track, vi.fn());
    loop.start();
    loop.stop();
    await vi.advanceTimersByTimeAsync(1500);
    vi.useRealTimers();
    expect(quiet.cancelled).toHaveBeenCalledTimes(1);

    const { bring, cancelled, frame } = slowTrack();
    new TrackFrameLoop(track, () => {
      throw new Error('a listener');
    }).start();
    const one = frame();
    bring(one);
    await settle();
    expect(one.close).toHaveBeenCalledTimes(1);
    expect(cancelled).toHaveBeenCalledTimes(1);
  });

  it('reports unsupported browsers', () => {
    vi.stubGlobal('MediaStreamTrackProcessor', undefined);
    expect(new TrackFrameLoop(track, () => undefined).start()).toBe(false);
  });
});

describe('tuneSender', () => {
  it('sends a 480 px short side and favours frame rate', async () => {
    const setParameters = vi.fn().mockResolvedValue(undefined);
    await tuneSender({ getParameters: () => ({ encodings: [{}] }), setParameters }, track);
    expect(setParameters).toHaveBeenCalledWith({
      encodings: [{ scaleResolutionDownBy: 1.5 }],
      degradationPreference: 'maintain-framerate',
    });
  });

  it('ignores senders that cannot be tuned', async () => {
    await expect(tuneSender({}, track)).resolves.toBeUndefined();
  });
});
