import { describe, expect, it } from 'vitest';
import {
  GRAPHICS_STORAGE_KEY,
  currentGraphics,
  isTvBrowser,
  loadGraphicsMode,
  parseGraphicsQuery,
  resolveGraphics,
  saveGraphicsMode,
  type GraphicsStorage,
} from '../../packages/game-kit/src/stage/graphics';

function memory(initial: Record<string, string> = {}): GraphicsStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

const LAPTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const PHONE =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36';
const TABLET =
  'Mozilla/5.0 (Linux; Android 13; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

describe('smart-TV detection', () => {
  it.each([
    'Mozilla/5.0 (Linux; Android 11; BRAVIA 4K VH2 Build/RTT2.211025.001; wv) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 12; Chromecast) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 9; AFTMM) AppleWebKit/537.36 (KHTML, like Gecko) Silk/120.0 like Chrome/120.0 Safari/537.36',
    'Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/6.0 TV Safari/537.36',
    'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0 Safari/537.36 WebAppManager',
    'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.6834.207 Safari/537.36 WebAppManager',
    'Mozilla/5.0 (Linux; Android 9; MIBOX4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 10; Android TV) AppleWebKit/537.36 Chrome/110.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 9; TV) AppleWebKit/537.36 Chrome/110.0 Safari/537.36',
  ])('finds %s', (ua) => {
    expect(isTvBrowser(ua)).toBe(true);
  });

  it.each([LAPTOP, PHONE, TABLET, MAC, ''])('leaves %s alone', (ua) => {
    expect(isTvBrowser(ua)).toBe(false);
  });

  it('does not take ordinary words for a Fire TV model', () => {
    expect(isTvBrowser('Mozilla/5.0 after hours aftermath')).toBe(false);
  });
});

describe('graphics setting', () => {
  it('Auto keeps the full look on computers and phones, stepping down when slow', () => {
    for (const ua of [LAPTOP, PHONE, MAC]) {
      expect(resolveGraphics('auto', ua)).toEqual({
        mode: 'auto',
        initialTier: 'high',
        ultra: 'measured',
        locked: false,
        antialias: true,
        tvDetected: false,
      });
    }
  });

  it('Auto starts a detected TV at the TV tier, free to step up', () => {
    expect(resolveGraphics('auto', 'Mozilla/5.0 (Linux; Android 12; Chromecast)')).toEqual({
      mode: 'auto',
      initialTier: 'lite',
      ultra: 'never',
      locked: false,
      antialias: false,
      tvDetected: true,
    });
  });

  it('starts the LUMIO VISION WebView on lite even though it advertises Mobile', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 14; LUMIO VISION Build/UKN6.260116.151; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.8154.107 Mobile Safari/537.36';
    expect(currentGraphics(undefined, ua, memory())).toMatchObject({
      initialTier: 'lite',
      antialias: false,
      locked: false,
      tvDetected: true,
    });
    expect(currentGraphics('full', ua, memory()).initialTier).toBe('high');
    expect(isTvBrowser(ua.replace('LUMIO VISION', 'VISION'))).toBe(false);
  });

  it('TV and Full detail are fixed, whatever the device', () => {
    expect(resolveGraphics('tv', LAPTOP)).toMatchObject({
      initialTier: 'lite',
      locked: true,
      antialias: false,
    });
    expect(resolveGraphics('full', 'Mozilla/5.0 (Linux; Android 12; Chromecast)')).toMatchObject({
      initialTier: 'high',
      locked: true,
      antialias: true,
      tvDetected: false,
    });
  });

  it('remembers the choice and falls back to Auto', () => {
    const store = memory();
    expect(loadGraphicsMode(store)).toBe('auto');
    saveGraphicsMode('tv', store);
    expect(store.data[GRAPHICS_STORAGE_KEY]).toBe('{"mode":"tv"}');
    expect(loadGraphicsMode(store)).toBe('tv');
    expect(loadGraphicsMode(memory({ [GRAPHICS_STORAGE_KEY]: '{"mode":"ultra"}' }))).toBe('auto');
    expect(loadGraphicsMode(memory({ [GRAPHICS_STORAGE_KEY]: 'not json' }))).toBe('auto');
    expect(loadGraphicsMode(null)).toBe('auto');
  });

  it('survives storage that throws', () => {
    const broken: GraphicsStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadGraphicsMode(broken)).toBe('auto');
    expect(() => saveGraphicsMode('full', broken)).not.toThrow();
  });

  it('reads the graphics query for one visit', () => {
    expect(parseGraphicsQuery('tv')).toBe('tv');
    expect(parseGraphicsQuery(['full', 'tv'])).toBe('full');
    expect(parseGraphicsQuery('ultra')).toBeNull();
    expect(parseGraphicsQuery(undefined)).toBeNull();
  });

  it('lets the query win over the remembered setting', () => {
    const store = memory({ [GRAPHICS_STORAGE_KEY]: '{"mode":"full"}' });
    expect(currentGraphics(undefined, LAPTOP, store).mode).toBe('full');
    expect(currentGraphics('tv', LAPTOP, store)).toMatchObject({ mode: 'tv', locked: true });
    expect(store.data[GRAPHICS_STORAGE_KEY]).toBe('{"mode":"full"}');
  });
});
