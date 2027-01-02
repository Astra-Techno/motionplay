import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { ROOM_TOKEN_BYTES, ROOM_TOKEN_REGEX } from '../../../packages/shared/src/index.js';

// ---------------------------------------------------------------------------
// Network helpers
// ---------------------------------------------------------------------------

/** True for a dotted-quad IPv4 in 10/8, 172.16/12 or 192.168/16. Strict: no leading zeros. */
export function isPrivateIPv4(value: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
  if (!m) return false;
  const parts = m.slice(1).map((p) => (p.length > 1 && p.startsWith('0') ? NaN : Number(p)));
  if (parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = parts as [number, number];
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

export interface OriginConfig {
  mode: 'https' | 'http' | 'hosted';
  port: number;
  lanHost?: string | undefined;
  /** Hosted mode: the one public https origin pages are served from. */
  publicOrigin?: string | undefined;
}

/** Vite dev server origins (desktop-side development; the dev proxy keeps the browser's Origin). */
const VITE_DEV_ORIGINS = ['http://localhost:5180', 'http://127.0.0.1:5180'];

/** Origins allowed to open the signaling WebSocket. Compared exactly (scheme, host, port). */
export function computeAllowedOrigins(cfg: OriginConfig): ReadonlySet<string> {
  const origins: string[] = [];
  if (cfg.mode === 'hosted') {
    if (cfg.publicOrigin) origins.push(cfg.publicOrigin);
  } else if (cfg.mode === 'https') {
    if (cfg.lanHost) origins.push(`https://${cfg.lanHost}:${cfg.port}`);
    origins.push(`https://localhost:${cfg.port}`, `https://127.0.0.1:${cfg.port}`);
  } else {
    origins.push(
      `http://localhost:${cfg.port}`,
      `http://127.0.0.1:${cfg.port}`,
      ...VITE_DEV_ORIGINS,
    );
  }
  return new Set(origins);
}

/**
 * The client address used for per-IP connection limits. Behind a hosting proxy every socket comes
 * from the proxy, so hosted mode reads the address the proxy reports (Railway sets X-Real-IP).
 */
export function clientIp(
  mode: OriginConfig['mode'],
  headers: Record<string, string | string[] | undefined>,
  remoteAddress: string | undefined,
): string {
  if (mode === 'hosted') {
    const real = headers['x-real-ip'];
    const value = Array.isArray(real) ? real[0] : real;
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  return remoteAddress ?? 'unknown';
}

/** Missing or unknown Origin is rejected. */
export function isOriginAllowed(origin: string | undefined, allowed: ReadonlySet<string>): boolean {
  return typeof origin === 'string' && allowed.has(origin);
}

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

/** 128-bit CSPRNG token, unpadded base64url (22 chars, matches ROOM_TOKEN_REGEX). */
export function generateRoomToken(): string {
  const token = randomBytes(ROOM_TOKEN_BYTES).toString('base64url');
  if (!ROOM_TOKEN_REGEX.test(token)) throw new Error('generated token has invalid shape');
  return token;
}

/** Short non-secret identifier for logs and `roomId`. */
export function generatePublicId(): string {
  return randomBytes(6).toString('base64url');
}

/** Constant-time string comparison (length difference leaks only the length, which is public). */
export function tokensEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) {
    // Still burn a comparison so timing does not depend on where lengths differ.
    timingSafeEqual(ba, ba);
    return false;
  }
  return timingSafeEqual(ba, bb);
}

// ---------------------------------------------------------------------------
// Rate limiting and connection caps
// ---------------------------------------------------------------------------

/**
 * Per-connection limit: 20 messages/second sustained, bursts of 40. A normal
 * session sends a handful of messages plus a ping every 10 s; ICE trickle is a
 * burst of ~10-30, which the burst allowance absorbs.
 */
export const RATE_LIMIT_DEFAULTS = {
  refillPerSecond: 20,
  burst: 40,
  /** After this many rejected messages the connection is closed (sustained abuse). */
  maxViolations: 20,
} as const;

/**
 * Separate budget for `track` messages (phone-side tracking results, up to TRACK_MAX_HZ per
 * second). Over-budget results are dropped quietly: the next one replaces them anyway.
 */
export const TRACK_RATE_LIMIT_DEFAULTS = {
  refillPerSecond: 35,
  burst: 50,
} as const;

export interface RateLimitOptions {
  refillPerSecond: number;
  burst: number;
  maxViolations: number;
}

export class TokenBucket {
  private tokens: number;
  private last: number;
  constructor(
    private readonly refillPerSecond: number,
    private readonly burst: number,
    private readonly now: () => number,
  ) {
    this.tokens = burst;
    this.last = now();
  }
  /** Returns true if the message is allowed. */
  take(): boolean {
    const t = this.now();
    this.tokens = Math.min(
      this.burst,
      this.tokens + ((t - this.last) / 1000) * this.refillPerSecond,
    );
    this.last = t;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }
}

/** Per-IP concurrent connection cap (8 by default: a few browser tabs, not a flood). */
export const MAX_CONNECTIONS_PER_IP = 8;

export class ConnectionLimiter {
  private readonly counts = new Map<string, number>();
  constructor(private readonly max: number) {}
  tryAcquire(ip: string): boolean {
    const n = this.counts.get(ip) ?? 0;
    if (n >= this.max) return false;
    this.counts.set(ip, n + 1);
    return true;
  }
  release(ip: string): void {
    const n = this.counts.get(ip) ?? 0;
    if (n <= 1) this.counts.delete(ip);
    else this.counts.set(ip, n - 1);
  }
}

// ---------------------------------------------------------------------------
// Log redaction
// ---------------------------------------------------------------------------

/**
 * Defence in depth: scrub anything token-, SDP- or ICE-shaped from a string
 * before it can reach a log line. Callers should still never pass such data.
 */
export function redact(text: string): string {
  return text
    .replace(/[A-Za-z0-9_-]{22,}/g, '[redacted]')
    .replace(/\b(?:a=)?candidate:[^\s"']*(?:\s+[^\s"']+)*/gi, '[ice]')
    .replace(/v=0[\s\S]*/g, '[sdp]');
}

// ---------------------------------------------------------------------------
// HTTP security headers
// ---------------------------------------------------------------------------

/**
 * Minimal CSP. Each directive:
 * - default-src 'self': deny everything not listed below.
 * - script-src 'self' 'wasm-unsafe-eval': app bundle plus WebAssembly (MediaPipe); no inline/eval JS.
 * - worker-src 'self' blob:: bundled and blob workers (MediaPipe/Vite workers).
 * - connect-src 'self' + explicit ws(s) origins: fetch models and the signaling socket on the same host
 *   ('self' alone does not cover WebSocket in every browser); and the account server, once
 *   config/accounts.json names one, or the one address that a test build was made with.
 * - img-src 'self' data: blob:: assets, inlined icons, canvas-derived images.
 * - media-src 'self' blob: mediastream:: audio/video assets and the remote camera MediaStream.
 * - style-src 'self': bundled CSS only. Vue `:style` bindings go through the CSSOM
 *   (element.style), which CSP does not block, so no 'unsafe-inline' is needed.
 * - font-src 'self' data:, object-src 'none', base-uri 'none', frame-ancestors 'none', form-action 'self'.
 * Audited in T8.2 against the production build (pairing-prod e2e asserts zero violations).
 */
export function buildCsp(allowedOrigins: ReadonlySet<string>, accounts = ''): string {
  const wsOrigins = [...allowedOrigins]
    .filter((o) => !o.endsWith(':5180'))
    .map((o) => o.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:'));
  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self' blob:",
    ["connect-src 'self'", ...wsOrigins, ...(accounts ? [accounts] : [])].join(' '),
    "img-src 'self' data: blob:",
    "media-src 'self' blob: mediastream:",
    "style-src 'self'",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; ');
}

/** This very computer, for tests: the app takes the same (game-kit, account/config.ts). */
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/;

/** The account server's origin out of config/accounts.json; '' when accounts are off. */
export function accountsOrigin(json: string): string {
  try {
    const { api } = JSON.parse(json) as { api?: unknown };
    if (typeof api !== 'string' || !(api.startsWith('https://') || LOCAL.test(api))) return '';
    const url = new URL(api);
    // A host may hold "*" or ";" as far as URL knows; in the policy they would mean something.
    return /^[a-z0-9.-]+$/.test(url.hostname) ? url.origin : '';
  } catch {
    return '';
  }
}

export function securityHeaders(
  allowedOrigins: ReadonlySet<string>,
  accounts = '',
): RequestHandler {
  const csp = buildCsp(allowedOrigins, accounts);
  return (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    // The microphone for Moti (voice control): off until a player switches it on and allows it.
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self)');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', csp);
    res.removeHeader('X-Powered-By');
    next();
  };
}
