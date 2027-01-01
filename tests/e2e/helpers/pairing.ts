import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { SMALL, smoothPicture } from './small';

/** Pairing specs run against the production server (see playwright.config.ts). */
export const PLAY_URL = /\/play\/skybound\?source=phone$/;

const violations = new WeakMap<Page, string[]>();

export async function watchCsp(page: Page): Promise<void> {
  const list: string[] = [];
  violations.set(page, list);
  page.on('console', (msg) => {
    if (/content security policy/i.test(msg.text())) list.push(msg.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      (window as unknown as { __csp?: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(
        `${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`,
      );
    });
  });
}

export async function cspViolations(page: Page): Promise<string[]> {
  const fromDom = await page.evaluate(
    () => (window as unknown as { __csp?: string[] }).__csp ?? [],
  );
  return [...(violations.get(page) ?? []), ...fromDom];
}

export async function newPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await watchCsp(page);
  return page;
}

export async function contexts(
  browser: Browser,
): Promise<{ desktopCtx: BrowserContext; phoneCtx: BrowserContext }> {
  const desktopCtx = await browser.newContext({ viewport: SMALL });
  await smoothPicture(desktopCtx);
  return {
    desktopCtx,
    phoneCtx: await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ['camera'],
    }),
  };
}

/** Opens the picker, chooses the phone and returns the link the QR code encodes. */
export async function pairLink(desktop: Page): Promise<string> {
  await desktop.goto('/play/setup?game=skybound');
  await desktop.getByTestId('card-phone').click();
  await desktop.getByTestId('local-test').click();
  const urlLocator = desktop.getByTestId('camera-url');
  await expect(urlLocator).toContainText('/camera#token=');
  return (await urlLocator.textContent())!.trim();
}

/** The playground runs with phone frames and the scene is up. */
export async function expectPlaygroundOnPhone(desktop: Page): Promise<void> {
  await expect(desktop).toHaveURL(PLAY_URL, { timeout: 30_000 });
  await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone', 'live', {
    timeout: 30_000,
  });
  await expect(desktop.getByTestId('stage-canvas')).toBeVisible();
  await expect(desktop.getByTestId('status-error')).toHaveCount(0);
  await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'live', {
    timeout: 60_000,
  });
}

/** The game's own menu is folded away until its button is pressed. */
export async function openGameMenu(desktop: Page): Promise<void> {
  await desktop.getByRole('button', { name: 'Game controls' }).click();
}

/** Counts sockets and getUserMedia calls on the phone page; lets the test drop the socket. */
export async function instrumentPhone(phone: Page): Promise<void> {
  await phone.addInitScript(() => {
    const Real = window.WebSocket;
    const w = window as unknown as { __sockets: WebSocket[]; __gum: number; __gumFail: number };
    w.__sockets = [];
    w.__gum = 0;
    w.__gumFail = 0;
    window.WebSocket = new Proxy(Real, {
      construct(target, args: [string | URL, (string | string[])?]) {
        const socket = new target(...args);
        w.__sockets.push(socket);
        return socket;
      },
    });
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (c) => {
      w.__gum++;
      if (w.__gumFail > 0) {
        w.__gumFail--;
        return Promise.reject(new DOMException('needs a user gesture', 'NotAllowedError'));
      }
      return gum(c);
    };
  });
}

export const phoneCounts = (phone: Page): Promise<{ sockets: number; gum: number }> =>
  phone.evaluate(() => {
    const w = window as unknown as { __sockets: WebSocket[]; __gum: number };
    return { sockets: w.__sockets.length, gum: w.__gum };
  });

/** What a screen lock does on many phones: the OS ends the capture, then the page is shown again. */
export async function endCameraLikeAScreenLock(phone: Page): Promise<void> {
  await phone.evaluate(() => {
    const video = document.querySelector('video');
    const stream = video?.srcObject as MediaStream | null;
    const track = stream?.getVideoTracks()[0];
    if (!track) throw new Error('no camera track');
    track.stop();
    document.dispatchEvent(new Event('visibilitychange'));
  });
}
