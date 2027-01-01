/**
 * Multi-player focus locking: tracks 1..N player slots independently (e.g. 2-player side-by-side
 * mode or multiple locked zones) with optimal min-cost assignment, optional horizontal zone
 * claiming, and optional torso colour matching.
 *
 * Bodies are compared exactly as `PlayerLock` does it (`personMatch.ts`), so both have the same
 * limits. No game uses this yet: it waits for the two-player test.
 *
 * Pure; time comes with each frame. Zero extra dependencies.
 */
import type { TimestampMs } from '../types';
import { compareColour } from './appearance';
import {
  apart,
  aspectOf,
  bodySignature,
  gateAfter,
  looksCost,
  pathCost,
  sizeRatio,
  trackPerson,
  type PersonTrack,
} from './personMatch';
import { learnIdentity, newIdentity, type PlayerIdentity } from './playerIdentity';
import { defaultPlayerLockConfig, type PlayerLockConfig } from './playerLock';
import type { BodyDetection } from './types';

export interface PlayerZone {
  /** Normalized unmirrored/camera-frame X bounds in [0, 1] (inclusive). */
  readonly minX: number;
  readonly maxX: number;
}

export interface MultiPlayerLockConfig extends PlayerLockConfig {
  /** Number of simultaneous player slots (1..4). */
  readonly slots: number;
  /** Optional per-slot horizontal zones to keep players separated (length = slots). */
  readonly zones?: readonly PlayerZone[];
  /** Require a raised hand to claim an empty slot when unlocked (default false = auto-fill by zone/size). */
  readonly requireHandClaim?: boolean;
}

export interface SlotPick {
  readonly slot: number;
  readonly detection: BodyDetection | null;
  readonly switched: boolean;
  readonly following: boolean;
  /** The player of this slot; null until somebody took it. */
  readonly playerId: string | null;
}

interface Candidate {
  readonly d: BodyDetection;
  readonly s: NonNullable<ReturnType<typeof bodySignature>>;
  /** Normalized unmirrored midpoint X in [0..1], used for zone bounds. */
  readonly rawX: number;
}

function inZone(rawX: number, zone: PlayerZone | undefined): boolean {
  if (!zone) return true;
  return rawX >= zone.minX && rawX <= zone.maxX;
}

/**
 * Exact min-cost partial assignment for small slot counts (slots <= 4).
 * Each detection is assigned to at most one slot, and each slot gets at most one detection.
 */
function assignOptimal(
  costMatrix: readonly (readonly number[])[],
  numCandidates: number,
): number[] {
  const numSlots = costMatrix.length;
  const bestAssign = new Array<number>(numSlots).fill(-1);
  let bestScore = 0; // skipping a slot has cost 0; only finite negative-shifted costs beat skipping

  // Convert valid finite costs (0..maxValid) to negative rewards so skipping is cleanly comparable.
  const MAX_COST = 4;
  const current = new Array<number>(numSlots).fill(-1);
  const used = new Array<boolean>(numCandidates).fill(false);

  function search(slot: number, score: number): void {
    if (slot === numSlots) {
      if (score < bestScore) {
        bestScore = score;
        for (let i = 0; i < numSlots; i++) bestAssign[i] = current[i]!;
      }
      return;
    }
    // Option 1: leave slot unassigned in this frame.
    current[slot] = -1;
    search(slot + 1, score);
    // Option 2: assign one unused candidate with finite cost.
    const row = costMatrix[slot]!;
    for (let c = 0; c < numCandidates; c++) {
      if (used[c]) continue;
      const cost = row[c]!;
      if (!Number.isFinite(cost) || cost >= MAX_COST) continue;
      used[c] = true;
      current[slot] = c;
      search(slot + 1, score + (cost - MAX_COST));
      used[c] = false;
    }
  }
  search(0, 0);
  return bestAssign;
}

export class MultiPlayerLock {
  private readonly cfg: MultiPlayerLockConfig;
  private readonly slots: Array<PersonTrack | null>;
  private readonly claimSince: Array<TimestampMs | null>;
  private readonly who: Array<PlayerIdentity | null>;
  private ids = 0;
  private locked = false;
  private lastT = -Infinity;

  constructor(config: Partial<MultiPlayerLockConfig> = {}) {
    const slotCount = Math.min(4, Math.max(1, config.slots ?? 2));
    this.cfg = {
      ...defaultPlayerLockConfig,
      ...config,
      slots: slotCount,
    };
    this.slots = new Array<PersonTrack | null>(slotCount).fill(null);
    this.claimSince = new Array<TimestampMs | null>(slotCount).fill(null);
    this.who = new Array<PlayerIdentity | null>(slotCount).fill(null);
  }

  lock(): void {
    this.locked = true;
    this.claimSince.fill(null);
  }

  unlock(): void {
    this.locked = false;
    this.claimSince.fill(null);
  }

  reset(): void {
    this.slots.fill(null);
    this.who.fill(null);
    this.claimSince.fill(null);
    this.locked = false;
    this.lastT = -Infinity;
  }

  isLocked(): boolean {
    return this.locked;
  }

  getIdentity(slot: number): PlayerIdentity | null {
    return this.who[slot] ?? null;
  }

  /** Picks one detection (or null) per player slot. */
  pick(detections: readonly BodyDetection[], timestampMs: TimestampMs): SlotPick[] {
    const t = timestampMs;
    if (t <= this.lastT) {
      return this.slots.map((s, slot) => ({
        slot,
        detection: null,
        switched: false,
        following: s !== null && s.seenAt === this.lastT,
        playerId: this.who[slot]?.id ?? null,
      }));
    }
    this.lastT = t;

    const candidates: Candidate[] = [];
    for (const d of detections) {
      const s = bodySignature(d, this.cfg);
      if (!s) continue;
      candidates.push({ d, s, rawX: s.x / aspectOf(d) });
    }

    const numSlots = this.slots.length;
    const picked: Array<Candidate | null> = new Array(numSlots).fill(null);
    const switched = new Array<boolean>(numSlots).fill(false);

    // 1. Optimal assignment for already-tracked slots.
    const matrix: number[][] = [];
    for (let i = 0; i < numSlots; i++) {
      const f = this.slots[i];
      const zone = this.cfg.zones?.[i];
      matrix.push(candidates.map((cand) => (f ? this.matchCost(cand, f, zone, t) : Infinity)));
    }
    const assigned = assignOptimal(matrix, candidates.length);
    const used = new Set<number>();
    for (let i = 0; i < numSlots; i++) {
      const cIdx = assigned[i]!;
      if (cIdx >= 0) {
        used.add(cIdx);
        picked[i] = candidates[cIdx]!;
        this.follow(i, candidates[cIdx]!, t);
      }
    }

    // 2. When unlocked, fill empty or expired slots by zone/hand-claim/size.
    if (!this.locked) {
      for (let i = 0; i < numSlots; i++) {
        if (picked[i]) continue;
        const f = this.slots[i];
        if (f && t - f.seenAt <= this.cfg.switchAfterMs) continue;
        const zone = this.cfg.zones?.[i];
        const eligible = candidates
          .map((c, idx) => ({ c, idx }))
          .filter(({ c, idx }) => !used.has(idx) && inZone(c.rawX, zone));
        if (eligible.length === 0) {
          this.claimSince[i] = null;
          continue;
        }
        const claiming = this.cfg.requireHandClaim
          ? eligible.filter(({ c }) => c.s.handUp)
          : eligible;
        if (claiming.length === 0) {
          this.claimSince[i] = null;
          continue;
        }
        claiming.sort((a, b) => b.c.s.size - a.c.s.size);
        const best = claiming[0]!;
        if (this.cfg.requireHandClaim) {
          this.claimSince[i] ??= t;
          if (t - this.claimSince[i]! < this.cfg.raiseSwitchMs) continue;
        }
        used.add(best.idx);
        picked[i] = best.c;
        switched[i] = true;
        this.claimSince[i] = null;
        this.slots[i] = null;
        this.who[i] = newIdentity(this.cfg.newId?.() ?? `p${++this.ids}`, best.c.s.size);
        this.follow(i, best.c, t);
      }
    }

    return picked.map((cand, slot) => ({
      slot,
      detection: cand?.d ?? null,
      switched: switched[slot]!,
      following: cand !== null,
      playerId: this.who[slot]?.id ?? null,
    }));
  }

  private matchCost(
    cand: Candidate,
    f: PersonTrack,
    zone: PlayerZone | undefined,
    t: TimestampMs,
  ): number {
    if (apart(cand.s, f, f.size) > gateAfter(this.cfg, t - f.seenAt)) return Infinity;
    if (sizeRatio(cand.s.size, f.size) > this.cfg.sizeRatio) return Infinity;
    if (this.locked && compareColour(f.appearance, cand.d.appearance) === 'different')
      return Infinity;
    const zonePenalty = zone && !inZone(cand.rawX, zone) ? 0.5 : 0;
    return pathCost(cand.s, f, t, this.cfg.rejoinGate, true) + looksCost(cand, f) + zonePenalty;
  }

  private follow(slot: number, cand: Candidate, t: TimestampMs): void {
    const before = this.slots[slot] ?? null;
    const dt = before ? t - before.seenAt : 0;
    const now = trackPerson(before, cand, t, this.cfg.sizeTauMs);
    const who = learnIdentity(this.who[slot]!, cand.d, dt, this.cfg.minVisibility);
    if (who.appearance) now.appearance = who.appearance;
    this.slots[slot] = now;
    this.who[slot] = { ...who, size: now.size, home: { x: now.x, y: now.y, aspect: now.aspect } };
  }
}
