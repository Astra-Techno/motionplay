/**
 * How the last game of this visit ran, in case somebody wants to tell us about a problem with it.
 * Only in the memory of this page; it goes nowhere unless they tick it and send it.
 */
import type { Fields } from '../account/keys';
import type { Controls } from '../account/hooks';
import type { DiagnosticsView } from '../input/diagnostics';

let lately: { readonly game: string; readonly facts: Fields } | null = null;
const errors: string[] = [];

export function noteLately(game: string, input: Controls, d: DiagnosticsView | null): void {
  const whole = (v: number, most: number): number => Math.min(most, Math.max(0, Math.round(v)));
  lately = {
    game,
    facts: {
      input,
      ...(d && Number.isFinite(d.fps) ? { fps: whole(d.fps, 240), tier: d.tier } : {}),
      ...(d && /^webg/i.test(d.engine)
        ? { renderer: /gpu/i.test(d.engine) ? 'webgpu' : 'webgl' }
        : {}),
      ...(d && d.processedHz > 0
        ? { readings: whole(d.processedHz, 240), modelMs: whole(d.inferenceMs, 5000) }
        : {}),
    },
  };
}
/** The kind of an error, such as "TypeError"; never its text. */
export const noteError = (code: string): void => void errors.splice(0, 9, code);
export const lastGame = (): string | null => lately?.game ?? null;

/** Exactly what would be sent. */
export function deviceFacts(): Fields {
  const nav = navigator as Navigator & { readonly deviceMemory?: number };
  return {
    ...(lately?.facts ?? {}),
    width: Math.min(10_000, Math.round(window.screen.width)),
    height: Math.min(10_000, Math.round(window.screen.height)),
    ...(nav.deviceMemory ? { memory: Math.min(64, Math.round(nav.deviceMemory)) } : {}),
    ...(nav.hardwareConcurrency ? { cores: Math.min(256, nav.hardwareConcurrency) } : {}),
    ...(errors[0] ? { error: errors[0] } : {}),
  };
}
