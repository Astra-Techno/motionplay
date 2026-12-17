/**
 * Hand identity (blueprint §6.3): turns per-frame model detections into
 * HandSamples keyed by the player's physical hand, with a per-hand track
 * `generation` that changes whenever continuity cannot be vouched for.
 *
 * Pure: no DOM, no timers; the only clock is `DetectionFrame.timestampMs`.
 *
 * Contract
 * - At most one sample per HandId per frame.
 * - Within one (id, generation) every sample is positionally continuous with
 *   the previous one (inside a speed-limited gate) and was never part of an
 *   unresolved conflict. Consumers reset smoothing/gesture state on a new
 *   generation, which is what keeps charge from moving between hands.
 * - When cues conflict the affected hands are *invalidated* (no sample this
 *   frame, new generation on reacquisition) instead of guessed.
 * - Generations only ever increase per id, including across reset().
 *
 * How a frame is processed
 * 1. Detections become observations (palm centre, hand scale, label -> id).
 * 2. Overlap: two detections closer than `overlapRadius` are discarded and the
 *    tracks that could own them dropped (same-label near-coincident pairs are
 *    one hand reported twice: the weaker is discarded).
 * 3. Association: every track -> observation assignment allowed by
 *    `continues()` is scored (position + weighted label); most matches win,
 *    then score. It is rejected as ambiguous if a second assignment is close,
 *    if position and labels disagree about which is right, or if another
 *    track has a comparable claim on a matched observation.
 * 4. Leftover observations start new tracks by label (or by elimination),
 *    which are emitted only after `acquireConfirmMs` of consistent labels.
 * 5. A track whose labels keep contradicting its id is dropped, not relabelled.
 *
 * Limit: position and label are the only cues. If both are wrong for the same
 * frame (one hand's detection missing while the other hand, with a wrong
 * label, is where the first could be; or the hands trading places between two
 * frames with one wrong label) the result is indistinguishable from an
 * ordinary frame and the generation continues on the other hand until the
 * label evidence drops it (~0.5 s). Randomised tests put this at a handful of
 * runs in thousands under heavy injected noise; see tests/unit/identity.test.ts.
 *
 * Landmarks are passed through untouched: no mirroring here. Mirroring for
 * the screen mapping happens once, in calibration (`CalibrationProfile.mirror`,
 * default from {@link defaultMirrorForSource}).
 */
import {
  HAND_IDS,
  isHandLandmarks,
  type FrameSourceKind,
  type HandDetection,
  type HandId,
  type HandSample,
  type ModelHandedness,
  type TrackingFrame,
} from '../types';
import type { DetectionFrame } from './frameScheduler';
import { handScale, palmCenter, sourceAspect } from './handFeatures';

// ---------------------------------------------------------------------------
// Handedness and mirroring conventions
// ---------------------------------------------------------------------------

/**
 * Whether the model's handedness label must be swapped to get the player's
 * physical hand, for an UNMIRRORED frame of a person facing the camera (phone
 * rear camera and desktop getUserMedia both deliver unmirrored pixels; only
 * CSS previews are mirrored).
 *
 * Default false: "Left"/"Right" already name the subject's own hand.
 * - tasks-vision d.ts: "Left and Right handedness correspond to the subject's
 *   hands, not the viewer. Passing a horizontally mirrored image will invert
 *   these outputs."
 * - Checked by running the vendored model (tasks-vision 1.2.3) on MediaPipe's
 *   sample photos, unflipped: anatomical right hands -> "Right", left ->
 *   "Left", and a person facing the camera gets "Right" for her right hand;
 *   flipping the image inverts every label.
 * Older MediaPipe "Hands" docs describe the opposite (labels assume a mirrored
 * selfie image), so this stays a knob: if the debug overlay shows the hands
 * swapped on a real device (G3), set `handednessInverted: true`.
 */
export const DEFAULT_HANDEDNESS_INVERTED = false;

/** The single place a model label becomes a physical hand. */
export function resolveHandedness(
  label: ModelHandedness,
  inverted: boolean = DEFAULT_HANDEDNESS_INVERTED,
): HandId {
  const asLabelled: HandId = label === 'Left' ? 'left' : 'right';
  if (!inverted) return asLabelled;
  return asLabelled === 'left' ? 'right' : 'left';
}

/**
 * Default for `CalibrationProfile.mirror` (x -> 1 - x when mapping to the
 * screen). The player faces the TV and the camera. In an unmirrored frame of
 * someone facing the camera their right side is on the image's LEFT, so a hand
 * moving to the player's right moves towards smaller image x, while the
 * reticle must move to the screen's right (the player's right, since they are
 * looking at the screen). Hence x must be flipped for every unmirrored source,
 * which is all of them: WebRTC phone camera (rear or front; captured frames
 * are never mirrored), desktop webcam, and the mock (which emulates a camera).
 * Calibration applies this exactly once; identity and features never do.
 */
export function defaultMirrorForSource(kind: FrameSourceKind): boolean {
  switch (kind) {
    case 'webrtc':
    case 'webcam':
    case 'mock':
      return true;
  }
}

// ---------------------------------------------------------------------------
// Tunables
// ---------------------------------------------------------------------------

/**
 * Identity tunables. They live here because `config.ts` is frozen; promote
 * them to `config.tracking` when it is next opened. Distances are in *hand
 * scales* (see `handScale`: roughly wrist -> middle knuckle, ~9-10 cm), which
 * makes them independent of resolution, aspect ratio and distance to camera.
 */
export interface IdentityConfig {
  /** Swap model labels; see {@link DEFAULT_HANDEDNESS_INVERTED}. */
  readonly handednessInverted: boolean;
  /** Slack around a track's last palm centre that always counts as "same hand". */
  readonly gatingRadius: number;
  /** Fastest believable palm speed, hand scales per second (30 ~ 2.8 m/s). */
  readonly maxSpeed: number;
  /** Upper bound of the gate however long the track has been unseen. */
  readonly maxGate: number;
  /**
   * A detection whose label contradicts a track's id continues that track only
   * within this distance (label flicker in place), not across the whole gate.
   */
  readonly unsupportedLabelRadius: number;
  /**
   * ...and not at all if the other hand was last seen within `hazardRadius` of
   * the detection during the last `hazardMemoryMs` and no other detection in
   * this frame accounts for it: then it may be that other hand, not a flicker.
   */
  readonly hazardRadius: number;
  readonly hazardMemoryMs: number;
  /**
   * A detection further than `gatingRadius` from a track does not continue it
   * if a hand whose track was dropped within the grace period was last seen
   * closer to the detection by at least this much.
   */
  readonly ghostMargin: number;
  /** Weight of handedness agreement (scaled by confidence) against position. */
  readonly labelWeight: number;
  /** Two candidate associations scoring closer than this are ambiguous. */
  readonly ambiguityMargin: number;
  /**
   * Summed label disagreement (each label counts (confidence-0.5)*2, signed)
   * from which labels are considered to contradict a position-preferred
   * association (or the reverse) when another association is also feasible.
   */
  readonly labelConflict: number;
  /** Two detections with palm centres closer than this are an overlap: both invalid. */
  readonly overlapRadius: number;
  /** Closer than this, same label, at most one track nearby: one hand detected twice. */
  readonly duplicateRadius: number;
  /** A track survives this long without a detection and keeps its generation. */
  readonly occlusionGraceMs: number;
  /** Time constant of the per-track handedness evidence average. */
  readonly labelEvidenceTauMs: number;
  /** Evidence at or below -this means the labels persistently contradict the id. */
  readonly labelContradiction: number;
  /** Handedness score needed to start a track (continuing one needs none). */
  readonly minAcquireConfidence: number;
  /**
   * A new track is emitted only once it has been followed for this long with
   * labels that keep agreeing with its id (labels are least reliable while a
   * hand enters the frame or separates from the other one). Its first sample
   * is therefore one inference later than the first detection.
   */
  readonly acquireConfirmMs: number;
  /** Detections smaller than this (image heights) are ignored. */
  readonly minHandScale: number;
  /** EMA factor for a track's scale. */
  readonly scaleSmoothing: number;
}

export const IDENTITY_DEFAULTS: IdentityConfig = Object.freeze({
  handednessInverted: DEFAULT_HANDEDNESS_INVERTED,
  gatingRadius: 0.6,
  maxSpeed: 30,
  maxGate: 4,
  unsupportedLabelRadius: 1.0,
  hazardRadius: 1.5,
  hazardMemoryMs: 2000,
  ghostMargin: 0.5,
  labelWeight: 0.25,
  ambiguityMargin: 0.3,
  labelConflict: 1.0,
  overlapRadius: 0.9,
  duplicateRadius: 0.35,
  occlusionGraceMs: 250,
  labelEvidenceTauMs: 300,
  labelContradiction: 0.5,
  minAcquireConfidence: 0.6,
  acquireConfirmMs: 40,
  minHandScale: 0.02,
  scaleSmoothing: 0.3,
});

export interface IdentityStats {
  /** Last generation issued per hand (0 = never tracked). */
  readonly generations: Readonly<Record<HandId, number>>;
  /** Track exists (possibly coasting through a short occlusion). */
  readonly active: Readonly<Record<HandId, boolean>>;
  /** -1..1 running agreement between model labels and the track's id; null if no track. */
  readonly labelEvidence: Readonly<Record<HandId, number | null>>;
  readonly acquisitions: number;
  /** Tracks dropped because association was ambiguous or hands overlapped. */
  readonly ambiguityInvalidations: number;
  /** Tracks dropped because labels persistently contradicted their id. */
  readonly labelInvalidations: number;
  /** New tracks abandoned before their first sample because the label changed. */
  readonly rejectedAcquisitions: number;
  /** Tracks replaced by a detection outside their gate (jump faster than maxSpeed). */
  readonly teleports: number;
  /** Tracks that ran out of occlusion grace. */
  readonly expirations: number;
  /** Detections not turned into samples (invalid, duplicate, contested, surplus). */
  readonly ignoredDetections: number;
  /**
   * G3 diagnostic. Of the frames with both hands, the fraction where the
   * 'right' hand is on the image's left, as expected for an unmirrored view of
   * a player facing the camera with uncrossed arms. Staying near 0 means the
   * handedness convention is wrong for this device: flip `handednessInverted`.
   * Null until both hands were seen together.
   */
  readonly sideAgreement: number | null;
}

// ---------------------------------------------------------------------------
// Tracker
// ---------------------------------------------------------------------------

interface Observation {
  readonly detection: HandDetection;
  /** Palm centre, isotropic (image heights). */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly labelId: HandId;
  /** 0..1 strength of the label: (confidence - 0.5) * 2, clamped. */
  readonly strength: number;
}

interface Track {
  readonly id: HandId;
  readonly generation: number;
  x: number;
  y: number;
  scale: number;
  lastSeenMs: number;
  /** EMA of signed label strength: + agrees with `id`, - contradicts. */
  evidence: number;
  readonly createdMs: number;
  /** Named as "the other hand" rather than by its own label. */
  readonly byElimination: boolean;
  /** Samples are emitted only once confirmed. */
  confirmed: boolean;
}

/** Where a hand whose track was dropped (not expired) was last seen. */
interface Ghost {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly ms: number;
}

interface Assignment {
  /** Observation index per live track (same order as `live`), or -1. */
  readonly picks: readonly number[];
  readonly count: number;
  readonly pos: number;
  readonly label: number;
  readonly total: number;
}

const otherHand = (id: HandId): HandId => (id === 'left' ? 'right' : 'left');
const MAX_OBSERVATIONS = 6;

export class HandIdentityTracker {
  private readonly cfg: IdentityConfig;
  private tracks: Record<HandId, Track | null> = { left: null, right: null };
  private generations: Record<HandId, number> = { left: 0, right: 0 };
  private lastTs = -Infinity;
  private sourceId: string | null = null;
  private acquisitions = 0;
  private ambiguityInvalidations = 0;
  private labelInvalidations = 0;
  private rejectedAcquisitions = 0;
  private lastOverlapMs = -Infinity;
  private ghosts: Ghost[] = [];
  /** Last position each id was tracked at, kept beyond the track's life. */
  private lastKnown: Record<HandId, Ghost | null> = { left: null, right: null };
  private teleports = 0;
  private expirations = 0;
  private ignored = 0;
  private sideAgree = 0;
  private sideTotal = 0;

  constructor(config: Partial<IdentityConfig> = {}) {
    this.cfg = { ...IDENTITY_DEFAULTS, ...config };
  }

  /**
   * Drops every track (pause, reconnect, calibration, source change). The
   * generation counters are kept, so the next samples carry generations no
   * consumer has seen before.
   */
  reset(): void {
    this.tracks = { left: null, right: null };
    this.lastTs = -Infinity;
    this.lastOverlapMs = -Infinity;
    this.ghosts = [];
    this.lastKnown = { left: null, right: null };
    this.sourceId = null;
  }

  getStats(): IdentityStats {
    const { left, right } = this.tracks;
    return {
      generations: { ...this.generations },
      active: { left: left !== null, right: right !== null },
      labelEvidence: { left: left?.evidence ?? null, right: right?.evidence ?? null },
      acquisitions: this.acquisitions,
      ambiguityInvalidations: this.ambiguityInvalidations,
      labelInvalidations: this.labelInvalidations,
      rejectedAcquisitions: this.rejectedAcquisitions,
      teleports: this.teleports,
      expirations: this.expirations,
      ignoredDetections: this.ignored,
      sideAgreement: this.sideTotal > 0 ? this.sideAgree / this.sideTotal : null,
    };
  }

  update(frame: DetectionFrame): TrackingFrame {
    const cfg = this.cfg;
    const ts = frame.timestampMs;
    const prevTs = this.lastTs;
    // A different camera or a clock that went backwards voids all continuity.
    if ((this.sourceId !== null && this.sourceId !== frame.sourceId) || !(ts > this.lastTs)) {
      this.tracks = { left: null, right: null };
      this.lastOverlapMs = -Infinity;
      this.ghosts = [];
      this.lastKnown = { left: null, right: null };
    }
    this.sourceId = frame.sourceId;
    this.lastTs = ts;

    this.ghosts = this.ghosts.filter((g) => ts - g.ms <= cfg.occlusionGraceMs);
    for (const id of HAND_IDS) {
      const t = this.tracks[id];
      // Do not expire a track seen on the immediately preceding frame due solely to slow inference.
      if (
        t &&
        ts - t.lastSeenMs > cfg.occlusionGraceMs &&
        (t.lastSeenMs < prevTs || ts - prevTs > 1500)
      ) {
        this.tracks[id] = null;
        this.expirations++;
      }
    }

    let obs = this.observe(frame.detections);
    obs = this.resolveOverlaps(obs, ts);

    // --- associate live tracks with observations -------------------------
    const live = HAND_IDS.map((id) => this.tracks[id]).filter((t): t is Track => t !== null);
    const used = new Set<number>();
    const matched = new Map<HandId, Observation>();
    const { best, runnerUp } = this.rankAssignments(live, obs, ts);
    if (best && best.count > 0) {
      // Tracks (by index in `live`) whose association cannot be vouched for.
      const dropped = new Set<number>();
      if (runnerUp && this.isAmbiguous(best, runnerUp)) {
        // Every track the two candidates disagree on; the observations they
        // fought over are kept out of this frame entirely.
        live.forEach((_, i) => {
          const a = best.picks[i] ?? -1;
          const b = runnerUp.picks[i] ?? -1;
          if (a === b) return;
          dropped.add(i);
          if (b >= 0) used.add(b);
        });
      }
      // A matched observation that another track has a comparable claim on,
      // while that track has nothing clearly better: either hand could be it.
      live.forEach((holder, hi) => {
        const o = obs[best.picks[hi] ?? -1];
        if (!o) return;
        const held = this.claim(holder, o);
        live.forEach((rival, ri) => {
          if (ri === hi || !this.reachable(rival, o, ts)) return;
          const wanted = this.claim(rival, o);
          // Clearly weaker claim, and not merely out-voted by the label while
          // being the nearer track: no contest.
          const nearer = this.distance(rival, o) + cfg.ghostMargin < this.distance(holder, o);
          const own = obs[best.picks[ri] ?? -1];
          // A track with no detection of its own, last seen right next to
          // this one: labels cannot be trusted to tell the two apart.
          const missingNearby = !own && this.distance(rival, o) <= cfg.unsupportedLabelRadius;
          if (wanted < held - cfg.ambiguityMargin && !nearer && !missingNearby) return;
          if (own && this.claim(rival, own) > wanted + cfg.ambiguityMargin) return;
          dropped.add(hi);
          dropped.add(ri);
        });
      });
      for (const i of dropped) {
        const track = live[i];
        if (!track) continue;
        const pick = best.picks[i] ?? -1;
        if (pick >= 0) used.add(pick);
        this.drop(track.id);
        this.ambiguityInvalidations++;
      }
      live.forEach((track, i) => {
        const pick = best.picks[i] ?? -1;
        if (dropped.has(i) || pick < 0 || used.has(pick)) return;
        const o = obs[pick];
        if (!o) return;
        used.add(pick);
        matched.set(track.id, o);
      });
    }

    for (const [id, o] of matched) {
      const t = this.tracks[id];
      if (!t) continue;
      const dt = ts - t.lastSeenMs;
      const alpha = 1 - Math.exp(-dt / cfg.labelEvidenceTauMs);
      const signed = o.labelId === id ? o.strength : -o.strength;
      t.evidence += alpha * (signed - t.evidence);
      t.x = o.x;
      t.y = o.y;
      t.scale += cfg.scaleSmoothing * (o.scale - t.scale);
      t.lastSeenMs = ts;
      if (t.confirmed) continue;
      if (!t.byElimination && o.labelId !== id) {
        // The label that created this track did not hold: never emit it.
        this.drop(id);
        matched.delete(id);
        this.rejectedAcquisitions++;
        this.ignored++;
      } else if (ts - t.createdMs >= cfg.acquireConfirmMs) {
        t.confirmed = true;
      }
    }

    // --- acquire new tracks from what is left ----------------------------
    const rest = obs
      .map((o, i) => ({ o, i }))
      .filter(({ i }) => !used.has(i))
      .sort((a, b) => b.o.detection.confidence - a.o.detection.confidence);
    for (const { o } of rest) {
      const slot = this.slotFor(o, matched);
      if (slot === null) {
        this.ignored++;
        continue;
      }
      if (this.tracks[slot]) {
        // An unseen track, and this detection is not a continuation of it.
        this.drop(slot);
        this.teleports++;
      }
      const generation = ++this.generations[slot];
      this.acquisitions++;
      this.tracks[slot] = {
        id: slot,
        generation,
        x: o.x,
        y: o.y,
        scale: o.scale,
        lastSeenMs: ts,
        evidence: o.labelId === slot ? o.strength : -o.strength,
        createdMs: ts,
        byElimination: o.labelId !== slot,
        confirmed: cfg.acquireConfirmMs <= 0,
      };
      matched.set(slot, o);
    }

    // --- labels that keep contradicting a track's identity ----------------
    for (const id of HAND_IDS) {
      const t = this.tracks[id];
      if (!t || !matched.has(id) || t.evidence > -cfg.labelContradiction) continue;
      const other = this.tracks[otherHand(id)];
      if (!other) {
        // Probably acquired under a wrong label: start over under the right one.
        this.dropForLabels(id, matched);
      } else if (other.evidence <= -cfg.labelContradiction) {
        // Both tracks look swapped. Do not relabel in place: invalidate both.
        this.dropForLabels(id, matched);
        this.dropForLabels(other.id, matched);
      }
      // Otherwise the other hand is positively identified and this one is the
      // remaining hand by elimination, whatever the model calls it.
    }

    for (const id of HAND_IDS) {
      const t = this.tracks[id];
      if (t && t.lastSeenMs === ts) this.lastKnown[id] = { x: t.x, y: t.y, scale: t.scale, ms: ts };
    }

    const hands: HandSample[] = [];
    for (const id of HAND_IDS) {
      const o = matched.get(id);
      const t = this.tracks[id];
      if (o && t?.confirmed) hands.push({ ...o.detection, id, generation: t.generation });
    }
    if (hands.length === 2) {
      const l = matched.get('left');
      const r = matched.get('right');
      if (l && r) {
        this.sideTotal++;
        if (r.x < l.x) this.sideAgree++;
      }
    }
    return {
      frameId: frame.frameId,
      sourceId: frame.sourceId,
      timestampMs: ts,
      inferenceMs: frame.inferenceMs,
      hands,
    };
  }

  // -------------------------------------------------------------------------

  private observe(detections: readonly HandDetection[]): Observation[] {
    const out: Observation[] = [];
    for (const d of detections) {
      const lm = d.landmarks;
      const ok =
        isHandLandmarks(lm) &&
        lm.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)) &&
        Number.isFinite(d.confidence);
      const aspect = sourceAspect(d);
      const scale = ok ? handScale(lm, aspect) : 0;
      if (!ok || !(scale >= this.cfg.minHandScale)) {
        this.ignored++;
        continue;
      }
      const c = palmCenter(lm);
      out.push({
        detection: d,
        x: c.x * aspect,
        y: c.y,
        scale,
        labelId: resolveHandedness(d.handedness, this.cfg.handednessInverted),
        strength: Math.min(1, Math.max(0, (d.confidence - 0.5) * 2)),
      });
    }
    if (out.length > MAX_OBSERVATIONS) {
      out.sort((a, b) => b.detection.confidence - a.detection.confidence);
      this.ignored += out.length - MAX_OBSERVATIONS;
      out.length = MAX_OBSERVATIONS;
    }
    return out;
  }

  /** Allowed travel (hand scales) for a track last seen `dtMs` ago. */
  private gate(dtMs: number): number {
    return Math.min(this.cfg.maxGate, this.cfg.gatingRadius + (this.cfg.maxSpeed * dtMs) / 1000);
  }

  private distance(t: Track, o: Observation): number {
    return Math.hypot(o.x - t.x, o.y - t.y) / Math.max(t.scale, o.scale);
  }

  private reachable(t: Track, o: Observation, ts: number): boolean {
    return this.distance(t, o) <= this.gate(ts - t.lastSeenMs);
  }

  /**
   * How well `o` fits track `t`: position (1 at the same spot, falling with
   * distance) plus weighted label agreement.
   */
  private claim(t: Track, o: Observation): number {
    const label = o.labelId === t.id ? o.strength : -o.strength;
    return Math.exp(-this.distance(t, o) / this.cfg.gatingRadius) + this.cfg.labelWeight * label;
  }

  /** May `o` continue track `t`? Reachable, and not better explained otherwise. */
  private continues(t: Track, o: Observation, obs: readonly Observation[], ts: number): boolean {
    const cfg = this.cfg;
    const d = this.distance(t, o);
    if (d > this.gate(ts - t.lastSeenMs)) return false;
    if (o.labelId !== t.id) {
      if (d > cfg.unsupportedLabelRadius) return false;
      const k = this.lastKnown[otherHand(t.id)];
      if (k && ts - k.ms <= cfg.hazardMemoryMs) {
        const from = (p: Observation): number =>
          Math.hypot(p.x - k.x, p.y - k.y) / Math.max(k.scale, p.scale);
        const accounted = obs.some((p) => p !== o && from(p) <= this.gate(ts - k.ms));
        if (from(o) <= cfg.hazardRadius && !accounted) return false;
      }
    }
    if (d <= cfg.gatingRadius) return true;
    return !this.ghosts.some(
      (g) => Math.hypot(o.x - g.x, o.y - g.y) / Math.max(g.scale, o.scale) + cfg.ghostMargin < d,
    );
  }

  /** Removes a track for a reason other than expiry, remembering where the hand was. */
  private drop(id: HandId): void {
    const t = this.tracks[id];
    if (!t) return;
    this.ghosts.push({ x: t.x, y: t.y, scale: t.scale, ms: t.lastSeenMs });
    this.tracks[id] = null;
  }

  /**
   * Two detections on top of each other are either one hand reported twice
   * (same label, nearly coincident: keep the more confident one) or two hands
   * overlapping, where landmarks and labels cannot be trusted: then both
   * detections are discarded and every track that could own them is
   * invalidated.
   */
  private resolveOverlaps(obs: Observation[], ts: number): Observation[] {
    const cfg = this.cfg;
    const removed = new Set<number>();
    for (let i = 0; i < obs.length; i++) {
      for (let j = i + 1; j < obs.length; j++) {
        const a = obs[i];
        const b = obs[j];
        if (!a || !b || removed.has(i) || removed.has(j)) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(a.scale, b.scale);
        if (d >= cfg.overlapRadius) continue;
        const near = HAND_IDS.map((id) => this.tracks[id]).filter(
          (t): t is Track => t !== null && (this.reachable(t, a, ts) || this.reachable(t, b, ts)),
        );
        // Right after an overlap, a coincident pair is still the two hands.
        const overlapRecent = ts - this.lastOverlapMs <= cfg.occlusionGraceMs;
        const sameLabel = a.labelId === b.labelId;
        if (d < cfg.duplicateRadius && sameLabel && near.length <= 1 && !overlapRecent) {
          removed.add(a.detection.confidence >= b.detection.confidence ? j : i);
          this.ignored++;
          continue;
        }
        removed.add(i);
        removed.add(j);
        this.ignored += 2;
        this.lastOverlapMs = ts;
        // Both hands are known to be here, whichever is which.
        const here = {
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          scale: Math.max(a.scale, b.scale),
          ms: ts,
        };
        this.lastKnown = { left: here, right: here };
        for (const t of near) {
          this.drop(t.id);
          this.ambiguityInvalidations++;
        }
      }
    }
    return removed.size === 0 ? obs : obs.filter((_, i) => !removed.has(i));
  }

  /** Best and second-best track -> observation assignment (most matches first, then score). */
  private rankAssignments(
    live: readonly Track[],
    obs: readonly Observation[],
    ts: number,
  ): { best: Assignment | null; runnerUp: Assignment | null } {
    if (live.length === 0 || obs.length === 0) return { best: null, runnerUp: null };
    const cfg = this.cfg;
    const options = live.map((t) => {
      const feasible: { index: number; pos: number; label: number }[] = [];
      obs.forEach((o, index) => {
        if (!this.continues(t, o, obs, ts)) return;
        feasible.push({
          index,
          pos: Math.exp(-this.distance(t, o) / cfg.gatingRadius),
          label: o.labelId === t.id ? o.strength : -o.strength,
        });
      });
      return feasible;
    });

    const all: Assignment[] = [];
    const walk = (i: number, picks: number[], pos: number, label: number, count: number): void => {
      if (i === live.length) {
        all.push({ picks: [...picks], count, pos, label, total: pos + cfg.labelWeight * label });
        return;
      }
      picks.push(-1);
      walk(i + 1, picks, pos, label, count);
      picks.pop();
      for (const f of options[i] ?? []) {
        if (picks.includes(f.index)) continue;
        picks.push(f.index);
        walk(i + 1, picks, pos + f.pos, label + f.label, count + 1);
        picks.pop();
      }
    };
    walk(0, [], 0, 0, 0);
    all.sort((a, b) => b.count - a.count || b.total - a.total);
    const best = all[0] ?? null;
    const second = all[1] ?? null;
    return { best, runnerUp: best && second && second.count === best.count ? second : null };
  }

  /**
   * A second association of the same size exists. The best one is trusted only
   * if it wins clearly and position and labels do not pull in opposite
   * directions (a positional swap the labels deny, or a label swap position
   * does not support).
   */
  private isAmbiguous(best: Assignment, runnerUp: Assignment): boolean {
    const cfg = this.cfg;
    if (best.total - runnerUp.total < cfg.ambiguityMargin) return true;
    const posDiff = best.pos - runnerUp.pos;
    const labelDiff = best.label - runnerUp.label;
    return posDiff * labelDiff < 0 && Math.abs(labelDiff) >= cfg.labelConflict;
  }

  /** Which hand an unmatched observation may start a track for, or null to ignore it. */
  private slotFor(o: Observation, matched: ReadonlyMap<HandId, Observation>): HandId | null {
    if (o.detection.confidence < this.cfg.minAcquireConfidence) return null;
    const want = o.labelId;
    // Free, or held by a track that was not seen this frame and whose gate
    // this observation is outside of (otherwise it would have matched).
    if (!matched.has(want)) return want;
    // The labelled hand is already being tracked this frame. Take the other
    // slot by elimination only if it is completely free and the tracked hand's
    // own labels support its identity.
    const alt = otherHand(want);
    const holder = this.tracks[want];
    if (!this.tracks[alt] && !matched.has(alt) && holder && holder.evidence > 0) return alt;
    return null;
  }

  private dropForLabels(id: HandId, matched: Map<HandId, Observation>): void {
    if (!this.tracks[id]) return;
    this.drop(id);
    matched.delete(id);
    this.labelInvalidations++;
    this.ignored++;
  }
}
