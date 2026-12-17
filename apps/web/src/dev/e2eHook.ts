/**
 * DEV + `?e2e=1` ONLY. Imported dynamically behind `import.meta.env.DEV`, so the
 * bundler drops it (and this global's name) from production builds.
 * Read-only view of the stage plus a way to script hands without a camera.
 */
import type { HandId } from '@mp/motion-core';
import type { MockHands } from '@mp/game-kit/internal/input/mockHands';
import type { OrbReport } from '../playground/playgroundScene';
import type { EngineKind, QualityTier } from '@mp/game-kit/internal/stage/index';
import type { DiagnosticsView } from '@mp/game-kit/internal/input/diagnostics';

export interface E2EHookSource {
  readonly engineKind: EngineKind;
  getTier(): QualityTier;
  getFrames(): number;
  getState(): string;
  getOrbs(): Record<HandId, OrbReport>;
  hasPhysics(): boolean;
  /** Present only in mock mode. */
  setMockHands: ((hands: MockHands) => void) | null;
  getDiagnostics(): DiagnosticsView | null;
  getReach(): ReachHookState;
}

export interface ReachHookState {
  readonly phase: string;
  readonly progress: number;
  /** A fit was completed and applied this session. */
  readonly fitted: boolean;
}

export interface MpHook {
  readonly engineKind: EngineKind;
  readonly tier: QualityTier;
  readonly frames: number;
  readonly state: string;
  readonly physics: boolean;
  readonly orbs: Record<HandId, OrbReport>;
  readonly diagnostics: DiagnosticsView | null;
  readonly reach: ReachHookState;
  setMockHands(hands: MockHands): void;
}

declare global {
  interface Window {
    __mp?: MpHook;
  }
}

export function installE2EHook(src: E2EHookSource): () => void {
  const hook: MpHook = Object.freeze({
    engineKind: src.engineKind,
    get tier() {
      return src.getTier();
    },
    get frames() {
      return src.getFrames();
    },
    get state() {
      return src.getState();
    },
    get physics() {
      return src.hasPhysics();
    },
    get orbs() {
      return src.getOrbs();
    },
    get diagnostics() {
      return src.getDiagnostics();
    },
    get reach() {
      return src.getReach();
    },
    setMockHands(hands: MockHands): void {
      src.setMockHands?.(hands);
    },
  });
  window.__mp = hook;
  return () => {
    if (window.__mp === hook) delete window.__mp;
  };
}
