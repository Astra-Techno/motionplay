import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeLicence } from '../../scripts/licence/issue.mjs';
import { open, publicText, readDeviceCode, readPrivateKey } from '../../scripts/licence/lib.mjs';
import { makeList } from '../../scripts/licence/withdraw.mjs';
import { FEATURES } from '../../packages/game-kit/src/venue/licenceCheck';
import table from '../../packages/game-kit/src/venue/licenceFeatures.json';

const first = JSON.parse(
  readFileSync('android/app/src/test/resources/licence-vectors.jsonl', 'utf8').split('\n')[0]!,
) as { device: string; other: string };
const TV = first.device;
const NEW_TV = first.other;
const NOW = 1_800_000_000; // 15 January 2027 in India
const base = { kind: 'studio', holder: 'A', device: TV, until: '2028-01-01' };

describe('making a licence', () => {
  it('counts the numbers, and fills in what the kind has', () => {
    const l = makeLicence({ ...base, device: TV.toLowerCase().replaceAll('-', ' ') }, [], NOW);
    expect(l).toMatchObject({
      licence: 'MP-2027-0001',
      device: TV,
      stations: 1,
      games: 'all',
      features: table.kinds.studio,
      until: Date.parse('2027-12-31T18:30:00Z') / 1000, // midnight in India
      leaseUntil: null,
      offlineGraceDays: 7,
    });
    expect(makeLicence(base, [{ licence: l }], NOW).licence).toBe('MP-2027-0002');
  });

  it('renews with the same number, and moves with a new one', () => {
    const l = makeLicence({ ...base, games: 'cricket', 'lease-days': '30' }, [], NOW);
    const entries = [{ licence: l }];
    const later = NOW + 20 * 86_400;
    const renewed = makeLicence({ renew: l.licence, 'lease-days': '30' }, entries, later);
    expect(renewed).toEqual({ ...l, issuedAt: later, leaseUntil: later + 30 * 86_400 });
    const moved = makeLicence(
      { move: l.licence, device: NEW_TV, 'lease-days': '30' },
      entries,
      later,
    );
    expect(moved).toMatchObject({
      licence: 'MP-2027-0002',
      device: NEW_TV,
      replaces: l.licence,
      until: l.until,
      games: ['cricket'],
    });
    expect(() => makeLicence({ renew: l.licence, until: '2029-01-01' }, entries, later)).toThrow(
      /lease/,
    );
  });

  it('says what is wrong instead of making a bad one', () => {
    const wrong = (change: object, words: RegExp): void =>
      expect(() => makeLicence({ ...base, ...change }, [], NOW)).toThrow(words);
    wrong({ kind: 'cinema' }, /--kind/);
    wrong({ device: `${TV.slice(0, -1)}${TV.endsWith('A') ? 'B' : 'A'}` }, /wrong letter/);
    wrong({ device: `${TV},${NEW_TV}`, stations: '1' }, /do not fit/);
    wrong({ until: undefined }, /how long/);
    wrong({ until: '2026-01-01' }, /over already/);
    wrong({ until: '01.01.2028' }, /look like/);
    wrong({ features: 'billing,cinema' }, /no feature "cinema"/);
    wrong({ games: 'chess' }, /no game "chess"/);
    wrong({ renew: 'MP-2027-0001' }, /not in|no licence/);
    expect(() => readDeviceCode('O000-0000-0000-0000')).toThrow(/no 0, 1, I or O/);
  });

  it('keeps every number ever taken back in the list, and renews none of them', () => {
    const entries: object[] = [1, 2].map((n) => ({ licence: { licence: `MP-2027-000${n}` } }));
    entries.push({ withdrawn: ['MP-2027-0001'] });
    expect(makeList('MP-2027-0002', entries, NOW).withdrawn).toEqual([
      'MP-2027-0001',
      'MP-2027-0002',
    ]);
    expect(() => makeList('MP-2027-0009', entries, NOW)).toThrow(/no licence/);
    expect(() => makeLicence({ renew: 'MP-2027-0001', until: 'none' }, entries, NOW)).toThrow(
      /taken back/,
    );
  });

  it('knows the same features as the kit', () => {
    expect(table.names).toEqual([...FEATURES]);
  });
});

describe('the commands', () => {
  let dir: string;
  const run = (script: string, ...args: string[]) =>
    spawnSync('node', [path.resolve('scripts/licence', script), ...args], { encoding: 'utf8' });
  beforeAll(() => void (dir = mkdtempSync(path.join(tmpdir(), 'licence-'))));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('from the key to a checked licence', () => {
    const key = path.join(dir, 'key.pem');
    expect(run('make-keys.mjs', '--out', key).status).toBe(0);
    expect(statSync(key).mode & 0o777).toBe(0o600);
    expect(run('make-keys.mjs', '--out', key).stderr).toContain('never written over');
    const made = run(
      'issue.mjs',
      ...Object.entries(base).flatMap(([k, v]) => [`--${k}`, v]),
      ...['--key', key],
    );
    expect(made.stderr).not.toContain('Not done');
    const publicKey = publicText(readPrivateKey(key));
    expect(open(made.stdout, [publicKey])).toMatchObject({ signed: true });
    writeFileSync(path.join(dir, 'l.txt'), made.stdout);
    const seen = execFileSync('node', [
      'scripts/licence/read.mjs',
      ...['--file', path.join(dir, 'l.txt'), '--public', publicKey],
    ]).toString();
    expect(seen).toContain('Signed   yes');
    expect(readFileSync(path.join(dir, 'licences.jsonl'), 'utf8')).toContain(TV);
  });

  it('never puts a key or a customer into a repository', () => {
    const out = run('make-keys.mjs', '--out', 'docs/key.pem');
    expect(out.status).toBe(1);
    expect(out.stderr).toContain('must not be inside a Git repository');
    expect(run('issue.mjs', '--key', 'docs/key.pem').stderr).toContain('must not be inside');
    const key = path.join(dir, 'key.pem');
    expect(run('issue.mjs', '--key', key, '--register', 'docs/r.jsonl').stderr).toContain(
      'The register must not be inside',
    );
  });
});
