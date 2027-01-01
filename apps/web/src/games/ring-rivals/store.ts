/** The best score against every robot, and who has been beaten. Kept on this device only. */
import { RIVALS, type RivalId } from './rivals';

export interface Records {
  readonly best: Readonly<Partial<Record<RivalId, number>>>;
  readonly beaten: readonly RivalId[];
}
const key = 'motionplay.ring-rivals';
export const noRecords: Records = { best: {}, beaten: [] };

export function readRecords(text: string | null): Records {
  try {
    const raw = JSON.parse(text ?? '{}') as { best?: Record<string, unknown>; beaten?: unknown };
    const best: Partial<Record<RivalId, number>> = {};
    for (const id of RIVALS) {
      const v = raw?.best?.[id];
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) best[id] = Math.round(v);
    }
    const beaten = Array.isArray(raw?.beaten) ? raw.beaten : [];
    return { best, beaten: RIVALS.filter((id) => beaten.includes(id)) };
  } catch {
    return noRecords;
  }
}
/** `top`: a better score than ever before against this robot. */
export function withResult(r: Records, id: RivalId, score: number, won: boolean) {
  const top = score > (r.best[id] ?? 0);
  return {
    top,
    records: {
      best: top ? { ...r.best, [id]: score } : r.best,
      beaten: won && !r.beaten.includes(id) ? [...r.beaten, id] : r.beaten,
    } satisfies Records,
  };
}

const device = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};
export function loadRecords(): Records {
  try {
    return readRecords(device()?.getItem(key) ?? null);
  } catch {
    return noRecords;
  }
}
export function saveRecords(r: Records): void {
  try {
    device()?.setItem(key, JSON.stringify(r));
  } catch {
    // Full or blocked: the scores last until the game is closed.
  }
}
