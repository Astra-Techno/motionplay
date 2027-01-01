import { describe, expect, it } from 'vitest';
import { Dwell, buttonAt } from '../../apps/web/src/games/paint-your-world/ui/dwell';
import { createHandButtons } from '../../apps/web/src/games/paint-your-world/ui/handButtons';
import { pointers } from '../../apps/web/src/games/paint-your-world/state';

const box = (left: number, top: number, size = 100) => ({
  left,
  top,
  right: left + size,
  bottom: top + size,
});
describe('the button a hand means', () => {
  const boxes = [box(0, 0), box(120, 0)];
  it('is the one under it, or the nearest close by', () => {
    expect(buttonAt(50, 50, boxes, -1, 15)).toBe(0);
    expect(buttonAt(112, 50, boxes, -1, 15)).toBe(1);
    expect(buttonAt(50, 114, boxes, -1, 15)).toBe(0);
    expect(buttonAt(50, 130, boxes, -1, 15)).toBe(-1);
  });
  it('keeps the one it has when the hand trembles between two', () => {
    expect(buttonAt(112, 50, boxes, 0, 15)).toBe(0);
    expect(buttonAt(135, 50, boxes, 0, 15)).toBe(1);
    expect(buttonAt(50, 125, boxes, 0, 15)).toBe(0);
  });
});
describe('resting on a button', () => {
  const hold = (d: Dwell<string>, over: string | null, ms: number, need = 900): string[] => {
    const fired: string[] = [];
    for (let t = 0; t < ms; t += 20) {
      const f = d.update(over, 20, need);
      if (f) fired.push(f);
    }
    return fired;
  };
  it('chooses once, and again only after leaving', () => {
    const d = new Dwell<string>();
    expect(hold(d, 'a', 900)).toEqual([]);
    expect(d.progress).toBeGreaterThan(0.7);
    expect(hold(d, 'a', 4000)).toEqual(['a']);
    expect(d.progress).toBe(0);
    hold(d, null, 400);
    expect(hold(d, 'a', 1200)).toEqual(['a']);
  });
  it('does not choose a button the hand only passes', () => {
    const d = new Dwell<string>();
    hold(d, 'a', 120);
    expect(d.progress).toBe(0);
    expect(hold(d, 'b', 600)).toEqual([]);
    expect(d.target).toBe('b');
  });
  it('forgives a moment beside the button', () => {
    const d = new Dwell<string>();
    hold(d, 'a', 800);
    hold(d, null, 100);
    expect(d.target).toBe('a');
    expect(hold(d, 'a', 500)).toEqual(['a']);
  });
  it('waits while a new screen comes', () => {
    const d = new Dwell<string>();
    hold(d, 'a', 800);
    d.rest(600);
    expect(hold(d, 'a', 1500)).toEqual([]);
    expect(hold(d, 'a', 300)).toEqual(['a']);
  });
});

describe('a hand that stays after a choice', () => {
  const element = (name: string, at: ReturnType<typeof box>, clicked: string[]) =>
    ({
      dataset: {},
      style: { setProperty: () => undefined, removeProperty: () => undefined },
      matches: () => false,
      closest: () => null,
      getBoundingClientRect: () => ({ ...at, width: 100, height: 100 }),
      click: () => void clicked.push(name),
    }) as unknown as HTMLElement;
  const screen = { left: 0, top: 0, width: 1280, height: 720 };

  it('does not choose what the next screen has at the same place, until it moves', () => {
    const clicked: string[] = [];
    const mode = element('mode', box(590, 310), clicked);
    let shown = [element('start', box(600, 300), clicked)];
    const root = {
      getBoundingClientRect: () => screen,
      querySelector: () => null,
      querySelectorAll: () => shown,
    } as unknown as HTMLElement;
    const buttons = createHandButtons(() => root);
    const rest = (x: number, y: number, ms: number) => {
      Object.assign(pointers.right, { active: true, painting: false, x, y });
      for (let t = 0; t < ms; t += 20) {
        buttons.frame(20);
        if (clicked.length === 1) shown = [mode];
      }
    };
    rest(650, 350, 1500);
    expect(clicked).toEqual(['start']);
    rest(655, 352, 6000); // as still as a hand can be
    expect(clicked).toEqual(['start']);
    expect(pointers.right.over).toBe(true); // and it does not paint there either
    rest(650, 440, 200);
    rest(650, 350, 1500);
    expect(clicked).toEqual(['start', 'mode']);
    pointers.right.active = false;
  });
});
