import { expect, type Page } from '@playwright/test';

/** A speech recogniser that hears what a test says (connect.spec.ts, and pairing.spec.ts on a phone). */
interface Ears {
  open: number;
  opened: number;
  lang: string;
  error: string;
  hear: (texts: string[]) => void;
}
export const ears = <T>(page: Page, read: (e: Ears) => T): Promise<T> =>
  page.evaluate(
    (code) => (0, eval)(`(${code})`)((window as unknown as { __ears: Ears }).__ears) as T,
    String(read),
  );
/** Before the page opens. `on`: voice control was switched on earlier. */
export async function pretendEars(page: Page, on = true): Promise<void> {
  await page.addInitScript((on) => {
    const e = { open: 0, opened: 0, lang: '', error: '', hear: (() => undefined) as (t: string[]) => void };
    (window as unknown as { __ears: typeof e }).__ears = e;
    class Recognition {
      lang = '';
      maxAlternatives = 1;
      interimResults = false;
      continuous = false;
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      start(): void {
        e.open++;
        e.opened++;
        e.lang = this.lang;
        if (e.error) {
          setTimeout(() => {
            this.onerror?.({ error: e.error });
            this.end();
          }, 10);
          return;
        }
        e.hear = (texts) => {
          this.onresult?.({ results: [texts.map((transcript) => ({ transcript }))] });
          this.end();
        };
      }
      end(): void {
        if (!this.onend) return;
        e.open--;
        const done = this.onend;
        this.onend = null;
        done();
      }
      abort(): void {
        this.end();
      }
    }
    Object.assign(window, { SpeechRecognition: Recognition, webkitSpeechRecognition: Recognition });
    if (on && !localStorage.getItem('motionplay.voiceControl.v1'))
      localStorage.setItem('motionplay.voiceControl.v1', '{"on":true,"lang":"en","aloud":false}');
  }, on);
}
export async function say(page: Page, ...texts: string[]): Promise<void> {
  await expect.poll(() => ears(page, (e) => e.open)).toBe(1);
  await page.evaluate((t) => (window as unknown as { __ears: Ears }).__ears.hear(t), texts);
}
