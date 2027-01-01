import { describe, expect, it } from 'vitest';
import { DRAWINGS } from '../../packages/game-kit/src/account/avatars';
import { browserKind, browserName } from '../../packages/game-kit/src/account/device';
import { closeNews, checkNews, nextNews } from '../../packages/game-kit/src/account/news';
import {
  AVATARS,
  checkPlayer,
  freeAvatar,
  isChild,
  playerName,
  type Player,
} from '../../packages/game-kit/src/account/players';
import { DEVICE_KINDS } from '../../packages/game-kit/src/account/shapes';
import { pageOf, spoken } from '../../packages/game-kit/src/account/site';
import { freshSignIn, type Trouble } from '../../packages/game-kit/src/account/signIn';
import {
  allWords,
  avatarNames,
  errorWords,
  troubleWords,
  whyWords,
  word,
} from '../../packages/game-kit/src/account/words';
import devices from '../../website/contracts/devices.json';
import { memory } from './helpers/accountStore';

const TAMIL = /[\u0B80-\u0BFF]/;
const holes = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe('the words', () => {
  it('are there in English and Tamil, with the same gaps to fill', () => {
    for (const [key, [en, ta]] of Object.entries(allWords)) {
      expect(en.length, key).toBeGreaterThan(0);
      expect(TAMIL.test(ta), key).toBe(true);
      expect(TAMIL.test(en), key).toBe(false);
      expect(holes(ta), key).toEqual(holes(en));
    }
  });
  it('sell nothing', () => {
    const all = Object.values(allWords)
      .flat()
      .join(' ')
      .replace('No subscription. No credit card required.', '');
    expect(all).not.toMatch(/subscri|premium|upgrade|\bbuy\b|₹/i);
  });
  it('fill the gaps, and say what went wrong', () => {
    expect(word('codeSent', 'en', { to: 'a@b.co' })).toBe('We sent six digits to a@b.co.');
    expect(troubleWords('code_wrong', 'en', { left: 1 })).toBe(
      'This code is not right. One try is left.',
    );
    expect(troubleWords('code_wrong', 'en', { left: 3 })).toContain('3 tries');
    for (const lang of ['en', 'ta'] as const) {
      const last = troubleWords('code_wrong', lang, { left: 0 });
      expect(last).not.toMatch(/0/);
      expect(last).toContain(lang === 'en' ? 'ask for a new one' : 'புதியதைக் கேட்கவும்');
    }
    expect(troubleWords('rate_limited', 'ta', { seconds: 12 })).toContain('12');
    expect(troubleWords(freshSignIn().trouble, 'en')).toBe('');
    expect(errorWords('a_new_error', 'en')).toBe(troubleWords('unavailable' as Trouble, 'en'));
    expect(errorWords('toString', 'en')).toBe(troubleWords('unavailable' as Trouble, 'en'));
    expect(errorWords('too_many_players', 'en')).toContain('as many players');
    expect(whyWords('device', 'en')).toContain('another one');
    expect(whyWords('', 'en')).toBe('');
  });
  it('the account server and the phone camera are not mixed up', () => {
    expect(word('noServer', 'en')).toMatch(/phone that is the camera/);
    expect(errorWords('offline', 'en')).toMatch(/account server/);
  });
});

describe('players', () => {
  const raw = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Anu',
    avatar: 'fox',
    ageGroup: '8to12',
    lang: null,
    difficulty: null,
    access: { seated: true },
    createdAt: '2027-01-01T00:00:00Z',
  };
  it('are read strictly', () => {
    expect(checkPlayer(raw)).toMatchObject({
      name: 'Anu',
      avatar: 'fox',
      access: { seated: true, bigText: false },
    });
    expect(checkPlayer({ ...raw, avatar: '../x' })!.avatar).toBe('star');
    expect(checkPlayer({ ...raw, id: 'x' })).toBeNull();
    expect(checkPlayer(null)).toBeNull();
  });
  it('under 18 is a child', () => {
    const ages = ['under8', '8to12', '13to17', 'adult', null];
    expect(ages.map((ageGroup) => isChild({ ...raw, ageGroup } as unknown as Player))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(isChild(null)).toBe(false);
  });
  it('have names of one short line and a picture of their own', () => {
    expect(playerName('  Anu \n  Priya ')).toBe('Anu Priya');
    expect([...playerName('x'.repeat(50))]).toHaveLength(20);
    expect(playerName(' \u0000 ')).toBe('');
    expect(freeAvatar([])).toBe('fox');
    expect(freeAvatar([checkPlayer(raw)!])).toBe('tiger');
    for (const a of AVATARS) {
      expect(DRAWINGS[a].shapes.length).toBeGreaterThan(1);
      expect(avatarNames[a]).toHaveLength(2);
    }
  });
});

describe('devices, pages and news', () => {
  it('names a browser so that people know it again', () => {
    const win = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36';
    const phone = 'Mozilla/5.0 (Linux; Android 14; Pixel) Chrome/140.0 Mobile Safari/537.36';
    const kind = (userAgent: string, touchPoints = 0, tv = false) =>
      browserKind({ userAgent, touchPoints, tv });
    expect(browserName(win)).toEqual({ name: 'Chrome on Windows', os: 'Windows' });
    expect(browserName(phone).name).toBe('Chrome on Android');
    expect(browserName('')).toEqual({ name: 'Browser', os: '' });
    expect([kind(win), kind(phone), kind(phone, 0, true)]).toEqual([
      'desktop-browser',
      'mobile-browser',
      'tv-browser',
    ]);
    expect(kind('Mozilla/5.0 (Macintosh) Safari/605', 5)).toBe('mobile-browser');
    expect([...DEVICE_KINDS]).toEqual(Object.keys(devices.kinds));
  });
  it('finds the terms beside the account server', () => {
    expect(pageOf('https://api.movenwow.com/v1', 'terms')).toBe('https://movenwow.com/terms/');
    expect(pageOf('https://api.movenwow.com/v1', 'account')).toBe('https://movenwow.com/account/');
    expect(pageOf('https://movenwow.com/api/v1', 'privacy')).toBe('https://movenwow.com/privacy/');
    expect(spoken('https://movenwow.com/terms/')).toBe('movenwow.com/terms');
  });
  it('shows one announcement at a time, the important one first, each until it is closed', () => {
    const store = memory();
    const news = checkNews([
      { id: 'a', kind: 'game', title: 'New game', words: 'w', critical: false, endsAt: null },
      { id: 'b', kind: 'security', title: 'Update', words: 'w', critical: true, endsAt: null },
      { id: 'c', kind: 'game', title: 'Over', words: 'w', endsAt: '2020-01-01T00:00:00Z' },
      { kind: 'game', title: 'No number' },
      7,
    ]);
    expect(news).toHaveLength(3);
    const now = Date.parse('2027-01-10T00:00:00Z');
    expect(nextNews(news, store, now)!.id).toBe('b');
    closeNews('b', store);
    expect(nextNews(news, store, now)!.id).toBe('a');
    closeNews('a', store);
    expect(nextNews(news, store, now)).toBeNull();
  });
});
