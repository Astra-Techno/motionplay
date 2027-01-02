/**
 * Replays and summarizes MoveNWow DIAG_LOG JSONL files (`logs/diag.jsonl`).
 *
 * Usage:
 *   node scripts/diag-replay.mjs logs/diag.jsonl
 *   node scripts/diag-replay.mjs logs/diag.jsonl --json
 *
 * Reports tracking cadence (median/p95), inference latency, frame age, jitter, drops by reason,
 * stall count, move totals, and potential rapid double-fire / opposite-dodge reversals.
 * Never reads or uploads video; operates purely on aggregate diagnostic records.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function quantile(values, q) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = q * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const value = lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  return Math.round(value * 100) / 100;
}

function stats(values) {
  if (values.length === 0) return { count: 0, min: null, median: null, p95: null, max: null };
  const sorted = [...values].sort((a, b) => a - b);
  return {
    count: sorted.length,
    min: Math.round(sorted[0] * 100) / 100,
    median: quantile(sorted, 0.5),
    p95: quantile(sorted, 0.95),
    max: Math.round(sorted[sorted.length - 1] * 100) / 100,
  };
}

/**
 * Parses JSONL lines and aggregates tracking/latency/move quality metrics.
 * Pure helper exported for unit tests.
 */
export function analyzeDiagLog(jsonlText) {
  const lines = jsonlText.split(/\r?\n/);
  let totalRecords = 0;
  let malformedLines = 0;
  let stalls = 0;
  let errors = 0;
  const sessions = new Set();
  const roles = {};
  const delegates = {};
  const qualityTiers = {};

  const trackingHz = [];
  const inputHz = [];
  const inferenceMs = [];
  const frameAgeMs = [];
  const renderFps = [];
  const jitterMs = [];

  const maxDrops = {
    busy: 0,
    tooOld: 0,
    late: 0,
    timeout: 0,
    error: 0,
    nonIncreasing: 0,
    restarting: 0,
  };
  let maxStaleFrames = 0;

  const moveCounts = {};
  const rapidReversals = [];
  const rapidDoubles = [];
  let lastDodge = null;
  const lastMoveAt = new Map();

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    let rec;
    try {
      rec = JSON.parse(trimmed);
    } catch {
      malformedLines++;
      continue;
    }
    if (!rec || typeof rec !== 'object') {
      malformedLines++;
      continue;
    }
    totalRecords++;
    if (typeof rec.session === 'string') sessions.add(rec.session);
    if (typeof rec.role === 'string') roles[rec.role] = (roles[rec.role] ?? 0) + 1;
    if (rec.kind === 'error' || rec.kind === 'nav_error') errors++;

    const d = rec.data && typeof rec.data === 'object' ? rec.data : {};
    const t = num(rec.t);

    if (num(d.trackingHz) !== null) trackingHz.push(d.trackingHz);
    if (num(d.inputHz) !== null) inputHz.push(d.inputHz);
    if (num(d.inferenceMs) !== null) inferenceMs.push(d.inferenceMs);
    else if (num(d.inferenceAvgMs) !== null) inferenceMs.push(d.inferenceAvgMs);
    if (num(d.frameAgeMs) !== null) frameAgeMs.push(d.frameAgeMs);
    if (num(d.fps) !== null) renderFps.push(d.fps);
    if (num(d.phoneJitterMs) !== null) jitterMs.push(d.phoneJitterMs);
    if (d.stalled === true) stalls++;

    if (typeof d.delegate === 'string') delegates[d.delegate] = (delegates[d.delegate] ?? 0) + 1;
    if (typeof d.qualityTier === 'string') {
      qualityTiers[d.qualityTier] = (qualityTiers[d.qualityTier] ?? 0) + 1;
    } else if (typeof d.tier === 'string') {
      qualityTiers[d.tier] = (qualityTiers[d.tier] ?? 0) + 1;
    }

    for (const key of Object.keys(maxDrops)) {
      const v = num(d[key]);
      if (v !== null && v > maxDrops[key]) maxDrops[key] = v;
    }
    if (num(d.phoneStaleFrames) !== null && d.phoneStaleFrames > maxStaleFrames) {
      maxStaleFrames = d.phoneStaleFrames;
    }

    // Move event records (body_move / move).
    if (rec.kind === 'move' || rec.kind === 'body_move') {
      const moveType =
        typeof d.move === 'string' ? d.move : typeof d.type === 'string' ? d.type : null;
      if (moveType) {
        const side =
          typeof d.side === 'string' ? d.side : typeof d.hand === 'string' ? d.hand : null;
        const label = side ? `${moveType}:${side}` : moveType;
        moveCounts[label] = (moveCounts[label] ?? 0) + 1;
        if (t !== null) {
          const prevT = lastMoveAt.get(label);
          if (prevT !== undefined && t - prevT < 350 && t >= prevT) {
            rapidDoubles.push({ move: label, gapMs: Math.round(t - prevT), atMs: t });
          }
          lastMoveAt.set(label, t);
          if (moveType === 'dodge' && (side === 'left' || side === 'right')) {
            if (lastDodge && lastDodge.side !== side && t - lastDodge.t < 450 && t >= lastDodge.t) {
              rapidReversals.push({
                from: lastDodge.side,
                to: side,
                gapMs: Math.round(t - lastDodge.t),
                atMs: t,
              });
            }
            lastDodge = { side, t };
          }
        }
      }
    }
  }

  return {
    totalRecords,
    malformedLines,
    sessions: sessions.size,
    roles,
    errors,
    stalls,
    delegates,
    qualityTiers,
    metrics: {
      trackingHz: stats(trackingHz),
      inputHz: stats(inputHz),
      inferenceMs: stats(inferenceMs),
      frameAgeMs: stats(frameAgeMs),
      renderFps: stats(renderFps),
      phoneJitterMs: stats(jitterMs),
    },
    drops: { ...maxDrops, phoneStaleFrames: maxStaleFrames },
    moves: {
      counts: moveCounts,
      rapidDoubles,
      rapidDodgeReversals: rapidReversals,
    },
  };
}

export function formatSummary(report) {
  const fmt = (label, s, unit = '') =>
    s.count === 0
      ? `  ${label.padEnd(18)} (no samples)`
      : `  ${label.padEnd(18)} median ${s.median}${unit} · p95 ${s.p95}${unit} · max ${s.max}${unit} (n=${s.count})`;
  const out = [
    `MoveNWow DIAG_LOG summary (${report.totalRecords} records, ${report.sessions} session(s), ${report.malformedLines} malformed)`,
    `  Stalls: ${report.stalls} · Errors: ${report.errors}`,
    '',
    'Cadence & Latency:',
    fmt('Tracking rate', report.metrics.trackingHz, ' Hz'),
    fmt('Camera input', report.metrics.inputHz, ' Hz'),
    fmt('Inference time', report.metrics.inferenceMs, ' ms'),
    fmt('Frame age', report.metrics.frameAgeMs, ' ms'),
    fmt('Render FPS', report.metrics.renderFps, ' fps'),
    fmt('Phone jitter', report.metrics.phoneJitterMs, ' ms'),
    '',
    'Max Drop Counters:',
    `  busy=${report.drops.busy} tooOld=${report.drops.tooOld} late=${report.drops.late} timeout=${report.drops.timeout} error=${report.drops.error} phoneStale=${report.drops.phoneStaleFrames}`,
    '',
    'Moves & Anomaly Hints:',
    `  Counts: ${Object.keys(report.moves.counts).length ? JSON.stringify(report.moves.counts) : 'none'}`,
    `  Rapid repeats (<350 ms): ${report.moves.rapidDoubles.length}`,
    `  Rapid dodge reversals (<450 ms): ${report.moves.rapidDodgeReversals.length}`,
  ];
  return out.join('\n');
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const file = args.find((a) => !a.startsWith('--'));
  if (!file) {
    console.error('Usage: node scripts/diag-replay.mjs <path-to-diag.jsonl> [--json]');
    process.exit(1);
  }
  const text = readFileSync(file, 'utf8');
  const report = analyzeDiagLog(text);
  console.log(asJson ? JSON.stringify(report, null, 2) : formatSummary(report));
}
