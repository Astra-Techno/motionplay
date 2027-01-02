// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, shallowRef, type Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { CAMERA_HELP_KEY, CameraHelp, type CameraHelpView } from '@mp/game-kit';
import { describeTrouble } from '../../packages/game-kit/src/body/moves';
import {
  LATE_READING_MS,
  PLAYING_FPS,
  TrackerShare,
  WAITING_FPS,
} from '../../packages/game-kit/src/stage/trackerShare';
import { createQualityController } from '../../packages/game-kit/src/stage/quality';
import { APP_INFO } from '../../packages/game-kit/src/game/registry';
import { parseNativeMessage } from '../../packages/game-kit/src/input/nativeApp';
import VolleyHUD from '../../apps/web/src/games/wall-volley/VolleyHUD.vue';
import BrainHUD from '../../apps/web/src/games/brain-jump/BrainHUD.vue';
import DanceHUD from '../../apps/web/src/games/dance-twin/DanceHUD.vue';
import CricketHUD from '../../apps/web/src/games/cricket/CricketHUD.vue';
import SkyHUD from '../../apps/web/src/games/skybound/SkyHUD.vue';
import PartyScreens from '../../apps/web/src/games/skybound/PartyScreens.vue';

const giveWay = vi.fn();
vi.mock('../../packages/game-kit/src/stage', async (original) => ({
  ...(await original<object>()),
  createStage: () =>
    Promise.resolve({
      scene: {
        onBeforeRenderObservable: { add: () => null, remove: () => true },
        onAfterRenderObservable: { add: () => null, remove: () => true },
      },
      engineKind: 'webgl2',
      setLoading() {},
      setInRound() {},
      whenDrawn: () => Promise.resolve(),
      onFrame: () => () => {},
      setTrackingHz() {},
      getFps: () => 12,
      getQualityInfo: () => ({ tier: 'lite', warm: true, change: null, locked: false }),
      giveWay,
      dispose() {},
    }),
}));

const image = 'data:image/jpeg;base64,AAAA';
const unmount: (() => void)[] = [];
afterEach(() => {
  for (const u of unmount.splice(0)) u();
  document.body.innerHTML = '';
});
function show(hud: Component, props: Record<string, unknown>, help: CameraHelpView): HTMLElement {
  const el = document.createElement('div');
  document.body.append(el);
  const app = createApp({ render: () => h(hud, props) });
  app.provide(CAMERA_HELP_KEY, shallowRef(help));
  app.mount(el);
  unmount.push(() => app.unmount());
  return el;
}

describe('every start screen', () => {
  const screens: Record<string, [Component, Record<string, unknown>]> = {
    'Wall Volley': [VolleyHUD, { score: 0 }],
    'Dance Twin': [DanceHUD, {}],
    'Brain Jump': [BrainHUD, {}],
    Cricket: [CricketHUD, {}],
    Skybound: [SkyHUD, { score: 0, panel: [] }],
    'Skybound party': [PartyScreens, { values: {} }],
  };
  for (const [name, [hud, props]] of Object.entries(screens)) {
    it(`${name}: shows the bar filling and what is wrong`, async () => {
      const el = show(
        hud,
        { phase: 'ready', source: 'webcam', hint: 'stand_still', progress: 0.4, ...props },
        { progress: 0.4, reason: describeTrouble('moving') },
      );
      await nextTick();
      const bars = el.querySelectorAll('[role="progressbar"]');
      expect(bars).toHaveLength(1);
      expect(bars[0]!.getAttribute('aria-valuenow')).toBe('40');
      expect(el.querySelector('[data-testid="camera-reason"]')!.textContent).toBe(
        describeTrouble('moving'),
      );
    });
    it(`${name}: shows neither once the player is seen`, async () => {
      const el = show(
        hud,
        { phase: 'ready', source: 'webcam', hint: 'ok', ...props },
        { progress: null, reason: '' },
      );
      await nextTick();
      expect(el.querySelector('[data-testid="camera-help"]')).toBeNull();
    });
  }
});

describe('TrackerShare', () => {
  const run = (hz: number, delayMs: number, ms: number, share = new TrackerShare(), from = 0) => {
    let fps: number | null = null;
    for (let t = from; t <= from + ms; t += 250) fps = share.update({ hz, delayMs }, true, t);
    return fps;
  };
  it('leaves a device alone that keeps up', () => {
    expect(run(21, 120, 20_000)).toBeNull();
    expect(run(8, 180, 20_000)).toBeNull(); // slow, but in time
  });
  it('lets the picture give way when readings fall behind, and keeps it so', () => {
    const share = new TrackerShare();
    expect(run(5, 350, 2500, share)).toBeNull(); // a hitch while loading
    expect(run(5, 350, 3500, share, 2750)).toBe(WAITING_FPS);
    expect(share.update({ hz: 20, delayMs: 100 }, false, 9000)).toBe(PLAYING_FPS);
    expect(run(1, 0, 3500)).toBe(WAITING_FPS);
    expect(LATE_READING_MS).toBeLessThan(400);
  });
  it('takes no readings at all for no data, not for a slow device', () => {
    const share = new TrackerShare();
    expect(run(0, 0, 20_000, share)).toBeNull(); // the camera is closed or starts again
    expect(run(21, 120, 1000, share, 20_250)).toBeNull();
  });
  it('does not mistake a tablet that comes back from another app for a slow one', () => {
    const share = new TrackerShare();
    expect(run(21, 120, 5000, share)).toBeNull();
    expect(run(0, 120, 500, share, 5250)).toBeNull(); // the camera closes, the page sleeps
    expect(run(0, 120, 1500, share, 65_000)).toBeNull(); // the camera opens again
    expect(run(21, 120, 5000, share, 66_750)).toBeNull();
  });
  it('settles the picture on the lightest tier for good', () => {
    const q = createQualityController({ warmupMs: 0 });
    expect(q.settle()).toBe(true);
    for (let i = 0; i < 3000; i++) q.pushFrame(10);
    expect(q.getTier()).toBe('lite');
    expect(q.settle()).toBe(false);
    const picked = createQualityController({ initial: 'high', locked: true });
    expect(picked.settle()).toBe(false);
    expect(picked.getTier()).toBe('high');
  });
});

describe("the app's camera picture and tilt", () => {
  it('reads both, and no picture that is not a JPEG', () => {
    expect(parseNativeMessage({ t: 'view', mirror: true, data: image })).toEqual({
      t: 'view',
      mirror: true,
      data: image,
    });
    expect(parseNativeMessage({ t: 'view', data: 'javascript:alert(1)' })).toBeNull();
    expect(parseNativeMessage({ t: 'flat', on: true })).toEqual({ t: 'flat', on: true });
  });
});

describe('the game page inside the app', () => {
  const sent: Record<string, unknown>[] = [];
  let receive: (m: Record<string, unknown>) => void = () => {};
  beforeEach(() => {
    sent.length = 0;
    giveWay.mockClear();
    vi.useFakeTimers({
      toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'performance'],
    });
    (window as unknown as Record<string, unknown>)['MotionPlayNative'] = {
      postMessage: (s: string) => sent.push(JSON.parse(s) as Record<string, unknown>),
      addEventListener: (_: string, l: (e: { data: unknown }) => void) =>
        (receive = (m) => l({ data: JSON.stringify(m) })),
    };
    window.matchMedia ??= (() => ({ matches: false })) as never;
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (window as unknown as Record<string, unknown>)['MotionPlayNative'];
  });

  /** The page of a game that builds nothing, in the app. */
  async function openGame(
    load: () => Promise<object> = () => Promise.resolve({ setup: () => undefined }),
  ): Promise<HTMLElement> {
    const { default: GamePage } = await import('../../packages/game-kit/src/pages/GamePage.vue');
    const page = { render: () => null };
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: page },
        { path: '/games/:id', component: GamePage },
        { path: '/:rest(.*)', component: page },
      ],
    });
    await router.push('/games/g?source=webcam');
    const el = document.body.appendChild(document.createElement('div'));
    const app = createApp({ render: () => h(GamePage) });
    app.use(router);
    app.provide(APP_INFO, { games: [{ id: 'g', title: 'G', description: '', load }] } as never);
    app.mount(el);
    unmount.push(() => app.unmount());
    await vi.advanceTimersByTimeAsync(50);
    return el;
  }

  it('a slow device goes on looking for two people in a hall, where others stand about', async () => {
    const { changeExhibition } = await import('../../packages/game-kit/src/exhibition/store');
    changeExhibition({ on: true });
    try {
      await openGame();
      for (let seq = 0; seq < 15; seq++) {
        const cap = performance.timeOrigin + performance.now() - 300;
        receive({ t: 'pose', seq, cap, ms: 90, w: 640, h: 480, p: [] });
        await vi.advanceTimersByTimeAsync(400);
      }
      expect(giveWay).toHaveBeenCalledWith(WAITING_FPS);
      expect(sent.filter((m) => m['t'] === 'people')).toEqual([{ t: 'people', max: 2 }]);
    } finally {
      changeExhibition({ on: false });
    }
  });

  it('builds nothing once somebody left while the code of the game was on its way (K22)', async () => {
    let come: (game: object) => void = () => {};
    const setup = vi.fn();
    await openGame(() => new Promise((go) => (come = go)));
    unmount.pop()!();
    come({ setup });
    await vi.advanceTimersByTimeAsync(50);
    expect(setup).not.toHaveBeenCalled();
  });

  it('a TV whose own camera fails, or is refused, still shows the code for a phone', async () => {
    const agent = vi.spyOn(navigator, 'userAgent', 'get');
    for (const [ua, code, phone] of [
      ['Android 11; BRAVIA 4K', 'permission_denied', true],
      ['Android 11; BRAVIA 4K', 'tracking_failed', true],
      ['Android 14; Pixel 8', 'permission_denied', false],
    ] as const) {
      agent.mockReturnValue(ua);
      sent.length = 0;
      const el = await openGame();
      receive({ t: 'status', state: 'error', code, message: 'no' });
      await vi.advanceTimersByTimeAsync(50);
      expect(el.querySelector('[data-testid="phone-camera-panel"]') !== null, code).toBe(phone);
      expect(
        sent.some((m) => m['t'] === 'linkStart'),
        code,
      ).toBe(phone);
      unmount.pop()!();
    }
    agent.mockRestore();
  });

  it('shows no empty box, then the real picture, and says that the phone lies flat', async () => {
    const { default: GamePage } = await import('../../packages/game-kit/src/pages/GamePage.vue');
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', component: { render: () => null } },
        { path: '/games/:id', component: GamePage },
        { path: '/:rest(.*)', component: { render: () => null } },
      ],
    });
    await router.push('/games/g?source=webcam');
    const overlay = defineComponent({ render: () => h('div', [h(CameraHelp)]) });
    const game = {
      id: 'g',
      title: 'G',
      description: '',
      load: () => Promise.resolve({ overlay, setup: () => undefined }),
    };
    const el = document.createElement('div');
    document.body.append(el);
    const app = createApp({ render: () => h(GamePage) });
    app.use(router);
    app.provide(APP_INFO, { games: [game] } as never);
    app.mount(el);
    unmount.push(() => app.unmount());
    // The camera does not wait for the game: the page has not even loaded it yet.
    expect(el.querySelector('[data-testid="status-allow"]')).not.toBeNull();
    // At home nobody reads the rules of a session, so the two that count most stand here.
    expect(el.querySelector('[data-testid="safe-line"]')!.textContent).toBe(
      'Keep 2 metres free on every side. Stop at once if you feel pain or feel dizzy.',
    );
    expect(sent.filter((m) => m['t'] === 'busy')).toEqual([{ t: 'busy', on: true }]);
    expect(sent.map((m) => m['t'])).toContain('start');
    await vi.advanceTimersByTimeAsync(50);
    expect(sent.filter((m) => m['t'] === 'busy').at(-1)).toEqual({ t: 'busy', on: false });
    let seq = 0;
    const pose = () =>
      receive({
        t: 'pose',
        seq: seq++,
        cap: performance.timeOrigin + performance.now() - 300,
        ms: 90,
        w: 640,
        h: 480,
        p: [],
      });
    pose();
    await vi.advanceTimersByTimeAsync(300);
    const box = el.querySelector('.camera-sink')!;
    expect(box.classList.contains('setup-preview')).toBe(false);
    expect(sent).toContainEqual({ t: 'view', on: true });
    // Every start looks for two people again, whatever the last game had to settle for.
    expect(sent.filter((m) => m['t'] === 'people')).toEqual([{ t: 'people', max: 2 }]);
    receive({ t: 'view', mirror: true, data: image });
    await nextTick();
    expect(box.classList.contains('setup-preview')).toBe(true);
    expect(box.querySelector('img.mirror')!.getAttribute('src')).toBe(image);
    for (let i = 0; i < 10; i++) {
      pose();
      await vi.advanceTimersByTimeAsync(400);
    }
    expect(giveWay).toHaveBeenCalledWith(WAITING_FPS);
    // And the app looks for one person only: said once.
    expect(sent.filter((m) => m['t'] === 'people')).toEqual([
      { t: 'people', max: 2 },
      { t: 'people', max: 1 },
    ]);
    receive({ t: 'flat', on: true });
    await vi.advanceTimersByTimeAsync(300);
    expect(el.querySelector('[data-testid="camera-reason"]')!.textContent).toBe(
      describeTrouble('flat'),
    );
    receive({ t: 'flat', on: false });
    await vi.advanceTimersByTimeAsync(300);
    expect(el.querySelector('[data-testid="camera-reason"]')?.textContent).not.toBe(
      describeTrouble('flat'),
    );
    app.unmount();
    unmount.length = 0;
    expect(sent).toContainEqual({ t: 'view', on: false });
  });
});
