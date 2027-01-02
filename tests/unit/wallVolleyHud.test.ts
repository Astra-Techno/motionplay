// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { createApp, h, nextTick, reactive, type App } from 'vue';
import VolleyHUD from '../../apps/web/src/games/wall-volley/VolleyHUD.vue';
import { actions, hud } from '../../apps/web/src/games/wall-volley/hud';
import { settings } from '../../apps/web/src/games/wall-volley/settings';
import {
  choose,
  clearPlayers,
  current,
  recordTurn,
  turnState,
} from '../../apps/web/src/games/wall-volley/turnStore';

const mounted: App[] = [];
function mount(props: Record<string, unknown>) {
  const p = reactive({ phase: 'ready', source: 'keyboard', hint: 'no_body', score: 0, ...props });
  const started: number[] = [];
  const el = document.createElement('div');
  document.body.append(el);
  const app = createApp({
    render: () => h(VolleyHUD, { ...p, onStart: () => started.push(1) }),
  });
  app.mount(el);
  mounted.push(app);
  return { el, p, started };
}

describe('Wall Volley screens', () => {
  beforeEach(() => {
    for (const app of mounted.splice(0)) app.unmount();
    document.body.innerHTML = '';
    Object.assign(hud, { pops: [], cueShot: null, cueMove: null, newBest: false, bestRally: 0 });
    Object.assign(hud, {
      lesson: null,
      hint: null,
      check: null,
      impact: 0,
      voice: 'ok',
      canAsk: false,
      player: '',
    });
    Object.assign(settings, { voice: 'en', turns: false });
    clearPlayers();
  });
  it('shows the moves and starts from the title', async () => {
    const { el, started } = mount({});
    await nextTick();
    expect(el.querySelectorAll('.shots li')).toHaveLength(4);
    expect(el.querySelectorAll('.shots, .actions, .options')).toHaveLength(4);
    (el.querySelector('[data-testid="wv-start"]') as HTMLButtonElement).click();
    expect(started).toHaveLength(1);
  });
  it('has the practice as a button that starts it', async () => {
    const { el, started } = mount({});
    const practise = vi.fn();
    actions.practise = practise;
    await nextTick();
    (el.querySelector('[data-testid="wv-practice"]') as HTMLButtonElement).click();
    expect(practise).toHaveBeenCalledOnce();
    expect(started).toHaveLength(1);
  });
  it('shows a new move with its picture, over a running round', async () => {
    const { el } = mount({ phase: 'playing', source: 'webcam', hint: 'ok' });
    Object.assign(hud, { cueShot: 'set', hint: 'set' });
    await nextTick();
    const cue = el.querySelector('[data-testid="wv-cue"]')!;
    expect(cue.textContent).toContain('Both hands up high');
    expect(cue.querySelector('img')).not.toBeNull();
    // The round runs: score, clock and lives stay, and nothing has to be skipped.
    expect(el.querySelector('[data-testid="wv-score"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="wv-skip"]')).toBeNull();
    // First to the ball, then the move.
    hud.cueMove = 'left';
    await nextTick();
    expect(cue.querySelector('img')).toBeNull();
    expect(cue.textContent).toContain('LEFT');
    hud.hint = 'step';
    await nextTick();
    expect(cue.textContent).toContain('Step to the glowing ring');
    Object.assign(hud, { cueMove: null, hint: null });
    await nextTick();
    expect(cue.querySelector('img')).toBeNull();
    expect(cue.textContent).toContain('SET');
  });
  it('shows the cue for the next ball and the call-outs while playing', async () => {
    const { el, p } = mount({ phase: 'playing', source: 'webcam', hint: 'ok', score: 1250 });
    hud.cueShot = 'set';
    hud.pops = [{ id: 1, text: 'PERFECT HIT!', kind: 'perfect' }];
    hud.lives = 2;
    await nextTick();
    expect(el.querySelector('[data-testid="wv-cue"]')!.textContent).toContain('SET');
    expect(el.querySelector('[data-testid="wv-pop"]')!.textContent).toContain('PERFECT HIT!');
    expect(el.querySelectorAll('.lives i.lost')).toHaveLength(1);
    // Seen well: a green dot, no text to read.
    expect(el.querySelector('.status .dot')).not.toBeNull();
    expect(el.textContent).not.toContain('Tracking');
    hud.cueMove = 'left';
    p.hint = 'step_back';
    await nextTick();
    expect(el.querySelector('[data-testid="wv-cue"]')!.textContent).toContain('LEFT');
    expect(el.textContent).toContain('Step back');
  });
  it('celebrates a new best rally on the results', async () => {
    Object.assign(hud, { newBest: true, bestRally: 22, perfects: 12, targets: 6, smashes: 1 });
    const { el } = mount({ phase: 'finished', score: 4300 });
    await nextTick();
    expect(el.textContent).toContain('NEW BEST RALLY!');
    expect(el.querySelectorAll('.stars svg.lit')).toHaveLength(3);
    expect(el.textContent).toContain('Rally Master');
    expect(el.querySelector('.confetti')).not.toBeNull();
  });
  const click = (el: Element, id: string) =>
    (el.querySelector(`[data-testid="${id}"]`) as HTMLButtonElement).click();

  it('steps through the voices and says when a Tamil voice is missing', async () => {
    const { el } = mount({});
    let tried = 0;
    actions.tryVoice = () => {
      tried++;
      hud.voice = settings.voice === 'ta' ? 'english' : 'ok';
    };
    click(el, 'wv-voice');
    await nextTick();
    expect(settings.voice).toBe('ta');
    expect(el.querySelector('[data-testid="wv-voice"]')!.textContent).toContain('தமிழ்');
    // The voice is the language of the whole screen: "the game speaks English" is said in Tamil.
    expect(el.querySelector('[data-testid="wv-voice-note"]')!.textContent).toContain('ஆங்கிலத்தில்');
    click(el, 'wv-voice');
    await nextTick();
    expect(settings.voice).toBe('off');
    expect(el.querySelector('[data-testid="wv-voice-note"]')).toBeNull();
    expect(tried).toBe(2);
  });

  it('takes players by name with a remote, and passes the turn on', async () => {
    const { el } = mount({ source: 'webcam' });
    click(el, 'wv-players');
    await nextTick();
    expect(current.value).toBe('Player 1');
    click(el, 'wv-type-name');
    await nextTick();
    await nextTick();
    const input = el.querySelector('[data-testid="wv-name-input"]') as HTMLInputElement;
    input.value = 'Anu';
    input.dispatchEvent(new Event('input'));
    click(el, 'wv-name-save');
    await nextTick();
    expect(current.value).toBe('Anu');
    // No microphone: a new player types the name instead of being asked.
    click(el, 'wv-new-player');
    await nextTick();
    expect(el.querySelector('[data-testid="wv-name-input"]')).not.toBeNull();
    expect(turnState.data.players.map((p) => p.name)).toEqual(['Anu', 'Player 2']);
  });

  it('asks a new player their name out loud where the device can listen', async () => {
    settings.turns = true;
    choose('Anu');
    hud.canAsk = true;
    let asked = 0;
    actions.askName = () => asked++;
    const { el } = mount({ source: 'webcam' });
    click(el, 'wv-new-player');
    await nextTick();
    expect(asked).toBe(1);
    expect(el.querySelector('[data-testid="wv-name-input"]')).toBeNull();
  });

  it('shows the board and who is next after a turn', async () => {
    settings.turns = true;
    choose('Anu');
    choose('Ravi');
    recordTurn(4, 100);
    recordTurn(9, 300);
    hud.bestRally = 9;
    const { el, started } = mount({ phase: 'finished', source: 'webcam', hint: 'ok' });
    await nextTick();
    expect(el.textContent).toContain('ANU: 9 IN A ROW!');
    const rows = [...el.querySelectorAll('[data-testid="wv-board"] li b')].map(
      (b) => b.textContent,
    );
    expect(rows).toEqual(['7Anu', '10Ravi']);
    expect(el.querySelector('[data-testid="wv-next"]')!.textContent).toBe('Ravi');
    click(el, 'wv-same-player');
    expect(current.value).toBe('Anu');
    expect(started).toHaveLength(1);
  });

  it('moves between rows of buttons with the remote and presses with OK', async () => {
    const { el, started } = mount({ source: 'webcam', hint: 'ok' });
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(el.querySelector('[data-testid="wv-start"]'));
    const key = (k: string) =>
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
      );
    key('ArrowDown');
    expect(document.activeElement).toBe(el.querySelector('[data-testid="wv-players"]'));
    key('ArrowRight');
    expect(document.activeElement).toBe(el.querySelector('[data-testid="wv-voice"]'));
    key('ArrowUp');
    (document.activeElement as HTMLElement).blur();
    key('Enter');
    expect(started).toHaveLength(1);
  });

  it('shows the move and a way out while practising, and the pause while waiting', async () => {
    const { el, p } = mount({ phase: 'playing', source: 'webcam', hint: 'ok' });
    hud.lesson = 'dig';
    hud.lessonNumber = 3;
    let skipped = 0;
    actions.skipPractice = () => skipped++;
    await nextTick();
    const card = el.querySelector('[data-testid="wv-practice-card"]')!;
    expect(card.textContent).toContain('Practice 3 of 5');
    expect(card.textContent).toContain('Squat down low');
    expect(el.querySelector('[data-testid="wv-score"]')).toBeNull();
    click(el, 'wv-skip');
    expect(skipped).toBe(1);
    p.phase = 'paused';
    p.hint = 'no_body';
    await nextTick();
    expect(el.querySelector('[data-testid="wv-paused"]')!.textContent).toContain('Step into view');
    p.hint = 'ok';
    await nextTick();
    expect(el.querySelector('[data-testid="wv-paused"]')!.textContent).toContain('GET READY!');
  });

  it('shows the body check, how long the pose is held, and one pulse per smash', async () => {
    const { el } = mount({ phase: 'playing', source: 'webcam', hint: 'ok' });
    Object.assign(hud, { check: 'squat', checkNumber: 3, checkHeld: 0.5 });
    await nextTick();
    expect(el.querySelector('[data-testid="wv-check-card"]')?.textContent).toContain('3 of 3');
    expect(el.querySelector('.hold i')?.getAttribute('style')).toContain('scaleX(0.5)');
    expect(el.querySelector('[data-testid="wv-skip"]')?.textContent).toContain('Skip check');
    expect(el.querySelector('[data-testid="wv-score"]')).toBeNull();
    expect(el.querySelector('.impact')).toBeNull();
    Object.assign(hud, { check: null, impact: 1 });
    await nextTick();
    const first = el.querySelector('.impact');
    expect(first).not.toBeNull();
    hud.impact = 2;
    await nextTick();
    expect(el.querySelector('.impact')).not.toBe(first);
  });
});
