/**
 * Multi-player focus locking: tracks 1..N player slots independently (e.g. 2-player side-by-side
 * mode or multiple locked zones) with optimal min-cost assignment, optional horizontal zone
 * claiming, and optional torso colour matching.
 *
 * Pure; time comes with each frame. Zero extra dependencies.
 */
import type { TimestampMs } from '../types';
import { appearanceDistance, blendAppearance, type BodyAppearance } from './appearance';
import { bodySignature, defaultPlayerLockConfig, type BodySignature, type PlayerLockConfig } from './playerLock';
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
}

interface SlotTrack {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  seenAt: TimestampMs;
  aspect: number;
  appearance?: BodyAppearance;
}

interface Candidate {
  readonly d: BodyDetection;
  readonly s: BodySignature;
  /** Normalized unmirrored midpoint X in [0..1], used for zone bounds. */
  readonly rawX: number;
}

const APPEARANCE_WEIGHT = 1.1;
const APPEARANCE_REJECT = 0.6;
const PREDICTION_MS = 250;

const aspectOf = (d: BodyDetection): number =>
  d.sourceHeight > 0 && d.sourceWidth > 0 ? d.sourceWidth / d.sourceHeight : 1;

function inZone(rawX: number, zone: PlayerZone | undefined): boolean {
  if (!zone) return true;
  return rawX >= zone.minX && rawX <= zone.maxX;
}

/**
 * Exact min-cost partial assignment for small slot counts (slots <= 4).
 * Each detection is assigned to at most one slot, and each slot gets at most one detection.
 */
function assignOptimal(costMatrix: readonly (readonly number[])[], numCandidates: number): number[] {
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
  private readonly slots: Array<SlotTrack | null>;
  private readonly claimSince: Array<TimestampMs | null>;
  private locked = false;
  private lastT = -Infinity;

  constructor(config: Partial<MultiPlayerLockConfig> = {}) {
    const slotCount = Math.min(4, Math.max(1, config.slots ?? 2));
    this.cfg = {
      ...defaultPlayerLockConfig,
      ...config,
      slots: slotCount,
    };
    this.slots = new Array<SlotTrack | null>(slotCount).fill(null);
    this.claimSince = new Array<TimestampMs | null>(slotCount).fill(null);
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
    this.claimSince.fill(null);
    this.locked = false;
    this.lastT = -Infinity;
  }

  isLocked(): boolean {
    return this.locked;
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
      matrix.push(
        candidates.map((cand) => (f ? this.matchCost(cand, f, zone, t) : Infinity)),
      );
    }
    const assigned = assignOptimal(matrix, candidates.length);
    const used = new Set<number>();
    for (let i = 0; i < numSlots; i++) {
      const cIdx = assigned[i]!;
      if (cIdx >= 0) {
        used.add(cIdx);
        picked[i] = candidates[cIdx]!;
        this.slots[i] = this.updateTrack(this.slots[i] ?? null, candidates[cIdx]!, t);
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
        this.slots[i] = this.updateTrack(null, best.c, t);
      }
    }

    return picked.map((cand, slot) => ({
      slot,
      detection: cand?.d ?? null,
      switched: switched[slot]!,
      following: cand !== null,
    }));
  }

  private matchCost(
    cand: Candidate,
    f: SlotTrack,
    zone: PlayerZone | undefined,
    t: TimestampMs,
  ): number {
    const dt = t - f.seenAt;
    const gate = Math.min(
      this.cfg.followGate + (this.cfg.followSpeed * dt) / 1000,
      Math.max(this.cfg.followGate, this.cfg.rejoinGate),
    );
    const dist = Math.hypot(cand.s.x - f.x, cand.s.y - f.y) / f.size;
    if (dist > gate) return Infinity;
    const sizeRatio = cand.s.size > f.size ? cand.s.size / f.size : f.size / cand.s.size;
    if (sizeRatio > this.cfg.sizeRatio) return Infinity;

    let colorDist = 0;
    if (f.appearance && cand.d.appearance) {
      colorDist = appearanceDistance(f.appearance, cand.d.appearance);
      if (this.locked && colorDist > APPEARANCE_REJECT) return Infinity;
    }

    const predDt = dt <= PREDICTION_MS ? dt : 0;
    const predDist =
      Math.hypot(cand.s.x - (f.x + f.vx * predDt), cand.s.y - (f.y + f.vy * predDt)) / f.size;
    const zonePenalty = zone && !inZone(cand.rawX, zone) ? 0.5 : 0;
    return (
      Math.min(dist, predDist) +
      Math.abs(cand.s.size - f.size) / f.size +
      colorDist * APPEARANCE_WEIGHT +
      zonePenalty
    );
  }

  private updateTrack(f: SlotTrack | null, { d, s }: Candidate, t: TimestampMs): SlotTrack {
    const aspect = aspectOf(d);
    if (!f || Math.abs(aspect / f.aspect - 1) > 0.02) {
      return {
        x: s.x,
        y: s.y,
        size: s.size,
        vx: 0,
        vy: 0,
        seenAt: t,
        aspect,
        ...(d.appearance ? { appearance: d.appearance } : {}),
      };
    }
    const dt = t - f.seenAt;
    const k = 1 - Math.exp(-dt / this.cfg.sizeTauMs);
    f.vx = dt > 0 && dt <= PREDICTION_MS ? (s.x - f.x) / dt : 0;
    f.vy = dt > 0 && dt <= PREDICTION_MS ? (s.y - f.y) / dt : 0;
    f.size += (s.size - f.size) * k;
    f.x = s.x;
    f.y = s.y;
    f.aspect = aspect;
    f.seenAt = t;
    if (d.appearance) {
      f.appearance = f.appearance ? blendAppearance(f.appearance, d.appearance) : d.appearance;
    }
    return f;
  }
}
