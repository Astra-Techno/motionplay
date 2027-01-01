import { expect, test, type Page } from '@playwright/test';
import { PLAY_URL, contexts, expectPlaygroundOnPhone, pairLink } from './helpers/pairing';

/**
 * Runs against a production server whose unpaired rooms expire after a few
 * seconds (`pairing-short-ttl` in playwright.config.ts). The phone stays away
 * until its room expires; the host renews the room and the game shows the NEW
 * QR code in its own overlay, so the player can scan again without leaving it.
 */

/** Room tokens the server hands to the host page, in order (read from the signaling socket). */
function watchRoomTokens(desktop: Page): string[] {
  const tokens: string[] = [];
  desktop.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => {
      if (typeof payload !== 'string') return;
      try {
        const msg = JSON.parse(payload) as { type?: string; token?: string };
        if (msg.type === 'room_created' && msg.token) tokens.push(msg.token);
      } catch {
        /* not JSON */
      }
    });
  });
  return tokens;
}

test('the phone stays away until the room expires: the game shows the new QR and takes the phone back', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const { desktopCtx, phoneCtx } = await contexts(browser);
  const strangerCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['camera'],
  });
  try {
    const desktop = await desktopCtx.newPage();
    const tokens = watchRoomTokens(desktop);
    const cameraUrl = await pairLink(desktop);
    expect(tokens).toHaveLength(1);

    const phone = await phoneCtx.newPage();
    await phone.goto(cameraUrl);
    await expectPlaygroundOnPhone(desktop);

    // --- the phone goes away (browser closed, battery, ...) and does not come back in time
    await phone.close();
    await expect(desktop.getByTestId('phone-down')).toContainText('Phone disconnected', {
      timeout: 15_000,
    });
    const qr = desktop.getByTestId('reconnect-qr');
    await expect(qr).toBeVisible();
    const firstQr = await qr.getAttribute('src');

    // --- the room expires; the host renews it and the overlay shows the new code
    await expect.poll(() => tokens.length, { timeout: 30_000 }).toBe(2);
    expect(tokens[1]).not.toBe(tokens[0]);
    await expect(qr).toBeVisible({ timeout: 10_000 });
    await expect.poll(() => qr.getAttribute('src'), { timeout: 10_000 }).not.toBe(firstQr);
    await expect(desktop).toHaveURL(PLAY_URL); // still in the playground

    // The old link is dead for any other phone... (the phone that was here has its own secret)
    const stale = await strangerCtx.newPage();
    await stale.goto(cameraUrl);
    await expect(stale.getByTestId('camera-status')).not.toContainText('Connected');
    await expect(stale.getByTestId('camera-detail')).toContainText('Scan the new QR code', {
      timeout: 20_000,
    });
    await expect(desktop.getByTestId('join-ask')).toHaveCount(0);
    await stale.close();

    // --- ...scanning the new code (same link the new QR encodes) brings the phone back
    const phone2 = await phoneCtx.newPage();
    await phone2.goto(`${new URL(baseURL!).origin}/camera#token=${tokens.at(-1)!}`);
    await expect(phone2.getByTestId('camera-status')).toContainText('Connected', {
      timeout: 20_000,
    });
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone', 'live', {
      timeout: 30_000,
    });
    await expect(desktop.getByTestId('playground')).toHaveAttribute('data-phone-video', 'live', {
      timeout: 20_000,
    });
    await expect(qr).toHaveCount(0);
    await expect(desktop).toHaveURL(PLAY_URL);
  } finally {
    await desktopCtx.close();
    await phoneCtx.close();
    await strangerCtx.close();
  }
});
