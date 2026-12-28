/**
 * The revenue calculator: what remains of the takings after the running costs. Pure. Taxes,
 * financing and depreciation are not part of it. Costs stay the same at every level of demand.
 */
import type { Lang } from '../i18n';
import type { Currency, Money } from '../settings';
import type { Calculation } from './enquiry';

export const models = [
  'gaming-centre',
  'event-rental',
  'school-installation',
  'mall-attraction',
] as const;
export type Model = (typeof models)[number];

/** Per month, whether anybody comes or not. */
export const costKeys = [
  'staff',
  'venue',
  'rental',
  'software',
  'maintenance',
  'marketing',
  'other',
] as const;
export const inputKeys = [
  'investment',
  'stations',
  'price',
  'sessionsPerDay',
  'eventsPerMonth',
  'daysPerMonth',
  ...costKeys,
] as const;
export type InputKey = (typeof inputKeys)[number];
export type Inputs = Readonly<Record<InputKey, number>>;

/** Where the takings come from: paid rounds per station and day, or events per month. */
export const salesKeys: Readonly<Record<Model, readonly InputKey[]>> = {
  'gaming-centre': ['price', 'sessionsPerDay', 'daysPerMonth', 'stations'],
  'event-rental': ['price', 'eventsPerMonth'],
  'school-installation': ['price', 'sessionsPerDay', 'daysPerMonth', 'stations'],
  'mall-attraction': ['price', 'sessionsPerDay', 'daysPerMonth', 'stations'],
};
export const byEvent = (model: Model): boolean => model === 'event-rental';
/** What the page asks for; everything else counts as nothing. */
export const keysOf = (model: Model): readonly InputKey[] => [
  ...salesKeys[model],
  ...costKeys,
  'investment',
];

/** Share of the entered sessions or events. Low is further away than high, on purpose. */
export const demand = { low: 0.6, expected: 1, high: 1.3 } as const;
export type Level = keyof typeof demand;
export const levels = Object.keys(demand) as Level[];

/** The most that makes sense, and that keeps every result an ordinary number. */
export const limits: Inputs = {
  investment: 1e10,
  stations: 100,
  price: 1e7,
  sessionsPerDay: 1000,
  eventsPerMonth: 1000,
  daysPerMonth: 31,
  rental: 1e9,
  staff: 1e9,
  venue: 1e9,
  software: 1e9,
  maintenance: 1e9,
  marketing: 1e9,
  other: 1e9,
};
const whole: readonly InputKey[] = ['stations', 'daysPerMonth'];

/** What is counted for this number: never below zero, never above the limit, never "no number". */
export function clean(key: InputKey, value: unknown): number {
  if (typeof value !== 'number' || Number.isNaN(value) || value <= 0) return 0;
  const most = Math.min(value, limits[key]);
  return whole.includes(key) ? Math.floor(most) : most;
}

/** A number as people type it: "3,50,000", "₹ 350 000", "4,50" or "4.50". null: not a number. */
export function read(text: string): number | null {
  const bare = text.trim().replace(/[\s\u00a0\u202f'₹$£€]|^(?:INR|USD|GBP|EUR|AUD)/gi, '');
  if (!bare) return 0;
  // "350.000" and "1.250.000", as in German or Spanish: three digits after a point only group.
  if (/^[-−]?[1-9]\d{0,2}(\.\d{3})+$/.test(bare)) return read(bare.replaceAll('.', ''));
  if (!/^[-−]?[\d,]*\.?\d*$/.test(bare) || !/\d/.test(bare)) return null;
  // One comma with one or two digits after it stands for a decimal point, all others only group.
  const n = Number(
    (/^[-−]?\d+,\d{1,2}$/.test(bare) ? bare.replace(',', '.') : bare.replaceAll(',', '')).replace(
      '−',
      '-',
    ),
  );
  return Number.isFinite(n) ? n : null;
}

type Row = Omit<Inputs, 'stations' | 'eventsPerMonth' | 'sessionsPerDay' | 'daysPerMonth'>;
const row = (
  investment: number,
  price: number,
  [staff, venue, software, maintenance, marketing, other]: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
  ],
): Row => ({
  investment,
  price,
  rental: 0,
  staff,
  venue,
  software,
  maintenance,
  marketing,
  other,
});
const rounds = (sessionsPerDay: number, daysPerMonth: number, r: Row): Inputs => ({
  ...r,
  stations: 1,
  sessionsPerDay,
  daysPerMonth,
  eventsPerMonth: 0,
});
const events = (eventsPerMonth: number, r: Row): Inputs => ({
  ...r,
  stations: 0,
  sessionsPerDay: 0,
  daysPerMonth: 0,
  eventsPerMonth,
});
/**
 * Made-up starting values, one set for each currency because wages, rents and prices differ from
 * country to country and not by the exchange rate. They are no market data, no prices of ours and
 * no promise. Each set covers its costs as expected and does not with low demand: a first look
 * should show both. Costs: staff, place, software, maintenance, marketing, other.
 */
export const examples: Readonly<Record<Currency, Readonly<Record<Model, Inputs>>>> = {
  INR: {
    'gaming-centre': rounds(25, 26, row(350000, 100, [18000, 15000, 3000, 2000, 3000, 2000])),
    'event-rental': events(6, row(250000, 10000, [18000, 4000, 3000, 2000, 6000, 9000])),
    'school-installation': rounds(4, 18, row(200000, 600, [15000, 0, 3000, 1500, 3000, 6000])),
    'mall-attraction': rounds(60, 30, row(1500000, 120, [45000, 60000, 6000, 8000, 12000, 9000])),
  },
  USD: {
    'gaming-centre': rounds(30, 26, row(8000, 5, [1800, 900, 100, 80, 200, 120])),
    'event-rental': events(6, row(8000, 450, [900, 150, 100, 80, 300, 450])),
    'school-installation': rounds(4, 16, row(7000, 60, [2200, 0, 100, 60, 200, 500])),
    'mall-attraction': rounds(60, 30, row(30000, 7, [4800, 3500, 200, 250, 700, 450])),
  },
  GBP: {
    'gaming-centre': rounds(30, 26, row(6500, 4, [1500, 700, 80, 60, 150, 90])),
    'event-rental': events(6, row(6500, 380, [750, 130, 80, 60, 250, 380])),
    'school-installation': rounds(4, 16, row(5500, 50, [1900, 0, 80, 50, 160, 420])),
    'mall-attraction': rounds(55, 30, row(24000, 6, [3900, 3000, 160, 200, 550, 350])),
  },
  EUR: {
    'gaming-centre': rounds(32, 26, row(7500, 4, [1600, 750, 90, 70, 160, 100])),
    'event-rental': events(6, row(7500, 400, [800, 140, 90, 70, 270, 380])),
    'school-installation': rounds(4, 16, row(6000, 55, [2100, 0, 90, 60, 180, 430])),
    'mall-attraction': rounds(60, 30, row(28000, 6, [4300, 3100, 180, 220, 600, 400])),
  },
  AUD: {
    'gaming-centre': rounds(28, 26, row(12000, 8, [2900, 1300, 150, 120, 300, 180])),
    'event-rental': events(6, row(12000, 650, [1400, 220, 150, 120, 450, 600])),
    'school-installation': rounds(4, 16, row(10000, 90, [3500, 0, 150, 90, 300, 700])),
    'mall-attraction': rounds(60, 30, row(45000, 10, [7500, 5200, 300, 380, 1000, 620])),
  },
};
/** The examples with what the settings put in their place. */
export function example(currency: Currency, model: Model, over: Money = {}): Inputs {
  const base = examples[currency][model];
  const mine = over[currency]?.[model];
  if (!mine) return base;
  const out = { ...base };
  for (const key of keysOf(model))
    if (typeof mine[key] === 'number' && Number.isFinite(mine[key]))
      out[key] = clean(key, mine[key]);
  return out;
}

export const costsOf = (inputs: Partial<Inputs>): number =>
  costKeys.reduce((sum, key) => sum + clean(key, inputs[key]), 0);
/** One total for all running costs, shared out as the example has them, so that the full calculator
 * can go on from it. What rounding leaves is in the largest part. */
export function spread(total: number, like: Inputs): Pick<Inputs, (typeof costKeys)[number]> {
  const whole = costsOf(like);
  const out = Object.fromEntries(
    costKeys.map((key) => [key, whole ? Math.floor((total * like[key]) / whole) : 0]),
  ) as Record<(typeof costKeys)[number], number>;
  const largest = costKeys.reduce((a, b) => (like[b] > like[a] ? b : a));
  out[whole ? largest : 'other'] += total - costsOf(out);
  return out;
}

export interface Result {
  /** Sessions per station and day, or events per month, at this level. */
  readonly sales: number;
  readonly monthlyRevenue: number;
  readonly monthlyCosts: number;
  /** Below zero: a shortfall. */
  readonly monthlySurplus: number;
  readonly annualRevenue: number;
  readonly annualCosts: number;
  readonly annualSurplus: number;
  /** Sales, counted like `sales`, that cover the costs. null: these figures never do. */
  readonly breakEven: number | null;
  /** Months until the surplus has paid for the equipment. null: never. */
  readonly paybackMonths: number | null;
}
export function calculate(
  model: Model,
  inputs: Partial<Inputs>,
  level: Level = 'expected',
): Result {
  const v = (key: InputKey) => clean(key, inputs[key]);
  const sales = v(byEvent(model) ? 'eventsPerMonth' : 'sessionsPerDay') * demand[level];
  /** What one more session a day, or one more event a month, brings in a month. */
  const each = v('price') * (byEvent(model) ? 1 : v('stations') * v('daysPerMonth'));
  const monthlyRevenue = sales * each;
  const monthlyCosts = costsOf(inputs);
  const monthlySurplus = monthlyRevenue - monthlyCosts;
  return {
    sales,
    monthlyRevenue,
    monthlyCosts,
    monthlySurplus,
    annualRevenue: monthlyRevenue * 12,
    annualCosts: monthlyCosts * 12,
    annualSurplus: monthlySurplus * 12,
    breakEven: monthlyCosts === 0 ? 0 : each === 0 ? null : monthlyCosts / each,
    // Less than half a unit of money is no surplus but the rest of a division.
    paybackMonths: monthlySurplus < 0.5 ? null : v('investment') / monthlySurplus,
  };
}

const tenth = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);
/** The block for the enquiry, as CONTRACTS.md (1) has it. */
export function forEnquiry(
  model: Model,
  currency: Currency,
  scenario: Level,
  inputs: Partial<Inputs>,
): Calculation {
  const r = calculate(model, inputs, scenario);
  const shown = keysOf(model);
  return {
    model,
    currency,
    scenario,
    inputs: Object.fromEntries(
      inputKeys.map((key) => [key, shown.includes(key) ? clean(key, inputs[key]) : 0]),
    ),
    results: {
      monthlyRevenue: Math.round(r.monthlyRevenue),
      annualRevenue: Math.round(r.annualRevenue),
      monthlySurplus: Math.round(r.monthlySurplus),
      annualSurplus: Math.round(r.annualSurplus),
      breakEvenSessionsPerDay:
        byEvent(model) || r.paybackMonths === null ? null : tenth(r.breakEven),
      paybackMonths: tenth(r.paybackMonths),
    },
  };
}

export interface Sheet {
  readonly model: Model;
  readonly currency: Currency;
  readonly level: Level;
  readonly inputs: Partial<Inputs>;
}
/** The figures for the part of a link after the #: they never reach a server. */
export function pack(s: Sheet): string {
  const q = new URLSearchParams({ model: s.model, currency: s.currency, demand: s.level });
  for (const key of keysOf(s.model)) q.set(key, String(clean(key, s.inputs[key])));
  return q.toString();
}
/** null: this is no link of the calculator. A figure that is missing or wrong is left out. */
export function unpack(text: string): Sheet | null {
  if (text.length > 1200) return null;
  const q = new URLSearchParams(text);
  const model = models.find((m) => m === q.get('model'));
  const currency = (Object.keys(examples) as Currency[]).find((c) => c === q.get('currency'));
  if (!model || !currency) return null;
  const inputs: Partial<Record<InputKey, number>> = {};
  for (const key of keysOf(model)) {
    const said = q.get(key);
    if (said !== null && /^\d{1,11}(\.\d{1,20})?$/.test(said))
      inputs[key] = clean(key, Number(said));
  }
  return {
    model,
    currency,
    level: levels.find((l) => l === q.get('demand')) ?? 'expected',
    inputs,
  };
}

/** Lakh and crore for rupees, thousands for the others, whichever language the page has. */
const place = (currency: Currency, lang: Lang) =>
  currency === 'INR' ? `${lang}-IN` : lang === 'ta' ? 'ta-SG' : 'en-US';
/** Whole units of the currency; a small price keeps its cents. */
export function money(n: number, currency: Currency, lang: Lang, cents = false): string {
  const digits = cents && !Number.isInteger(n) ? 2 : 0;
  return new Intl.NumberFormat(place(currency, lang), {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    // No "-0" for a shortfall that rounds to nothing.
  }).format(digits ? n : Math.round(n) || 0);
}
export function number(n: number, currency: Currency, lang: Lang, digits = 1): string {
  return new Intl.NumberFormat(place(currency, lang), { maximumFractionDigits: digits }).format(n);
}
/** Rounds and events come whole: 16.5 a day are not enough with 16. */
export const wholeUp = (n: number): number => Math.ceil(n - 1e-9);
