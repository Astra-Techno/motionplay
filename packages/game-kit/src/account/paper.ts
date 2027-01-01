/**
 * The signed document that says offline what an account has (OFFLINE_ACCESS.md): a compact JWS with
 * ES256. The public keys are in config/accounts.json; only the server can write one. Pure: keys,
 * clock and crypto come in.
 */
import { isFields } from './keys';

export interface Paper {
  /** The account, a UUID. */
  readonly sub: string;
  /** The access version it was made from. */
  readonly ver: string;
  readonly games: readonly string[];
  readonly features: readonly string[];
  /** Seconds since 1970. */
  readonly iat: number;
  readonly exp: number;
}
export type PaperProblem =
  | 'none'
  | 'broken'
  | 'unknown_key'
  | 'wrong_signature'
  | 'wrong_device'
  | 'too_early'
  | 'over'
  /** The clock of this device was turned back. */
  | 'clock';

const ISSUER = 'movenwow-access';
/** Clocks of TVs and phones are never quite right. */
export const CLOCK_SLACK_MS = 10 * 60_000;

function bytes(part: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) return null;
  try {
    const raw = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}
function json(part: string): Record<string, unknown> | null {
  const raw = bytes(part);
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
    return isFields(v) ? v : null;
  } catch {
    return null;
  }
}
const names = (v: unknown): readonly string[] | null => {
  if (Array.isArray(v)) return v.every((x) => typeof x === 'string') ? (v as string[]) : null;
  return isFields(v) ? Object.keys(v) : null;
};
const seconds = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

export interface PaperCheck {
  readonly keys: Readonly<Record<string, JsonWebKey>>;
  readonly install: string;
  readonly nowMs: number;
  /** The latest time this device has ever known, from its own clock or from the server. */
  readonly latestMs: number;
  readonly subtle: SubtleCrypto | undefined;
}

export async function readPaper(
  document: unknown,
  c: PaperCheck,
): Promise<Paper | { readonly problem: PaperProblem }> {
  if (typeof document !== 'string' || document === '') return { problem: 'none' };
  const parts = document.split('.');
  if (document.length > 20_000 || parts.length !== 3 || !c.subtle) return { problem: 'broken' };
  const [head, body, signature] = parts as [string, string, string];
  const h = json(head);
  const p = json(body);
  const s = bytes(signature);
  // The algorithm is ours to choose, never the document's.
  if (!h || !p || !s || h['alg'] !== 'ES256' || h['crit'] !== undefined)
    return { problem: 'broken' };
  const kid = typeof h['kid'] === 'string' ? h['kid'] : '';
  const jwk = Object.hasOwn(c.keys, kid) ? c.keys[kid] : undefined;
  if (!jwk) return { problem: 'unknown_key' };
  let good: boolean;
  try {
    const { kty, crv, x, y } = jwk;
    const ec = { name: 'ECDSA', namedCurve: 'P-256' };
    const key = await c.subtle.importKey('jwk', { kty, crv, x, y }, ec, false, ['verify']);
    good = await c.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      s,
      new TextEncoder().encode(`${head}.${body}`),
    );
  } catch {
    return { problem: 'broken' };
  }
  if (!good) return { problem: 'wrong_signature' };
  const games = names(p['games']);
  const features = names(p['features']);
  const { iat, exp, sub, ver, dev } = p;
  if (p['iss'] !== ISSUER || typeof sub !== 'string' || !games || !features)
    return { problem: 'broken' };
  if (!seconds(iat) || !seconds(exp) || exp <= iat) return { problem: 'broken' };
  if (dev !== c.install) return { problem: 'wrong_device' };
  if (c.nowMs < c.latestMs - CLOCK_SLACK_MS) return { problem: 'clock' };
  if (iat * 1000 > c.nowMs + CLOCK_SLACK_MS) return { problem: 'too_early' };
  if (exp * 1000 <= Math.max(c.nowMs, c.latestMs)) return { problem: 'over' };
  return { sub, ver: String(ver ?? ''), games, features, iat, exp };
}
