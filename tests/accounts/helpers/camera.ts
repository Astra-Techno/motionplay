import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { OUT } from '../addresses';
import { layoutFaults, ringFaults } from './layout';

export interface Size {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly touch?: boolean;
  /** Seen from a sofa, worked with a remote. */
  readonly tv?: boolean;
}
export const PHONE: Size = { name: 'phone', width: 390, height: 844, scale: 2, touch: true };
export const WIDE: Size = { name: 'phone-wide', width: 844, height: 390, scale: 2, touch: true };
export const TABLET: Size = { name: 'tablet', width: 820, height: 1180, scale: 1, touch: true };
/** What the app gets on a TV of 1920x1080: a page of 960x540, drawn twice as fine. */
export const TV: Size = { name: 'tv', width: 960, height: 540, scale: 2, tv: true };
export const TV_BROWSER: Size = { name: 'tv1080', width: 1920, height: 1080, scale: 1, tv: true };
export const DESKTOP: Size = { name: 'desktop', width: 1440, height: 900, scale: 1 };

export const contextOf = (size: Size, lang: 'en' | 'ta') => ({
  viewport: { width: size.width, height: size.height },
  deviceScaleFactor: size.scale,
  hasTouch: size.touch === true,
  isMobile: size.touch === true,
  locale: lang === 'ta' ? 'ta-IN' : 'en-IN',
});

/**
 * For the pictures of the app only. Phones and TVs draw Tamil headings with a sans-serif of their own; the test
 * computers have none and take a serif, so words looked wrong and had another width. This lends the app's font
 * lists the Tamil letters that the website ships, under the names that these lists ask the system for.
 */
export async function lendTamil(page: Page): Promise<void> {
  const file = new URL('../../../website/src/assets/fonts/AnekTamil-tamil.woff2', import.meta.url);
  await page.context().addInitScript((data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    for (const family of ['Noto Sans Tamil', 'Arial Black', 'Segoe UI'])
      document.fonts.add(
        new FontFace(family, bytes, {
          weight: '400 800',
          unicodeRange: 'U+0B82-0BFA, U+200C-200D, U+25CC',
        }),
      );
  }, readFileSync(file).toString('base64'));
}

/**
 * Takes the pictures of one walk, and looks at each page for words that are cut off or lie on each other and for things
 * outside the screen. A fault is written down and the walk goes on, so that every picture is there.
 */
export function camera(
  page: Page,
  info: TestInfo,
  before: string,
  look: 'app' | 'page',
  tv = false,
) {
  return async (name: string, whole = look === 'page'): Promise<void> => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(look === 'app' ? 350 : 200); // the fit follows with the next picture
    const file = `${before}-${name}.png`;
    const faults = await layoutFaults(page, { fixed: look === 'app' });
    if (tv && look === 'app') faults.push(...(await ringFaults(page)));
    if (look === 'app') {
      const scale = await page.evaluate(
        () => document.querySelector<HTMLElement>('main')?.dataset['fitScale'],
      );
      if (Number(scale ?? 1) < 0.6) faults.push(`too small to read: made ${scale} of its size`);
    }
    for (const f of faults) info.annotations.push({ type: file, description: f });
    await page.screenshot({
      path: fileURLToPath(new URL(`pictures/${file}`, OUT)),
      fullPage: whole,
      animations: 'disabled',
    });
    expect.soft(faults, file).toEqual([]);
  };
}
