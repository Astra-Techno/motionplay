import type { Page } from '@playwright/test';

export interface FakeUpdate {
  /** When this app was built, and the main app on the release page (seconds; 0: none there). */
  readonly here: number;
  readonly there: number;
  readonly test?: boolean;
  /** "offline": no answer from the internet. "breaks": the first download stops half way. */
  readonly internet?: 'offline' | 'breaks';
  /** Android's switch "Allow from this source" is still off. */
  readonly notAllowed?: boolean;
  /** A TV: the camera is a phone. */
  readonly tv?: boolean;
}

/**
 * Stands in for the Android app: the page finds `window.MotionPlayNative` and talks to it as on a
 * device. It answers the way Updater.java does; what was asked is kept in `window.__asked`.
 */
export async function fakeApp(page: Page, update: FakeUpdate): Promise<void> {
  await page.addInitScript((u) => {
    const SIZE = 42_448_497;
    const asked: string[] = [];
    Object.assign(window, { __asked: asked });
    let state = 'none';
    let problem: string | undefined;
    let done = 0;
    let known = false;
    let allowed = !u.notAllowed;
    let broke = false;
    const listeners: ((e: { data: string }) => void)[] = [];
    const answer = (m: object): void => {
      for (const l of listeners) l({ data: JSON.stringify(m) });
    };
    const tell = (): void =>
      answer({
        t: 'update',
        state,
        here: u.here,
        test: u.test === true,
        ...(known && (u.test || u.there > u.here)
          ? { build: u.there, newer: u.there > u.here, size: SIZE, done }
          : {}),
        ...(problem ? { problem } : {}),
      });
    const install = (): void => {
      state = allowed ? 'installer' : 'allow';
      tell();
    };
    const step = (): void => {
      if (state !== 'getting') return;
      done = Math.min(SIZE, done + SIZE / 8);
      if (u.internet === 'breaks' && !broke && done >= SIZE / 2) {
        broke = true;
        state = 'none';
        problem = 'broke';
      } else if (done === SIZE) state = 'ready';
      else setTimeout(step, 120);
      tell();
    };
    const look = (then?: () => void): void => {
      state = 'looking';
      problem = undefined;
      tell();
      setTimeout(() => {
        state = 'none';
        if (u.internet === 'offline') problem = 'offline';
        else known = true;
        if (known) then?.();
        tell();
      }, 60);
    };
    Object.assign(window, {
      MotionPlayNative: {
        addEventListener: (_: string, l: (e: { data: string }) => void) => listeners.push(l),
        postMessage(raw: string) {
          const m = JSON.parse(raw) as { t: string; do?: string };
          if (m.t === 'account' && m.do === 'hello')
            answer({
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
          if (m.t === 'linkState' && u.tv)
            answer({ t: 'link', state: 'connected', phone: 'Galaxy' });
          if (m.t !== 'update') return;
          asked.push(m.do!);
          if (m.do === 'look' && !known) look();
          else if (m.do === 'lookNow') look();
          else if (m.do === 'get')
            look(() => {
              state = 'getting';
              setTimeout(step, 120);
            });
          else if (m.do === 'install') install();
          else if (m.do === 'allow') allowed = true;
          else if (m.do === 'stop') state = 'none';
          tell();
        },
      },
    });
  }, update);
}
