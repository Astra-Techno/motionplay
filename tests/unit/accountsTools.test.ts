// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findFaults } from '../accounts/helpers/layout';
import { codeIn, totp } from '../accounts/helpers/codes';

/** The tools that the browser tests of the accounts (tests/accounts) judge with. */

it('shows the same codes as a phone (the examples of RFC 6238)', () => {
  const key = 'GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ';
  for (const [at, code] of [
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
    [2000000000, '279037'],
  ] as const)
    expect(totp(key, at * 1000)).toBe(code);
});

it('finds the code in a mail, and no other number', () => {
  expect(codeIn('Your sign-in code\n\nType it.\n\n012345\n\nIt works for 5 minutes.')).toBe(
    '012345',
  );
  expect(codeIn('Android TV\n1 Jan 2027, 20:15 (GMT+05:30)')).toBeNull();
});

describe('the look at a page', () => {
  /** jsdom lays nothing out: each element says its own place, as x y width height, and how wide its words are. */
  const rect = (el: Element): DOMRect => {
    const own = el.closest('[data-at]') as HTMLElement | null;
    const [x, y, w, h] = (own?.dataset['at'] ?? '0 0 640 360').split(' ').map(Number);
    return new DOMRect(x, y, w, h);
  };
  beforeEach(() => {
    vi.stubGlobal(
      'DOMRect',
      class {
        constructor(
          readonly left: number,
          readonly top: number,
          readonly width: number,
          readonly height: number,
        ) {}
        get right() {
          return this.left + this.width;
        }
        get bottom() {
          return this.top + this.height;
        }
      },
    );
    vi.stubGlobal('innerHeight', 360);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return rect(this);
    });
    Range.prototype.getClientRects = function () {
      return [rect(this.startContainer.parentElement!)] as unknown as DOMRectList;
    };
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
      return this === document.documentElement ? 640 : rect(this).width;
    });
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
      return this === document.documentElement
        ? 640
        : Number((this as HTMLElement).dataset['words'] ?? rect(this).width);
    });
  });
  afterEach(() => vi.restoreAllMocks());
  const look = (html: string, fixed = true) => {
    document.body.innerHTML = html;
    return findFaults({ fixed });
  };

  it('has nothing to say about a page that is fine', () => {
    expect(
      look(`<h1 data-at="10 10 300 40">Hello</h1><button data-at="10 60 100 40">Go</button>
        <p aria-hidden="true" data-at="700 10 100 20">not seen</p>
        <p data-at="10 110 300 20">one <b data-at="40 110 30 20">two</b></p>`),
    ).toEqual([]);
  });
  it('sees what is cut off, outside, and on top of each other', () => {
    expect(look('<button data-at="10 10 100 40" data-words="140">A long word</button>')).toEqual([
      expect.stringContaining('wider than its box by 40'),
    ]);
    expect(look('<button data-at="600 10 100 40">Go</button>')).toEqual([
      expect.stringContaining('outside the screen'),
    ]);
    const low = '<button data-at="10 340 100 40">Go</button>';
    expect(look(low)).toEqual([expect.stringContaining('above or below')]);
    expect(look(low, false)).toEqual([]);
    expect(look('<p data-at="10 10 90 20">one</p><p data-at="50 18 90 20">two</p>')).toEqual([
      expect.stringContaining('text on text'),
    ]);
    // Lines that stand close share a little of their boxes.
    expect(look('<p data-at="10 10 90 20">one</p><p data-at="10 25 90 20">two</p>')).toEqual([]);
  });
});
