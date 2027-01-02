import { expect, type Page } from '@playwright/test';

/** Chrome moves the focus by itself with the arrows, as Android's web view does on a TV. */
export const TV_KEYS = '--enable-spatial-navigation';
/** What a page in the app gets on a TV of 1920x1080. */
export const TV = { width: 960, height: 540 };

/**
 * Stands in for the Android app on a TV: the camera runs and sees nobody, or fails. Who stands
 * there is then told with `person`.
 */
export async function tvApp(page: Page, camera: 'runs' | 'fails', party = false): Promise<void> {
  await page.addInitScript(
    ({ camera, party }) => {
      localStorage.setItem('motionplay.graphics.v1', '{"mode":"tv"}');
      if (party) localStorage.setItem('skybound.party.on', '1');
      const listeners: ((e: { data: string }) => void)[] = [];
      const tell = (m: object): void =>
        listeners.forEach((listen) => listen({ data: JSON.stringify(m) }));
      let on = false;
      let seq = 0;
      setInterval(() => {
        const cap = performance.timeOrigin + performance.now();
        if (on) tell({ t: 'pose', seq: ++seq, cap, ms: 20, w: 640, h: 480, p: [] });
      }, 50);
      Object.assign(window, {
        MotionPlayNative: {
          addEventListener: (_: string, l: (e: { data: string }) => void) => listeners.push(l),
          postMessage(raw: string) {
            const {
              t,
              on: wanted,
              do: what,
            } = JSON.parse(raw) as { t: string; on?: boolean; do?: string };
            // As an app without accounts (AccountJson.OFF); nativePart() gives it some.
            if (t === 'account' && what === 'hello')
              tell({
                t: 'account',
                state: 'ready',
                on: false,
                google: false,
                signedIn: false,
                install: '',
                device: { kind: 'other', name: '', os: '' },
                version: '',
                remember: true,
              });
            if (t === 'view' && wanted) {
              const picture = document.createElement('canvas');
              tell({ t: 'view', data: picture.toDataURL('image/jpeg'), mirror: true });
            }
            if (t === 'linkState') tell({ t: 'link', state: 'connected', phone: 'Galaxy' });
            if (t === 'stop') on = false;
            if (t !== 'start') return;
            on = camera === 'runs';
            tell({ t: 'status', state: on ? 'running' : 'error', code: 'tracking_failed' });
          },
        },
      });
    },
    { camera, party },
  );
}

export async function person(page: Page, state: 'standing' | 'hand up' | 'nobody'): Promise<void> {
  await page.evaluate((state) => {
    const { __mpBody } = window as unknown as { __mpBody: { setBody(b: object): void } };
    const seen = state !== 'nobody';
    __mpBody.setBody({
      hint: seen ? 'ok' : 'no_body',
      readyProgress: seen ? 1 : 0,
      sideways: 0,
      raised: state === 'hand up' ? 'right' : null,
    });
  }, state);
}

const CONTROLS = 'a[href], button:not(:disabled), input:not(:disabled):not([hidden])';
/** The focused control by name, or null when the remote stands on nothing it could press. */
export const focused = (page: Page): Promise<string | null> =>
  page.evaluate((controls) => {
    const at = document.activeElement;
    if (!(at instanceof HTMLElement) || !at.matches(controls)) return null;
    return at.dataset['testid'] ?? (at.getAttribute('aria-label') || at.textContent!.trim());
  }, CONTROLS);
const shown = (page: Page): Promise<string[]> =>
  page.evaluate(
    (controls) =>
      Array.from(document.querySelectorAll<HTMLElement>(controls))
        .filter((el) => el.getClientRects().length > 0)
        .map(
          (el) => el.dataset['testid'] ?? (el.getAttribute('aria-label') || el.textContent!.trim()),
        ),
    CONTROLS,
  );
/** Walks with the arrows only, from where the ring is, until a whole tour finds nothing new. */
export async function walkAll(page: Page, except: readonly string[] = []): Promise<void> {
  await expect.poll(() => focused(page), 'the ring is on a control').not.toBeNull();
  const found = new Set<string>();
  const start = (await focused(page))!;
  found.add(start);
  const queue = [start];
  const stand = async (name: string): Promise<void> => {
    await page.evaluate(
      ({ controls, name }) =>
        Array.from(document.querySelectorAll<HTMLElement>(controls))
          .find(
            (el) =>
              el.getClientRects().length > 0 &&
              (el.dataset['testid'] ??
                (el.getAttribute('aria-label') || el.textContent!.trim())) === name,
          )
          ?.focus(),
      { controls: CONTROLS, name },
    );
  };
  for (const from of queue)
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      await stand(from);
      if ((await focused(page)) !== from) break; // the menu closed behind the ring
      await page.keyboard.press(key);
      const to = await focused(page);
      if (to && !found.has(to)) {
        found.add(to);
        queue.push(to);
        const ring = await page.evaluate(() => {
          const s = getComputedStyle(document.activeElement!);
          return s.outlineStyle === 'solid' ? parseFloat(s.outlineWidth) : 0;
        });
        expect(ring, `${to} has a ring that is seen from a sofa`).toBeGreaterThanOrEqual(3);
      }
    }
  const missed = (await shown(page)).filter((n) => !found.has(n) && !except.includes(n));
  expect(missed, `not reached from ${start}`).toEqual([]);
}
