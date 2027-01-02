/**
 * Every number about how well the camera, the tracking and the picture keep up, in one place: for the
 * panel an operator may open over a game, and as JSON for later use. Pure; times and numbers are passed
 * in. Numbers only: nothing about who plays, no picture, no address.
 *
 * What nobody measures is null, never a guess. The one estimate is called an estimate.
 */
import type { TrackingProfile } from '@mp/motion-core';
import type { CameraLinkStats } from '../input/bodyCamera';
import type { CameraHealth } from '../input/cameraHealth';
import type { DiagnosticsView } from '../input/diagnostics';
import { trackingNumbers } from '../input/trackingNumbers';

export interface DiagnosticsReport {
  /** Pictures a second from the camera. */
  readonly cameraFps: number | null;
  readonly readingsPerSecond: number;
  readonly inferenceMs: number | null;
  readonly renderFps: number;
  readonly frameMsAvg: number | null;
  readonly frameMsP95: number | null;
  /** To the phone that is the camera and back. */
  readonly roundTripMs: number | null;
  /** From the movement to the picture, without the TV's own delay. An estimate. */
  readonly latencyEstimateMs: number | null;
  /** 0..100 */
  readonly confidence: number | null;
  /** Pictures the tracker left out, and readings that came too late. */
  readonly dropped: number;
  readonly late: number;
  readonly interruptions: number;
  /** The page's own memory, where the browser tells. */
  readonly memoryMb: number | null;
  readonly profile: TrackingProfile;
  readonly tier: string;
  /** How bright the camera's picture is, 0..100. */
  readonly light: number | null;
  readonly readingAgeMs: number | null;
}

const NUMBERS = [
  'cameraFps',
  'readingsPerSecond',
  'inferenceMs',
  'renderFps',
  'frameMsAvg',
  'frameMsP95',
  'roundTripMs',
  'latencyEstimateMs',
  'confidence',
  'memoryMb',
] as const satisfies readonly (keyof DiagnosticsReport)[];
type NumberName = (typeof NUMBERS)[number];

export interface NumberRange {
  readonly min: number;
  readonly avg: number;
  readonly max: number;
}

/** What `exportDiagnostics()` gives. */
export interface DiagnosticsExport {
  readonly version: 1;
  readonly game: string;
  readonly source: string;
  /** How long this was measured, s. */
  readonly seconds: number;
  readonly now: DiagnosticsReport | null;
  /** Over the whole time, for each number that was known. */
  readonly session: Partial<Readonly<Record<NumberName, NumberRange>>>;
  readonly engine: string;
  readonly dropReasons: string;
  readonly latencyNote: 'estimate, without the screen’s own delay';
}

export interface DiagnosticsSample {
  readonly diag: DiagnosticsView;
  readonly health: CameraHealth | null;
  readonly link: CameraLinkStats | null;
  /** 0..1 */
  readonly confidence: number | null;
  readonly profile: TrackingProfile;
  readonly memoryBytes: number | null;
  /** The newest reading's capture time and the usual way here, when the clocks can be compared. */
  readonly captureMs: number | null;
  readonly arrivalMs: number | null;
}

/** About ten seconds of drawing. */
const FRAMES = 600;
/** A page that slept is no slow frame. */
const LONGEST_FRAME_MS = 2000;

export class DiagnosticsCollector {
  private readonly frames = new Float32Array(FRAMES);
  private frameCount = 0;
  private since: number | null = null;
  private at = 0;
  private last: DiagnosticsReport | null = null;
  private view: DiagnosticsView | null = null;
  private readonly sums = new Map<
    NumberName,
    { min: number; max: number; sum: number; n: number }
  >();

  /** Every drawn frame. */
  frame(dtMs: number): void {
    if (!(dtMs > 0) || dtMs > LONGEST_FRAME_MS) return;
    this.frames[this.frameCount++ % FRAMES] = dtMs;
  }

  /** A few times a second. */
  sample(s: DiagnosticsSample, nowMs: number): DiagnosticsReport {
    this.since ??= nowMs;
    this.at = nowMs;
    this.view = s.diag;
    const base = trackingNumbers({ ...s, nowMs });
    const roundTripMs = base.networkMs ?? s.link?.roundTripMs ?? null;
    const times = [...this.frames.subarray(0, Math.min(this.frameCount, FRAMES))];
    const sorted = times.sort((a, b) => a - b);
    const avg = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : null;
    const round = (v: number) => Math.round(v * 10) / 10;
    const report: DiagnosticsReport = {
      cameraFps: base.cameraFps ?? s.link?.cameraFps ?? null,
      readingsPerSecond: base.readingsPerSecond,
      inferenceMs: base.modelMs,
      renderFps: base.drawnFps,
      frameMsAvg: avg === null ? null : round(avg),
      frameMsP95:
        avg === null
          ? null
          : round(sorted[Math.min(sorted.length - 1, Math.floor(0.95 * sorted.length))]!),
      roundTripMs: roundTripMs === null ? null : Math.round(roundTripMs),
      latencyEstimateMs: base.endToEndMs ?? this.addUp(s, roundTripMs),
      confidence: base.confidence,
      dropped: s.diag.dropped,
      late: s.link?.staleReadings ?? 0,
      interruptions: s.link?.interruptions ?? 0,
      memoryMb: s.memoryBytes === null ? null : Math.round(s.memoryBytes / 1048576),
      profile: s.profile,
      tier: s.diag.tier,
      light: s.link?.light == null ? null : Math.round(100 * s.link.light),
      readingAgeMs: base.readingAgeMs,
    };
    this.last = report;
    for (const name of NUMBERS) {
      const v = report[name];
      // Nothing came at all: the camera waits or is away, which is counted as an interruption.
      if (v === null || (v === 0 && name === 'readingsPerSecond')) continue;
      const old = this.sums.get(name);
      if (!old) this.sums.set(name, { min: v, max: v, sum: v, n: 1 });
      else {
        old.min = Math.min(old.min, v);
        old.max = Math.max(old.max, v);
        old.sum += v;
        old.n++;
      }
    }
    return report;
  }

  /**
   * A phone in the browser has a clock of its own, so the way here can't be measured: its model's
   * time, half the round trip, half a camera picture and the drawing are added up instead.
   */
  private addUp(s: DiagnosticsSample, roundTripMs: number | null): number | null {
    const { diag } = s;
    if (roundTripMs === null || !(diag.inferenceMs > 0) || !(diag.fps > 0)) return null;
    const camera = s.link?.cameraFps ? 500 / s.link.cameraFps : 17;
    return Math.round(camera + diag.inferenceMs + roundTripMs / 2 + 1500 / diag.fps);
  }

  get(): DiagnosticsReport | null {
    return this.last;
  }

  exportDiagnostics(about: { game: string; source: string }): DiagnosticsExport {
    const session: Partial<Record<NumberName, NumberRange>> = {};
    for (const [name, v] of this.sums)
      session[name] = { min: v.min, avg: Math.round((10 * v.sum) / v.n) / 10, max: v.max };
    return {
      version: 1,
      ...about,
      seconds: this.since === null ? 0 : Math.round((this.at - this.since) / 1000),
      now: this.last,
      session,
      engine: this.view?.engine ?? '-',
      dropReasons: this.view?.dropReasons ?? '-',
      latencyNote: 'estimate, without the screen’s own delay',
    };
  }
}

let open: (() => DiagnosticsExport) | null = null;
let closed: DiagnosticsExport | null = null;
/** The game page that is open answers for it, and leaves its numbers behind when it closes. */
export function provideDiagnostics(give: (() => DiagnosticsExport) | null): void {
  if (!give && open) closed = open();
  open = give;
}
/** The numbers of the game that is open, as JSON, for the studio's own desk; null with none. */
export const exportDiagnostics = (): DiagnosticsExport | null => open?.() ?? null;
/** The same, or those of the game that was open last: on a TV the desk takes the game's place. */
export const lastDiagnostics = (): DiagnosticsExport | null => exportDiagnostics() ?? closed;
