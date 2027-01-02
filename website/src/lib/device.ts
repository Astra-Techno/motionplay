/**
 * Which device is looking at the download page, from its user agent and a few capability hints.
 * Pure: no DOM. The page gathers the hints (see useDevice.ts) and this decides, so the whole
 * matrix is unit-tested in tests/device.spec.ts.
 *
 * One install path per kind: Android (TV or phone) gets the APK, LG webOS and Samsung Tizen get
 * their store instructions (a browser on those TVs cannot install anything, and the APK would not
 * run), an iPhone gets told it needs an Android TV and phone, and a computer gets told to open
 * the short address on the TV or phone.
 */
export type DeviceKind =
  'android-tv' | 'lg-webos' | 'samsung-tizen' | 'android-phone' | 'iphone' | 'pc-other';

export interface DeviceHints {
  /** CSS pixels, the whole screen. An Android tablet and an Android TV look alike without it. */
  readonly screenWidth?: number;
  readonly maxTouchPoints?: number;
  /** navigator.platform, for an iPad that calls itself a Mac. */
  readonly platform?: string;
  /** window.webOS or window.PalmSystem exists (a packaged webOS app, not the TV browser). */
  readonly hasWebOS?: boolean;
  /** window.tizen or window.webapis exists (a packaged Tizen app). */
  readonly hasTizen?: boolean;
}

/** The oldest TV engine the games are built for: 2023 LG and Samsung sets (Chromium 94). */
export const CHROMIUM_FLOOR = 94;

const LG = /web0s|webos|netcast|lg browser|lge/i;
const SAMSUNG = /tizen|smarttv.*samsung|samsung.*smarttv/i;
const ANDROID_TV =
  /android tv|google ?tv|bravia|shield|aft[a-z]|chromecast|mitv|smarttv|nettv|\btv\b/i;

export function detectDevice(userAgent: string, hints: DeviceHints = {}): DeviceKind {
  const ua = userAgent || '';
  // The brand TVs first: their user agents also say SmartTV, and Samsung's says Linux.
  if (hints.hasTizen || SAMSUNG.test(ua)) return 'samsung-tizen';
  if (hints.hasWebOS || LG.test(ua)) return 'lg-webos';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iphone';
  // An iPad in desktop mode calls itself a Mac; only touch gives it away.
  if (/macintosh/i.test(ua) && (hints.maxTouchPoints ?? 0) > 1) return 'iphone';
  if (/android/i.test(ua)) {
    if (ANDROID_TV.test(ua)) return 'android-tv';
    if (/mobile/i.test(ua)) return 'android-phone';
    // No "Mobile": a TV or a tablet. The APK and its steps are the same; only the name differs,
    // so a wide screen is called a TV.
    return (hints.screenWidth ?? 0) >= 1280 ? 'android-tv' : 'android-phone';
  }
  return 'pc-other';
}

/** The Chromium major version in a user agent, or null when it does not say (old NetCast, Safari). */
export function chromiumVersion(userAgent: string): number | null {
  const found = /(?:chrome|chromium|crios)\/(\d+)/i.exec(userAgent || '');
  return found ? Number(found[1]) : null;
}

export type TvVerdict = 'pass' | 'fail' | 'unknown';

/** Against the chrome94 floor: both the engine and WebGL2 must be there for the TV games. */
export function assessTv(chromium: number | null, webgl2: boolean): TvVerdict {
  if (!webgl2) return 'fail';
  if (chromium === null) return 'unknown';
  return chromium >= CHROMIUM_FLOOR ? 'pass' : 'fail';
}

export interface TvReport {
  readonly device: DeviceKind;
  readonly userAgent: string;
  readonly screen: string;
  readonly window: string;
  readonly chromium: number | null;
  readonly webgl2: boolean;
  readonly renderer: string;
  readonly webgpu: boolean;
  readonly camera: boolean;
  readonly storage: boolean;
  readonly language: string;
  readonly online: boolean;
}

/** The copyable report a visitor sends back. Plain English labels, whatever the page language. */
export function formatReport(r: TvReport): string {
  const yes = (v: boolean) => (v ? 'yes' : 'no');
  return [
    'MoveNWow TV test',
    `Device: ${r.device}`,
    `Verdict: ${assessTv(r.chromium, r.webgl2)} (needs Chromium ${CHROMIUM_FLOOR}+ and WebGL2)`,
    `Chromium: ${r.chromium ?? 'unknown'}`,
    `WebGL2: ${yes(r.webgl2)}`,
    `Graphics: ${r.renderer || 'unknown'}`,
    `WebGPU: ${yes(r.webgpu)}`,
    `Camera (getUserMedia): ${yes(r.camera)}`,
    `Storage (localStorage): ${yes(r.storage)}`,
    `Screen: ${r.screen}`,
    `Window: ${r.window}`,
    `Language: ${r.language}`,
    `Online: ${yes(r.online)}`,
    `User agent: ${r.userAgent}`,
  ].join('\n');
}
