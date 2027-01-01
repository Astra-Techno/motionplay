import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { nativePart, type NativeReply } from '../../e2e/helpers/accounts';
import { tvApp } from '../../e2e/helpers/tv';
import { API } from '../addresses';

type Body = Record<string, unknown>;
interface Tokens {
  readonly access: string;
  readonly refresh: string;
}

/** What the app says about itself and its page with every request, as AccountHttp.java does. */
interface From {
  readonly device: string;
  readonly lang: string;
}

/**
 * The Android app on a TV, played by the test: its native part asks the real account server and keeps the tokens, as
 * Account.java does. The page inside never sees them.
 */
export class RealTvApp {
  private tokens: Tokens | null = null;
  readonly install = randomUUID();
  offline = false;
  private running = 0;
  /** Everything that the page inside the app was given. */
  readonly told: string[] = [];

  async into(page: Page, device = 'android-tv'): Promise<this> {
    await tvApp(page, 'runs');
    await nativePart(page, device, {
      about: () => ({ signedIn: this.tokens !== null, google: true, install: this.install }),
      answer: async (method, path, body, lang) => {
        this.running++;
        try {
          const reply = await this.answer({ device, lang }, method, path, body);
          this.told.push(JSON.stringify(reply));
          return reply;
        } finally {
          this.running--;
        }
      },
    });
    return this;
  }
  /** The page has asked for nothing for a while: what happens next is not mixed up with what was on its way. */
  async calm(page: Page): Promise<void> {
    for (let quiet = 0; quiet < 4; quiet = this.running ? 0 : quiet + 1)
      await page.waitForTimeout(150);
  }
  private async once(from: From, method: string, path: string, body: Body) {
    const hidden = method === 'PATCH' || method === 'DELETE';
    const r = await fetch(API + path, {
      method: hidden ? 'POST' : method,
      headers: {
        'X-Client': 'app',
        'X-Install': this.install,
        'X-App-Version': '1.4',
        'X-Device': from.device,
        'X-Lang': from.lang,
        ...(hidden ? { 'X-HTTP-Method-Override': method } : {}),
        ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }),
        ...(this.tokens ? { Authorization: `Bearer ${this.tokens.access}` } : {}),
      },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
    });
    const got = (await r.json()) as Body;
    const tokens = got['tokens'] as Tokens | undefined;
    if (tokens) this.tokens = tokens;
    delete got['tokens'];
    return { status: r.status, body: got };
  }
  private async answer(from: From, method: string, path: string, body: Body): Promise<NativeReply> {
    if (this.offline) return 'offline';
    const first = await this.once(from, method, path, body);
    if (first.body['error'] === 'sign_in' && this.tokens) {
      const fresh = await this.once(from, 'POST', '/auth/refresh', {
        refresh: this.tokens.refresh,
      });
      if (fresh.status === 200) return this.once(from, method, path, body);
      this.tokens = null;
      return { ...first, signedOut: String(fresh.body['why'] ?? '') };
    }
    const gone = path.startsWith('/auth/logout') || (method === 'DELETE' && path === '/account');
    if (gone && first.status === 200) this.tokens = null;
    return first;
  }
}
