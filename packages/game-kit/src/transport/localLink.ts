/**
 * Which route the phone's landmark `track` messages are taking: direct over
 * the same Wi-Fi (WebRTC data channel, LAN candidates only) or relayed via
 * the internet server. Pure: no DOM, Vue or WebRTC; time is injected so the
 * mode logic is unit-testable. The session records each message's route and
 * ping round-trips here, and the setup page shows the mode in words
 * (see `linkModeWords` in pairingWords.ts).
 */

export type LinkMode = 'none' | 'connecting' | 'local' | 'internet';

export interface LinkStats {
  readonly mode: LinkMode;
  /** Smoothed ping round-trip time; null until the first sample. */
  readonly rttMs: number | null;
  /** Smoothed |sample - previous sample|; null until the second sample. */
  readonly jitterMs: number | null;
  /** Direct share of routes in the recent window; 0 when the window is empty. */
  readonly directShare: number;
  /** Cumulative direct-route messages since reset. */
  readonly directCount: number;
  /** Cumulative server-relayed messages since reset. */
  readonly relayCount: number;
}

export const LINK_NONE: LinkStats = Object.freeze({
  mode: 'none',
  rttMs: null,
  jitterMs: null,
  directShare: 0,
  directCount: 0,
  relayCount: 0,
});

/** Routes older than this no longer decide the mode or the direct share. */
const ROUTE_WINDOW_MS = 2000;
/** EMA weight for RTT and jitter samples. */
const EMA_ALPHA = 0.25;

interface RouteSample {
  readonly via: 'direct' | 'server';
  readonly atMs: number;
}

export class LinkStatsTracker {
  private readonly now: () => number;
  private routes: RouteSample[] = [];
  private directCount = 0;
  private relayCount = 0;
  private rttEma: number | null = null;
  private jitterEma: number | null = null;
  private prevRtt: number | null = null;
  private channelOpen = false;
  private connecting = false;
  /** Sticky mode, kept when the route window empties (avoids flicker). */
  private lastMode: LinkMode = 'none';

  constructor(now: () => number = () => performance.now()) {
    this.now = now;
  }

  /**
   * Record one message's route. Mode follows the majority of routes in the
   * last 2000 ms (a tie is not a direct majority, so it reads 'internet').
   * Samples with a non-finite timestamp are ignored entirely.
   */
  recordRoute(via: 'direct' | 'server', atMs?: number): void {
    if (via !== 'direct' && via !== 'server') return;
    const at = atMs ?? this.now();
    if (!Number.isFinite(at)) return;
    if (via === 'direct') this.directCount += 1;
    else this.relayCount += 1;
    this.routes.push({ via, atMs: at });
    this.connecting = false;
    this.prune(Math.max(this.now(), at));
  }

  /** Record one ping round-trip. Non-finite or negative samples are ignored. */
  recordRtt(rttMs: number): void {
    if (!Number.isFinite(rttMs) || rttMs < 0) return;
    this.rttEma =
      this.rttEma === null ? rttMs : EMA_ALPHA * rttMs + (1 - EMA_ALPHA) * this.rttEma;
    if (this.prevRtt !== null) {
      const jitterSample = Math.abs(rttMs - this.prevRtt);
      this.jitterEma =
        this.jitterEma === null
          ? jitterSample
          : EMA_ALPHA * jitterSample + (1 - EMA_ALPHA) * this.jitterEma;
    }
    this.prevRtt = rttMs;
  }

  /**
   * A (re)connect attempt started: mode reads 'connecting' until a route or
   * an open channel proves otherwise. Clears the recent-route window and the
   * channel flag so stale evidence cannot override it; cumulative counts
   * and RTT history are kept.
   */
  setConnecting(): void {
    this.connecting = true;
    this.channelOpen = false;
    this.routes = [];
    this.lastMode = 'connecting';
  }

  /**
   * The direct data channel opened or closed. Open with no routes yet means
   * 'local' (actual route traffic in the window still wins over the flag).
   * On close, the mode falls back to the route window; with an empty window
   * it reads 'internet' if any relay routes were ever seen, else
   * 'connecting' if it was local, else it is left as it was.
   */
  setChannelOpen(open: boolean): void {
    if (open) {
      this.channelOpen = true;
      this.connecting = false;
      return;
    }
    const wasMode = this.currentMode();
    this.channelOpen = false;
    this.prune(this.now());
    if (this.routes.length > 0) return; // route-derived mode takes over
    if (this.relayCount > 0) {
      this.connecting = false;
      this.lastMode = 'internet';
    } else if (wasMode === 'local') {
      this.connecting = true;
      this.lastMode = 'connecting';
    }
  }

  /** Back to LINK_NONE: counts, RTT, window, channel and mode all cleared. */
  reset(): void {
    this.routes = [];
    this.directCount = 0;
    this.relayCount = 0;
    this.rttEma = null;
    this.jitterEma = null;
    this.prevRtt = null;
    this.channelOpen = false;
    this.connecting = false;
    this.lastMode = 'none';
  }

  snapshot(): LinkStats {
    this.prune(this.now());
    let direct = 0;
    for (const route of this.routes) {
      if (route.via === 'direct') direct += 1;
    }
    const total = this.routes.length;
    return {
      mode: this.currentMode(),
      rttMs: this.rttEma,
      jitterMs: this.jitterEma,
      directShare: total === 0 ? 0 : direct / total,
      directCount: this.directCount,
      relayCount: this.relayCount,
    };
  }

  /**
   * Mode precedence: route majority in the window, then an open channel
   * ('local'), then an explicit connecting attempt, then the sticky last
   * mode. Assumes the window has been pruned for the current time, except
   * that setChannelOpen(false) calls it before closing to learn "was local".
   */
  private currentMode(): LinkMode {
    this.prune(this.now());
    if (this.routes.length > 0) {
      let direct = 0;
      for (const route of this.routes) {
        if (route.via === 'direct') direct += 1;
      }
      this.lastMode = direct > this.routes.length - direct ? 'local' : 'internet';
    } else if (this.channelOpen) {
      this.lastMode = 'local';
    } else if (this.connecting) {
      this.lastMode = 'connecting';
    }
    return this.lastMode;
  }

  /** Keep samples with age < ROUTE_WINDOW_MS relative to `atMs`. */
  private prune(atMs: number): void {
    const cutoff = atMs - ROUTE_WINDOW_MS;
    if (this.routes.some((route) => route.atMs <= cutoff)) {
      this.routes = this.routes.filter((route) => route.atMs > cutoff);
    }
  }
}

/** Wire format for link pings, shared by phone and host. */
export function encodeLinkPing(id: number): string {
  return JSON.stringify({ type: 'mp_ping', id });
}

export function encodeLinkPong(id: number): string {
  return JSON.stringify({ type: 'mp_pong', id });
}

const MAX_PING_TEXT_LENGTH = 64;

/**
 * Parse a link ping/pong. Strict: at most 64 chars, a JSON object with
 * exactly the keys `type` and `id`, type 'mp_ping' or 'mp_pong', and a
 * non-negative safe-integer id. Anything else is null; never throws.
 */
export function parseLinkPing(text: string): { kind: 'ping' | 'pong'; id: number } | null {
  try {
    if (typeof text !== 'string' || text.length === 0 || text.length > MAX_PING_TEXT_LENGTH) {
      return null;
    }
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
    const keys = Object.keys(value);
    if (keys.length !== 2 || !keys.includes('type') || !keys.includes('id')) return null;
    const { type, id } = value as { type: unknown; id: unknown };
    if (type !== 'mp_ping' && type !== 'mp_pong') return null;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 0) return null;
    return { kind: type === 'mp_ping' ? 'ping' : 'pong', id };
  } catch {
    return null;
  }
}
