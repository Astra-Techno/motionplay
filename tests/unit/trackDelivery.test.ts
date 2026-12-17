// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TrackFrameLoop } from '../../packages/game-kit/src/input/trackFrameLoop';
import { tuneSender } from '../../packages/game-kit/src/transport/peer';

afterEach(() => vi.unstubAllGlobals());
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 10));
const track = {
  getSettings: () => ({ width: 720, height: 1280 }),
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
