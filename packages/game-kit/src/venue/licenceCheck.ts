/**
 * Reading and judging licences in a browser. The Android app does this in Java (Licence.java,
 * LicenceCheck.java) and only tells the page the result; both are tested with the same file,
 * licence-vectors.jsonl. The form is described in docs/commercial-edition/LICENSING_GUIDE.md.
 * Pure: the browser's cryptography comes in as `subtle`. Times in a licence are seconds.
 */
import table from './licenceFeatures.json';

export type LicenceKind = 'demo' | 'studio' | 'school' | 'event' | 'gaming_centre';
export type LicenceState = 'off' | 'demo' | 'ok' | 'grace' | 'ended';
/** What a licence can allow. Which kind has which by itself: licenceFeatures.json. */
export const FEATURES = [
  'studio_sessions',
  'billing',
  'queue',
  'leaderboards',
  'branding',
  'operator_console',
  'multi_station',
  'analytics_export',
  'school_classes',
  'event_personalisation',
] as const;
export type Feature = (typeof FEATURES)[number];
export const FEATURES_OF: Readonly<Record<LicenceKind, readonly string[]>> = table.kinds;

/** Why a text is not taken. */
export type LicenceProblem =
  | 'not_licence'
  /** Signed with a key this version does not know: a newer app, or not ours. */
  | 'unknown_key'
  | 'bad_signature'
  | 'newer_form'
  | 'other_device'
  | 'withdrawn'
  | 'replaced'
  | 'older'
  | 'over'
  | 'off'
  | 'busy';

export class LicenceRefused extends Error {
  constructor(readonly code: LicenceProblem) {
    super(`licence: ${code}`);
    this.name = 'LicenceRefused';
  }
}

export interface Licence {
  readonly text: string;
  readonly number: string;
  readonly kind: LicenceKind;
  readonly holder: string;
  readonly devices: readonly string[];
  readonly stations: number;
  readonly features: readonly string[];
  readonly games: 'all' | readonly string[];
  readonly issuedAt: number;
  readonly notBefore: number;
  readonly until: number | null;
  readonly leaseUntil: number | null;
  readonly graceDays: number;
  readonly replaces: string;
}

export interface WithdrawnList {
  readonly text: string;
  readonly issuedAt: number;
  readonly numbers: ReadonlySet<string>;
}

const PREFIX = 'MPLIC1';
const WITHDRAWN_PREFIX = 'MPWDN1';
const MOST_CHARS = 16_000;
export const DAY = 86_400;
export const DEMO_DAYS = 14;

const fail = (code: LicenceProblem): never => {
  throw new LicenceRefused(code);
};

/** Messages and mails break long lines. */
export const cleanText = (text: string): string =>
  text.length > 2 * MOST_CHARS ? '' : text.replace(/\s/g, '');
export const isWithdrawnList = (text: string): boolean =>
  cleanText(text).startsWith(`${WITHDRAWN_PREFIX}.`);

type Bytes = Uint8Array<ArrayBuffer>;

function bytesOf(base64: string): Bytes | null {
  try {
    const s = atob(base64.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

/**
 * A signature as Java, PHP and Node write it (DER: two numbers with their lengths) in the form
 * browsers want: r and s, 32 bytes each.
 */
export function rawSignature(der: Uint8Array): Bytes | null {
  const out = new Uint8Array(64);
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  let at = 2;
  for (const end of [32, 64]) {
    const length = der[at + 1] ?? 0;
    if (der[at] !== 0x02 || length === 0 || at + 2 + length > der.length) return null;
    let number = der.subarray(at + 2, at + 2 + length);
    while (number.length > 1 && number[0] === 0) number = number.subarray(1);
    if (number.length > 32) return null;
    out.set(number, end - number.length);
    at += 2 + length;
  }
  return at === der.length ? out : null;
}

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

async function sha256(subtle: SubtleCrypto, data: Bytes): Promise<Bytes> {
  return new Uint8Array(await subtle.digest('SHA-256', data));
}

/** What the signature covers, read. keys: base64 (SPKI), comma between. */
async function signed(
  text: string,
  prefix: string,
  keys: string,
  subtle: SubtleCrypto,
): Promise<Record<string, unknown>> {
  const parts = text.split('.');
  const json = bytesOf(parts[2] ?? '');
  const der = bytesOf(parts[3] ?? '');
  if (text.length > MOST_CHARS || parts.length !== 4 || parts[0] !== prefix || !json || !der)
    return fail('not_licence');
  for (const k of keys.split(',')) {
    const spki = bytesOf(k.trim());
    if (!spki?.length || base64url(await sha256(subtle, spki)).slice(0, 8) !== parts[1]) continue;
    const raw = rawSignature(der);
    const algorithm = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' };
    const key = await subtle.importKey('spki', spki, algorithm, false, ['verify']);
    if (!raw || !(await subtle.verify(algorithm, key, raw, json))) return fail('bad_signature');
    try {
      return JSON.parse(new TextDecoder().decode(json)) as Record<string, unknown>;
    } catch {
      return fail('newer_form');
    }
  }
  return fail('unknown_key');
}

const whole = (v: unknown): number =>
  Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : fail('newer_form');
const word = (v: unknown, most: number): string =>
  typeof v === 'string' && v !== '' && v.length <= most ? v : fail('newer_form');
const words = (v: unknown): string[] =>
  Array.isArray(v) && v.every((w) => typeof w === 'string') ? (v as string[]) : fail('newer_form');
const end = (v: unknown): number | null => (v === null ? null : whole(v));

export async function readLicence(
  text: string,
  keys: string,
  device: string,
  withdrawn: ReadonlySet<string>,
  subtle: SubtleCrypto,
): Promise<Licence> {
  const clean = cleanText(text);
  const m = await signed(clean, PREFIX, keys, subtle);
  if (m['v'] !== 1) fail('newer_form');
  const kind = word(m['kind'], 20);
  if (!(kind in FEATURES_OF)) fail('newer_form');
  const l: Licence = {
    text: clean,
    number: word(m['licence'], 40),
    kind: kind as LicenceKind,
    holder: word(m['holder'], 120),
    devices: 'devices' in m ? words(m['devices']) : [word(m['device'], 30)],
    stations: whole(m['stations']),
    features: words(m['features']),
    games: m['games'] === 'all' ? 'all' : words(m['games']),
    issuedAt: whole(m['issuedAt']),
    notBefore: whole(m['notBefore']),
    until: end(m['until']),
    leaseUntil: end(m['leaseUntil']),
    graceDays: Math.min(whole(m['offlineGraceDays']), 366),
    replaces: typeof m['replaces'] === 'string' ? m['replaces'] : '',
  };
  if (!l.devices.includes(device)) fail('other_device');
  if (withdrawn.has(l.number)) fail('withdrawn');
  return l;
}

export async function readWithdrawn(
  text: string,
  keys: string,
  subtle: SubtleCrypto,
): Promise<WithdrawnList> {
  const clean = cleanText(text);
  const m = await signed(clean, WITHDRAWN_PREFIX, keys, subtle);
  if (m['v'] !== 1) fail('newer_form');
  return {
    text: clean,
    issuedAt: whole(m['issuedAt']),
    numbers: new Set(words(m['withdrawn'])),
  };
}

/** The end of the agreed time or of the lease, whichever is first; null: none. */
export const endOf = (l: Licence): number | null =>
  l.until === null ? l.leaseUntil : Math.min(l.until, l.leaseUntil ?? Infinity);
/** From here on it is really over. */
export function graceEndOf(l: Licence): number | null {
  const e = endOf(l);
  return e === null ? null : e + l.graceDays * DAY;
}

export interface LicenceVerdict {
  readonly state: LicenceState;
  readonly licence: Licence | null;
  /** When the state's good time ends or ended, seconds; null: never. */
  readonly until: number | null;
  /** One that begins later. */
  readonly next: Licence | null;
}

/** The same as LicenceCheck.decide in the app. now: the highest time this device has seen. */
export function decideLicence(
  held: readonly Licence[],
  demoFrom: number,
  now: number,
): LicenceVerdict {
  let best: Licence | null = null;
  let next: Licence | null = null;
  let bestRank = -1;
  for (const l of held) {
    if (now < l.notBefore) {
      if (!next || l.notBefore < next.notBefore) next = l;
      continue;
    }
    const ends = endOf(l) ?? Infinity;
    const rank = now < ends ? 2 : now < (graceEndOf(l) ?? Infinity) ? 1 : 0;
    if (
      rank > bestRank ||
      (rank === bestRank && ends > (best ? (endOf(best) ?? Infinity) : -Infinity))
    ) {
      best = l;
      bestRank = rank;
    }
  }
  if (best && bestRank === 2)
    return { state: best.kind === 'demo' ? 'demo' : 'ok', licence: best, until: endOf(best), next };
  if (best && bestRank === 1)
    return { state: 'grace', licence: best, until: graceEndOf(best), next };
  const demoEnd = demoFrom + DEMO_DAYS * DAY;
  if (now < demoEnd) return { state: 'demo', licence: null, until: demoEnd, next };
  return { state: 'ended', licence: best, until: best ? graceEndOf(best) : demoEnd, next };
}

const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** A device's code from its public key (SPKI); the same letters as DeviceCode.java. */
export async function deviceCode(spki: Bytes, subtle: SubtleCrypto): Promise<string> {
  const hash = await sha256(subtle, spki);
  const values: number[] = [];
  let bits = 0;
  let have = 0;
  for (let at = 0; values.length < 14;) {
    if (have < 5) {
      bits = ((bits & 31) << 8) | hash[at++]!;
      have += 8;
    }
    have -= 5;
    values.push((bits >> have) & 31);
  }
  const sum = values.reduce((n, v, i) => n + (i + 1) * v, 0) % 1021;
  return [...values, sum >> 5, sum & 31]
    .map((v) => LETTERS[v]!)
    .join('')
    .replace(/(.{4})(?=.)/g, '$1-');
}
