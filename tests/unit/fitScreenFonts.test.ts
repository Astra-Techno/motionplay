// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchFit } from '../../packages/game-kit/src/composables/fitScreen';

/** A page that is 400 px tall in a 360 px window once its Tamil letters are there. */
function page() {
  const el = document.createElement('main');
  let tall = 360;
  const zoom = (): number => Number(el.style.getPropertyValue('zoom') || 1);
  Object.defineProperties(el, {
    clientHeight: { get: () => 360 / zoom() },
    scrollHeight: { get: () => tall },
    clientWidth: { get: () => 640 / zoom() },
    scrollWidth: { get: () => 640 },
  });
  document.body.append(el);
  return { el, grow: () => (tall = 400) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'fonts');
  document.body.replaceChildren();
});

describe('a font that comes long after the page', () => {
  it('fits the page again, and no more once the page is gone', () => {
    vi.stubGlobal('requestAnimationFrame', (work: () => void) => (work(), 0));
    const fonts = Object.assign(new EventTarget(), { ready: new Promise<void>(() => undefined) });
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
    const { el, grow } = page();
    const fit = watchFit(el);
    expect(el.dataset['fitScale']).toBe('1');
    grow();
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(Number(el.dataset['fitScale'])).toBeLessThan(0.91);
    fit.stop();
    el.dataset['fitScale'] = 'untouched';
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(el.dataset['fitScale']).toBe('untouched');
  });
});
