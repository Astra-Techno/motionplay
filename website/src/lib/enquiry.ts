/** An enquiry: checked here so that the visitor sees it at once, and again by the server. */
import rules from '../../contracts/enquiry.json';
import type { Lang } from '../i18n';

export const kinds = ['demo', 'partnership', 'quote', 'contact'] as const;
export type Kind = (typeof kinds)[number];
export { rules };
/** `quick`: the short form. Its enquiry can be completed with the full one, under the same key. */
export type Form = 'full' | 'quick';
export const consentVersion = '2026-12';

export interface Answers {
  kind: Kind;
  name: string;
  company: string;
  category: string;
  email: string;
  phone: string;
  country: string;
  region: string;
  city: string;
  existing: string;
  space: string;
  budget: string;
  solution: string;
  /** One of the three installations: station, arena or mega. */
  setup: string;
  timeline: string;
  message: string;
  contactBy: '' | 'email' | 'phone' | 'whatsapp';
  consent: boolean;
  /** People never see this one. */
  website: string;
}
export const empty = (): Answers => ({
  kind: 'demo',
  name: '',
  company: '',
  category: '',
  email: '',
  phone: '',
  country: 'IN',
  region: '',
  city: '',
  existing: '',
  space: '',
  budget: '',
  solution: '',
  setup: '',
  timeline: '',
  message: '',
  contactBy: '',
  consent: false,
  website: '',
});

export type Fault = 'required' | 'invalid' | 'too_long';
export type Faults = Partial<Record<keyof Answers, Fault>>;

const mail = /^[^\s@,;<>()"]+@[^\s@,;<>()".]+(\.[^\s@,;<>()".]+)+$/;
export const digits = (phone: string): string => phone.replace(/\D/g, '');

const phoneFits = (phone: string): boolean =>
  /^[+\d\s()-]+$/.test(phone) && digits(phone).length >= 7 && digits(phone).length <= 15;

export function check(a: Answers, form: Form = 'full'): Faults {
  const out: Faults = {};
  const needed = form === 'quick' ? [] : (['country', 'contactBy'] as const);
  for (const key of ['name', 'category', ...needed] as const)
    if (!a[key].trim()) out[key] = 'required';
  if (form === 'quick' && !a.city.trim() && !a.country) out.city = 'required';
  if (!a.consent) out.consent = 'required';
  const [email, phone] = [a.email.trim(), a.phone.trim()];
  if (email && !mail.test(email)) out.email = 'invalid';
  if (phone && !phoneFits(phone)) out.phone = 'invalid';
  if (!email && !phone) out.email = 'required';
  // Whoever wants a call has to say where.
  if (a.contactBy === 'email' && !email) out.email = 'required';
  if ((a.contactBy === 'phone' || a.contactBy === 'whatsapp') && !phone) out.phone = 'required';
  for (const [key, most] of Object.entries(rules.longest))
    if (key in a && String(a[key as keyof Answers]).trim().length > most)
      out[key as keyof Answers] = 'too_long';
  return out;
}

/** One field for both: whatever looks like a number is a phone number. */
export function reachOf(text: string): { email: string; phone: string } {
  const t = text.trim();
  return /^[+\d\s().-]+$/.test(t)
    ? { email: '', phone: t.replace(/\./g, ' ') }
    : { email: t, phone: '' };
}

/** What people write that no list of countries has. */
const alsoCalled: Readonly<Record<string, string>> = {
  uae: 'AE',
  dubai: 'AE',
  uk: 'GB',
  england: 'GB',
  usa: 'US',
  america: 'US',
  bharat: 'IN',
};
/**
 * "City or country" in one field: "Madurai", "Germany" or "Berlin, Germany". A city alone does not
 * say which country, and nothing is guessed; only a number that begins with +91 does.
 */
export function placeOf(
  text: string,
  names: readonly { id: string; name: string }[],
  phone = '',
): { city: string; country: string } {
  const plain = (t: string) => t.trim().replace(/\.$/, '').toLowerCase();
  const country = (t: string) =>
    alsoCalled[plain(t).replace(/\./g, '')] ?? names.find((n) => plain(n.name) === plain(t))?.id;
  const said = text.trim().replace(/[\s,]+$/, '');
  const known = country(said);
  if (known) return { city: plain(said) === 'dubai' ? said : '', country: known };
  const cut = said.lastIndexOf(',');
  const last = cut > 0 ? country(said.slice(cut + 1)) : undefined;
  if (last) return { city: said.slice(0, cut).trim(), country: last };
  return { city: said, country: said && /^\s*\+\s*91/.test(phone) ? 'IN' : '' };
}

/** A quick enquiry holds what its form shows and what the page adds, nothing typed elsewhere. */
export const quickOf = (a: Answers, page: Partial<Answers>): Answers => ({
  ...empty(),
  kind: 'contact',
  ...page,
  name: a.name,
  category: a.category,
  email: a.email,
  phone: a.phone,
  city: a.city,
  country: a.country,
  consent: a.consent,
  website: a.website,
});

/** A message that a demonstration wrote (a plan, a room), on its way to the form. */
export const handed = { message: '' };

/** What the calculator hands over (CONTRACTS.md, 1). */
export interface Calculation {
  readonly model: string;
  readonly currency: string;
  readonly scenario: string;
  readonly inputs: Readonly<Record<string, number>>;
  readonly results: Readonly<Record<string, number | null>>;
}

export interface About {
  readonly form: Form;
  readonly key: string;
  readonly lang: Lang;
  readonly page: string;
  readonly source: string;
  readonly seconds: number;
  readonly calculator?: Calculation | undefined;
}
export function body(a: Answers, about: About): Record<string, unknown> {
  const out: Record<string, unknown> = { ...about, consentVersion };
  for (const [key, value] of Object.entries(a))
    out[key] = typeof value === 'string' ? value.trim() : value;
  if (!about.calculator) delete out.calculator;
  out.seconds = Math.round(about.seconds);
  return out;
}

export type Answer =
  | { readonly kind: 'kept'; readonly reference: string }
  | { readonly kind: 'faults'; readonly faults: Faults }
  | { readonly kind: 'limited' }
  /** No answer came: it may have been kept or not. The same key sent again is the same enquiry. */
  | { readonly kind: 'unsure' }
  | { readonly kind: 'failed' };

export async function send(what: Record<string, unknown>): Promise<Answer> {
  let got: Response;
  try {
    got = await fetch('/api/enquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(what),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { kind: 'unsure' };
  }
  try {
    const said = (await got.json()) as { ok?: boolean; reference?: string; fields?: Faults };
    if (got.ok && said.ok && said.reference) return { kind: 'kept', reference: said.reference };
    if (got.status === 422 && said.fields) return { kind: 'faults', faults: said.fields };
    if (got.status === 429) return { kind: 'limited' };
  } catch {
    /* Cut off on the way, or no JSON. */
    if (got.ok) return { kind: 'unsure' };
  }
  return { kind: 'failed' };
}

/** Where the visitor came from, for the first page of a visit: a campaign or another site. */
export function sourceOf(search: string, referrer: string, host: string): string {
  const q = new URLSearchParams(search);
  const campaign = ['utm_source', 'utm_medium', 'utm_campaign'].map((k) => q.get(k) ?? '');
  if (campaign[0]) return campaign.filter(Boolean).join('/').slice(0, rules.longest.source);
  try {
    const from = new URL(referrer).host;
    return from === host ? '' : from.slice(0, rules.longest.source);
  } catch {
    return '';
  }
}

/** ISO 3166-1; the names come from the browser in the language of the page. */
export const countries =
  'AE AF AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW'.split(
    ' ',
  );
