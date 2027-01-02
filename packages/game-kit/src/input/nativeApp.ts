/**
 * The MotionPlay Android app (`android/`) runs the games in a WebView and tracks the body
 * natively with MediaPipe on the device's GPU or CPU. It talks to this page through one
 * injected object, `window.MotionPlayNative` (androidx.webkit `addWebMessageListener`,
 * allowed only for the app's own origin), with JSON strings:
 *
 *   page -> app  {"t":"hello","v":1}            first message; lets the app answer
 *                {"t":"start","task":"body"}    open the camera and track
 *                {"t":"stop"}                   close the camera
 *                {"t":"stay","on":true}         visitors are here: Back on the first page must not
 *                                               close the app
 *                {"t":"warm"}                   load the body model, with the camera closed: a game
 *                                               is about to be chosen
 *                {"t":"busy","on"}              the page builds its scene: a bad moment to time the
 *                                               model on the GPU and the CPU
 *                {"t":"report",...}             game numbers for the app's debug overlay
 *                {"t":"say","id","text","lang"}  speak (text to speech)
 *                {"t":"listen","id","lang","ms"} listen once (speech recognition)
 *                {"t":"hush"}                    stop speaking and listening
 *                {"t":"photo","id"}              one camera frame as a JPEG
 *                {"t":"bat","on"}               also look for a bat or stick in the hands
 *                {"t":"people","max"}         look for one person only: a slow device is quicker
 *                {"t":"profile","name"}         how the tracking is set up (motion-core's
 *                                               trackingProfile.ts); apps without "profile" in `can`
 *                                               ignore it, and the page's own part still counts
 *                {"t":"view","on","side"?,"every"?}  camera pictures for the start screen; larger and
 *                                               more often for the studio (long side, ms between)
 *                {"t":"save","id","part","data","last","name","mime"}  a clip or a picture for
 *                                               the gallery, in parts of base64
 *                {"t":"linkStart"}               wait for a phone as the camera (a TV)
 *                {"t":"linkRelease"}             let the phone that is the camera go; it must scan again
 *                {"t":"store","id","op","ns","key"?,"value"?}   the app's own storage (store/native.ts)
 *                {"t":"licence","do","id"?,"text"?}   look, or use (a licence text); only where the
 *                                               app says "licence" (see venue/licence.ts)
 *                {"t":"console","do","phone"?}   the operator's phone: on, off, look, or end one
 *                {"t":"console","id","answer"}  what the desk says to a phone's question
 *                {"t":"update","do"}            the Update button: look, lookNow, get, install, allow
 *                                               or stop (see update/words.ts and Updater.java)
 *                {"t":"account","do":"hello"}   are there accounts here, and which device is this
 *                {"t":"account","do":"call","id","method","path","body"?,"lang"}  ask the server;
 *                                               the app adds the tokens, which this page never sees
 *                {"t":"account","do":"google","id","link","lang"}  Android's own "Sign in with Google"
 *                {"t":"account","do":"cancel","id"}
 *   app -> page  {"t":"app","v","id","name","build","commercial","can":[...],"restarted"?}
 *                     the answer to hello (not from older apps): which messages the app knows, and
 *                     when Android stopped the last page, where it was
 *                {"t":"stored","id","ok","value"?,"code"?}   the answer to "store"
 *                {"t":"console","id","phone","name","ask"}   a paired phone asks the desk
 *                     (see venue/consoleBridge.ts); answered within 5 s, or the phone hears "busy"
 *                {"t":"consoleState","state","url"?,"phones":[{"id","name","since"}...]}
 *                {"t":"licence","state","code","until"?,"number"?,"kind"?,"holder"?,"stations"?,
 *                 "features"?,"games"?,"next"?,"clockBack"?,"id"?,"problem"?}   what the licence
 *                     allows now, after every change; "code" is the device's. id, problem: the
 *                     answer to "use"; no problem: it was taken. Times are epoch ms
 *                {"t":"status","state":"starting"|"running"|"error","code"?,"message"?}
 *                {"t":"pose","seq","cap","ms","w","h","p":[[x,y,z,v x33]...],"wp":[...],
 *                 "bat":[[handle x,y, tip x,y, sure]...]}  only after "bat" on; sure -1: the room
 *                                               behind that player is not known yet
 *                {"t":"voice","state":"ready","speak","listen","langs"?}   after hello
 *                {"t":"voice","state":"spoken"|"heard"|"none"|"error","id","texts"?,"code"?}
 *                {"t":"photo","id","data"}       data:image/jpeg;base64,... or null
 *                {"t":"view","mirror","data"}    a small picture, a few times a second after "view" on
 *                {"t":"saved","id","ok","where"?}   the clip is in the gallery, or could not be kept
 *                {"t":"flat","on"}               the phone lies flat, or stands up again
 *                {"t":"health","camera","model","dark","hot","phone","paused","rtt"?}
 *                     once a second while tracking: the camera's own pictures a second, model ms,
 *                     a dark room, Android's thermal status (0 to 6). phone: it is the TV's phone,
 *                     with its Wi-Fi round trip, and paused when its app is in the background
 *                {"t":"update","state","here","test","build"?,"newer"?,"size"?,"done"?,"problem"?}
 *                     how the app's own update stands; builds are the time they were made, in s
 *                {"t":"link","state","url"?,"address"?,"tv"?,"phone"?,"note"?}
 *                     a phone as the camera (see PhoneCameraHost.java): "waiting" with the
 *                     QR code's url, "connected", "lost", or "off" (no home network)
 *                {"t":"account","state":"ready","on","google","signedIn","install","device","version"}
 *                {"t":"account","state":"signedOut","why"}
 *                {"t":"account","id","status","body"} or {"t":"account","id","problem"}
 *
 * The app sends a pose message for every tracked camera frame, also with no body in it.
 * `cap` is the camera's capture time on the device's wall clock (epoch ms), so the page
 * can measure camera-to-game delay with `performance.timeOrigin + performance.now()`.
 * Pure helpers (parsing, timestamps, delay statistics) are exported for tests.
 */
import type {
  BodyAppearance,
  BodyDetection,
  BodyLandmark,
  DetectionFrame,
  HeldThing,
  Unsubscribe,
} from '@mp/motion-core';
import { StaleGate } from '@mp/motion-core';
import type { DetectionPipeline } from '@mp/motion-core';
import type { LicenceKind, LicenceProblem, LicenceState } from '../venue/licenceCheck';
import { APP_VERSION, DEVICE_KINDS, UUID, type DeviceKind } from '../account/shapes';
import type { CameraHealth } from './cameraHealth';
import { WebcamTrackingError, type WebcamTrackingErrorCode } from './webcamTracking';

export const NATIVE_PROTOCOL_VERSION = 1;
/** Pose model landmarks per body. */
export const POSE_POINTS = 33;
/** How long start() waits for the camera and the model (first start compiles GPU shaders). */
export const NATIVE_START_TIMEOUT_MS = 20_000;
/** A delay outside 0..this is a clock problem, not a real delay: the arrival time is used. */
export const MAX_PLAUSIBLE_DELAY_MS = 2_000;

/** The object the app injects (a WebMessageListener's JS object). */
export interface NativeBridgeLike {
  postMessage(message: string): void;
  onmessage?: ((event: { data: unknown }) => void) | null;
  addEventListener?(type: 'message', listener: (event: { data: unknown }) => void): void;
}

export type NativeErrorCode = Extract<
  WebcamTrackingErrorCode,
  'permission_denied' | 'no_camera' | 'model_load_failed' | 'tracking_failed'
>;

export type NativeMessage =
  | {
      readonly t: 'status';
      readonly state: 'starting' | 'running' | 'error' | 'stopped';
      readonly code?: NativeErrorCode;
      readonly message?: string;
      readonly delegate?: string;
    }
  | {
      readonly t: 'pose';
      readonly seq: number;
      readonly cap: number;
      readonly ms: number;
      readonly w: number;
      readonly h: number;
      readonly p: readonly (readonly number[])[];
      readonly wp?: readonly (readonly number[])[];
      readonly bat?: readonly (readonly number[])[];
      readonly ap?: readonly (readonly number[] | null)[];
    }
  | {
      readonly t: 'voice';
      readonly state: 'ready';
      readonly speak: boolean;
      readonly listen: boolean;
      /** Languages (two letters) the device's voice can speak; missing from older apps. */
      readonly langs?: readonly string[];
    }
  | {
      readonly t: 'voice';
      readonly state: 'spoken' | 'heard' | 'none' | 'error';
      readonly id: number;
      readonly texts: readonly string[];
      readonly code?: string;
    }
  | { readonly t: 'photo'; readonly id: number; readonly data: string | null }
  | { readonly t: 'view'; readonly mirror: boolean; readonly data: string }
  | { readonly t: 'saved'; readonly id: number; readonly ok: boolean; readonly where?: string }
  | { readonly t: 'flat'; readonly on: boolean }
  | ({ readonly t: 'health' } & CameraHealth)
  | UpdateMessage
  | PhoneLinkMessage
  | NativeAppMessage
  | NativeLicenceMessage
  | NativeConsoleQuestion
  | NativeConsoleState
  | StoredMessage
  | AccountMessage;

/** A phone that is paired as the operator's console asks something. */
export interface NativeConsoleQuestion {
  readonly t: 'console';
  readonly id: number;
  /** The pairing it came by. */
  readonly phone: string;
  readonly name: string;
  readonly ask: string;
}
export interface NativeConsoleState {
  readonly t: 'consoleState';
  readonly state: 'off' | 'on' | 'no_network';
  /** The address in the QR code, with the secret behind the '#'. */
  readonly url?: string;
  readonly phones: readonly {
    readonly id: string;
    readonly name: string;
    readonly since: number;
  }[];
}

/** What the licence allows, as the app has checked it (LicenceStore.java). */
export interface NativeLicenceMessage {
  readonly t: 'licence';
  readonly state: LicenceState;
  readonly code: string;
  readonly until?: number;
  readonly number?: string;
  readonly kind?: LicenceKind;
  readonly holder?: string;
  readonly stations?: number;
  readonly features?: readonly string[];
  /** Missing: all games. */
  readonly games?: readonly string[];
  readonly next?: { readonly number: string; readonly from: number };
  readonly clockBack?: boolean;
  /** The answer to one "use". */
  readonly id?: number;
  readonly problem?: LicenceProblem;
}

/** Which app this page runs in, and what it can do (its answer to hello). */
export interface NativeAppMessage {
  readonly t: 'app';
  readonly v: number;
  readonly id: string;
  readonly name: string;
  /** When it was built, seconds; 0: by hand. */
  readonly build: number;
  readonly commercial: boolean;
  /** The messages it understands. */
  readonly can: readonly string[];
  /** Android stopped the last page (no memory left, or a crash), and the app opened this one. */
  readonly restarted?: {
    readonly path: string;
    readonly crashed: boolean;
    /** How often since the app was started. */
    readonly times: number;
  };
}

/** The app's answer to one "store" message (see store/native.ts). */
export interface StoredMessage {
  readonly t: 'stored';
  readonly id: number;
  readonly ok: boolean;
  readonly value?: string;
  readonly code?: string;
}

const ACCOUNT_PROBLEMS = ['offline', 'timeout', 'cancelled', 'no_google', 'failed'] as const;
export type AccountProblem = (typeof ACCOUNT_PROBLEMS)[number];

/** The app's answer to "hello": whether it has accounts, and how it names this device. */
export interface AccountReady {
  readonly t: 'account';
  readonly state: 'ready';
  readonly on: boolean;
  /** Android's own Google sign-in works here. */
  readonly google: boolean;
  readonly signedIn: boolean;
  /** The installation's own random number. */
  readonly install: string;
  readonly device: { readonly kind: DeviceKind; readonly name: string; readonly os: string };
  /** '' in test builds. */
  readonly version: string;
}
export type AccountMessage =
  | AccountReady
  | { readonly t: 'account'; readonly state: 'signedOut'; readonly why: string }
  | {
      readonly t: 'account';
      readonly id: number;
      readonly status: number;
      readonly body: Readonly<Record<string, unknown>>;
    }
  | { readonly t: 'account'; readonly id: number; readonly problem: AccountProblem };

const UPDATE_STATES = [
  'off',
  'none',
  'looking',
  'getting',
  'checking',
  'ready',
  'allow',
  'installer',
] as const;
const UPDATE_PROBLEMS = [
  'offline',
  'page',
  'broke',
  'changed',
  'wrong',
  'space',
  'notInstalled',
  'noInstaller',
  'noSettings',
] as const;
export type UpdateProblem = (typeof UPDATE_PROBLEMS)[number];

/** How the app's own update stands (Updater.java). */
export interface UpdateMessage {
  readonly t: 'update';
  readonly state: (typeof UPDATE_STATES)[number];
  /** When this app was built, seconds; 0: by hand. */
  readonly here: number;
  /** Not the main app: it can always go back to that one. */
  readonly test: boolean;
  /** The main app on the release page, when there is one to offer. */
  readonly build?: number;
  readonly newer?: boolean;
  readonly size?: number;
  readonly done?: number;
  readonly problem?: UpdateProblem;
}

/** Where the TV's phone camera link stands (the app on the TV; the phone runs the app too). */
export interface PhoneLinkMessage {
  readonly t: 'link';
  readonly state: 'waiting' | 'connected' | 'lost' | 'off';
  /** The QR code: the TV's own page on the home network (http://192.168.x.y:port/). */
  readonly url?: string;
  /** The TV's address, for typing into the phone when the code can't be scanned. */
  readonly address?: string;
  readonly tv?: string;
  readonly phone?: string;
  /** What the phone or the TV last reported, such as a camera error. */
  readonly note?: string;
}

const LINK_STATES = ['waiting', 'connected', 'lost', 'off'] as const;
const PRIVATE_IPV4 = /^(10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}$/;

/** Only a page on the home network can be in the QR code. */
export function isHomeNetworkUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' && PRIVATE_IPV4.test(u.hostname) && u.pathname === '/';
  } catch {
    return false;
  }
}

const CONSOLE_STATES = ['off', 'on', 'no_network'] as const;
const LICENCE_STATES = ['off', 'demo', 'ok', 'grace', 'ended'] as const;
const LICENCE_KINDS = ['demo', 'studio', 'school', 'event', 'gaming_centre'] as const;
const isTexts = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((t) => typeof t === 'string');

function shortText(v: unknown, max = 120): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
}

/** Largest camera frame the app may send as a photo (base64 characters). */
export const MAX_PHOTO_CHARS = 3_000_000;

const ERROR_CODES: readonly NativeErrorCode[] = [
  'permission_denied',
  'no_camera',
  'model_load_failed',
  'tracking_failed',
];

const isJpeg = (v: unknown): v is string =>
  typeof v === 'string' &&
  v.length <= MAX_PHOTO_CHARS &&
  /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isPoseArray = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === POSE_POINTS * 4 && v.every(isNum);
const isBatArray = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === 5 && v.every(isNum);
const APPEARANCE_VALUES = 13;
const isAppearanceItem = (v: unknown): v is number[] | null =>
  v === null || (Array.isArray(v) && v.length === APPEARANCE_VALUES && v.every(isNum));

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function parseAccount(o: Record<string, unknown>): AccountMessage | null {
  if (o['state'] === 'ready') {
    const { install, version } = o;
    const device = isObject(o['device']) ? o['device'] : {};
    const on = o['on'] === true;
    const known = typeof install === 'string' && UUID.test(install);
    if (on && !known) return null; // nothing works without the installation's number
    return {
      t: 'account',
      state: 'ready',
      on,
      google: on && o['google'] === true,
      signedIn: on && o['signedIn'] === true,
      install: known ? install : '',
      device: {
        kind: DEVICE_KINDS.find((k) => k === device['kind']) ?? 'other',
        name: shortText(device['name'], 60) ?? '',
        os: shortText(device['os'], 40) ?? '',
      },
      version: typeof version === 'string' && APP_VERSION.test(version) ? version : '',
    };
  }
  if (o['state'] === 'signedOut') {
    const { why } = o;
    return {
      t: 'account',
      state: 'signedOut',
      why: typeof why === 'string' && /^[a-z_]{1,20}$/.test(why) ? why : '',
    };
  }
  const { id, status, body } = o;
  if (o['state'] !== undefined || !Number.isInteger(id)) return null;
  const problem = ACCOUNT_PROBLEMS.find((p) => p === o['problem']);
  if (problem) return { t: 'account', id: id as number, problem };
  if (!Number.isInteger(status) || (status as number) < 100 || (status as number) > 599)
    return null;
  if (!isObject(body)) return null;
  return { t: 'account', id: id as number, status: status as number, body };
}

/** One message from the app, or null when it is not one this page understands. */
export function parseNativeMessage(raw: unknown): NativeMessage | null {
  let m: unknown = raw;
  if (typeof raw === 'string') {
    try {
      m = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (typeof m !== 'object' || m === null) return null;
  const o = m as Record<string, unknown>;
  if (o['t'] === 'status') {
    const state = o['state'];
    if (state !== 'starting' && state !== 'running' && state !== 'error' && state !== 'stopped')
      return null;
    const code = ERROR_CODES.find((c) => c === o['code']);
    return {
      t: 'status',
      state,
      ...(code ? { code } : {}),
      ...(typeof o['message'] === 'string' ? { message: o['message'] } : {}),
      ...(typeof o['delegate'] === 'string' ? { delegate: o['delegate'] } : {}),
    };
  }
  if (o['t'] === 'pose') {
    const { seq, cap, ms, w, h, p, wp, bat, ap } = o;
    if (!isNum(seq) || !isNum(cap) || !isNum(ms) || !isNum(w) || !isNum(h)) return null;
    if (w <= 0 || h <= 0 || !Array.isArray(p) || p.length > 4 || !p.every(isPoseArray)) return null;
    const world = Array.isArray(wp) && wp.length === p.length && wp.every(isPoseArray);
    const bats = Array.isArray(bat) && bat.length === p.length && bat.every(isBatArray);
    const appearances = Array.isArray(ap) && ap.length === p.length && ap.every(isAppearanceItem);
    return {
      t: 'pose',
      seq,
      cap,
      ms,
      w,
      h,
      p,
      ...(world ? { wp } : {}),
      ...(bats ? { bat } : {}),
      ...(appearances ? { ap } : {}),
    };
  }
  if (o['t'] === 'voice') {
    const state = o['state'];
    if (state === 'ready') {
      const langs = Array.isArray(o['langs'])
        ? (o['langs'] as unknown[]).filter(
            (l): l is string => typeof l === 'string' && /^[a-z]{2,3}$/.test(l),
          )
        : undefined;
      return {
        t: 'voice',
        state,
        speak: o['speak'] === true,
        listen: o['listen'] === true,
        ...(langs ? { langs } : {}),
      };
    }
    if (state !== 'spoken' && state !== 'heard' && state !== 'none' && state !== 'error')
      return null;
    const id = o['id'];
    if (!isNum(id)) return null;
    const raw = Array.isArray(o['texts']) ? (o['texts'] as unknown[]) : [];
    const texts = raw
      .filter((t): t is string => typeof t === 'string')
      .slice(0, 10)
      .map((t) => t.slice(0, 200));
    const code = typeof o['code'] === 'string' ? o['code'].slice(0, 40) : undefined;
    return { t: 'voice', state, id, texts, ...(code ? { code } : {}) };
  }
  if (o['t'] === 'link') {
    const state = LINK_STATES.find((s) => s === o['state']);
    if (!state) return null;
    const url = typeof o['url'] === 'string' && isHomeNetworkUrl(o['url']) ? o['url'] : undefined;
    const address =
      typeof o['address'] === 'string' && PRIVATE_IPV4.test(o['address'])
        ? o['address']
        : undefined;
    const tv = shortText(o['tv'], 60);
    const phone = shortText(o['phone'], 60);
    const note = shortText(o['note']);
    return {
      t: 'link',
      state,
      ...(url ? { url } : {}),
      ...(address ? { address } : {}),
      ...(tv ? { tv } : {}),
      ...(phone ? { phone } : {}),
      ...(note ? { note } : {}),
    };
  }
  if (o['t'] === 'update') {
    const state = UPDATE_STATES.find((s) => s === o['state']);
    if (!state) return null;
    const { here, build, size, done } = o;
    const problem = UPDATE_PROBLEMS.find((p) => p === o['problem']);
    return {
      t: 'update',
      state,
      here: isNum(here) ? here : 0,
      test: o['test'] === true,
      ...(isNum(build) && build > 0 && isNum(size) && size > 0
        ? { build, newer: o['newer'] === true, size, done: isNum(done) ? done : 0 }
        : {}),
      ...(problem ? { problem } : {}),
    };
  }
  if (o['t'] === 'app') {
    const { v, id, name, build, can, restarted } = o;
    if (!isNum(v) || typeof id !== 'string') return null;
    const was =
      typeof restarted === 'object' && restarted !== null
        ? (restarted as Record<string, unknown>)
        : null;
    const path = was?.['path'];
    return {
      t: 'app',
      v,
      id,
      name: shortText(name, 60) ?? '',
      build: isNum(build) ? build : 0,
      commercial: o['commercial'] === true,
      can: Array.isArray(can) ? can.filter((c): c is string => typeof c === 'string') : [],
      // Only a place in this app.
      ...(was && typeof path === 'string' && /^\/(?!\/)/.test(path)
        ? {
            restarted: {
              path: path.slice(0, 200),
              crashed: was['crashed'] === true,
              times: isNum(was['times']) ? was['times'] : 1,
            },
          }
        : {}),
    };
  }
  if (o['t'] === 'stored') {
    const { id, value, code } = o;
    if (!isNum(id)) return null;
    return {
      t: 'stored',
      id,
      ok: o['ok'] === true,
      ...(typeof value === 'string' ? { value } : {}),
      ...(typeof code === 'string' ? { code: code.slice(0, 40) } : {}),
    };
  }
  if (o['t'] === 'console') {
    const { id, phone, name, ask } = o;
    if (!isNum(id) || typeof phone !== 'string' || typeof ask !== 'string') return null;
    return { t: 'console', id, phone, name: shortText(name, 40) ?? '', ask };
  }
  if (o['t'] === 'consoleState') {
    const state = CONSOLE_STATES.find((s) => s === o['state']);
    if (!state) return null;
    const url = typeof o['url'] === 'string' && isHomeNetworkUrl(o['url']) ? o['url'] : undefined;
    const phones = Array.isArray(o['phones']) ? (o['phones'] as Record<string, unknown>[]) : [];
    return {
      t: 'consoleState',
      state,
      ...(url ? { url } : {}),
      phones: phones.flatMap(({ id, name, since }) =>
        typeof id === 'string' && isNum(since)
          ? [{ id, name: shortText(name, 40) ?? '', since }]
          : [],
      ),
    };
  }
  if (o['t'] === 'licence') {
    const state = LICENCE_STATES.find((s) => s === o['state']);
    const code = shortText(o['code'], 30);
    if (!state || !code) return null;
    const { until, stations, features, games, next, id } = o;
    const number = shortText(o['number'], 40);
    const kind = LICENCE_KINDS.find((k) => k === o['kind']);
    const holder = shortText(o['holder']);
    const problem = shortText(o['problem'], 30) as LicenceProblem | undefined;
    const from = (next as { from?: unknown } | undefined)?.from;
    const later = shortText((next as { number?: unknown } | undefined)?.number, 40);
    return {
      t: 'licence',
      state,
      code,
      ...(isNum(until) ? { until } : {}),
      ...(number ? { number } : {}),
      ...(kind ? { kind } : {}),
      ...(holder ? { holder } : {}),
      ...(isNum(stations) ? { stations } : {}),
      ...(isTexts(features) ? { features } : {}),
      ...(isTexts(games) ? { games } : {}),
      ...(isNum(from) && later ? { next: { number: later, from } } : {}),
      ...(o['clockBack'] === true ? { clockBack: true } : {}),
      ...(isNum(id) ? { id } : {}),
      ...(problem ? { problem } : {}),
    };
  }
  if (o['t'] === 'photo') {
    const { id, data } = o;
    if (!isNum(id)) return null;
    return { t: 'photo', id, data: isJpeg(data) ? data : null };
  }
  if (o['t'] === 'view') {
    const { data } = o;
    return isJpeg(data) ? { t: 'view', mirror: o['mirror'] === true, data } : null;
  }
  if (o['t'] === 'saved') {
    const { id } = o;
    if (!isNum(id)) return null;
    const where = shortText(o['where'], 80);
    return { t: 'saved', id, ok: o['ok'] === true, ...(where ? { where } : {}) };
  }
  if (o['t'] === 'health') {
    const { camera, model, hot, rtt } = o;
    if (!isNum(camera) || !isNum(model) || !isNum(hot)) return null;
    return {
      t: 'health',
      cameraFps: camera,
      modelMs: model,
      dark: o['dark'] === true,
      hot,
      phone: o['phone'] === true,
      paused: o['paused'] === true,
      ...(isNum(rtt) ? { roundTripMs: rtt } : {}),
    };
  }
  if (o['t'] === 'flat') return { t: 'flat', on: o['on'] === true };
  if (o['t'] === 'account') return parseAccount(o);
  return null;
}

function toLandmarks(flat: readonly number[]): BodyLandmark[] {
  const out: BodyLandmark[] = [];
  for (let i = 0; i < POSE_POINTS; i++) {
    const k = i * 4;
    out.push({ x: flat[k]!, y: flat[k + 1]!, z: flat[k + 2]!, visibility: flat[k + 3]! });
  }
  return out;
}

function heldFromNative(v: readonly number[]): HeldThing {
  return {
    handle: { x: v[0]!, y: v[1]! },
    tip: { x: v[2]!, y: v[3]! },
    sure: Math.min(1, Math.max(0, v[4]!)),
    roomKnown: v[4]! >= 0,
  };
}

function appearanceFromNative(v: readonly number[]): BodyAppearance {
  return {
    hueBins: v.slice(0, 8),
    chroma: [v[8]!, v[9]!, v[10]!],
    neutralShare: v[11]!,
    neutralLuma: v[12]!,
    samples: 64,
  };
}

/** Body detections from a pose message, in the same shape the web model gives. */
export function bodyDetectionsFromNative(
  message: Extract<NativeMessage, { t: 'pose' }>,
  timestampMs: number,
): BodyDetection[] {
  return message.p.map((flat, i) => {
    const world = message.wp?.[i];
    const bat = message.bat?.[i];
    const ap = message.ap?.[i];
    return {
      timestampMs,
      landmarks: toLandmarks(flat),
      ...(world ? { worldLandmarks: toLandmarks(world) } : {}),
      sourceWidth: message.w,
      sourceHeight: message.h,
      ...(bat ? { held: heldFromNative(bat) } : {}),
      ...(ap ? { appearance: appearanceFromNative(ap) } : {}),
    };
  });
}

export interface PoseTiming {
  /** Capture time on this page's performance clock, strictly after the previous one. */
  readonly timestampMs: number;
  /** Capture to arrival in this page, ms; null when the clocks did not agree. */
  readonly delayMs: number | null;
}

/**
 * Maps the app's capture time (epoch ms) to this page's performance clock. Both read the
 * same device clock, so the difference to arrival is the real camera-to-game delay.
 */
export function poseTiming(
  captureEpochMs: number,
  arrivalPerfMs: number,
  timeOriginMs: number,
  lastTimestampMs: number,
): PoseTiming {
  const capturePerf = captureEpochMs - timeOriginMs;
  const delay = arrivalPerfMs - capturePerf;
  const plausible = delay >= 0 && delay <= MAX_PLAUSIBLE_DELAY_MS;
  const raw = plausible ? capturePerf : arrivalPerfMs;
  // Motion detection needs increasing timestamps; 1 µs is enough to keep the order.
  const timestampMs = raw > lastTimestampMs ? raw : lastTimestampMs + 0.001;
  return { timestampMs, delayMs: plausible ? delay : null };
}

/** Median and 95th percentile of the values (0 when empty). */
export function percentiles(values: readonly number[]): { p50: number; p95: number } {
  if (values.length === 0) return { p50: 0, p95: 0 };
  const s = [...values].sort((a, b) => a - b);
  const at = (q: number): number => s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
  return { p50: at(0.5), p95: at(0.95) };
}

// ---------------------------------------------------------------------------
// Link to the app
// ---------------------------------------------------------------------------

type BridgeWindow = { MotionPlayNative?: unknown };

/** The app's injected object, or null in a normal browser. */
export function getNativeBridge(
  win: BridgeWindow | undefined = typeof window === 'undefined'
    ? undefined
    : (window as unknown as BridgeWindow),
): NativeBridgeLike | null {
  const b = win?.MotionPlayNative as NativeBridgeLike | undefined;
  return b && typeof b.postMessage === 'function' ? b : null;
}

/** True when this page runs inside the MotionPlay Android app. */
export const isNativeApp = (): boolean => getNativeBridge() !== null;

export interface NativeLink {
  send(message: Record<string, unknown>): void;
  subscribe(listener: (message: NativeMessage, arrivalMs: number) => void): Unsubscribe;
  /** What the app said about itself; null before it did, and always with an older app. */
  appInfo?(): NativeAppMessage | null;
}

let sharedLink: NativeLink | null = null;

/** One link per page: the app keeps one answer channel per page. */
export function getNativeLink(): NativeLink | null {
  if (sharedLink) return sharedLink;
  const bridge = getNativeBridge();
  if (!bridge) return null;
  sharedLink = createNativeLink(bridge, () => performance.now());
  return sharedLink;
}

export function createNativeLink(bridge: NativeBridgeLike, now: () => number): NativeLink {
  const listeners = new Set<(message: NativeMessage, arrivalMs: number) => void>();
  let info: NativeAppMessage | null = null;
  const onMessage = (event: { data: unknown }): void => {
    const arrival = now();
    const message = parseNativeMessage(event.data);
    if (!message) return;
    if (message.t === 'app') info = message;
    for (const l of [...listeners]) l(message, arrival);
  };
  if (typeof bridge.addEventListener === 'function') bridge.addEventListener('message', onMessage);
  else bridge.onmessage = onMessage;
  const send = (message: Record<string, unknown>): void => {
    try {
      bridge.postMessage(JSON.stringify(message));
    } catch {
      /* the app went away (page closing) */
    }
  };
  send({ t: 'hello', v: NATIVE_PROTOCOL_VERSION });
  return {
    send,
    appInfo: () => info,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Detection pipeline fed by the app
// ---------------------------------------------------------------------------

export interface NativeTrackingStats {
  /** Poses per second that reached this page (last second). */
  readonly hz: number;
  /** The app's model time for the newest pose. */
  readonly inferenceMs: number;
  /** Camera capture to arrival in this page (last ~2 s). */
  readonly delayP50Ms: number;
  readonly delayP95Ms: number;
  /** Poses whose capture time could not be compared with this page's clock. */
  readonly clockMisses: number;
  /** Poses left out because they came much later than usual. */
  readonly staleFrames: number;
  readonly delegate: string | null;
  readonly sourceWidth: number;
  readonly sourceHeight: number;
}

export interface NativePipeline extends DetectionPipeline<BodyDetection> {
  getNativeStats(): NativeTrackingStats | null;
  /** An error the app reports after tracking had started, and null with the next pose. */
  subscribeTrouble(listener: (error: WebcamTrackingError | null) => void): Unsubscribe;
  /** A pose this much later than usual is left out. */
  setStaleMs(ms: number): void;
  /** ms since the last pose; Infinity before the first. */
  quietMs(): number;
  /** Closes the app's camera and opens it again; resolves with the next pose. */
  restart(): Promise<void>;
}

export interface NativePipelineOptions {
  readonly now?: () => number;
  readonly timeOrigin?: number;
  readonly setTimer?: (fn: () => void, ms: number) => unknown;
  readonly clearTimer?: (handle: unknown) => void;
  readonly startTimeoutMs?: number;
  /** Rendered frames per second, for the app's overlay (null: not known). */
  readonly fps?: () => number | null;
  /** How often game numbers go to the app's overlay, ms (0: never). */
  readonly reportEveryMs?: number;
}

const DELAY_WINDOW = 60;
const STALE_MS = 120;

export function createNativePipeline(
  link: NativeLink,
  options: NativePipelineOptions = {},
): NativePipeline {
  const now = options.now ?? (() => performance.now());
  const timeOrigin = options.timeOrigin ?? performance.timeOrigin;
  const setTimer = options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer =
    options.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const listeners = new Set<(frame: DetectionFrame<BodyDetection>) => void>();
  const arrivals: number[] = [];
  const delays: number[] = [];
  const gate = new StaleGate({ extraMs: STALE_MS });
  let lastTs = -Infinity;
  let lastSeq = -1;
  let lastPose: Extract<NativeMessage, { t: 'pose' }> | null = null;
  let clockMisses = 0;
  let delegate: string | null = null;
  let started = false;
  let stopped = false;
  let starting: Promise<void> | null = null;
  let unsub: Unsubscribe | null = null;
  let lastArrival = -Infinity;
  let inTrouble = false;
  let restarted: ((err: WebcamTrackingError | null) => void) | null = null;
  const troubleListeners = new Set<(error: WebcamTrackingError | null) => void>();
  function trouble(error: WebcamTrackingError | null): void {
    if (!error && !inTrouble) return;
    inTrouble = error !== null;
    for (const l of [...troubleListeners]) l(error);
  }
  let reportTimer: unknown = null;

  function onPose(m: Extract<NativeMessage, { t: 'pose' }>, arrival: number): void {
    if (m.seq <= lastSeq && lastSeq - m.seq < 1000) return; // old (a restart counts from 0)
    lastSeq = m.seq;
    lastArrival = arrival;
    const timing = poseTiming(m.cap, arrival, timeOrigin, lastTs);
    // Held up on its way (a busy page, the Wi-Fi to a phone): what it shows is over.
    if (timing.delayMs !== null && !gate.fresh(timing.delayMs, arrival)) return;
    lastTs = timing.timestampMs;
    if (timing.delayMs === null) clockMisses++;
    else {
      delays.push(timing.delayMs);
      if (delays.length > DELAY_WINDOW) delays.shift();
    }
    arrivals.push(arrival);
    while (arrivals.length > 0 && arrivals[0]! < arrival - 1000) arrivals.shift();
    lastPose = m;
    restarted?.(null);
    trouble(null);
    const frame: DetectionFrame<BodyDetection> = {
      frameId: m.seq,
      sourceId: 'native',
      timestampMs: timing.timestampMs,
      arrivedMs: arrival,
      inferenceMs: m.ms,
      detections: bodyDetectionsFromNative(m, timing.timestampMs),
    };
    for (const l of [...listeners]) l(frame);
  }

  function stats(): NativeTrackingStats | null {
    if (!lastPose) return null;
    const cutoff = now() - 1000;
    const { p50, p95 } = percentiles(delays);
    return {
      hz: arrivals.filter((a) => a >= cutoff).length,
      inferenceMs: lastPose.ms,
      delayP50Ms: p50,
      delayP95Ms: p95,
      clockMisses,
      staleFrames: gate.rejected,
      delegate,
      sourceWidth: lastPose.w,
      sourceHeight: lastPose.h,
    };
  }

  function report(): void {
    reportTimer = null;
    if (stopped) return;
    const s = stats();
    link.send({
      t: 'report',
      fps: Math.round(options.fps?.() ?? -1),
      hz: s?.hz ?? 0,
      delayP50: Math.round(s?.delayP50Ms ?? -1),
      delayP95: Math.round(s?.delayP95Ms ?? -1),
      clockMisses: s?.clockMisses ?? 0,
    });
    const every = options.reportEveryMs ?? 1000;
    if (every > 0) reportTimer = setTimer(report, every);
  }

  function begin(): Promise<void> {
    started = true;
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      let timer: unknown = null;
      const finish = (err: Error | null): void => {
        if (settled) return;
        settled = true;
        if (timer !== null) clearTimer(timer);
        if (err) reject(err);
        else {
          resolve();
          if ((options.reportEveryMs ?? 1000) > 0) report();
        }
      };
      unsub = link.subscribe((m, arrival) => {
        if (stopped) return;
        if (m.t === 'status') {
          if (m.delegate) delegate = m.delegate;
          // "running" only means the model is loaded: the first pose (sent for every
          // camera frame, with or without a body) shows that the camera works too.
          if (m.state === 'error') {
            const error = new WebcamTrackingError(
              m.code ?? 'tracking_failed',
              m.message ?? 'The app could not start body tracking.',
            );
            if (!settled) finish(error);
            else if (restarted) restarted(error);
            else trouble(error);
          }
          return;
        }
        if (m.t !== 'pose') return;
        finish(null); // a pose also means it runs
        onPose(m, arrival);
      });
      timer = setTimer(
        () =>
          finish(
            new WebcamTrackingError('tracking_failed', 'The app did not start body tracking.'),
          ),
        options.startTimeoutMs ?? NATIVE_START_TIMEOUT_MS,
      );
      link.send({ t: 'start', task: 'body' });
    });
  }

  return {
    start(): Promise<void> {
      if (stopped) return Promise.reject(new Error('tracking was stopped'));
      starting ??= begin();
      return starting;
    },
    stop(): void {
      if (stopped) return;
      stopped = true;
      if (reportTimer !== null) clearTimer(reportTimer);
      reportTimer = null;
      unsub?.();
      listeners.clear();
      troubleListeners.clear();
      restarted?.(new WebcamTrackingError('unknown', 'Stopped.'));
      if (started) link.send({ t: 'stop' });
    },
    subscribeTrouble(listener) {
      troubleListeners.add(listener);
      return () => {
        troubleListeners.delete(listener);
      };
    },
    setStaleMs: (ms) => gate.setExtra(ms),
    quietMs: () => now() - lastArrival,
    restart(): Promise<void> {
      if (stopped) return Promise.reject(new Error('tracking was stopped'));
      return new Promise<void>((resolve, reject) => {
        const timer = setTimer(
          () => restarted?.(new WebcamTrackingError('tracking_failed', 'No pose came.')),
          options.startTimeoutMs ?? NATIVE_START_TIMEOUT_MS,
        );
        restarted = (error) => {
          restarted = null;
          clearTimer(timer);
          if (error) reject(error);
          else resolve();
        };
        gate.reset();
        // The app takes "start" for done while it still counts as running.
        link.send({ t: 'stop' });
        link.send({ t: 'start', task: 'body' });
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getStats: () => ({ scheduler: null, fallbackReason: null }),
    getNativeStats: stats,
  };
}

/** Frames per second the page draws, from requestAnimationFrame (null outside a browser). */
export function createFpsMeter(): { read(): number | null; stop(): void } {
  if (typeof requestAnimationFrame === 'undefined') return { read: () => null, stop: () => {} };
  const stamps: number[] = [];
  let handle = 0;
  let running = true;
  const loop = (t: number): void => {
    if (!running) return;
    stamps.push(t);
    while (stamps.length > 0 && stamps[0]! < t - 1000) stamps.shift();
    handle = requestAnimationFrame(loop);
  };
  handle = requestAnimationFrame(loop);
  return {
    read: () => stamps.length,
    stop(): void {
      running = false;
      cancelAnimationFrame(handle);
    },
  };
}

let photoId = 0;
/** One camera frame from the app as a JPEG data URL, or null (no frame in time, old app). */
export function requestNativePhoto(link: NativeLink, timeoutMs = 3000): Promise<string | null> {
  const id = ++photoId;
  return new Promise((resolve) => {
    const finish = (data: string | null) => {
      clearTimeout(timer);
      unsub();
      resolve(data);
    };
    const unsub = link.subscribe((m) => {
      if (m.t === 'photo' && m.id === id) finish(m.data);
    });
    const timer = setTimeout(() => finish(null), timeoutMs);
    link.send({ t: 'photo', id });
  });
}
