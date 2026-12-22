/**
 * Opt-in remote diagnostics for owner device tests. Active only when the server reports
 * `GET /api/diag -> { enabled: true }` (server started with DIAG_LOG). Sends numbers and states
 * only: never video, images, pairing tokens, SDP or ICE. The page path never includes the hash.
 */

type Value = string | number | boolean | null;
export type DiagData = Record<string, Value>;
export type DiagRole = 'desktop' | 'phone';

interface DiagRecord {
  role: DiagRole;
  session: string;
  page: string;
  kind: string;
  t: number;
  data: DiagData;
}

const FLUSH_MS = 1000;
const MAX_QUEUE = 200;
const MAX_STRING = 280;

let enabled: boolean | null = null;
let checking: Promise<boolean> | null = null;
let role: DiagRole = 'desktop';
const session = Math.random().toString(36).slice(2, 10);
const queue: DiagRecord[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let hooked = false;

function clip(v: unknown): Value {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : null;
  if (typeof v === 'boolean') return v;
  const s = String(v)
    .replace(/token=[^\s&"']+/gi, 'token=[redacted]')
    .replace(/a=candidate:[^\r\n"]*/gi, '[ice]');
  return s.length > MAX_STRING ? s.slice(0, MAX_STRING) + '…' : s;
}

/** Flattens one level of nesting into `a.b` keys and clips values. */
export function flatten(obj: Record<string, unknown>, prefix = ''): DiagData {
  const out: DiagData = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !prefix) {
      Object.assign(out, flatten(v as Record<string, unknown>, key));
    } else if (Array.isArray(v)) {
      out[key] = clip(JSON.stringify(v));
    } else if (v && typeof v === 'object') {
      out[key] = clip(JSON.stringify(v));
    } else {
      out[key] = clip(v);
    }
  }
  return out;
}

async function flush(): Promise<void> {
  if (!enabled || queue.length === 0) return;
  const records = queue.splice(0, 20);
  try {
    await fetch('/api/diag', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records }),
      keepalive: true,
    });
  } catch {
    // Best effort: diagnostics must never break the game.
  }
}

function hookErrors(): void {
  if (hooked) return;
  hooked = true;
  window.addEventListener('error', (e) => {
    diagLog('error', { message: e.message, source: e.filename, line: e.lineno });
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r: unknown = e.reason;
    diagLog('unhandled_rejection', { message: r instanceof Error ? r.message : String(r) });
  });
  for (const level of ['error', 'warn'] as const) {
    const orig = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      orig(...args);
      diagLog(`console_${level}`, {
        message: args.map((a) => (a instanceof Error ? a.message : String(a))).join(' '),
      });
    };
  }
  // Which element a tap or remote "OK" landed on (TV menus): tag, class and test id only.
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target instanceof Element ? e.target : null;
      const hit = el?.closest('[data-testid]');
      diagLog('click', {
        tag: el?.tagName ?? null,
        cls: typeof el?.className === 'string' ? el.className : null,
        testid: hit?.getAttribute('data-testid') ?? null,
        prevented: e.defaultPrevented,
      });
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    diagLog('visibility', { hidden: document.hidden });
    if (document.hidden) void flush();
  });
}

/** Checks once whether the server wants diagnostics; starts the sender if so. */
export function initRemoteLog(r: DiagRole): Promise<boolean> {
  role = r;
  checking ??= fetch('/api/diag', { cache: 'no-store' })
    .then((res) => (res.ok ? (res.json() as Promise<{ enabled?: boolean }>) : { enabled: false }))
    .then((j) => j.enabled === true)
    .catch(() => false)
    .then((on) => {
      enabled = on;
      if (on) {
        hookErrors();
        timer ??= setInterval(() => void flush(), FLUSH_MS);
        diagLog('session_start', {
          userAgent: navigator.userAgent,
          screen: `${screen.width}x${screen.height}@${window.devicePixelRatio}`,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          cores: navigator.hardwareConcurrency ?? null,
          webgpu: 'gpu' in navigator,
        });
      } else {
        queue.length = 0;
      }
      return on;
    });
  return checking;
}

export function isRemoteLogOn(): boolean {
  return enabled === true;
}

/** Queues one record (dropped silently when diagnostics are off). */
export function diagLog(kind: string, data: Record<string, unknown>): void {
  if (enabled === false) return;
  if (queue.length >= MAX_QUEUE) queue.shift();
  queue.push({
    role,
    session,
    page: location.pathname.slice(0, 60),
    kind: kind.slice(0, 40),
    t: Math.round(performance.now()),
    data: flatten(data),
  });
}

/** Summarises WebRTC video stats (inbound on the desktop, outbound on the phone). */
export async function rtcVideoStats(pc: RTCPeerConnection): Promise<DiagData> {
  const out: Record<string, unknown> = { connection: pc.connectionState };
  try {
    const report = await pc.getStats();
    report.forEach((s: Record<string, unknown>) => {
      if (s['kind'] !== 'video') return;
      if (s['type'] === 'inbound-rtp') {
        Object.assign(out, {
          in_fps: s['framesPerSecond'],
          in_size: `${String(s['frameWidth'])}x${String(s['frameHeight'])}`,
          in_framesDecoded: s['framesDecoded'],
          in_framesDropped: s['framesDropped'],
          in_packetsLost: s['packetsLost'],
          in_jitterMs: typeof s['jitter'] === 'number' ? (s['jitter'] as number) * 1000 : null,
          in_bytes: s['bytesReceived'],
          in_freezes: s['freezeCount'],
        });
      } else if (s['type'] === 'outbound-rtp') {
        Object.assign(out, {
          out_fps: s['framesPerSecond'],
          out_size: `${String(s['frameWidth'])}x${String(s['frameHeight'])}`,
          out_framesEncoded: s['framesEncoded'],
          out_qualityLimit: s['qualityLimitationReason'],
          out_bytes: s['bytesSent'],
          out_encoder: s['encoderImplementation'],
        });
      }
    });
  } catch {
    out['statsError'] = true;
  }
  return flatten(out);
}

/** Live peer connections, registered by the transport so diagnostics can read their stats. */
export const livePeers = new Set<RTCPeerConnection>();
