import { reactive } from 'vue';
import type { Pop, Shot } from './rally';

/** What the overlay shows. The game writes it every frame; Vue only redraws what changed. */
export const hud = reactive({
  score: 0,
  level: 1,
  rally: 0,
  best: 0,
  lives: 3,
  /** Seconds left in the round. */
  left: 0,
  cueShot: null as Shot | null,
  cueMove: null as 'left' | 'right' | null,
  cueNow: false,
  pops: [] as Pop[],
  // Results.
  bestRally: 0,
  hits: 0,
  perfects: 0,
  smashes: 0,
  targets: 0,
  newBest: false,
});

const bestKey = 'wallvolley.rally.v1';
export function loadBest(): number {
  try {
    return Math.max(0, Math.floor(Number(localStorage.getItem(bestKey)) || 0));
  } catch {
    return 0;
  }
}
export function saveBest(rally: number): void {
  try {
    localStorage.setItem(bestKey, String(rally));
  } catch {
    /* Without storage the best is kept for this visit only. */
  }
}
