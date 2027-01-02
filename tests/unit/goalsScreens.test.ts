// @vitest-environment jsdom
/** The goals on the screen: one line after a round, and today's cards for the launcher. */
import { createApp, nextTick, type App, type Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import { APP_INFO, type AppInfo } from '../../packages/game-kit/src/game/registry';
import type { GameEntry } from '../../packages/game-kit/src/game/types';
import { chooseLanguage } from '../../packages/game-kit/src/i18n';
import type { News } from '../../packages/game-kit/src/progress/book';
import HomeToday from '../../packages/game-kit/src/progress/HomeToday.vue';
import { roundNews } from '../../packages/game-kit/src/progress/live';
import RoundNews from '../../packages/game-kit/src/progress/RoundNews.vue';
import { switchGoals } from '../../packages/game-kit/src/progress/store';
import type { GameGoals } from '../../packages/game-kit/src/progress/types';

const both = (en: string, ta: string) => ({ en, ta });
const goals: GameGoals = {
  achievements: [],
  missions: [],
  path: [],
  challenges: [
    {
      id: 'c',
      span: 'day',
      minutes: 3,
      text: both('Find two coins', 'இரண்டு காசுகள்'),
      need: { stat: 'coins', n: 2 },
    },
  ],
};
const load = () => Promise.reject(new Error('no game here'));
const games: readonly GameEntry[] = [
  { id: 'coins', title: 'Coins', description: '', load, goals: async () => goals },
  // A new game that brings no goals of its own, and one whose goals do not come.
  { id: 'fresh', title: 'Fresh', description: '', load },
  { id: 'lost', title: 'Lost', description: '', load, goals: () => Promise.reject(new Error('x')) },
];
const info: AppInfo = { title: 'T', tagline: '', games };
let app: App | null = null;
async function show(what: Component, props: Record<string, unknown> = {}): Promise<HTMLElement> {
  const el = document.body.appendChild(document.createElement('div'));
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:all(.*)*', component: { render: () => null } }],
  });
  app = createApp(what, props);
  app.provide(APP_INFO, info).use(router).mount(el);
  await new Promise((done) => setTimeout(done, 20));
  await nextTick();
  return el;
}
beforeEach(() => {
  localStorage.clear();
  chooseLanguage('en');
});
afterEach(() => {
  app?.unmount();
  app = null;
  document.body.innerHTML = '';
  roundNews.value = null;
  switchGoals(true);
  changeExhibition({ on: false });
});

describe('after a round', () => {
  const news: readonly News[] = [
    { kind: 'mission', id: 'm', text: both('A small goal', 'சின்ன இலக்கு') },
    { kind: 'best', value: 40, before: 30, unit: both('runs', 'ஓட்டங்கள்') },
  ];
  const line = (el: HTMLElement) => el.textContent.trim();
  it('shows one thing, in the language of the players', async () => {
    roundNews.value = { game: 'coins', news };
    const el = await show(RoundNews, { game: 'coins', finished: true });
    expect(line(el)).toBe('New best: 40 runs');
    chooseLanguage('ta');
    await nextTick();
    expect(line(el)).toBe('புதிய சாதனை: 40 ஓட்டங்கள்');
  });
  it('says nothing while the round runs, for another game, in a hall, or switched off', async () => {
    roundNews.value = { game: 'coins', news };
    expect(line(await show(RoundNews, { game: 'coins', finished: false }))).toBe('');
    app?.unmount();
    const other = await show(RoundNews, { game: 'fresh', finished: true });
    expect(line(other)).toBe('');
    app?.unmount();
    const el = await show(RoundNews, { game: 'coins', finished: true });
    expect(line(el)).not.toBe('');
    switchGoals(false);
    await nextTick();
    expect(line(el)).toBe('');
    switchGoals(true);
    changeExhibition({ on: true });
    await nextTick();
    expect(line(el)).toBe('');
  });
});

describe("the launcher's cards", () => {
  it('show the day, and work with a game that has no goals or whose goals do not come', async () => {
    const el = await show(HomeToday);
    const cards = el.querySelectorAll('[data-testid^="offer-"]');
    expect([...cards].map((c) => c.getAttribute('data-testid'))).toEqual(['offer-coins:c']);
    expect(cards[0]!.textContent).toContain('Find two coins');
    expect(cards[0]!.textContent).toContain('0 of 2');
    expect(el.querySelector('[data-testid="goals-link"]')!.getAttribute('href')).toBe('/progress');
  });
  it('are only for the games that are offered', async () => {
    const el = await show(HomeToday, { games: [games[1]!] });
    expect(el.querySelector('[data-testid="home-today"]')).toBeNull();
  });
  it('are not there in a hall', async () => {
    changeExhibition({ on: true });
    const el = await show(HomeToday);
    expect(el.querySelector('[data-testid="home-today"]')).toBeNull();
  });
});
