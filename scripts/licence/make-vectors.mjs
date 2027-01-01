#!/usr/bin/env node
// Makes the test file that the app (LicenceTest.java), the page (licence.test.ts) and these tools
// are all checked against: one flat JSON object a line. The private keys are thrown away.
//
//   node scripts/licence/make-vectors.mjs > android/app/src/test/resources/licence-vectors.jsonl
import { generateKeyPairSync } from 'node:crypto';
import {
  DAY,
  FEATURES,
  PREFIX,
  WITHDRAWN_PREFIX,
  deviceCode,
  isMain,
  publicText,
  seal,
} from './lib.mjs';

const pair = () => generateKeyPairSync('ec', { namedCurve: 'P-256' });

export function vectors() {
  const [ours, next, stranger] = [pair(), pair(), pair()];
  const [tv, other] = [pair(), pair()].map((p) =>
    deviceCode(Buffer.from(publicText(p.publicKey), 'base64')),
  );
  const keys = [ours, next].map((p) => publicText(p.publicKey)).join(',');
  const T = 1_800_000_000;
  const base = {
    v: 1,
    licence: 'MP-2027-0001',
    kind: 'studio',
    holder: 'சிவகாசி Play "Studio"',
    device: tv,
    stations: 1,
    features: FEATURES.kinds.studio,
    games: 'all',
    issuedAt: T,
    notBefore: T,
    until: T + 100 * DAY,
    leaseUntil: null,
    offlineGraceDays: 7,
  };
  const make = (change = {}, by = ours) => seal(PREFIX, { ...base, ...change }, by.privateKey);
  const plain = make();
  const lease = make({ licence: 'MP-2027-0002', until: null, leaseUntil: T + 30 * DAY });
  const later = make({ licence: 'MP-2027-0003', notBefore: T + 100 * DAY, until: T + 200 * DAY });
  const demo = make({
    licence: 'MP-2027-0004',
    kind: 'demo',
    until: T + 5 * DAY,
    offlineGraceDays: 0,
  });
  const forever = make({ licence: 'MP-2027-0005', until: null });
  const out = [];
  out.push({ do: 'keys', keys, device: tv, other });
  for (const p of [ours, next, stranger]) {
    const spki = publicText(p.publicKey);
    out.push({ do: 'code', spki, code: deviceCode(Buffer.from(spki, 'base64')) });
  }

  const read = (name, text, expect, more = {}) =>
    out.push({ do: 'read', name, text, expect, ...more });
  const [head, id, json, sig] = plain.split('.');
  const changed = Buffer.from(
    Buffer.from(json, 'base64url').toString().replace('"stations":1', '"stations":9'),
  ).toString('base64url');
  read('as it was made', plain, 'ok', { number: base.licence, holder: base.holder });
  read('broken into lines by a mail', `  ${plain.replace(/(.{60})/g, '$1\n ')}\n`, 'ok', {
    number: base.licence,
  });
  read('signed with the next key', make({ licence: 'MP-2027-0009' }, next), 'ok', {
    number: 'MP-2027-0009',
  });
  read('several devices', make({ device: undefined, devices: [other, tv], stations: 2 }), 'ok', {
    number: base.licence,
  });
  read('a field of a later app', make({ colour: 'blue' }), 'ok', { number: base.licence });
  read('another device', make({ device: other }), 'other_device');
  read('taken back', plain, 'withdrawn', { withdrawn: 'MP-2026-0007,MP-2027-0001' });
  read('a changed word', [head, id, changed, sig].join('.'), 'bad_signature');
  read('a strange key', make({}, stranger), 'unknown_key');
  read(
    'a strange key with our id',
    [head, id, ...make({}, stranger).split('.').slice(2)].join('.'),
    'bad_signature',
  );
  read('no signature', [head, id, json, ''].join('.'), 'bad_signature');
  read('a later form', make({ v: 2 }), 'newer_form');
  read('a kind nobody knows', make({ kind: 'cinema' }), 'newer_form');
  read('no end given', make({ until: undefined }), 'newer_form');
  read(
    'a list where the licence should be',
    seal(WITHDRAWN_PREFIX, { v: 1, issuedAt: T, withdrawn: [] }, ours.privateKey),
    'not_licence',
  );
  for (const text of ['', 'hello', 'MPLIC1.a.b', `${plain}.x`, `MPLIC1.${id}.*.${sig}`])
    read('no licence', text, 'not_licence');
  const list = seal(
    WITHDRAWN_PREFIX,
    { v: 1, issuedAt: T, withdrawn: ['MP-2027-0001', 'x'] },
    ours.privateKey,
  );
  out.push({ do: 'list', text: list, expect: 'ok', withdrawn: 'MP-2027-0001,x', issuedAt: T });
  out.push({
    do: 'list',
    text: list.replace(/.$/, (c) => (c === 'A' ? 'Q' : 'A')).replace(/\.M/, '.N'),
    expect: 'bad',
  });

  // until: seconds, 0 for no end; number: the licence it is about; next: the one that comes later
  const decide = (name, texts, demoFrom, now, state, until, number = '', next = '') =>
    out.push({
      do: 'decide',
      name,
      texts: texts.join(' '),
      demoFrom,
      now,
      state,
      until,
      number,
      next,
    });
  const old = T - 400 * DAY;
  decide('the first day', [], T, T, 'demo', T + 14 * DAY);
  decide('the last moment of the demo', [], T, T + 14 * DAY - 1, 'demo', T + 14 * DAY);
  decide('the demo is over', [], T, T + 14 * DAY, 'ended', T + 14 * DAY);
  decide('a licence', [plain], old, T, 'ok', T + 100 * DAY, 'MP-2027-0001');
  decide('its last second', [plain], old, T + 100 * DAY - 1, 'ok', T + 100 * DAY, 'MP-2027-0001');
  decide('grace', [plain], old, T + 100 * DAY, 'grace', T + 107 * DAY, 'MP-2027-0001');
  decide('over', [plain], old, T + 107 * DAY, 'ended', T + 107 * DAY, 'MP-2027-0001');
  decide(
    'a lease that was not renewed',
    [lease],
    old,
    T + 31 * DAY,
    'grace',
    T + 37 * DAY,
    'MP-2027-0002',
  );
  decide('no end', [forever], old, T + 9000 * DAY, 'ok', 0, 'MP-2027-0005');
  decide('a demo licence', [demo], old, T + DAY, 'demo', T + 5 * DAY, 'MP-2027-0004');
  decide(
    'a demo licence has no grace',
    [demo],
    old,
    T + 5 * DAY,
    'ended',
    T + 5 * DAY,
    'MP-2027-0004',
  );
  decide('not yet', [later], old, T, 'ended', old + 14 * DAY, '', 'MP-2027-0003');
  decide(
    'now and the next one',
    [later, plain],
    old,
    T,
    'ok',
    T + 100 * DAY,
    'MP-2027-0001',
    'MP-2027-0003',
  );
  decide(
    'the next one takes over without grace',
    [plain, later],
    old,
    T + 100 * DAY,
    'ok',
    T + 200 * DAY,
    'MP-2027-0003',
  );
  decide('the longer one counts', [plain, forever], old, T, 'ok', 0, 'MP-2027-0005');
  decide('a licence before the demo', [plain], T, T, 'ok', T + 100 * DAY, 'MP-2027-0001');
  return out;
}

if (isMain(import.meta.url)) for (const v of vectors()) console.log(JSON.stringify(v));
