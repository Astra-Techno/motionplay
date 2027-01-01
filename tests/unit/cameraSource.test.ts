import { describe, expect, it } from 'vitest';
import {
  CAMERA_CHOICE_STORAGE_KEY,
  cardOrder,
  defaultChoice,
  detectWebcam,
  loadLastSource,
  parseSourceQuery,
  gameRoute,
  keyboardOffered,
  sourceHere,
  setupRoute,
  saveLastSource,
  type StorageLike,
} from '../../packages/game-kit/src/input/cameraSource';

function fakeStorage(initial: Record<string, string> = {}): StorageLike & { data: typeof initial } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

const device = (kind: MediaDeviceKind): MediaDeviceInfo =>
  ({ kind, deviceId: '', label: '', groupId: '' }) as MediaDeviceInfo;

describe('last camera choice', () => {
  it('round-trips a valid choice', () => {
    const s = fakeStorage();
    expect(loadLastSource(s)).toBeNull();
    saveLastSource('phone', s);
    expect(loadLastSource(s)).toBe('phone');
    saveLastSource('webcam', s);
    expect(loadLastSource(s)).toBe('webcam');
  });
  it('ignores malformed or unexpected stored values', () => {
    for (const raw of ['', 'phone', '{', '{"source":"mock"}', '{"source":"phone","x":1}', '[]']) {
      expect(loadLastSource(fakeStorage({ [CAMERA_CHOICE_STORAGE_KEY]: raw }))).toBeNull();
    }
  });
  it('survives storage that throws or is missing', () => {
    const bad: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadLastSource(bad)).toBeNull();
    expect(() => saveLastSource('phone', bad)).not.toThrow();
    expect(loadLastSource(null)).toBeNull();
  });
});

describe('detectWebcam', () => {
  it('is true when a video input exists, even without permission (empty ids)', async () => {
    expect(await detectWebcam({ enumerateDevices: async () => [device('videoinput')] })).toBe(true);
  });
  it('is false with only audio devices, none, an error, or no mediaDevices', async () => {
    expect(await detectWebcam({ enumerateDevices: async () => [device('audioinput')] })).toBe(
      false,
    );
    expect(await detectWebcam({ enumerateDevices: async () => [] })).toBe(false);
    expect(
      await detectWebcam({
        enumerateDevices: () => Promise.reject(new Error('x')),
      }),
    ).toBe(false);
    expect(await detectWebcam(undefined)).toBe(false);
  });
});

describe('defaults and ordering', () => {
  it('preselects the phone when there is no webcam', () => {
    expect(defaultChoice(false, 'webcam')).toBe('phone');
    expect(defaultChoice(false, null)).toBe('phone');
  });
  it('preselects the remembered choice, else the webcam', () => {
    expect(defaultChoice(true, 'phone')).toBe('phone');
    expect(defaultChoice(true, null)).toBe('webcam');
  });
  it('offers the remembered phone choice first only when a webcam exists', () => {
    expect(cardOrder(true, 'phone')).toEqual(['phone', 'webcam']);
    expect(cardOrder(true, 'webcam')).toEqual(['webcam', 'phone']);
    expect(cardOrder(false, 'phone')).toEqual(['webcam', 'phone']);
  });
});

describe('source query', () => {
  it('accepts only webcam or phone', () => {
    expect(parseSourceQuery('phone')).toBe('phone');
    expect(parseSourceQuery(['webcam'])).toBe('webcam');
    expect(parseSourceQuery('mock')).toBeNull();
    expect(parseSourceQuery(undefined)).toBeNull();
    expect(gameRoute('skybound', 'phone')).toBe('/play/skybound?source=phone');
    expect(setupRoute('skybound', true)).toBe('/play/setup?game=skybound&change=1');
  });
});

describe('playing with a keyboard', () => {
  it("is for a computer's browser only", () => {
    expect(keyboardOffered(false, true)).toBe(true);
    expect(keyboardOffered(false, false)).toBe(false); // a phone's browser
    expect(keyboardOffered(true, true)).toBe(false); // the app, also with a mouse on the TV
  });
  it('does not offer keyboard play to the 2026 LG Magic Remote pointer', () => {
    const lg =
      'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.6834.207 Safari/537.36 WebAppManager';
    expect(keyboardOffered(false, true, lg)).toBe(false);
  });
  it('is not opened from an old address where it is not offered', () => {
    expect(sourceHere('keyboard', true)).toBe('keyboard');
    expect(sourceHere('keyboard', false)).toBeNull();
    expect(sourceHere('webcam', false)).toBe('webcam');
    expect(sourceHere(undefined, true)).toBeNull();
  });
});
