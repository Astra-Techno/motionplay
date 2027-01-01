// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, nextTick, ref, type App } from 'vue';
import { useRemoteRows } from '../../packages/game-kit/src/composables/useRemoteRows';

const screen = ref('main');
const presses: string[] = [];
const button = (id: string, more: object = {}) =>
  h('button', { id, onClick: () => presses.push(id), ...more }, id);
const Screens = defineComponent({
  setup() {
    const root = ref<HTMLElement | null>(null);
    useRemoteRows(root, { active: () => screen.value !== 'round', enterPresses: () => true });
    const row = (...of: ReturnType<typeof h>[]) => h('div', { 'data-row': '' }, of);
    return () =>
      h('div', { ref: root }, [
        screen.value === 'details'
          ? row(button('back'), button('next'))
          : [
              row(
                h('input', { id: 'name', value: 'Anu' }),
                button('save'),
                h('input', { id: 'file', type: 'file' }),
              ),
              row(button('start', { 'data-primary': '' }), button('more')),
            ],
        screen.value === 'panel'
          ? h('div', { 'data-remote-only': '' }, row(button('close'), button('clear')))
          : null,
      ]);
  },
});
let app: App;
function mount(): void {
  screen.value = 'main';
  presses.length = 0;
  document.body.innerHTML =
    '<button class="hud-toggle" id="menu"></button><canvas id="picture" tabindex="1"></canvas><div id="app"></div>';
  app = createApp(Screens);
  app.mount('#app');
}
const at = () => document.activeElement!.id;
const focus = (id: string) => document.getElementById(id)!.focus();
const key = (k: string) =>
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
  );
afterEach(() => app.unmount());

describe('a TV remote on a game screen', () => {
  it('finds a button again when the web view put the focus on the 3D picture', () => {
    mount();
    focus('picture');
    expect(at()).toBe('picture');
    key('ArrowLeft');
    expect(at()).toBe('start');
    focus('picture');
    key('Enter');
    expect(presses).toEqual(['start']);
  });
  it('leaves a file picker sideways, as it leaves a button', () => {
    mount();
    focus('save');
    key('ArrowRight');
    expect(at()).toBe('file');
    key('ArrowLeft');
    expect(at()).toBe('save');
  });
  it('is on a button at once when the pressed one goes away with its screen', async () => {
    mount();
    focus('more');
    screen.value = 'details';
    await nextTick();
    expect(at()).toBe('back');
    screen.value = 'main';
    await nextTick();
    expect(at()).toBe('start');
  });
  it('takes no focus that nobody had, and none during a round', async () => {
    mount();
    screen.value = 'details';
    await nextTick();
    expect(document.activeElement).toBe(document.body);
    focus('next');
    screen.value = 'round';
    await nextTick();
    expect(document.activeElement).toBe(document.body);
  });
  it('leaves a text box sideways only from its ends', () => {
    mount();
    focus('name');
    const box = document.getElementById('name') as HTMLInputElement;
    box.setSelectionRange(1, 1);
    key('ArrowRight');
    expect(at()).toBe('name');
    box.setSelectionRange(3, 3);
    key('ArrowRight');
    expect(at()).toBe('save');
  });
  it('stays inside an open panel, and goes to the menu above the first row without one', async () => {
    mount();
    focus('name');
    key('ArrowUp');
    expect(at()).toBe('menu');
    screen.value = 'panel';
    await nextTick();
    focus('picture');
    key('ArrowDown');
    expect(at()).toBe('close');
    key('ArrowUp');
    expect(at()).toBe('close');
    key('ArrowRight');
    expect(at()).toBe('clear');
  });
  it('goes over to the nearest row of the part beside it, and not to one that stands below', () => {
    mount();
    const box = (id: string, x: number, y: number) =>
      `<div data-row data-box="${x} ${y}"><button id="${id}" data-box="${x} ${y}"></button></div>`;
    const sides = (x: number) =>
      `<div data-side data-box="0 0">${box('a', 0, 0)}${box('b', 0, 50)}</div>
       <div data-side data-box="${x} 0">${box('c', x, 0)}${box('d', x, 60)}${box('e', x, 200)}</div>`;
    const place = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    place.mockImplementation(function (this: Element) {
      const [x = 0, y = 0] = (this.getAttribute('data-box') ?? '').split(' ').map(Number);
      return { left: x, right: x + 90, top: y, height: 20 } as DOMRect;
    });
    const root = document.querySelector('#app > div')!;
    root.innerHTML = sides(100);
    focus('b');
    key('ArrowRight');
    expect(at()).toBe('d');
    key('ArrowRight');
    expect(at()).toBe('d');
    key('ArrowLeft');
    expect(at()).toBe('b');
    root.innerHTML = sides(0);
    focus('b');
    key('ArrowRight');
    expect(at()).toBe('b');
    key('ArrowDown');
    expect(at()).toBe('c');
    place.mockRestore();
  });
});

describe('two columns beside each other', () => {
  const Columns = defineComponent({
    setup() {
      const root = ref<HTMLElement | null>(null);
      useRemoteRows(root, { active: () => true, enterPresses: () => true });
      const row = (...of: ReturnType<typeof h>[]) => h('div', { 'data-row': '' }, of);
      return () =>
        h('div', { ref: root }, [
          row(button('head')),
          h('div', { id: 'left', 'data-side': 'column' }, [
            row(button('one')),
            row(button('two', { 'data-side-here': '' })),
            row(button('three')),
          ]),
          h('div', { id: 'right', 'data-side': 'column' }, [
            row(button('play', { 'data-primary': '' })),
            row(button('card1'), button('card2', { 'data-side-here': '' })),
          ]),
          row(button('foot')),
        ]);
    },
  });
  const box = (left: number, right: number) => () =>
    ({ left, right, top: 0, height: 9 }) as DOMRect;
  function beside(): void {
    document.body.innerHTML = '<div id="app"></div>';
    app = createApp(Columns);
    app.mount('#app');
    document.getElementById('left')!.getBoundingClientRect = box(0, 100);
    document.getElementById('right')!.getBoundingClientRect = box(120, 500);
  }
  const press = (from: string, k: string): string => {
    focus(from);
    key(k);
    return at();
  };
  it('up and down stay in their own, and lead past the other one', () => {
    beside();
    expect(press('one', 'ArrowDown')).toBe('two');
    expect(press('three', 'ArrowDown')).toBe('foot');
    expect(press('play', 'ArrowUp')).toBe('head');
    expect(press('play', 'ArrowDown')).toBe('card1');
    expect(press('one', 'ArrowUp')).toBe('head');
  });
  it('from above and below the way leads to the column with the main button', () => {
    beside();
    expect(press('head', 'ArrowDown')).toBe('play');
    expect(press('foot', 'ArrowUp')).toBe('card1');
  });
  it('sideways leads to what is chosen over there, not to what happens to stand beside', () => {
    beside();
    expect(press('three', 'ArrowRight')).toBe('card2');
    expect(press('play', 'ArrowLeft')).toBe('two');
    expect(press('card2', 'ArrowLeft')).toBe('card1');
  });
});
