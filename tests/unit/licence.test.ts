import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  decideLicence,
  deviceCode,
  FEATURES,
  FEATURES_OF,
  LicenceRefused,
  rawSignature,
  readLicence,
  readWithdrawn,
} from '../../packages/game-kit/src/venue/licenceCheck';
import {
  allows,
  commercialFactOf,
  createLicence,
  type KeptLicences,
  type LicenceView,
} from '../../packages/game-kit/src/venue/licence';
import { describeLicence } from '../../packages/game-kit/src/venue/licenceWords';
import { createNativeLink, parseNativeMessage } from '../../packages/game-kit/src/input/nativeApp';
import type { LocalStore } from '../../packages/game-kit/src/store/local';
import { PREFIX, WITHDRAWN_PREFIX, publicText, seal } from '../../scripts/licence/lib.mjs';
import { generateKeyPairSync } from 'node:crypto';

const subtle = webcrypto.subtle as unknown as SubtleCrypto;
type Case = Record<string, string | number>;
// The same file the app's Java is tested with.
const cases: Case[] = readFileSync('android/app/src/test/resources/licence-vectors.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l) as Case);
const of = (what: string): Case[] => cases.filter((c) => c['do'] === what);
const text = (c: Case, name: string): string => String(c[name] ?? '');
const keys = text(cases[0]!, 'keys');
const device = text(cases[0]!, 'device');
const bytes = (base64: string) => new Uint8Array(Buffer.from(base64, 'base64'));

describe('the shared licence cases', () => {
  it('reads what it should, and refuses the rest for the same reason as the app', async () => {
    expect(of('read').length).toBeGreaterThan(15);
    for (const c of of('read')) {
      const gone = new Set(text(c, 'withdrawn').split(','));
      const got = await readLicence(text(c, 'text'), keys, device, gone, subtle).then(
        (l) => {
          expect(l.number).toBe(c['number']);
          if (c['holder']) expect(l.holder).toBe(c['holder']);
          return 'ok';
        },
        (e: unknown) => (e as LicenceRefused).code,
      );
      expect(got, text(c, 'name')).toBe(c['expect']);
    }
  });

  it('reads the lists of withdrawn ones', async () => {
    for (const c of of('list')) {
      const got = await readWithdrawn(text(c, 'text'), keys, subtle).catch(() => null);
      expect(got ? 'ok' : 'bad').toBe(c['expect']);
      if (got) expect([...got.numbers].join()).toBe(c['withdrawn']);
    }
  });

  it('decides the same at every moment', async () => {
    expect(of('decide').length).toBeGreaterThan(15);
    for (const c of of('decide')) {
      const texts = text(c, 'texts').split(' ').filter(Boolean);
      const held = await Promise.all(
        texts.map((t) => readLicence(t, keys, device, new Set(), subtle)),
      );
      const got = decideLicence(held, Number(c['demoFrom']), Number(c['now']));
      expect(
        [got.state, got.until ?? 0, got.licence?.number ?? '', got.next?.number ?? ''],
        text(c, 'name'),
      ).toEqual([c['state'], c['until'], c['number'], c['next']]);
    }
  });

  it('makes the same device codes', async () => {
    for (const c of of('code'))
      expect(await deviceCode(bytes(text(c, 'spki')), subtle)).toBe(c['code']);
  });
});

describe('the signature for browsers', () => {
  it('has 32 bytes for each number, however short Java wrote it', () => {
    const der = Uint8Array.from([0x30, 7, 2, 1, 5, 2, 2, 0, 0x80]);
    const raw = rawSignature(der)!;
    expect([raw[31], raw[63], raw.reduce((a, b) => a + b)]).toEqual([5, 0x80, 0x85]);
    expect(rawSignature(der.subarray(0, 8))).toBeNull();
    expect(rawSignature(new Uint8Array(0))).toBeNull();
    const long = Uint8Array.from([0x30, 38, 2, 33, ...new Array<number>(33).fill(1), 2, 1, 1]);
    expect(rawSignature(long)).toBeNull();
  });
});

// ------------------------------------------------------------------ a device without the app

const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const DAY = 86_400;
const T = 1_800_000_000;
let now = T;
let saved: KeptLicences;
beforeEach(() => {
  now = T;
  saved = { licences: [], withdrawn: '', demoFrom: 0, highest: 0, newest: 0 };
});
const store = (): LocalStore<KeptLicences> => {
  const state = { ...saved };
  const save = (): boolean => {
    saved = { ...state };
    return true;
  };
  return {
    key: 'test',
    state,
    save,
    set: (change) => {
      Object.assign(state, change);
      return save();
    },
    reload: () => undefined,
  };
};
async function open(withKeys = publicText(pair.publicKey)) {
  const l = createLicence({
    link: () => null,
    keys: withKeys,
    deviceCode: () => Promise.resolve(device),
    subtle: () => subtle,
    now: () => now * 1000,
    kept: store,
  });
  await l.start();
  return l;
}
const licenceText = (change: object = {}): string =>
  seal(
    PREFIX,
    {
      v: 1,
      licence: 'MP-1',
      kind: 'school',
      holder: 'A school',
      device,
      stations: 1,
      features: FEATURES_OF.school,
      games: ['brain-jump'],
      issuedAt: now,
      notBefore: now,
      until: now + 30 * DAY,
      leaseUntil: null,
      offlineGraceDays: 7,
      ...change,
    },
    pair.privateKey,
  );

describe('a browser that checks by itself', () => {
  it('asks for nothing without keys', async () => {
    const l = await open('');
    expect(l.known).toBe(false);
    expect(l.view.state).toBe('off');
    expect(allows(l.view, 'billing')).toBe(true);
    expect(await l.use(licenceText())).toBe('off');
    expect(saved.demoFrom).toBe(0);
  });

  it('runs the demo for 14 days, then stops only what is new and paid', async () => {
    let l = await open();
    expect([l.known, l.view.state, l.view.code]).toEqual([true, 'demo', device]);
    expect(FEATURES.every((f) => allows(l.view, f))).toBe(true);
    now += 14 * DAY;
    l.tick();
    expect(l.view.state).toBe('ended');
    expect(allows(l.view, 'studio_sessions')).toBe(false);
    expect(allows(l.view, 'analytics_export')).toBe(true);
    now = T; // a clock turned back
    l = await open();
    expect([l.view.state, l.view.clockBack]).toEqual(['ended', true]);
  });

  it('takes a licence, keeps it, renews it and goes through grace to its end', async () => {
    now += 20 * DAY;
    let l = await open();
    const first = licenceText();
    expect(await l.use(`${first}\n`)).toBeNull();
    l = await open();
    expect(l.view).toMatchObject({ state: 'ok', kind: 'school', games: ['brain-jump'] });
    expect(allows(l.view, 'school_classes')).toBe(true);
    expect(allows(l.view, 'billing')).toBe(false);
    now += 31 * DAY;
    l.tick();
    expect([l.view.state, allows(l.view, 'school_classes')]).toEqual(['grace', true]);
    now += 7 * DAY;
    l.tick();
    expect([l.view.state, allows(l.view, 'school_classes')]).toEqual(['ended', false]);
    expect(await l.use(first)).toBe('over');
    expect(await l.use(licenceText())).toBeNull();
    expect(await l.use(first)).toBe('older');
    expect(l.view.state).toBe('ok');
  });

  it('drops withdrawn and replaced ones', async () => {
    now += 20 * DAY;
    saved = { ...saved, demoFrom: T, highest: T };
    const l = await open();
    const first = licenceText();
    expect(await l.use(first)).toBeNull();
    expect(await l.use(licenceText({ licence: 'MP-2', replaces: 'MP-1' }))).toBeNull();
    expect(await l.use(first)).toBe('replaced');
    const list = { v: 1, issuedAt: now, withdrawn: ['MP-2'] };
    expect(await l.use(seal(WITHDRAWN_PREFIX, list, pair.privateKey))).toBeNull();
    expect(l.view.state).toBe('ended');
    expect(await l.use(licenceText({ licence: 'MP-2' }))).toBe('withdrawn');
  });
});

describe('in the app', () => {
  it('believes only the app, and brings a text to it', async () => {
    const sent: Record<string, unknown>[] = [];
    let give: (data: string) => void = () => undefined;
    const link = createNativeLink(
      {
        postMessage: (m) => void sent.push(JSON.parse(m) as Record<string, unknown>),
        addEventListener: (_t, listener) => (give = (data) => listener({ data })),
      },
      () => 0,
    );
    const l = createLicence({
      link: () => link,
      keys: publicText(pair.publicKey),
      deviceCode: () => Promise.reject(new Error('not asked')),
      subtle: () => subtle,
      now: () => 0,
      kept: () => {
        throw new Error('not asked');
      },
    });
    await l.start();
    expect(l.known).toBe(false);
    expect(sent.at(-1)).toEqual({ t: 'licence', do: 'look' });
    expect(await l.use('x')).toBe('off'); // an older app
    give(`{"t":"licence","state":"ended","code":"${device}","until":5000}`);
    expect([l.known, l.view.state, l.view.checkedBy]).toEqual([true, 'ended', 'app']);
    const answer = l.use(' MPLIC1.a\n.b.c ');
    const asked = sent.at(-1)!;
    expect(asked).toMatchObject({ t: 'licence', do: 'use', text: 'MPLIC1.a.b.c' });
    give(
      `{"t":"licence","state":"ok","code":"${device}","number":"MP-1","kind":"event","holder":"H",` +
        `"stations":2,"features":["queue"],"games":["cricket"],"id":${String(asked['id'])}}`,
    );
    expect(await answer).toBeNull();
    expect(l.view).toMatchObject({ state: 'ok', until: null, holder: 'H', stations: 2 });
  });

  it('drops messages that make no sense', () => {
    expect(parseNativeMessage({ t: 'licence', state: 'great', code: 'x' })).toBeNull();
    expect(parseNativeMessage({ t: 'licence', state: 'ok' })).toBeNull();
  });
});

describe('for the access decision of accounts', () => {
  const view = (change: Partial<LicenceView>): LicenceView => ({
    state: 'ok',
    code: device,
    number: 'MP-1',
    kind: 'studio',
    holder: '',
    stations: 1,
    until: 86_400_000,
    features: [],
    games: 'all',
    next: null,
    clockBack: false,
    checkedBy: 'app',
    ...change,
  });
  it('says licensed, until when, or since when it is over', () => {
    const until = '1970-01-02T00:00:00.000Z';
    expect(commercialFactOf(view({}))).toEqual({ licensed: true, until, games: 'all' });
    expect(commercialFactOf(view({ state: 'ended' }))).toMatchObject({ licensed: false, until });
    // Not asked is not given.
    expect(commercialFactOf(view({ state: 'off' }))).toMatchObject({
      licensed: false,
      until: null,
    });
  });
  it('tells the staff how many days are left', () => {
    expect(describeLicence(view({ state: 'grace' }), 1000).line).toBe('Renew it: 1 day left');
    expect(describeLicence(view({ until: null }), 0).text).toBe('It has no end.');
  });
});

describe('the table of features', () => {
  it('names only what there is', () => {
    for (const list of Object.values(FEATURES_OF))
      expect(list.filter((f) => !FEATURES.includes(f as never))).toEqual([]);
  });
});
