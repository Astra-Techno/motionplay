// @vitest-environment jsdom
/** The layer over the pages: which buttons it finds, when it presses them, and the menu's camera. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { RouterView, createMemoryHistory, createRouter, type Router } from 'vue-router';
import type { SessionPhase } from '@mp/motion-core';
import HandsLayer from '../../packages/game-kit/src/hands/HandsLayer.vue';
import HandsSwitch from '../../packages/game-kit/src/hands/HandsSwitch.vue';
import { handsGame, pressedByHand, usedCamera } from '../../packages/game-kit/src/hands/live';
import {
  NOBODY_MS,
  createMenuCamera,
  menuCamera,
} from '../../packages/game-kit/src/hands/menuCamera';
import { mayPress } from '../../packages/game-kit/src/hands/pageTargets';
import { handBox } from '../../packages/game-kit/src/hands/pointer';
import { handsSettings, setHands } from '../../packages/game-kit/src/hands/settings';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import type { BodyCamera } from '../../packages/game-kit/src/input/bodyCamera';
import { handBody, type Hands } from './helpers/handBody';

const phase = ref<SessionPhase>('ready');
const pressed: string[] = [];
const byHand: boolean[] = [];
const press = (id: string) => () => {
  pressed.push(id);
  byHand.push(pressedByHand());
};
const Page = defineComponent(
  () => () =>
    h('main', [
      h('button', { id: 'start', onClick: press('start') }, 'Start'),
      h('a', { id: 'desk', href: '/desk' }, 'Desk'),
      h('button', { id: 'home', 'data-hands': 'confirm', onClick: press('home') }, 'Home'),
      h('input', { id: 'name' }),
      h('div', { 'data-hands': 'off' }, [h('button', { id: 'off', onClick: press('off') }, 'x')]),
    ]),
);
/** jsdom has no layout: every control has its place here, on a screen of 1280x720. */
const PLACES: Record<string, [number, number]> = {
  start: [100, 300],
  desk: [400, 300],
  home: [700, 300],
  name: [100, 500],
  off: [1000, 300],
};
let now = 0;
let frames: ((t: number) => void)[] = [];
let hands: Hands = {};
let app: App;
let router: Router;

const pages = ['home', 'setup', 'settings', 'desk'];
async function open(path: string): Promise<void> {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Page },
      ...pages.slice(1).map((name) => ({ path: `/${name}`, name, component: Page })),
      { path: '/play/:id', name: 'game', component: Page },
    ],
  });
  await router.push(path);
  document.body.innerHTML = '<div id="app"></div>';
  app = createApp(() => [h(RouterView), h(HandsLayer)]);
  app.use(router).mount('#app');
  await nextTick();
}
async function run(ms: number): Promise<void> {
  for (let t = 0; t < ms; t += 20) {
    now += 20;
    const all = frames;
    frames = [];
    for (const f of all) f(now);
    await nextTick();
  }
}
function pointAt(id: string): void {
  const box = handBox('right', { arm: 1.05, seated: false, nose: -0.42 });
  const [x, y] = PLACES[id]!;
  hands = {
    right: [
      box.left + ((x + 100) / 1280) * (box.right - box.left),
      box.top + ((y + 50) / 720) * (box.bottom - box.top),
    ],
  };
}
const paused = vi.fn();
function play(): void {
  handsGame.value = {
    body: () => handBody(hands, now),
    sure: () => true,
    playerId: () => 'p1',
    arm: () => 1.05,
    phase: () => phase.value,
    stopped: () => false,
    ownHands: false,
    pauseSign: true,
    pause: paused,
  };
}

beforeEach(() => {
  Object.assign(window, { innerWidth: 1280, innerHeight: 720 });
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const [x, y] = PLACES[this.id] ?? [0, 0];
    return new DOMRect(x, y, this.id ? 200 : 0, this.id ? 100 : 0);
  });
  vi.stubGlobal(
    'DOMRect',
    class {
      constructor(
        readonly left: number,
        readonly top: number,
        readonly width: number,
        readonly height: number,
      ) {}
      get right() {
        return this.left + this.width;
      }
      get bottom() {
        return this.top + this.height;
      }
    },
  );
  phase.value = 'ready';
  pressed.length = byHand.length = 0;
  hands = {};
  paused.mockClear();
});
afterEach(() => {
  app?.unmount();
  handsGame.value = null;
  usedCamera.value = null;
  setHands({ on: true, menu: false });
  changeExhibition({ on: false });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  frames = [];
});

/** Up from a hanging arm, and then it stays. */
async function choose(id: string, ms = 2000): Promise<void> {
  hands = {};
  await run(1200);
  pointAt(id);
  await run(ms);
}

describe('a hand on the page of a game', () => {
  it('presses a button that knows nothing of hands, and the page can tell', async () => {
    play();
    await open('/play/x');
    await choose('start');
    expect(pressed).toEqual(['start']);
    expect(byHand).toEqual([true]);
    expect(pressedByHand()).toBe(false);
  });

  it('asks twice before it presses what ends something', async () => {
    play();
    await open('/play/x');
    await choose('home', 2400);
    expect(pressed).toEqual([]);
    expect(document.querySelector('[data-testid="hands-ask"]')!.textContent).toContain('Home');
    await choose('home', 2400);
    expect(pressed).toEqual(['home']);
  });

  it('never presses while a round runs, and hears the crossed arms only then', async () => {
    play();
    phase.value = 'playing';
    await open('/play/x');
    await choose('start', 5000);
    expect(pressed).toEqual([]);
    const crossed: Hands = {
      left: [0.16, -0.02],
      right: [-0.16, 0],
      elbowLeft: [-0.3, 0.42],
      elbowRight: [0.3, 0.42],
    };
    hands = crossed;
    await run(1800);
    expect(paused).toHaveBeenCalledTimes(1);
    phase.value = 'paused';
    await run(3000);
    expect(paused).toHaveBeenCalledTimes(1);
  });

  it('leaves the desk, text boxes and what is marked to the remote', async () => {
    play();
    await open('/play/x');
    for (const id of ['desk', 'name', 'off']) await choose(id, 2500);
    expect(pressed).toEqual([]);
    expect(router.currentRoute.value.path).toBe('/play/x');
  });

  it('a key or the mouse hides the cursor for some seconds and stops what had begun', async () => {
    play();
    await open('/play/x');
    await choose('start', 900);
    const cursor = document.querySelector<HTMLElement>('[data-testid="hands-cursor"]')!;
    expect(cursor.style.opacity).toBe('1');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    await run(3800);
    expect(cursor.style.opacity).toBe('0');
    expect(pressed).toEqual([]);
    await run(400);
    expect(cursor.style.opacity).toBe('1');
  });

  it('does nothing when hands are switched off', async () => {
    setHands({ on: false });
    play();
    await open('/play/x');
    await choose('start', 3000);
    expect(pressed).toEqual([]);
  });
});

describe('what may be pressed', () => {
  const el = (html: string): HTMLElement => {
    document.body.innerHTML = html;
    return document.querySelector<HTMLElement>('#it')!;
  };
  const yes = (): boolean => true;
  it('only buttons and links of this app that are not left out', () => {
    expect(mayPress(el('<button id="it">a</button>'), yes)).toBe(true);
    expect(mayPress(el('<button id="it" disabled>a</button>'), yes)).toBe(false);
    expect(mayPress(el('<div inert><button id="it">a</button></div>'), yes)).toBe(false);
    expect(mayPress(el('<a id="it" href="/settings">a</a>'), yes)).toBe(true);
    expect(mayPress(el('<a id="it" href="/desk">a</a>'), () => false)).toBe(false);
    expect(mayPress(el('<a id="it" href="https://example.com/">a</a>'), yes)).toBe(false);
    expect(mayPress(el('<a id="it" href="/x" target="_blank">a</a>'), yes)).toBe(false);
    expect(mayPress(el('<a id="it" href="/x" download>a</a>'), yes)).toBe(false);
  });
});

describe("the menu's camera", () => {
  function fake(inApp: boolean) {
    const log: string[] = [];
    let fail = false;
    const camera = {
      start: async () => {
        if (fail) throw new Error('no camera');
        log.push('open');
      },
      stop: () => void log.push('closed'),
      subscribe: () => () => undefined,
      getVideoElement: () => null,
    } as unknown as BodyCamera;
    const m = createMenuCamera({
      inApp,
      phoneLive: () => false,
      open: async (source) => {
        log.push(source);
        return camera;
      },
    });
    return { m, log, failNow: () => (fail = true) };
  }
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };

  it('a browser opens it only after the switch, and only a camera of this visit', async () => {
    setHands({ menu: true }); // kept by the app: a browser does not read it
    const { m, log } = fake(false);
    m.allow(true);
    m.toggle();
    await settle();
    expect([m.offered.value, m.state.value, log]).toEqual([false, 'off', []]);
    usedCamera.value = 'webcam';
    await settle();
    expect(log).toEqual([]);
    m.toggle();
    await settle();
    expect([m.state.value, log]).toEqual(['on', ['webcam', 'open']]);
    m.allow(false); // a game opens, or the page is hidden
    expect([m.state.value, log.at(-1)]).toEqual(['off', 'closed']);
    m.allow(true);
    await settle();
    expect(m.state.value).toBe('on');
    m.toggle();
    expect(m.state.value).toBe('off');
    m.dispose();
  });

  it('a phone that is gone does not open the own camera instead', async () => {
    usedCamera.value = 'phone';
    const { m, log } = fake(false);
    m.allow(true);
    m.toggle();
    await settle();
    expect([m.state.value, log]).toEqual(['failed', []]);
    m.dispose();
  });

  it('the app remembers the choice, and closes the camera when nobody is there', async () => {
    const first = fake(true);
    first.m.allow(true);
    await settle();
    expect(first.log).toEqual([]);
    first.m.toggle();
    await settle();
    expect(first.m.state.value).toBe('on');
    expect(handsSettings.menu).toBe(true);
    first.m.note(false, false, NOBODY_MS - 1000);
    expect(first.m.state.value).toBe('on');
    first.m.note(true, false, 20);
    first.m.note(false, false, NOBODY_MS - 1000);
    first.m.note(false, false, 2000);
    expect([first.m.state.value, first.log.at(-1)]).toEqual(['asleep', 'closed']);
    first.m.allow(false);
    first.m.allow(true);
    await settle();
    expect(first.m.state.value).toBe('asleep'); // only the switch wakes it
    first.m.toggle();
    await settle();
    expect(first.m.state.value).toBe('on');
    first.m.dispose();

    const again = fake(true); // the app was opened anew
    again.m.allow(true);
    await settle();
    expect(again.m.state.value).toBe('on');
    again.m.dispose();
  });

  it('a start that fails is said, and tried again only by the switch', async () => {
    const { m, log, failNow } = fake(true);
    failNow();
    m.allow(true);
    m.toggle();
    await settle();
    expect([m.state.value, log]).toEqual(['failed', ['webcam', 'closed']]);
    m.dispose();
  });
});

describe('the switch on the menu', () => {
  it('says what it does, and is not there in a hall or when hands are off', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    app = createApp(HandsSwitch);
    app.mount('#app');
    const button = () => document.querySelector<HTMLButtonElement>('[data-testid="hands-switch"]');
    expect(button()!.disabled).toBe(true);
    usedCamera.value = 'webcam';
    await nextTick();
    expect([button()!.disabled, button()!.getAttribute('aria-checked')]).toEqual([false, 'false']);
    button()!.click();
    await nextTick();
    expect(button()!.getAttribute('aria-checked')).toBe('true');
    expect(menuCamera.state.value).toBe('off'); // no page for hands is open
    button()!.click();
    setHands({ on: false });
    await nextTick();
    expect(button()).toBeNull();
    setHands({ on: true });
    changeExhibition({ on: true });
    await nextTick();
    expect(button()).toBeNull();
  });
});
