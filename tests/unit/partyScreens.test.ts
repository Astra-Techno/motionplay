// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { createApp, h, nextTick, reactive } from 'vue';
import PartyScreens from '../../apps/web/src/games/skybound/PartyScreens.vue';
import { partyState, recordRound, nextPlayer } from '../../apps/web/src/games/skybound/partyStore';

function mount(props: Record<string, unknown>) {
  const p = reactive({
    phase: 'ready',
    source: 'webcam',
    hint: 'no_body',
    people: 0,
    values: {} as Record<string, string | number>,
    ...props,
  });
  const started: number[] = [];
  const el = document.createElement('div');
  document.body.append(el);
  const app = createApp({
    render: () => h(PartyScreens, { ...p, onStart: () => started.push(1) }),
  });
  app.mount(el);
  return { el, p, started, app };
}
const key = (k: string) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const tick = async () => {
  await nextTick();
  await nextTick();
};

describe('party screens', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });
  it('guides a new player in and starts with the remote', async () => {
    const { el, p, started } = mount({});
    await tick();
    expect(el.querySelector('[data-testid="party-step"]')!.textContent).toContain(
      'Step into the box',
    );
    p.hint = 'ok';
    p.people = 3;
    await tick();
    expect(el.querySelector('[data-testid="party-step"]')!.textContent).toContain('Raise a hand');
    expect(el.querySelector('[data-testid="party-crowd"]')).not.toBeNull();
    const start = el.querySelector<HTMLButtonElement>('[data-testid="party-start"]')!;
    expect(document.activeElement).toBe(start);
    key('ArrowUp');
    expect(document.activeElement!.textContent).toContain('New player');
    key('ArrowRight');
    expect(document.activeElement!.textContent).toContain('Type a name');
    key('ArrowDown');
    expect(document.activeElement?.getAttribute('data-testid')).toBe('party-settings');
    key('ArrowLeft');
    expect(document.activeElement).toBe(start);
    start.click();
    expect(started).toHaveLength(1);
  });
  it('shows the result, the board and the feedback QR code', async () => {
    nextPlayer();
    partyState.player = 'Anu';
    recordRound({ score: 812, metres: 640, coins: 30, stumbles: 2 });
    const { el } = mount({ phase: 'finished', hint: 'ok' });
    await tick();
    expect(el.querySelector('[data-testid="party-score"]')!.textContent).toContain('812');
    expect(el.querySelector('[data-testid="party-board"]')!.textContent).toContain('Anu');
    expect(document.activeElement?.getAttribute('data-testid')).toBe('party-again');
  });
  it('takes a typed name without the keys reaching the game', async () => {
    const { el } = mount({ hint: 'ok' });
    await tick();
    el.querySelector<HTMLButtonElement>('[data-testid="party-type"]')!.click();
    await tick();
    const input = el.querySelector<HTMLInputElement>('[data-testid="party-name-input"]')!;
    expect(document.activeElement).toBe(input);
    let reached = 0;
    const count = () => reached++;
    window.addEventListener('keydown', count);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', bubbles: true }));
    window.removeEventListener('keydown', count);
    expect(reached).toBe(0);
    input.value = '  Meena  ';
    input.dispatchEvent(new Event('input'));
    input.form!.requestSubmit();
    await tick();
    expect(el.querySelector('[data-testid="party-player"]')!.textContent).toBe('Meena');
    expect(document.activeElement?.getAttribute('data-testid')).toBe('party-start');
  });
  it('saves a feedback link, refuses a bad one and clears the board in two presses', async () => {
    recordRound({ score: 10, metres: 5, coins: 0, stumbles: 0 });
    const { el } = mount({ phase: 'ready', hint: 'ok' });
    await tick();
    el.querySelector<HTMLButtonElement>('[data-testid="party-settings"]')!.click();
    await tick();
    const link = el.querySelector<HTMLInputElement>('[data-testid="party-link"]')!;
    link.value = 'not a link';
    link.dispatchEvent(new Event('input'));
    link.form!.requestSubmit();
    await tick();
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('not a web address');
    link.value = 'forms.gle/x1';
    link.dispatchEvent(new Event('input'));
    link.form!.requestSubmit();
    await tick();
    expect(partyState.data.feedbackUrl).toBe('https://forms.gle/x1');
    const clear = el.querySelector<HTMLButtonElement>('[data-testid="party-clear"]')!;
    clear.click();
    await tick();
    expect(partyState.data.entries.length).toBeGreaterThan(0);
    clear.click();
    await tick();
    expect(partyState.data.entries).toEqual([]);
    expect(partyState.data.feedbackUrl).toBe('https://forms.gle/x1');
  });
  it('shows the round clock while playing and the call to play when idle', async () => {
    const { el, p } = mount({ phase: 'playing', hint: 'ok', values: { left: 9 } });
    await tick();
    const timer = el.querySelector('[data-testid="party-timer"]')!;
    expect(timer.textContent).toContain('0:09');
    expect(timer.classList.contains('late')).toBe(true);
    p.phase = 'ready';
    partyState.attract = true;
    await tick();
    expect(el.querySelector('[data-testid="party-attract"]')!.textContent).toContain(
      'Step into the box to play',
    );
    partyState.attract = false;
  });
  it('greets a new player who holds still in the box with a smile countdown', async () => {
    vi.useFakeTimers();
    nextPlayer();
    const { el, p } = mount({ hint: 'stand_still' });
    await tick();
    p.hint = 'ok';
    await tick();
    expect(el.querySelector('[data-testid="party-greet"]')).toBeNull();
    await vi.advanceTimersByTimeAsync(750);
    await tick();
    // No speech recognition here, so straight to the photo.
    expect(el.querySelector('[data-testid="party-greet"]')!.textContent).toContain('Smile! 3');
    expect(el.querySelector('[data-testid="party-photo-note"]')).not.toBeNull();
    await vi.advanceTimersByTimeAsync(2500);
    await tick();
    // No camera picture in this test: no photo, and the usual instruction comes back.
    expect(el.querySelector('[data-testid="party-greet"]')).toBeNull();
    expect(el.querySelector('[data-testid="party-step"]')!.textContent).toContain('Raise a hand');
    expect(partyState.greeted).toBe(true);
    vi.useRealTimers();
  });
  it("shows tonight's champions with photos, then the top 10 on the podium", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 31, 22, 0, 0));
    for (const [name, score] of [
      ['Anu', 1240],
      ['Ravi', 1105],
      ['Meena', 980],
      ['Arun', 812],
    ] as const) {
      nextPlayer();
      partyState.player = name;
      recordRound({ score, metres: 500, coins: 20, stumbles: 0 });
    }
    partyState.attract = true;
    const { el } = mount({ phase: 'ready', hint: 'no_body' });
    await tick();
    const attract = el.querySelector('[data-testid="party-attract"]')!;
    expect(attract.textContent).toContain("Tonight's champions");
    expect(attract.textContent).toContain('Beat 1240 to take the crown');
    expect(attract.textContent).toContain('New Year party · 2027');
    expect(el.querySelector('[data-testid="party-midnight"]')!.textContent).toContain('02:00:00');
    expect(attract.querySelectorAll('.mini li')).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(12_000);
    await tick();
    expect(el.querySelector('[data-testid="party-scoreboard"]')).not.toBeNull();
    expect(el.querySelector('.podium')!.textContent).toContain('Anu');
    expect(el.querySelector('.rows')!.textContent).toContain('Arun');
    partyState.attract = false;
    vi.useRealTimers();
  });
  it('lists the steps beside the camera and crowns a new high score', async () => {
    nextPlayer();
    partyState.player = 'Anu';
    partyState.named = true;
    const { el, p } = mount({ hint: 'ok' });
    await tick();
    const steps = Array.from(el.querySelectorAll('.steps li')).map((li) => li.className);
    expect(steps[0]).toBe('done');
    expect(steps[1]).toBe('done');
    expect(el.querySelector('.steps')!.textContent).toContain('Smile for the board');
    recordRound({ score: 99999, metres: 900, coins: 40, stumbles: 0 });
    p.phase = 'finished';
    await tick();
    expect(el.querySelector('[data-testid="party-headline"]')!.textContent).toContain(
      'New high score!',
    );
    expect(el.querySelector('.crown')).not.toBeNull();
  });
});
