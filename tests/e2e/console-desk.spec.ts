import { expect, test } from '@playwright/test';
import { TV } from './helpers/tv';

/** Studio mode in the app: the desk answers a phone's questions whatever page is open. */
test.use({ viewport: TV, permissions: [] });

test('the page in the app answers the phone from the real desk', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('motionplay.studio.v1', '{"on":true,"stationName":"Station 7"}');
    const listeners: ((e: { data: string }) => void)[] = [];
    const answers: string[] = [];
    Object.assign(window, {
      __answers: answers,
      __ask: (ask: object) =>
        listeners.forEach((l) =>
          l({
            data: JSON.stringify({
              t: 'console',
              id: 5,
              phone: 'p',
              name: 'Phone',
              ask: JSON.stringify(ask),
            }),
          }),
        ),
      MotionPlayNative: {
        addEventListener: (_: string, l: (e: { data: string }) => void) => listeners.push(l),
        postMessage(raw: string) {
          const m = JSON.parse(raw) as { t: string; do?: string; answer?: string };
          if (m.t !== 'console') return;
          if (m.answer) answers.push(m.answer);
          else answers.push(`asked ${m.do}`);
        },
      },
    });
  });
  const answers = () =>
    page.evaluate(() => (window as unknown as { __answers: string[] }).__answers);
  const ask = (q: object) =>
    page.evaluate((q) => (window as unknown as { __ask: (q: object) => void }).__ask(q), q);
  await page.goto('/');
  await expect.poll(answers).toEqual(['asked look']);
  await ask({ a: 'state' });
  await expect.poll(async () => (await answers()).length).toBe(2);
  expect(JSON.parse((await answers())[1]!)).toMatchObject({
    a: 'state',
    who: null,
    view: { station: { name: 'Station 7' }, mayStart: true, emergency: false },
  });
  await ask({ a: 'do', id: 'command-1', cmd: { do: 'emergency' } });
  await expect.poll(async () => (await answers()).at(-1)).toBe('{"a":"done","ok":true}');
  await ask({ a: 'state' });
  await expect.poll(async () => (await answers()).at(-1)).toContain('"emergency":true');
});
