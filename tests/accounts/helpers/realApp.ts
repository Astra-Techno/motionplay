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

/**
 * The Android app on a TV, played by the test: its native part asks the real account server and keeps the tokens, as
 * Account.java does. The page inside never sees them.
 */
export class RealTvApp {
  private tokens: Tokens | null = null;
  readonly install = randomUUID();
  offline = false;
  /** Everything that the page inside the app was given. */
  readonly told: string[] = [];

  async into(page: Page, device = 'android-tv'): Promise<this> {
    await tvApp(page, 'runs');
    await nativePart(page, device, {
      about: () => ({ signedIn: this.tokens !== null, google: true, install: this.install }),
      answer: async (method, path, body) => {
        const reply = await this.answer(device, method, path, body);
        this.told.push(JSON.stringify(reply));
        return reply;
      },
    });
    return this;
  }
  private async once(device: string, method: string, path: string, body: Body) {
    const hidden = method === 'PATCH' || method === 'DELETE';
    const r = await fetch(API + path, {
      method: hidden ? 'POST' : method,
      headers: {
        'X-Client': 'app',
        'X-Install': this.install,
        'X-App-Version': '1.4',
        'X-Device': device,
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
  private async answer(
    device: string,
    method: string,
    path: string,
    body: Body,
  ): Promise<NativeReply> {
    if (this.offline) return 'offline';
    const first = await this.once(device, method, path, body);
    if (first.body['error'] === 'sign_in' && this.tokens) {
      const fresh = await this.once(device, 'POST', '/auth/refresh', {
        refresh: this.tokens.refresh,
      });
      if (fresh.status === 200) return this.once(device, method, path, body);
      this.tokens = null;
      return { ...first, signedOut: String(fresh.body['why'] ?? '') };
    }
    const gone = path.startsWith('/auth/logout') || (method === 'DELETE' && path === '/account');
    if (gone && first.status === 200) this.tokens = null;
    return first;
  }
}
