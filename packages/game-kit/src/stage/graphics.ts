/**
 * The graphics setting picked on the home page: Auto, TV (smooth) or Full detail.
 * Pure helpers (no Vue, no Babylon): the remembered choice (zod-validated
 * localStorage), the `graphics` route query, smart-TV detection from the user
 * agent and what the stage starts with for each choice.
 */
import '../zodConfig';
import { z } from 'zod';
import type { QualityTier } from './quality';
import type { UltraMode } from './ultra';
import { isTvBrowser } from './tvPlatform';

// TV detection lives in tvPlatform.ts (with the renderer/tier rules that use
// it); re-exported here so existing imports keep working.
export { detectTvPlatform, isTvBrowser, TV_BUILD, type TvPlatform } from './tvPlatform';

export type GraphicsMode = 'auto' | 'tv' | 'full';
export const GRAPHICS_MODES: readonly GraphicsMode[] = ['auto', 'tv', 'full'];

export const GRAPHICS_STORAGE_KEY = 'motionplay.graphics.v1';

const storedSchema = z.strictObject({ mode: z.enum(['auto', 'tv', 'full']) });

/** Minimal Storage surface (lets tests pass a fake). */
export interface GraphicsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): GraphicsStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
}

/** The remembered setting; 'auto' when absent, malformed or unreadable. */
export function loadGraphicsMode(storage: GraphicsStorage | null = defaultStorage()): GraphicsMode {
  if (!storage) return 'auto';
  try {
    const raw = storage.getItem(GRAPHICS_STORAGE_KEY);
    if (raw === null) return 'auto';
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.mode : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveGraphicsMode(
  mode: GraphicsMode,
  storage: GraphicsStorage | null = defaultStorage(),
): void {
  try {
    storage?.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify({ mode }));
  } catch {
    /* quota or blocked storage: remembering is optional */
  }
}

/** `?graphics=tv|full|auto` for one visit (bookmarks, tests); anything else is ignored. */
export function parseGraphicsQuery(value: unknown): GraphicsMode | null {
  const v = Array.isArray(value) ? value[0] : value;
  return typeof v === 'string' && (GRAPHICS_MODES as readonly string[]).includes(v)
    ? (v as GraphicsMode)
    : null;
}

export interface ResolvedGraphics {
  readonly mode: GraphicsMode;
  /** Tier the stage starts at. */
  readonly initialTier: QualityTier;
  /** True when the tier stays put whatever the frame rate (picked by hand). */
  readonly locked: boolean;
  /** Multisample anti-aliasing on the canvas; decided once, when the engine is made. */
  readonly antialias: boolean;
  /** The picture above the highest setting: with Full detail, or where Automatic may try it. */
  readonly ultra: UltraMode;
  /** Auto found a smart-TV browser. */
  readonly tvDetected: boolean;
}

/**
 * What the stage starts with. Auto keeps today's look on computers (start high,
 * step down when frames are slow) and starts a detected TV at the TV tier, from
 * where it may step up if the TV keeps up. TV and Full detail are fixed.
 */
export function resolveGraphics(mode: GraphicsMode, userAgent: string): ResolvedGraphics {
  const tvDetected = mode === 'auto' && isTvBrowser(userAgent);
  if (mode === 'tv')
    return {
      ...{ mode, initialTier: 'lite', locked: true, antialias: false },
      ...{ ultra: 'never', tvDetected },
    };
  if (mode === 'full')
    return {
      ...{ mode, initialTier: 'high', locked: true, antialias: true },
      ...{ ultra: 'picked', tvDetected },
    };
  return tvDetected
    ? { mode, initialTier: 'lite', locked: false, antialias: false, ultra: 'never', tvDetected }
    : { mode, initialTier: 'high', locked: false, antialias: true, ultra: 'measured', tvDetected };
}

/** The setting in force for a page: the query wins for this visit, else the remembered one. */
export function currentGraphics(
  query: unknown,
  userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
  storage: GraphicsStorage | null = defaultStorage(),
): ResolvedGraphics {
  return resolveGraphics(parseGraphicsQuery(query) ?? loadGraphicsMode(storage), userAgent);
}
