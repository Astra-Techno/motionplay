/**
 * The steps of a sign-in, apart from their screen: an address, a code of six digits, and everything
 * that can go wrong on the way. Also used to prove an address before an account is deleted. Pure: the
 * server and the clock come in.
 */
import { fieldsOf, textOf, type Fields } from './keys';
import { answered, errorOf, type Answer } from './transport';

export const DIGITS = 6;

/** What the screen says; the words are in words.ts. */
export type Trouble =
  | ''
  | 'bad_address'
  | 'code_wrong'
  | 'code_expired'
  | 'code_used'
  | 'too_many_tries'
  | 'rate_limited'
  | 'offline'
  | 'timeout'
  | 'mail_failed'
  | 'mail_off'
  | 'maintenance'
  | 'suspended'
  | 'registration_closed'
  | 'google_refused'
  | 'google_cancelled'
  | 'google_missing'
  | 'prove_email'
  | 'other_device'
  | 'unavailable';

export interface SignInState {
  step: 'address' | 'code' | 'done';
  address: string;
  code: string;
  /** A request is on its way. */
  waiting: boolean;
  trouble: Trouble;
  /** Tries left after a wrong code; null: not told. */
  left: number | null;
  /** When another code may be asked for, and when this one runs out: ms of the clock. */
  resendAt: number;
  endsAt: number;
  /** A minute to wait after too many requests: until then, ms of the clock. */
  restUntil: number;
  /** Where the code went, as the server writes it. */
  sentTo: string;
}

const KNOWN: readonly Trouble[] = [
  'code_wrong',
  'code_expired',
  'code_used',
  'too_many_tries',
  'rate_limited',
  'offline',
  'timeout',
  'mail_failed',
  'mail_off',
  'maintenance',
  'suspended',
  'registration_closed',
  'google_refused',
  'prove_email',
];
export function troubleOf(a: Answer): Trouble {
  const error = errorOf(a);
  if (error === '') return '';
  if (error === 'off') return 'maintenance';
  if (error === 'invalid')
    return answered(a) && 'email' in fieldsOf(a.body['fields']) ? 'bad_address' : 'unavailable';
  if (error === 'install_missing' || error === 'not_found') return 'other_device';
  return KNOWN.find((t) => t === error) ?? 'unavailable';
}

/** One address, with something on both sides of the @. The server looks more closely. */
export const looksLikeAddress = (text: string): boolean =>
  /^[^\s@,;<>]+@[^\s@,;<>.]+(\.[^\s@,;<>.]+)+$/.test(text.trim()) && text.trim().length <= 160;
/** Digits only, whatever was pasted: "Your code is 123 456". Tamil digits count as well. */
export const digitsOf = (text: string): string =>
  text
    .replace(/[௦-௯]/g, (d) => String(d.charCodeAt(0) - 0x0be6))
    .replace(/\D/g, '')
    .slice(0, DIGITS);

export const freshSignIn = (): SignInState => ({
  step: 'address',
  address: '',
  code: '',
  waiting: false,
  trouble: '',
  left: null,
  resendAt: 0,
  endsAt: 0,
  restUntil: 0,
  sentTo: '',
});

export interface SignInOptions {
  readonly now: () => number;
  /** Asks for a code; `link` joins a Google account to the address once it is proved. */
  readonly request: (address: string, link: string) => Promise<Answer>;
  readonly verify: (challenge: string, code: string) => Promise<Answer>;
  /** The server has said yes. */
  readonly done: (body: Fields) => void | Promise<void>;
}

export function createSignIn(s: SignInState, o: SignInOptions) {
  let challenge = '';
  let link = '';
  /** An answer that comes after somebody went back does not count. */
  let round = 0;

  function fail(a: Answer): void {
    s.trouble = troubleOf(a);
    const after = answered(a) ? Number(a.body['retryAfter']) || 0 : 0;
    s.left = null;
    if (s.trouble === 'rate_limited') s.restUntil = o.now() + Math.max(5, after) * 1000;
    if (s.trouble === 'code_wrong' && answered(a)) {
      const left = a.body['left'];
      s.left = typeof left === 'number' ? left : null;
    }
  }
  async function send(): Promise<void> {
    if (s.waiting || o.now() < s.restUntil) return;
    const mine = ++round;
    s.waiting = true;
    s.trouble = '';
    const a = await o.request(s.address.trim(), link);
    if (mine !== round) return;
    s.waiting = false;
    if (!answered(a) || !a.ok) return fail(a);
    challenge = textOf(a.body['challenge'], 80);
    s.sentTo = textOf(a.body['email'], 160) || s.address.trim();
    s.endsAt = o.now() + (Number(a.body['expiresIn']) || 600) * 1000;
    s.resendAt = o.now() + (Number(a.body['resendIn']) || 60) * 1000;
    s.code = '';
    s.left = null;
    s.step = 'code';
  }
  async function check(): Promise<void> {
    if (s.waiting || s.code.length !== DIGITS || !challenge) return;
    const mine = ++round;
    s.waiting = true;
    s.trouble = '';
    const a = await o.verify(challenge, s.code);
    if (mine !== round) return;
    if (!answered(a) || !a.ok) {
      s.waiting = false;
      fail(a);
      // Without a connection the same six digits can be sent again.
      if (!['offline', 'timeout', 'rate_limited', 'unavailable'].includes(s.trouble)) s.code = '';
      return;
    }
    await o.done(a.body);
    s.waiting = false;
    s.step = 'done';
  }
  return {
    async submitAddress(): Promise<void> {
      if (!looksLikeAddress(s.address)) {
        s.trouble = 'bad_address';
        return;
      }
      // Back to the code that was sent a moment ago: another one could not be asked for yet.
      if (challenge && s.sentTo === s.address.trim() && o.now() < Math.min(s.endsAt, s.resendAt)) {
        s.trouble = '';
        s.step = 'code';
        return;
      }
      await send();
    },
    resend: (): Promise<void> => (o.now() >= s.resendAt ? send() : Promise.resolve()),
    /** Goes on by itself with the last digit. */
    setCode(text: string): void {
      if (s.waiting) return;
      s.code = digitsOf(text);
      if (s.code && s.trouble === 'code_wrong') s.trouble = '';
      if (s.code.length === DIGITS) void check();
    },
    check,
    otherAddress(): void {
      round++;
      s.waiting = false;
      s.step = 'address';
      s.code = '';
      s.trouble = '';
      link = '';
    },
    /** Google knows this address, but here it was never proved: a code does that, once. */
    async prove(address: string, proof: string): Promise<void> {
      s.address = address;
      link = proof;
      s.step = 'address';
      await send();
      if (s.trouble === '') s.trouble = 'prove_email';
    },
    fail(trouble: Trouble): void {
      s.waiting = false;
      s.trouble = trouble;
    },
  };
}
export type SignIn = ReturnType<typeof createSignIn>;

/** What the server's Google page came back with: the part of the address behind the #. */
export function readGoogleReturn(
  hash: string,
): { readonly result: string; readonly email: string; readonly link: string } | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const result = q.get('signin');
  if (result === null) return null;
  return { result, email: textOf(q.get('email'), 160), link: textOf(q.get('link'), 400) };
}
