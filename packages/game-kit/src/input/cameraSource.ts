/**
 * Camera source choice: which camera feeds hand tracking. Pure helpers (no Vue):
 * webcam detection, the remembered last choice (zod-validated localStorage) and
 * the `source` route query. 'mock' is `?mock=1` only and is never remembered.
 */
import '../zodConfig';
import { z } from 'zod';
import { isTvBrowser } from '../stage/graphics';
import { isNativeApp } from './nativeApp';

export type CameraChoice = 'webcam' | 'phone';

export const CAMERA_CHOICE_STORAGE_KEY = 'motionplay.cameraSource.v1';

const storedChoiceSchema = z.strictObject({ source: z.enum(['webcam', 'phone']) });

/** Minimal Storage surface (lets tests pass a fake). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
}

/** The remembered choice, or null when absent, malformed or unreadable. */
export function loadLastSource(
  storage: StorageLike | null = defaultStorage(),
): CameraChoice | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CAMERA_CHOICE_STORAGE_KEY);
    if (raw === null) return null;
    const parsed = storedChoiceSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.source : null;
  } catch {
    return null;
  }
}

export function saveLastSource(
  source: CameraChoice,
  storage: StorageLike | null = defaultStorage(),
): void {
  try {
    storage?.setItem(CAMERA_CHOICE_STORAGE_KEY, JSON.stringify({ source }));
  } catch {
    /* quota or blocked storage: remembering is optional */
  }
}

/**
 * Whether this computer has a camera, from enumerateDevices(). Video inputs are
 * listed (with empty ids) even before permission was granted. Never throws.
 */
export async function detectWebcam(
  devices: Pick<MediaDevices, 'enumerateDevices'> | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator.mediaDevices,
): Promise<boolean> {
  try {
    const all = (await devices?.enumerateDevices()) ?? [];
    return all.some((d) => d.kind === 'videoinput');
  } catch {
    return false;
  }
}

/** Which card starts selected: no webcam -> phone; otherwise the last choice, else the webcam. */
export function defaultChoice(hasWebcam: boolean, last: CameraChoice | null): CameraChoice {
  if (!hasWebcam) return 'phone';
  return last ?? 'webcam';
}

/** Cards in display order: the remembered choice comes first. */
export function cardOrder(hasWebcam: boolean, last: CameraChoice | null): CameraChoice[] {
  return hasWebcam && last === 'phone' ? ['phone', 'webcam'] : ['webcam', 'phone'];
}

/** What moves the player: a camera, or the keyboard (to try games without one; never remembered). */
export type PlaySource = CameraChoice | 'keyboard';

/** The `source` query of a game page. */
export function parseSourceQuery(value: unknown): PlaySource | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v === 'webcam' || v === 'phone' || v === 'keyboard' ? v : null;
}

/**
 * Whether playing with a keyboard is offered at all: only in a computer's browser. A phone, a
 * tablet and a TV remote have no F, K or P (owner report 2026-12-29: "playing in mobile showing pc
 * keyboard controls"), so in the app and in a phone's browser no screen may name such a key.
 */
export function keyboardOffered(
  inApp: boolean = isNativeApp(),
  finePointer: boolean = typeof matchMedia !== 'function' ||
    matchMedia('(any-pointer: fine)').matches,
  userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
): boolean {
  return !inApp && finePointer && !isTvBrowser(userAgent);
}

/** The `source` query on this device: the keyboard only where it is offered, else null (ask). */
export function sourceHere(value: unknown, keyboard = keyboardOffered()): PlaySource | null {
  const source = parseSourceQuery(value);
  return source === 'keyboard' && !keyboard ? null : source;
}

/** Where the game starts once a camera is chosen. */
export function gameRoute(id: string, source: PlaySource): string {
  return `/play/${id}?source=${source}`;
}

/** Camera choice before a game. `change` asks again even when a phone is still connected. */
export function setupRoute(id: string, change = false): string {
  return `/play/setup?game=${id}${change ? '&change=1' : ''}`;
}
