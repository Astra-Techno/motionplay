import { describe, expect, it } from 'vitest';
import {
  detectTvPlatform,
  isTvBuildFlag,
  isTvBrowser,
  resolveStageDefaults,
} from '../../packages/game-kit/src/stage/tvPlatform';

// 2023 sets: the support floor. LG webOS 23 and Samsung Tizen 7 run Chromium 94.
const WEBOS_2023 =
  'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.128 Safari/537.36 WebAppManager';
const TIZEN_2023 =
  'Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/7.0 TV Safari/537.36';
const ANDROID_TV =
  'Mozilla/5.0 (Linux; Android 12; Android TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36';
const BRAVIA =
  'Mozilla/5.0 (Linux; Android 11; BRAVIA 4K VH2 Build/RTT2.211025.001; wv) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
const FIRE_TV =
  'Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 (KHTML, like Gecko) Silk/120.0 like Chrome/120.0 Safari/537.36';
const TV_BOX = 'Mozilla/5.0 (Linux; Android 9; TV) AppleWebKit/537.36 Chrome/110.0 Safari/537.36';
const VIDAA =
  'Mozilla/5.0 (Linux; VIDAA) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0 Safari/537.36';
const LAPTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const PHONE =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36';

describe('TV platform detection', () => {
  it.each([
    [WEBOS_2023, 'webos'],
    [TIZEN_2023, 'tizen'],
    [ANDROID_TV, 'android-tv'],
    [BRAVIA, 'android-tv'],
    [FIRE_TV, 'android-tv'],
    [TV_BOX, 'android-tv'],
    [VIDAA, 'other-tv'],
  ] as const)('reads %s as %s', (ua, platform) => {
    expect(detectTvPlatform(ua)).toBe(platform);
    expect(isTvBrowser(ua)).toBe(true);
  });

  it.each([LAPTOP, PHONE, ''])('leaves %s alone', (ua) => {
    expect(detectTvPlatform(ua)).toBeNull();
    expect(isTvBrowser(ua)).toBe(false);
  });
});

describe('TV build flag', () => {
  it('takes 1 and true, nothing else', () => {
    expect(isTvBuildFlag('1')).toBe(true);
    expect(isTvBuildFlag('true')).toBe(true);
    for (const value of ['0', 'false', '', undefined, null, 1, true])
      expect(isTvBuildFlag(value)).toBe(false);
  });
});

describe('stage defaults', () => {
  it('passes the request through on a computer', () => {
    expect(resolveStageDefaults({}, LAPTOP, false)).toEqual({
      forceWebGL: false,
      initialTier: 'high',
      antialias: true,
      tvPlatform: null,
    });
    expect(
      resolveStageDefaults(
        { forceWebGL: true, initialTier: 'medium', antialias: false },
        LAPTOP,
        false,
      ),
    ).toMatchObject({ forceWebGL: true, initialTier: 'medium', antialias: false });
  });

  it.each([WEBOS_2023, TIZEN_2023, ANDROID_TV])(
    'forces WebGL2 and the lite tier on %s, whatever was asked',
    (ua) => {
      expect(
        resolveStageDefaults({ initialTier: 'high', antialias: true }, ua, false),
      ).toMatchObject({ forceWebGL: true, initialTier: 'lite', antialias: false });
    },
  );

  it('keeps a hand-picked tier on a TV but never attempts WebGPU there', () => {
    expect(
      resolveStageDefaults(
        { initialTier: 'high', lockTier: true, antialias: true },
        WEBOS_2023,
        false,
      ),
    ).toMatchObject({ forceWebGL: true, initialTier: 'high', antialias: true });
  });

  it('defaults an unlisted TV to lite without forcing the renderer by agent alone', () => {
    expect(resolveStageDefaults({}, VIDAA, false)).toMatchObject({
      forceWebGL: false,
      initialTier: 'lite',
      antialias: false,
      tvPlatform: 'other-tv',
    });
  });

  it('treats the TV build as a TV on any agent', () => {
    expect(resolveStageDefaults({}, LAPTOP, true)).toEqual({
      forceWebGL: true,
      initialTier: 'lite',
      antialias: false,
      tvPlatform: null,
    });
    expect(
      resolveStageDefaults({ initialTier: 'high', lockTier: true, antialias: true }, LAPTOP, true),
    ).toMatchObject({ forceWebGL: true, initialTier: 'high', antialias: true });
  });
});
