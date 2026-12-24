// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { createApp, h, nextTick, reactive } from 'vue';
import VolleyHUD from '../../apps/web/src/games/wall-volley/VolleyHUD.vue';
import { hud } from '../../apps/web/src/games/wall-volley/hud';

function mount(props: Record<string, unknown>) {
  const p = reactive({ phase: 'ready', source: 'keyboard', hint: 'no_body', score: 0, ...props });
  const started: number[] = [];
  const el = document.createElement('div');
  document.body.append(el);
  createApp({ render: () => h(VolleyHUD, { ...p, onStart: () => started.push(1) }) }).mount(el);
  return { el, p, started };
}

describe('Wall Volley screens', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    Object.assign(hud, { pops: [], cueShot: null, cueMove: null, newBest: false, bestRally: 0 });
  });
  it('shows the moves and starts from the title', async () => {
    const { el, started } = mount({});
    await nextTick();
    expect(el.querySelectorAll('.moves li')).toHaveLength(4);
    expect(el.textContent).toContain('Endless Rally');
    (el.querySelector('[data-testid="wv-start"]') as HTMLButtonElement).click();
    expect(started).toHaveLength(1);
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
    expect(el.textContent).toContain('Tracking: great');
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
});
