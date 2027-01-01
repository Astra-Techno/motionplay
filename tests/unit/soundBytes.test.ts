// @vitest-environment jsdom
/**
 * Sounds made in code reach the mixer as bytes. A `blob:` address was refused by the server's
 * content security policy, so those sounds were silent on the web version (GitHub run 53008932931).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSounds } from '../../packages/game-kit/src/game/sounds';
import { sfxWav } from '../../apps/web/src/games/wall-volley/sfx';
import { chimeWav } from '../../apps/web/src/games/brain-jump/optimise';
import { coinWavBytes } from '../../apps/web/src/games/skybound/optimise';

const decoded: ArrayBuffer[] = [];
const node = () => {
  const param = { value: 0, setTargetAtTime: () => undefined };
  const self: Record<string, unknown> = {
    gain: param,
    frequency: param,
    threshold: param,
    ratio: param,
    connect: (next: unknown) => next,
    disconnect: () => undefined,
  };
  return self;
};
class FakeContext {
  state = 'running';
  currentTime = 0;
  sampleRate = 44100;
  destination = {};
  createGain = node;
  createBiquadFilter = node;
  createDynamicsCompressor = node;
  createBuffer = () => ({ copyToChannel: () => undefined });
  decodeAudioData = (data: ArrayBuffer) => {
    decoded.push(data);
    return Promise.resolve({});
  };
  resume = () => Promise.resolve();
  close = () => Promise.resolve();
}

describe('sounds made in code', () => {
  const fetched: string[] = [];
  beforeEach(() => {
    decoded.length = fetched.length = 0;
    vi.stubGlobal('AudioContext', FakeContext);
    vi.stubGlobal('fetch', (url: string) => {
      fetched.push(String(url));
      return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(1)) });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('are decoded without any fetch, and stay usable for a second game', async () => {
    const sounds = createSounds();
    fetched.length = 0;
    const pok = sfxWav('pok');
    const before = pok.length;
    await sounds.load({ pok, bell: chimeWav('bell'), coin: coinWavBytes() });
    expect(fetched).toEqual([]);
    const made = decoded.filter((d) => d.byteLength > 1);
    expect(made).toHaveLength(3);
    for (const data of made)
      expect(String.fromCharCode(...new Uint8Array(data, 0, 4))).toBe('RIFF');
    expect(pok.length).toBe(before);
    sounds.dispose();
  });

  it('files are still fetched by address', async () => {
    const sounds = createSounds();
    fetched.length = 0;
    await sounds.load({ cheer: '/assets/cheer.ogg' });
    expect(fetched).toEqual(['/assets/cheer.ogg']);
    sounds.dispose();
  });
});
