/**
 * DEV + `?e2e=1` ONLY. Imported dynamically behind `import.meta.env.DEV`, so the bundler drops it
 * (and this global's name) from production builds.
 */
import type { BodyMove, BodyState, SessionView } from '@mp/motion-core';
import type { DiagnosticsView } from '../input/diagnostics';

/** Game page: what was detected, plus a way to act without a person in front of the camera. */
export interface MpBodyHook {
  readonly state: string;
  readonly body: BodyState;
  readonly score: number;
  readonly session: SessionView;
  readonly diagnostics: DiagnosticsView | null;
  /** Replaces parts of the tracked body; null returns to the camera. */
  setBody(body: Partial<BodyState> | null): void;
  move(move: BodyMove): void;
}

declare global {
  interface Window {
    __mpBody?: MpBodyHook;
  }
}

export function installBodyHook(hook: MpBodyHook): () => void {
  window.__mpBody = hook;
  return () => {
    if (window.__mpBody === hook) delete window.__mpBody;
  };
}
