/** Which buttons of the page a hand may press right now, read from the page itself. */
import type { Box } from './dwell';
import { edgeOf, type Edge } from './edgeScroll';
import type { Target } from './chooser';
import { SCREEN } from './pointer';

/** No boxes to type in, no lists to open, no files: a remote, a finger or a mouse does those. */
const PRESSABLE = 'button, a[href], [role="button"], summary';
const LEFT_OUT = '[data-hands="off"], [inert], [hidden], [aria-hidden="true"]';
/** An open question has the hands to itself, as it has the remote. */
const QUESTION = '[data-remote-only], dialog[open], [aria-modal="true"]';
const LEAST_PX = 6;

/** From the page's pixels to the cursor's 1280x720. */
export function toScreen(r: { left: number; top: number; right: number; bottom: number }): Box {
  const kx = SCREEN.width / window.innerWidth;
  const ky = SCREEN.height / window.innerHeight;
  return { left: r.left * kx, top: r.top * ky, right: r.right * kx, bottom: r.bottom * ky };
}
const shown = (el: Element): boolean => el.getClientRects().length > 0;

export function openQuestion(): HTMLElement | null {
  const all = [...document.querySelectorAll<HTMLElement>(QUESTION)].filter(shown);
  return all.at(-1) ?? null;
}

/** Nothing lies over it: its middle, or what of it is on the screen, can be touched. */
function onTop(el: HTMLElement, r: DOMRect): boolean {
  const x = (Math.max(r.left, 0) + Math.min(r.right, window.innerWidth)) / 2;
  const y = (Math.max(r.top, 0) + Math.min(r.bottom, window.innerHeight)) / 2;
  if (x <= 0 || y <= 0 || x >= window.innerWidth || y >= window.innerHeight) return false;
  const top = document.elementFromPoint?.(x, y);
  // Without an answer (a test's page has no layout) the button's own place counts.
  return top === undefined || (top !== null && (el.contains(top) || top.contains(el)));
}

/** `leadsTo`: the name of the page behind an address of this app, null for one outside. */
export function mayPress(el: HTMLElement, mayOpen: (href: string) => boolean): boolean {
  if (el.matches(':disabled, [aria-disabled="true"]') || el.closest(LEFT_OUT)) return false;
  if (!(el instanceof HTMLAnchorElement)) return true;
  if (el.hasAttribute('download') || (el.target && el.target !== '_self')) return false;
  return el.origin === location.origin && mayOpen(el.pathname + el.search + el.hash);
}

export function pageTargets(mayOpen: (href: string) => boolean): Target<HTMLElement>[] {
  const out: Target<HTMLElement>[] = [];
  const root: ParentNode = openQuestion() ?? document;
  for (const el of root.querySelectorAll<HTMLElement>(PRESSABLE)) {
    if (!mayPress(el, mayOpen)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < LEAST_PX || r.height < LEAST_PX || !onTop(el, r)) continue;
    const confirm = el.closest('[data-hands="confirm"]') !== null;
    out.push({ key: el, box: toScreen(r), kind: confirm ? 'confirm' : 'press' });
  }
  return out;
}

/** What is written on it, for "Hold again: …". */
export function nameOf(el: HTMLElement): string {
  const own = el.getAttribute('aria-label') ?? el.dataset['handsName'];
  return (own ?? el.innerText ?? el.textContent ?? '').trim().split('\n')[0]!.trim();
}

/** The list under the hand that can move on, and which way. */
export function listAt(
  x: number,
  y: number,
): { readonly el: HTMLElement; readonly edge: Edge } | null {
  const px = (x / SCREEN.width) * window.innerWidth;
  const py = (y / SCREEN.height) * window.innerHeight;
  const inside = (v: number, most: number): number => Math.max(1, Math.min(most - 1, v));
  let el = document.elementFromPoint?.(
    inside(px, window.innerWidth),
    inside(py, window.innerHeight),
  ) as Element | null | undefined;
  for (; el instanceof Element; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const across = el.scrollWidth - el.clientWidth;
    const down = el.scrollHeight - el.clientHeight;
    if (across < 8 && down < 8) continue;
    const style = getComputedStyle(el);
    const own = el.dataset['handsScroll'] !== undefined;
    const x1 = across >= 8 && (own || /auto|scroll/.test(style.overflowX));
    const y1 = down >= 8 && (own || /auto|scroll/.test(style.overflowY));
    const edge = edgeOf(x, y, toScreen(el.getBoundingClientRect()), {
      left: x1 && el.scrollLeft > 4,
      right: x1 && el.scrollLeft < across - 4,
      up: y1 && el.scrollTop > 4,
      down: y1 && el.scrollTop < down - 4,
    });
    if (edge) return { el, edge };
  }
  return null;
}

const STEP = 0.6;
export function scrollList(el: HTMLElement, edge: Edge, calm: boolean): void {
  const sign = edge === 'left' || edge === 'up' ? -1 : 1;
  const across = edge === 'left' || edge === 'right';
  el.scrollBy({
    left: across ? sign * STEP * el.clientWidth : 0,
    top: across ? 0 : sign * STEP * el.clientHeight,
    behavior: calm ? 'instant' : 'smooth',
  });
}
