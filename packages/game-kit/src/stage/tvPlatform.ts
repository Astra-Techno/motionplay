/**
 * Which TV (if any) is this, and what the stage must do about it.
 *
 * LG webOS and Samsung Tizen TVs run a frozen Chromium (2023 sets: Chromium 94)
 * and their GPUs are weak; WebGPU is assumed unavailable on TVs. So on a TV the
 * stage never attempts WebGPU, starts on the lite tier and skips antialiasing,
 * whatever the caller asked for — unless the player picked a graphics setting
 * by hand (locked), which still wins for tier and antialiasing, never for the
 * renderer. The TV build (`vite build --mode tv`, or VITE_TV=1) gets the same
 * treatment on any user agent: it is the chrome94 payload without the tracking
 * models, meant for a TV even when a desktop browser opens it to check.
 *
 * Pure helpers: no DOM, no Vue, no Babylon. The only build-time input is
 * `import.meta.env`, folded away by Vite.
 */
import type { QualityTier } from './quality';

export type TvPlatform = 'webos' | 'tizen' | 'android-tv' | 'other-tv';

// Words smart-TV and TV-stick browsers put in their user agent. Some TV browsers
// (TV Bro, Chrome asked for the desktop site) send a phone or desktop agent:
// the TV setting on the home page covers those.
const TV_WORDS =
  /\b(android ?tv|google ?tv|smart-?tv|hbbtv|tizen|web0s|webos|netcast|bravia|crkey|chromecast|mibox\d*|mitv|vidaa|roku|viera|aquos|philipstv|lumio vision)\b/i;
/** Amazon Fire TV models (AFTMM, AFTKA, ...): case-sensitive so ordinary words never match. */
const FIRE_TV = /\bAFT[A-Z0-9]{1,6}\b/;
/** A bare "TV" device token, as in "(Linux; Android 9; TV)". */
const TV_TOKEN = /[(;]\s*TV\s*[;)]/;

export function isTvBrowser(userAgent: string): boolean {
  return TV_WORDS.test(userAgent) || FIRE_TV.test(userAgent) || TV_TOKEN.test(userAgent);
}

const WEBOS_WORDS = /\b(web0s|webos|netcast)\b/i;
const TIZEN_WORDS = /\btizen\b/i;
/** Android-derived TVs and sticks, including the ones whose agent never says "Android TV". */
const ANDROID_TV_WORDS =
  /\b(android ?tv|google ?tv|bravia|crkey|chromecast|mibox\d*|mitv|lumio vision)\b/i;

/** The TV family behind a user agent, or null when it is not a recognised TV. */
export function detectTvPlatform(userAgent: string): TvPlatform | null {
  if (!isTvBrowser(userAgent)) return null;
  if (WEBOS_WORDS.test(userAgent)) return 'webos';
  if (TIZEN_WORDS.test(userAgent)) return 'tizen';
  if (ANDROID_TV_WORDS.test(userAgent) || FIRE_TV.test(userAgent)) return 'android-tv';
  // A bare "TV" token on Android is an Android TV box that did not say so.
  if (TV_TOKEN.test(userAgent) && /\bandroid\b/i.test(userAgent)) return 'android-tv';
  return 'other-tv';
}

/** `VITE_TV=1` (or `true`) marks the TV build; anything else does not. */
export function isTvBuildFlag(value: unknown): boolean {
  return value === '1' || value === 'true';
}

/**
 * True in the TV build: `vite build --mode tv` or VITE_TV=1. Folded to a
 * constant by Vite, so the phone/desktop build pays nothing for the checks.
 */
export const TV_BUILD: boolean =
  import.meta.env.MODE === 'tv' || isTvBuildFlag(import.meta.env.VITE_TV);

export interface StageDefaultsRequest {
  /** Caller asked for WebGL2 (e.g. `?renderer=webgl`). */
  readonly forceWebGL?: boolean;
  /** Tier the caller wants to start at. */
  readonly initialTier?: QualityTier;
  /** The tier was picked by hand and must stay put. */
  readonly lockTier?: boolean;
  /** Multisample antialiasing the caller wants. */
  readonly antialias?: boolean;
}

export interface StageDefaults {
  readonly forceWebGL: boolean;
  readonly initialTier: QualityTier;
  readonly antialias: boolean;
  /** The TV family detected, or null. */
  readonly tvPlatform: TvPlatform | null;
}

/**
 * The stage settings actually used. On webOS, Tizen and Android TV (and in the
 * TV build on any agent) WebGL2 is forced: no WebGPU attempt on a TV, even for
 * a hand-picked Full detail. Tier and antialiasing default to the TV values
 * (lite, off) on any recognised TV or in the TV build, but a locked hand-picked
 * setting keeps its tier and antialiasing. Everywhere else the caller's
 * request passes through unchanged.
 */
export function resolveStageDefaults(
  request: StageDefaultsRequest,
  userAgent: string,
  tvBuild: boolean = TV_BUILD,
): StageDefaults {
  const tvPlatform = detectTvPlatform(userAgent);
  const tv = tvBuild || tvPlatform !== null;
  const forceWebGL =
    (request.forceWebGL ?? false) ||
    tvBuild ||
    tvPlatform === 'webos' ||
    tvPlatform === 'tizen' ||
    tvPlatform === 'android-tv';
  const locked = request.lockTier ?? false;
  return {
    forceWebGL,
    initialTier: tv && !locked ? 'lite' : (request.initialTier ?? 'high'),
    antialias: tv && !locked ? false : (request.antialias ?? true),
    tvPlatform,
  };
}
