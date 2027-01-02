import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cameFrom, campaign, meaning, pageAddress } from '../../website/src/analytics/address';
import { begin, counting, isApart, track } from '../../website/src/analytics/base';
import { read, written } from '../../website/src/analytics/choice';
import { cleaned, events, isWord } from '../../website/src/analytics/events';
import { privacy } from '../../website/src/content/legal/privacy';
import { langs } from '../../website/src/i18n';
import { addresses } from '../../website/src/router';
import { safe, settings } from '../../website/src/settings';

const own = 'https://movenwow.com';
const day = (text: string) => new Date(`${text}T10:00:00Z`).getTime();

describe('the events', () => {
  it('have names that Google takes, and no place for anything about a person', () => {
    for (const [name, { params }] of Object.entries(events)) {
      expect(name).toMatch(/^[a-z][a-z_]{2,39}$/);
      for (const key of Object.keys(params))
        expect([
          'place',
          'game',
          'demo',
          'kind',
          'solution',
          'to',
          'guide',
          'file_name',
          'file_extension',
        ]).toContain(key);
    }
  });
  it('let only short words of our own through', () => {
    for (const ok of [
      'malls',
      'event-partner',
      'movenwow.apk',
      'ta',
      'paint-your-world',
      'start-business',
    ])
      expect(isWord(ok)).toBe(true);
    for (const no of [
      'anitha@example.com',
      'Anitha R',
      '9876543210',
      '+91 98765 43210',
      'a'.repeat(41),
      '',
      'https://x.example/?q=1',
      'மதுரை',
      5,
      null,
    ])
      expect(isWord(no)).toBe(false);
  });
  it('lose what is not in the table', () => {
    expect(
      cleaned('generate_lead', { kind: 'demo', solution: 'malls', email: 'a@example.com' }),
    ).toEqual({ kind: 'demo', solution: 'malls' });
    expect(cleaned('generate_lead', { kind: 'demo', solution: 'Call me: 98765 43210' })).toEqual({
      kind: 'demo',
    });
    expect(cleaned('toString', {})).toBeNull();
    expect(cleaned('sign_up', {})).toBeNull();
  });
  it('are all explained to the owner', () => {
    const doc = readFileSync(
      new URL('../../docs/website-discovery/CONVERSION_TRACKING.md', import.meta.url),
      'utf8',
    );
    for (const [name, { params }] of Object.entries(events)) {
      const row = doc.split('\n').find((l) => l.startsWith(`| \`${name}\``));
      expect(row, name).toBeTruthy();
      for (const key of Object.keys(params)) expect(row, name).toContain(`\`${key}\``);
    }
  });
});

describe('addresses', () => {
  it('go out plain', () => {
    expect(pageAddress(own, '/contact/?kind=demo#enquiry')).toBe(`${own}/contact/`);
    expect(pageAddress(own, '/ta/demos/dance/')).toBe(`${own}/ta/demos/dance/`);
    const known = (p: string) => addresses.includes(p);
    expect(cameFrom('https://www.example.com/search?q=anitha', own, known)).toBe(
      'https://www.example.com/',
    );
    expect(cameFrom(`${own}/contact/?kind=demo`, own, known)).toBe(`${own}/contact/`);
    expect(cameFrom(`${own}/account/`, own, known)).toBe('');
    expect(cameFrom(`${own}/anitha@example.com/`, own, known)).toBe('');
    expect(cameFrom('android-app://com.example/', own, known)).toBe('');
    expect(cameFrom('', own, known)).toBe('');
  });
  it('keep only the owner’s short campaign words', () => {
    expect(
      campaign('?utm_source=WhatsApp&utm_medium=social&utm_campaign=Diwali%202026&gclid=abc'),
    ).toEqual({
      campaign_source: 'whatsapp',
      campaign_medium: 'social',
      campaign_name: 'diwali-2026',
    });
    expect(campaign('?utm_source=anitha@example.com&utm_campaign=9876543210')).toEqual({});
  });
  it('say what a link is for', () => {
    const at = (link: string, page = '/') => meaning(link, own + page, '/movenwow.apk');
    expect(at(`${own}/movenwow.apk`)).toBe('file');
    expect(at(`${own}/ta/download/`)).toBe('page');
    expect(at(`${own}/download/#install`, '/download/')).toBeNull();
    expect(at('https://wa.me/910000000000?text=hello')).toBe('chat');
    expect(at('https://wa.me.example.com/')).toBeNull();
    expect(at(`${own}/technology/`)).toBeNull();
    expect(at('mailto:a@example.com')).toBeNull();
  });
});

describe('the pages without any of it', () => {
  it('are the account, the app on a TV, the class and the party, in every language', () => {
    for (const path of [
      '/account/',
      '/account/delete/',
      '/app/',
      '/app/tv-test/',
      '/demos/class/',
      '/demos/party-page/',
    ]) {
      expect(isApart(path)).toBe(true);
      expect(isApart(`/ta${path}`)).toBe(true);
    }
    expect(addresses.filter((a) => isApart(a))).toHaveLength(6);
  });
});

describe('the visitor’s answer', () => {
  it('holds for twelve months', () => {
    const said = written('yes', day('2027-01-02'));
    expect(read(said, day('2027-01-02'))).toBe('yes');
    expect(read(said, day('2028-01-01'))).toBe('yes');
    expect(read(said, day('2028-01-02'))).toBeNull();
    expect(read(written('no', day('2027-01-02')), day('2027-06-01'))).toBe('no');
  });
  it('is asked for again when it cannot be read', () => {
    const now = day('2027-01-02');
    for (const text of [
      null,
      '',
      'yes',
      '{}',
      '{"choice":"maybe","on":"2027-01-01"}',
      '{"choice":"yes"}',
      '{"choice":"yes","on":"2031-01-01"}',
      '[]',
    ])
      expect(read(text, now)).toBeNull();
  });
});

describe('the IDs', () => {
  const given = (ga4: string, gtm = '') => safe({ ...settings, analytics: { ga4, gtm } }).analytics;
  it('are none until the owner enters one, and then only of the right form', () => {
    expect(settings.analytics).toEqual({ ga4: '', gtm: '' });
    expect(given('G-TEST000000', 'GTM-TEST000')).toEqual({
      ga4: 'G-TEST000000',
      gtm: 'GTM-TEST000',
    });
    for (const no of [
      'UA-00000-1',
      'G-test000000',
      'G-TEST000000"',
      'G-TEST',
      'https://example.com',
    ])
      expect(given(no, no)).toEqual({ ga4: '', gtm: '' });
  });
  it('without one nothing happens', () => {
    expect(counting.value).toBe(false);
    expect(() => begin(null as never)).not.toThrow();
    expect(() => track('demo_start', { demo: 'dance' })).not.toThrow();
  });
});

describe('the privacy page', () => {
  it('says the truth with and without statistics, in every language', () => {
    for (const l of langs) {
      const { short, parts } = privacy[l];
      for (const counted of [true, false]) {
        const text = [
          ...short,
          ...parts.filter((p) => !p.counted || counted).flatMap((p) => p.text),
        ]
          .filter((b) => typeof b === 'string' || !('counted' in b) || b.counted === counted)
          .map((b) => JSON.stringify(b))
          .join('\n');
        expect(text.includes('Google Analytics')).toBe(counted);
        expect(/no visitor analytics|வருகைப் பகுப்பாய்வு/.test(text)).toBe(!counted);
      }
    }
  });
});
