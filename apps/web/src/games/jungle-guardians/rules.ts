export type JungleBranch = 'canopy-trail' | 'crystal-cave' | 'splash-lagoon';
export type HatchlingId = 'dino' | 'tara' | 'bamboo' | 'rio';
export const RULES = Object.freeze({ roundSeconds: 90 });
export function selectHatchling(eggWarmthRatio: number, rng: () => number): HatchlingId {
  const pool: readonly HatchlingId[] = ['dino', 'tara', 'bamboo', 'rio'];
  if (eggWarmthRatio >= 0.85) {
    // High completion biases toward rare Dino hatchling
    return rng() < 0.5 ? 'dino' : (pool[Math.floor(rng() * pool.length)] ?? 'tara');
  }
  return pool[Math.floor(rng() * pool.length)] ?? 'rio';
}
