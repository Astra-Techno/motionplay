import { describe, expect, it } from 'vitest';
import { answerOf, asked, faq, pick, topicIds } from '../../website/src/content/faq';
import { langs } from '../../website/src/i18n';
import { addresses } from '../../website/src/router';

describe('the questions and answers', () => {
  it('have an address each that the router can scroll to', () => {
    const ids = [...faq.map((e) => e.id), ...topicIds];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(`#${id}`).toMatch(/^#[a-z-]{4,16}$/);
    for (const t of topicIds) expect(faq.some((e) => e.topic === t)).toBe(true);
  });
  it('say it in every language and lead to pages that exist', () => {
    for (const e of faq) {
      const to = e.words.en.link?.to;
      for (const l of langs) {
        const w = e.words[l];
        expect(w.link?.to).toBe(to);
        expect(!!w.more).toBe(!!e.words.en.more);
        if (l === 'ta') expect(answerOf(w)).toMatch(/[\u0b80-\u0bff]{3}/);
      }
      if (to) expect(addresses).toContain(to.replace(/[?#].*$/, ''));
    }
  });
  it('can be shown elsewhere, in the order asked for', () => {
    expect(pick('iphone', 'free').map((e) => e.id)).toEqual(['iphone', 'free']);
    expect(asked('ta', 'free')[0]!.q).toBe('இது இலவசமா?');
  });
  // While accounts are shut, no answer may speak of signing in as if it were possible.
  it('promise nothing that is not there', () => {
    for (const e of faq)
      expect(answerOf(e.words.en)).not.toMatch(
        /free forever|certified|tested on all|sign in with/i,
      );
  });
});
