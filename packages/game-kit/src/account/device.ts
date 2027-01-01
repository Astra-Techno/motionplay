/** What a browser can say about the device it runs on. Pure: the user agent comes in. */
import type { DeviceKind } from '../input/nativeApp';

export interface BrowserFacts {
  readonly userAgent: string;
  readonly touchPoints: number;
  readonly tv: boolean;
}

export function browserKind(b: BrowserFacts): DeviceKind {
  if (b.tv) return 'tv-browser';
  // An iPad says that it is a Mac; no Mac has a touch screen.
  const tablet = /iPad/.test(b.userAgent) || (/Macintosh/.test(b.userAgent) && b.touchPoints > 1);
  return tablet || /Android|iPhone|Mobile/.test(b.userAgent) ? 'mobile-browser' : 'desktop-browser';
}

const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/Edg/, 'Edge'],
  [/SamsungBrowser/, 'Samsung Internet'],
  [/OPR|Opera/, 'Opera'],
  [/Firefox|FxiOS/, 'Firefox'],
  [/Chrome|CriOS/, 'Chrome'],
  [/Safari/, 'Safari'],
];
const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/Android ?(\d+)?/, 'Android'],
  [/iPhone|iPad/, 'iOS'],
  [/Windows/, 'Windows'],
  [/Macintosh|Mac OS/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Tizen/, 'Tizen'],
  [/Web0S|webOS/i, 'webOS'],
  [/Linux/, 'Linux'],
];

/** "Chrome on Windows": so that a family knows its own devices in the list. */
export function browserName(userAgent: string): { readonly name: string; readonly os: string } {
  const browser = BROWSERS.find(([is]) => is.test(userAgent))?.[1] ?? 'Browser';
  const os = SYSTEMS.find(([is]) => is.test(userAgent))?.[1] ?? '';
  return { name: os ? `${browser} on ${os}` : browser, os };
}
