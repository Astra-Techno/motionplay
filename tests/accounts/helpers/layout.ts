import type { Page } from '@playwright/test';

/** What can be seen to be wrong with a page without an eye for it. */
export interface LayoutRules {
  /** The whole page has to fit the screen (the app); otherwise only its width does (websites scroll). */
  readonly fixed: boolean;
}

/**
 * In words, one line each; empty: nothing found. It looks at text that is cut off or runs out of its box, text that
 * lies on other text, and anything that reaches outside the screen.
 */
export const layoutFaults = (page: Page, rules: LayoutRules): Promise<string[]> =>
  page.evaluate(findFaults, rules);

/** Runs inside the page, so it stands alone. */
export function findFaults({ fixed }: LayoutRules): string[] {
  const faults = new Set<string>();
  const root = document.documentElement;
  // Real pages have bars that stay while the page moves below them: those may lie over other things.
  const layerOf = (el: Element): Element | null => {
    for (let at: Element | null = el; at; at = at.parentElement)
      if (['fixed', 'sticky'].includes(getComputedStyle(at).position)) return at;
    return null;
  };
  /** Left out: what nobody sees, and words that are only there for screen readers. */
  const seen = (el: Element): boolean => {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    for (let at: Element | null = el, from: Element | null = null; at; at = at.parentElement) {
      // Chrome lays out what a closed <details> holds, below its heading and over whatever follows, but draws nothing.
      if (at instanceof HTMLDetailsElement && !at.open && from && from.tagName !== 'SUMMARY')
        return false;
      from = at;
      const s = getComputedStyle(at);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0)
        return false;
      if (at.getAttribute('aria-hidden') === 'true' || at.hasAttribute('inert')) return false;
      if (s.clipPath !== 'none' && at.getBoundingClientRect().width <= 1) return false;
      if (['hidden', 'clip', 'auto', 'scroll'].includes(s.overflowX) && at !== el) {
        // Moved out of a box that hides what does not fit, such as the next picture of a row.
        const b = at.getBoundingClientRect();
        if (r.right <= b.left || r.left >= b.right || b.width <= 1 || b.height <= 1) return false;
      }
    }
    return true;
  };
  const name = (el: Element): string => {
    const id =
      (el as HTMLElement).dataset?.['testid'] ??
      (el.id || `${el.tagName.toLowerCase()}${el.classList[0] ? `.${el.classList[0]}` : ''}`);
    const words = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return words ? `${id} "${words}"` : id;
  };
  const texts: { el: Element; rects: DOMRect[]; layer: Element | null }[] = [];
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (el.closest('svg, canvas, video, script, style, noscript, option')) continue;
    const own = Array.from(el.childNodes).filter(
      (n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '',
    );
    const control = el.matches('a[href], button, input, select, textarea');
    if ((!own.length && !control) || !seen(el)) continue;
    const r = el.getBoundingClientRect();
    const scrolls = (at: Element | null): boolean =>
      at !== null &&
      at !== document.body &&
      at !== root &&
      (['auto', 'scroll'].includes(getComputedStyle(at).overflowX) || scrolls(at.parentElement));
    /** On a phone a page of the app may be longer than the screen when it scrolls: then all of it can be reached. */
    const reached = (at: Element | null): boolean =>
      at !== null &&
      at !== document.body &&
      (['auto', 'scroll'].includes(getComputedStyle(at).overflowY) || reached(at.parentElement));
    if (!scrolls(el.parentElement)) {
      if (r.left < -1 || r.right > root.clientWidth + 1)
        faults.add(`outside the screen: ${name(el)}`);
      else if (
        fixed &&
        (r.top < -1 || r.bottom > window.innerHeight + 1) &&
        !reached(el.parentElement)
      )
        faults.add(`above or below the screen: ${name(el)}`);
    }
    if (!own.length) continue;
    const s = getComputedStyle(el);
    if (s.display !== 'inline' && !['auto', 'scroll'].includes(s.overflowX)) {
      const html = el as HTMLElement;
      if (html.clientWidth > 0 && html.scrollWidth > html.clientWidth + 1)
        faults.add(
          `text wider than its box by ${html.scrollWidth - html.clientWidth}: ${name(el)}`,
        );
      if (s.overflowY === 'hidden' && html.scrollHeight > html.clientHeight + 2)
        faults.add(`text cut off below by ${html.scrollHeight - html.clientHeight}: ${name(el)}`);
    }
    const rects = own.flatMap((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return Array.from(range.getClientRects()).filter((b) => b.width > 1 && b.height > 1);
    });
    texts.push({ el, rects, layer: layerOf(el) });
  }
  if (root.scrollWidth > root.clientWidth + 1)
    faults.add(`the page is ${root.scrollWidth - root.clientWidth} wider than the screen`);
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const [a, b] = [texts[i]!, texts[j]!];
      if (a.layer !== b.layer || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const on = a.rects.some((p) =>
        b.rects.some((q) => {
          const wide = Math.min(p.right, q.right) - Math.max(p.left, q.left);
          const high = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          // The box of a letter is higher than the letter: lines that stand close share a little.
          return wide > 4 && high > 0.4 * Math.min(p.height, q.height);
        }),
      );
      if (on) faults.add(`text on text: ${name(a.el)} and ${name(b.el)}`);
    }
  return [...faults];
}

/** On a TV: where the ring is, and whether somebody on a sofa sees it. Empty: all is well. */
export const ringFaults = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const at = document.activeElement;
    if (!(at instanceof HTMLElement) || !at.matches('a[href], button, input, select'))
      return ['the ring is on nothing that can be pressed'];
    const who = at.dataset['testid'] ?? at.textContent?.trim() ?? at.tagName;
    const r = at.getBoundingClientRect();
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
      return [`the ring is outside the screen: ${who}`];
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (top && !at.contains(top) && !top.contains(at))
      return [`something lies over the ring: ${who}`];
    const s = getComputedStyle(at);
    const clear = /^rgba\(.*, 0\)$|^transparent$/.test(s.outlineColor);
    return s.outlineStyle === 'solid' && parseFloat(s.outlineWidth) >= 3 && !clear
      ? []
      : [`no ring is seen on ${who} (${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor})`];
  });
