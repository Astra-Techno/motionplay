import type { Page, Route } from '@playwright/test';

/** On the development server itself, so that no other address is ever asked. */
export const API = '/api/v1';
export const CODE = '123456';
type Body = Record<string, unknown>;
type Reply = { readonly status?: number; readonly body: Body } | 'offline';

export const SETTINGS = {
  registration_enabled: true,
  login_required: false,
  guest_play_enabled: true,
  subscription_enabled: false,
  payment_enabled: false,
  all_games_free: true,
  maintenance_mode: false,
  commercial_license_required: false,
  minimum_app_version: null as string | null,
  analytics_enabled: true,
  feedback_enabled: true,
  feedback_prompt_days: 7,
  feedback_min_rounds: 3,
  voice_navigation_enabled: true,
  gesture_navigation_enabled: true,
};
const GAMES = [
  'motion-warriors',
  'skybound',
  'wall-volley',
  'dance-twin',
  'cricket',
  'paint-your-world',
  'brain-jump',
  'ring-rivals',
];
export const fine = (body: Body = {}): Reply => ({ body: { ok: true, ...body } });
export const no = (status: number, error: string, more: Body = {}): Reply => ({
  status,
  body: { ok: false, error, ...more },
});

/** Stands in for the account server: it keeps one family in memory and answers as the contract says. */
export class FakeAccounts {
  readonly asked: { readonly method: string; readonly path: string; readonly body: Body }[] = [];
  /** Another answer for one address, such as 'POST /auth/email/verify'. */
  readonly says: Record<string, (body: Body) => Reply> = {};
  offline = false;
  signedIn = false;
  settings = { ...SETTINGS };
  signIn = { email: true, googleWeb: false, googleApp: false };
  /** Games that are switched off. */
  closed: string[] = [];
  news: Body[] = [];
  /** What they wrote to us, and our answers. */
  messages: Body[] = [];
  players: Body[] = [];
  customer: Body = {
    id: '55555555-5555-4555-8555-555555555555',
    email: 'family@example.org',
    name: 'Kumar',
    lang: 'en',
    country: '',
    marketing: null,
    analytics: null,
    createdAt: '2027-01-01T00:00:00Z',
    status: 'active',
    providers: ['email'],
    plan: { code: 'free', name: 'Free' },
    badges: ['Founding Member'],
  };
  private progress: Record<string, Record<string, unknown>> = {};
  private made = 0;

  addPlayer(name: string, avatar = 'fox', ageGroup: string | null = null): string {
    const id = `1111111${++this.made}-1111-4111-8111-111111111111`;
    this.players.push(this.player({ id, name, avatar, ageGroup }));
    return id;
  }
  private player(body: Body): Body {
    return { lang: null, difficulty: null, ageGroup: null, access: {}, createdAt: '', ...body };
  }
  paths(): string[] {
    return this.asked.map((a) => `${a.method} ${a.path}`);
  }

  answer(method: string, path: string, body: Body): Reply {
    this.asked.push({ method, path, body });
    if (this.offline) return 'offline';
    const key = `${method} ${path.split('?')[0]}`;
    const own = this.says[key];
    if (own) return own(body);
    const code = { challenge: 'c1', email: body['email'] ?? 'family@example.org' };
    switch (key) {
      case 'GET /config':
        return fine({
          settings: this.settings,
          signIn: this.signIn,
          offlineDays: 30,
          serverTime: new Date().toISOString(),
        });
      case 'GET /games':
        return fine({
          items: GAMES.map((id) => ({
            id,
            enabled: !this.closed.includes(id),
            access: 'free',
            early: false,
            promoUntil: null,
            minVersion: null,
            devices: [],
            status: 'released',
          })),
        });
      case 'GET /entitlements': {
        const guestsOut = this.settings.login_required && !this.signedIn;
        const decide = (id: string) =>
          this.closed.includes(id)
            ? { allowed: false, code: 'disabled', detail: 'switched_off' }
            : guestsOut
              ? { allowed: false, code: 'sign_in_required', detail: 'sign_in' }
              : { allowed: true, code: 'allowed', detail: 'free_for_all' };
        return fine({
          games: Object.fromEntries(GAMES.map((id) => [id, decide(id)])),
          document: null,
        });
      }
      case 'GET /announcements':
        return fine({ items: this.news });
      case 'POST /auth/email/request':
      case 'POST /account/delete/request':
        return fine({ ...code, expiresIn: 300, resendIn: 60, digits: 6 });
      case 'POST /auth/email/verify':
        if (body['code'] !== CODE) return no(422, 'code_wrong', { left: 4 });
        this.signedIn = true;
        return fine({ isNew: true, customer: this.customer });
      case 'POST /auth/refresh':
        return no(401, 'signed_out', { why: 'gone' });
      case 'POST /feedback':
        return fine({ twice: false });
      case 'POST /analytics/batch':
        return fine({ kept: 1, twice: 0, refused: [] });
    }
    if (!this.signedIn) return no(401, 'sign_in');
    const id = path.split('/')[2] ?? '';
    switch (key.replace(/[0-9a-f-]{36}$/, '{id}')) {
      case 'GET /account':
        return fine({ customer: this.customer, device: { id: 'd1' } });
      case 'PATCH /account':
        Object.assign(this.customer, body);
        return fine({ customer: this.customer });
      case 'DELETE /account':
        if (body['code'] !== CODE) return no(422, 'code_wrong', { left: 4 });
        this.signedIn = false;
        return fine({ deleted: true });
      case 'GET /profiles':
        return fine({ items: this.players, most: 0 });
      case 'POST /profiles':
        this.players.push(this.player(body));
        return { status: 201, body: { ok: true, player: this.players.at(-1)! } };
      case 'PATCH /profiles/{id}': {
        const p = this.players.find((x) => x['id'] === id);
        return p ? fine({ player: Object.assign(p, body) }) : no(404, 'not_found');
      }
      case 'DELETE /profiles/{id}':
        this.players = this.players.filter((p) => p['id'] !== id);
        return fine({ deleted: true });
      case 'GET /progress': {
        const of = this.progress[path.split('profile=')[1]!] ?? {};
        return fine({ items: Object.entries(of).map(([game, data]) => ({ game, data })) });
      }
      case 'POST /progress/sync': {
        // Joining has tests of its own; here the newest stays.
        const of = (this.progress[body['profile'] as string] ??= {});
        for (const i of body['items'] as { game: string; data: unknown }[]) of[i.game] = i.data;
        return fine({ items: body['items'] });
      }
      case 'POST /game-sessions':
        return fine({ kept: 1, twice: 0, refused: [] });
      case 'GET /account/feedback':
        return fine({
          items: this.messages,
          unread: this.messages.filter((m) => m['unread']).length,
        });
      case 'GET /account/feedback/{id}':
        return fine({
          item: { ...this.messages.find((m) => m['id'] === path.split('/').at(-1)), unread: false },
        });
      case 'GET /account/devices':
        return fine({
          items: [
            { id: 'd1', name: 'Sony BRAVIA', kind: 'android-tv', current: true, signedIn: true },
            {
              id: 'd2',
              name: 'Pixel',
              kind: 'android-phone',
              current: false,
              signedIn: true,
              lastSeenAt: '2027-01-01T00:00:00Z',
            },
          ],
        });
      case 'POST /auth/logout':
      case 'POST /auth/logout-all':
        this.signedIn = false;
        return fine();
    }
    return path.startsWith('/account/devices/') ? fine() : no(404, 'not_found');
  }

  /** In a browser: the page asks by itself. */
  async browser(page: Page): Promise<this> {
    await page.addInitScript((api) => {
      Object.assign(window, { __mpAccounts: { api: location.origin + api } });
    }, API);
    await page.route(`**${API}/**`, async (route: Route) => {
      const request = route.request();
      const headers = request.headers();
      const method = headers['x-http-method-override'] ?? request.method();
      const url = request.url();
      const body = (request.postDataJSON() as Body | null) ?? {};
      const reply = this.answer(method, url.slice(url.indexOf(API) + API.length), body);
      if (reply === 'offline') return route.abort('internetdisconnected');
      return route.fulfill({
        status: reply.status ?? 200,
        contentType: 'application/json',
        body: JSON.stringify(reply.body),
      });
    });
    return this;
  }

  /** In the Android app: its native part asks. Call it after `tvApp`, which makes the app. */
  async app(page: Page, device = 'android-tv'): Promise<this> {
    await nativePart(page, device, {
      about: () => ({ signedIn: this.signedIn, google: false }),
      answer: (method, path, body) => this.answer(method, path, body),
    });
    return this;
  }
}

/** What the native part of the Android app says about itself, and whom it asks. */
export interface NativePart {
  about(): { readonly signedIn: boolean; readonly google: boolean; readonly install?: string };
  /** `lang`: what the page speaks. `signedOut`: the server ended the session, for this reason. */
  answer(
    method: string,
    path: string,
    body: Body,
    lang: string,
  ): NativeReply | Promise<NativeReply>;
}
export type NativeReply =
  { readonly status?: number; readonly body: Body; readonly signedOut?: string } | 'offline';

/** Gives the app of `tvApp` its account part. Android's own window for Google opens and stays open. */
export async function nativePart(page: Page, device: string, native: NativePart): Promise<void> {
  await page.exposeFunction('__accountAbout', () => native.about());
  await page.exposeFunction(
    '__accountAnswer',
    (method: string, path: string, body: Body, lang: string) =>
      native.answer(method, path, body, lang),
  );
  await page.addInitScript((kind) => {
    type Listener = (e: { data: string }) => void;
    type Bridge = {
      addEventListener(t: string, l: Listener): void;
      postMessage(raw: string): void;
    };
    const win = window as unknown as {
      MotionPlayNative: Bridge;
      __accountAbout(): Promise<object>;
      __accountAnswer(
        method: string,
        path: string,
        body: object,
        lang: string,
      ): Promise<{ status?: number; body: object; signedOut?: string } | 'offline'>;
    };
    const app = win.MotionPlayNative;
    const listeners: Listener[] = [];
    const tell = (m: object): void =>
      listeners.forEach((l) => l({ data: JSON.stringify({ t: 'account', ...m }) }));
    const listen = app.addEventListener.bind(app);
    const post = app.postMessage.bind(app);
    let google = 0;
    app.addEventListener = (t, l) => {
      listeners.push(l);
      listen(t, l);
    };
    app.postMessage = (raw) => {
      const m = JSON.parse(raw) as {
        t: string;
        do: string;
        id: number;
        method: string;
        path: string;
        body?: object;
        lang: string;
      };
      if (m.t !== 'account') return post(raw);
      if (m.do === 'hello')
        void win.__accountAbout().then((about) =>
          tell({
            state: 'ready',
            on: true,
            install: '33333333-3333-4333-8333-333333333333',
            device: { kind, name: 'Sony BRAVIA', os: 'Android 12' },
            version: '1.4',
            ...about,
          }),
        );
      else if (m.do === 'google') google = m.id;
      else if (m.do === 'cancel' && m.id === google) tell({ id: m.id, problem: 'cancelled' });
      else if (m.do === 'call')
        void win.__accountAnswer(m.method, m.path, m.body ?? {}, m.lang).then((r) => {
          if (r === 'offline') return tell({ id: m.id, problem: 'offline' });
          if (r.signedOut !== undefined) tell({ state: 'signedOut', why: r.signedOut });
          tell({ id: m.id, status: r.status ?? 200, body: r.body });
        });
    };
  }, device);
}
