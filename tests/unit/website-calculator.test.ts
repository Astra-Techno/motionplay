import { describe, expect, it } from 'vitest';
import rules from '../../website/contracts/enquiry.json';
import {
  calculate,
  clean,
  example,
  examples,
  forEnquiry,
  inputKeys,
  keysOf,
  levels,
  limits,
  models,
  money,
  number,
  pack,
  read,
  unpack,
  wholeUp,
  type Inputs,
  costsOf,
  spread,
} from '../../website/src/lib/calculator';
import { currencies } from '../../website/src/settings';

const numbers = (r: object) => Object.values(r).filter((v) => typeof v === 'number') as number[];

describe('what remains after the costs', () => {
  it('counts the example of the plan: 50 a round, 40 rounds, 26 days, 15000 of costs', () => {
    const r = calculate('gaming-centre', {
      stations: 1,
      price: 50,
      sessionsPerDay: 40,
      daysPerMonth: 26,
      staff: 9000,
      venue: 6000,
      investment: 185000,
    });
    expect(r.monthlyRevenue).toBe(52000);
    expect(r.monthlyCosts).toBe(15000);
    expect(r.monthlySurplus).toBe(37000);
    expect(r.annualRevenue).toBe(624000);
    expect(r.annualSurplus).toBe(444000);
    // 15000 / (50 x 26) = 11.538...
    expect(r.breakEven).toBeCloseTo(11.538, 3);
    expect(wholeUp(r.breakEven!)).toBe(12);
    expect(r.paybackMonths).toBe(5);
  });
  it('multiplies rounds by stations, and gives the break-even per station', () => {
    const r = calculate('mall-attraction', {
      stations: 2,
      price: 100,
      sessionsPerDay: 30,
      daysPerMonth: 30,
      venue: 90000,
    });
    expect(r.monthlyRevenue).toBe(180000);
    expect(r.breakEven).toBe(15);
  });
  it('counts class sessions like rounds', () => {
    const r = calculate('school-installation', {
      stations: 1,
      price: 600,
      sessionsPerDay: 4,
      daysPerMonth: 18,
      staff: 15000,
      other: 6000,
      investment: 222000,
    });
    expect(r.monthlyRevenue).toBe(43200);
    expect(r.monthlySurplus).toBe(22200);
    expect(r.paybackMonths).toBe(10);
  });
  it('counts events by the month and ignores stations and days', () => {
    const r = calculate('event-rental', {
      price: 10000,
      eventsPerMonth: 6,
      stations: 9,
      daysPerMonth: 9,
      sessionsPerDay: 9,
      staff: 18000,
      other: 24000,
      investment: 90000,
    });
    expect(r.monthlyRevenue).toBe(60000);
    expect(r.monthlySurplus).toBe(18000);
    expect(r.breakEven).toBeCloseTo(4.2, 10);
    expect(r.paybackMonths).toBe(5);
  });
  it('adds up every kind of cost once', () => {
    const r = calculate('gaming-centre', {
      rental: 1,
      staff: 20,
      venue: 300,
      software: 4000,
      maintenance: 50000,
      marketing: 600000,
      other: 7000000,
    });
    expect(r.monthlyCosts).toBe(7654321);
    expect(r.annualCosts).toBe(7654321 * 12);
  });
  it('takes 60 % of the rounds for low and 130 % for high demand, with the same costs', () => {
    const inputs = { stations: 1, price: 100, sessionsPerDay: 25, daysPerMonth: 26, staff: 43000 };
    const low = calculate('gaming-centre', inputs, 'low');
    const high = calculate('gaming-centre', inputs, 'high');
    expect([low.sales, low.monthlyRevenue, low.monthlySurplus]).toEqual([15, 39000, -4000]);
    expect([high.sales, high.monthlyRevenue, high.monthlySurplus]).toEqual([32.5, 84500, 41500]);
    expect(low.breakEven).toBe(high.breakEven);
  });
});

describe('figures that lead nowhere', () => {
  const busy = { stations: 1, price: 100, sessionsPerDay: 10, daysPerMonth: 20, investment: 5000 };
  it('has no payback with a shortfall or with nothing left, but says how much is needed', () => {
    const minus = calculate('gaming-centre', { ...busy, venue: 30000 });
    expect(minus.monthlySurplus).toBe(-10000);
    expect(minus.annualSurplus).toBe(-120000);
    expect(minus.paybackMonths).toBeNull();
    expect(minus.breakEven).toBe(15);
    const zero = calculate('gaming-centre', { ...busy, venue: 20000 });
    expect(zero.monthlySurplus).toBe(0);
    expect(zero.paybackMonths).toBeNull();
    expect(zero.breakEven).toBe(10);
  });
  it.each(['price', 'daysPerMonth', 'stations', 'sessionsPerDay'] as const)(
    'takes nothing in with no %s',
    (key) => {
      const r = calculate('gaming-centre', { ...busy, [key]: 0, staff: 500 });
      expect(r.monthlyRevenue).toBe(0);
      expect(r.monthlySurplus).toBe(-500);
      expect(r.paybackMonths).toBeNull();
      // Without rounds today, some rounds would still cover the costs; without a price never.
      expect(r.breakEven).toBe(key === 'sessionsPerDay' ? 0.25 : null);
    },
  );
  it('needs nobody to cover no costs, and no time to pay back nothing', () => {
    const r = calculate('gaming-centre', { ...busy, investment: 0 });
    expect(r.breakEven).toBe(0);
    expect(r.paybackMonths).toBe(0);
  });
  it('is never "no number" or endless, whatever is put in', () => {
    const strange = [NaN, Infinity, -Infinity, -5, 1e300, '12', null, undefined, {}];
    for (const model of models)
      for (const x of strange)
        for (const level of levels) {
          const all = Object.fromEntries(inputKeys.map((k) => [k, x])) as unknown as Inputs;
          const r = calculate(model, all, level);
          expect(numbers(r).every(Number.isFinite)).toBe(true);
          expect(numbers(forEnquiry(model, 'INR', level, all).results).every(Number.isFinite)).toBe(
            true,
          );
        }
  });
  it('keeps numbers inside what is possible', () => {
    expect(clean('daysPerMonth', 45)).toBe(31);
    expect(clean('daysPerMonth', 0)).toBe(0);
    expect(clean('daysPerMonth', 26.9)).toBe(26);
    expect(clean('stations', 1.5)).toBe(1);
    expect(clean('price', 4.5)).toBe(4.5);
    expect(clean('price', -4)).toBe(0);
    expect(clean('investment', Infinity)).toBe(limits.investment);
  });
});

describe('numbers as people type them', () => {
  it.each([
    ['350000', 350000],
    ['3,50,000', 350000],
    ['₹ 3,50,000', 350000],
    ['1 200', 1200],
    ['INR 500', 500],
    ['4.50', 4.5],
    ['4,50', 4.5],
    ['4,500', 4500],
    ['.5', 0.5],
    ['', 0],
    ['  ', 0],
    ['-20', -20],
    ['ten', null],
    ['1e9', null],
    ['1.2.3', null],
    ['-', null],
    [',', null],
  ])('reads %j', (text, value) => expect(read(text)).toBe(value));
});

describe('the examples', () => {
  it('cover their costs as expected and not with low demand, in every currency', () => {
    for (const c of currencies)
      for (const m of models) {
        const at = (l: 'low' | 'expected') => calculate(m, examples[c][m], l).monthlySurplus;
        expect(at('expected'), `${c} ${m}`).toBeGreaterThan(0);
        expect(at('low'), `${c} ${m}`).toBeLessThan(0);
      }
  });
  it('give way to the settings, key by key', () => {
    const over = { INR: { 'gaming-centre': { price: 80, daysPerMonth: 99, staff: NaN, nope: 4 } } };
    const e = example('INR', 'gaming-centre', over);
    expect(e.price).toBe(80);
    expect(e.daysPerMonth).toBe(31);
    expect(e.staff).toBe(18000);
    expect(e).not.toHaveProperty('nope');
    expect(example('USD', 'gaming-centre', over)).toEqual(examples.USD['gaming-centre']);
    expect(example('INR', 'mall-attraction', over)).toEqual(examples.INR['mall-attraction']);
    const wrong = { INR: { 'gaming-centre': { price: '80' } } } as never;
    expect(example('INR', 'gaming-centre', wrong).price).toBe(100);
  });
});

describe('what goes with an enquiry', () => {
  it('is the block of CONTRACTS.md', () => {
    expect(forEnquiry('gaming-centre', 'INR', 'expected', examples.INR['gaming-centre'])).toEqual({
      model: 'gaming-centre',
      currency: 'INR',
      scenario: 'expected',
      inputs: {
        investment: 350000,
        stations: 1,
        price: 100,
        sessionsPerDay: 25,
        eventsPerMonth: 0,
        daysPerMonth: 26,
        rental: 0,
        staff: 18000,
        venue: 15000,
        software: 3000,
        maintenance: 2000,
        marketing: 3000,
        other: 2000,
      },
      results: {
        monthlyRevenue: 65000,
        annualRevenue: 780000,
        monthlySurplus: 22000,
        annualSurplus: 264000,
        breakEvenSessionsPerDay: 16.5,
        paybackMonths: 15.9,
      },
    });
  });
  it('has no break-even and no payback with a shortfall', () => {
    const c = forEnquiry('gaming-centre', 'INR', 'low', examples.INR['gaming-centre']);
    expect(c.results.monthlySurplus).toBe(-4000);
    expect(c.results.breakEvenSessionsPerDay).toBeNull();
    expect(c.results.paybackMonths).toBeNull();
  });
  it('uses the models and currencies that the server knows', () => {
    expect([...models]).toEqual(rules.calculatorModels);
    expect([...currencies]).toEqual(rules.currencies);
  });
});

describe('a link to a calculation', () => {
  it('comes back as it was', () => {
    for (const model of models) {
      const inputs = examples.EUR[model];
      const back = unpack(pack({ model, currency: 'EUR', level: 'low', inputs }))!;
      expect([back.model, back.currency, back.level]).toEqual([model, 'EUR', 'low']);
      for (const key of keysOf(model)) expect(back.inputs[key]).toBe(inputs[key]);
    }
  });
  it('takes nothing strange from outside', () => {
    expect(unpack('')).toBeNull();
    expect(unpack('enquiry')).toBeNull();
    expect(unpack('model=bank&currency=INR')).toBeNull();
    expect(unpack('model=gaming-centre&currency=BTC')).toBeNull();
    expect(unpack('model=gaming-centre&currency=INR&x=' + 'y'.repeat(2000))).toBeNull();
    const s = unpack(
      'model=gaming-centre&currency=INR&demand=wild&price=-5&staff=1e99&venue=NaN&daysPerMonth=99&stations=2',
    )!;
    expect(s.level).toBe('expected');
    expect(s.inputs).toEqual({ daysPerMonth: 31, stations: 2 });
  });
});

describe('money in words', () => {
  it('groups rupees by lakh and the others by thousands, in both languages', () => {
    expect(money(350000, 'INR', 'en')).toBe('₹3,50,000');
    expect(money(350000, 'INR', 'ta')).toContain('3,50,000');
    expect(money(350000, 'USD', 'en')).toBe('$350,000');
    expect(money(350000, 'AUD', 'en')).toBe('A$350,000');
    expect(money(350000, 'EUR', 'ta')).toContain('350,000');
  });
  it('writes whole units, a shortfall with its sign and never "-0"', () => {
    expect(money(1999.6, 'GBP', 'en')).toBe('£2,000');
    expect(money(-4000, 'INR', 'en')).toBe('-₹4,000');
    expect(money(-0.2, 'INR', 'en')).toBe('₹0');
    expect(money(4.5, 'USD', 'en', true)).toBe('$4.50');
    expect(number(16.538, 'INR', 'en')).toBe('16.5');
  });
});

describe('one total for all running costs', () => {
  it('is shared out like the example and adds up to the last rupee', () => {
    const like = examples.INR['gaming-centre'];
    for (const total of [0, 1, 999, 15000, 43000, 1234567]) {
      const parts = spread(total, like);
      expect(Object.values(parts).every((n) => n >= 0)).toBe(true);
      expect(costsOf(parts)).toBe(total);
    }
    expect(spread(43000, like)).toMatchObject({ staff: 18000, venue: 15000, rental: 0 });
  });
  it('goes to the other costs when the example has none', () => {
    const none = {
      ...examples.INR['gaming-centre'],
      staff: 0,
      venue: 0,
      software: 0,
      maintenance: 0,
      marketing: 0,
      other: 0,
    };
    expect(spread(500, none)).toMatchObject({ other: 500, staff: 0 });
  });
});
