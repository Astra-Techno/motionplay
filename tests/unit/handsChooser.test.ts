import { describe, expect, it } from 'vitest';
import { Chooser, TIMES, withMagnet, type Target } from '../../packages/game-kit/src/hands/chooser';
import { EdgeScroll, edgeOf } from '../../packages/game-kit/src/hands/edgeScroll';
import { placeFor, type PlaceFacts } from '../../packages/game-kit/src/hands/place';
import { HandPointer, handBox } from '../../packages/game-kit/src/hands/pointer';
import { handBody, tremble, type Hands } from './helpers/handBody';

const FRAME = 1000 / 60;
const READ = 50;
const button = (key: string, x: number, y: number, w = 200, h = 100, kind = 'press') =>
  ({ key, kind, box: { left: x, top: y, right: x + w, bottom: y + h } }) as Target<string>;

/** A whole player in front of a screen: hands move, the camera reads, the page draws. */
class Player {
  t = 0;
  readonly pointer = new HandPointer();
  readonly chooser = new Chooser<string>();
  readonly chosen: string[] = [];
  readonly asked: string[] = [];
  most = 0;
  id = 'p1';
  slow = false;
  constructor(public screen: Target<string>[]) {}

  /** Where the right hand must be for this place on the screen. */
  static spot(x: number, y: number): [number, number] {
    const b = handBox('right', { arm: 1.05, seated: false, nose: -0.42 });
    return [b.left + (x / 1280) * (b.right - b.left), b.top + (y / 720) * (b.bottom - b.top)];
  }
  hands(ms: number, way: (t: number) => Hands): this {
    let body = handBody(way(0), this.t);
    let read = 0;
    for (let t = 0; t < ms; t += FRAME, this.t += FRAME) {
      if (t >= read) {
        body = handBody(way(t), this.t);
        read += READ;
      }
      const p = this.pointer.update({
        body,
        sure: true,
        playerId: this.id,
        arm: 1.05,
        hand: 'auto',
        nowMs: this.t,
      });
      const c = this.chooser.update(
        p,
        this.screen.map((s) => ({ ...s, box: withMagnet(s.box) })),
        FRAME,
        this.slow,
      );
      this.most = Math.max(this.most, this.chooser.progress);
      if (c.chosen) this.chosen.push(c.chosen);
      if (c.asks) this.asked.push(c.asks);
    }
    return this;
  }
  at(x: number, y: number, ms: number, shake = 0): this {
    const [hx, hy] = Player.spot(x, y);
    return this.hands(ms, (t) => ({
      right: [hx + tremble(t + x, shake), hy + tremble(t + y + 5, shake)],
    }));
  }
  move(from: [number, number], to: [number, number], ms: number): this {
    return this.hands(ms, (t) => {
      const k = Math.min(1, t / ms);
      return {
        right: Player.spot(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k),
      };
    });
  }
  down(ms: number): this {
    return this.hands(ms, () => ({}));
  }
}
const ROW = [button('a', 100, 300), button('b', 400, 300), button('c', 700, 300)];

describe('choosing with a hand', () => {
  it('a hand that stays on a button presses it once, also when it trembles', () => {
    const p = new Player(ROW).at(500, 350, 1000 + 160 + 140 + 400, 0.025);
    expect(p.chosen).toEqual(['b']);
    p.at(500, 350, 5000, 0.025); // it must be left first
    expect(p.chosen).toEqual(['b']);
    p.move([500, 350], [800, 350], 300).at(800, 350, 2400);
    expect(p.chosen).toEqual(['b', 'c']);
  });

  it('a hand on its way over the buttons presses none of them', () => {
    const p = new Player(ROW);
    for (let i = 0; i < 6; i++) p.move([60, 350], [960, 350], 900).move([960, 350], [60, 350], 900);
    expect(p.chosen).toEqual([]);
    expect(p.most).toBeLessThan(0.45);
  });

  it('a small button is hit from a little beside it, a neighbour keeps its own', () => {
    const small = [button('x', 600, 300, 60, 40), button('far', 600, 420, 60, 40)];
    expect(new Player(small).at(630, 275, 2200).chosen).toEqual(['x']);
    expect(new Player(small).at(630, 230, 2200).chosen).toEqual([]);
    expect(new Player(small).at(630, 410, 2200).chosen).toEqual(['far']);
  });

  it('dropping the hand, another person or a lost player forget what had begun', () => {
    const p = new Player(ROW).at(500, 350, 1000);
    expect(p.chooser.progress).toBeGreaterThan(0.3);
    p.down(300);
    expect(p.chooser.progress).toBe(0);
    p.at(500, 350, 900);
    expect(p.chosen).toEqual([]);

    const two = new Player(ROW).at(500, 350, 1000);
    two.id = 'p2';
    two.at(500, 350, 900);
    expect(two.chosen).toEqual([]);

    const lost = new Player(ROW).at(500, 350, 1000).hands(260, () => ({ right: null }));
    expect(lost.chooser.progress).toBe(0);
  });

  it('a hand that hangs or scratches the head never presses, wherever a button is', () => {
    const all = [button('all', 0, 0, 1280, 720)];
    const p = new Player(all).down(4000);
    p.hands(4000, (t) => ({ right: [0.1 + tremble(t, 0.05), -0.5] }));
    p.hands(4000, () => ({ left: [-0.1, 0.1], right: [0.1, 0.1] }));
    expect(p.chosen).toEqual([]);
  });

  it('a screen that has just come presses nothing, and then only for a hand that moves', () => {
    const p = new Player(ROW).at(500, 350, 300);
    p.chooser.arm();
    p.at(500, 350, 6000, 0.01);
    expect(p.chosen).toEqual([]);
    p.move([500, 350], [800, 350], 300).at(800, 350, 1600);
    expect(p.chosen).toEqual(['c']);
  });

  it('a hand that is lifted after the screen came may choose at once, and one that hurries too', () => {
    const lifted = new Player(ROW).down(200);
    lifted.chooser.arm();
    lifted.down(1000).at(500, 350, 1500);
    expect(lifted.chosen).toEqual(['b']);
    // On its way while nothing can be chosen yet, and then it waits on the button.
    const quick = new Player(ROW).at(800, 600, 400);
    quick.chooser.arm();
    quick.move([800, 600], [500, 350], 300).at(500, 350, 2000);
    expect(quick.chosen).toEqual(['b']);
  });

  it('what comes under the hand after a press is not pressed with it', () => {
    const p = new Player(ROW).at(500, 350, 1500);
    expect(p.chosen).toEqual(['b']);
    p.screen = [button('next', 400, 300)];
    p.at(500, 350, 5000, 0.01);
    expect(p.chosen).toEqual(['b']);
  });

  it('what ends a round is held longer, and twice', () => {
    const home = [button('home', 400, 300, 200, 100, 'confirm'), button('a', 100, 300)];
    const p = new Player(home).at(500, 350, 1500);
    expect(p.asked).toEqual([]);
    p.at(500, 350, 5000);
    expect([p.asked, p.chosen]).toEqual([['home'], []]);
    expect(p.chooser.mustLeave).toBe(true);
    // The wait for the second hold is over: asked anew.
    p.at(500, 350, 3000).move([500, 350], [500, 600], 200).at(500, 600, 400);
    p.move([500, 600], [500, 350], 200).at(500, 350, 1900);
    expect([p.asked, p.chosen]).toEqual([['home', 'home'], []]);
    p.move([500, 350], [500, 600], 200).at(500, 600, 400);
    p.move([500, 600], [500, 350], 200).at(500, 350, 1900);
    expect(p.chosen).toEqual(['home']);
  });

  it('gives more time to who asked for it', () => {
    const p = new Player(ROW);
    p.slow = true;
    p.at(500, 350, 1550);
    expect(p.chosen).toEqual([]);
    expect(p.at(500, 350, TIMES.press * 0.45 + 200).chosen).toEqual(['b']);
  });
});

describe('the edge of a list', () => {
  const list = { left: 60, top: 400, right: 1400, bottom: 600 };
  const none = { left: false, right: false, up: false, down: false };
  it('is found only where the list goes on', () => {
    expect(edgeOf(1240, 500, list, { ...none, right: true })).toBe('right');
    expect(edgeOf(1240, 500, list, none)).toBeNull();
    expect(edgeOf(90, 500, list, { ...none, left: true, right: true })).toBe('left');
    expect(edgeOf(640, 590, list, { ...none, down: true })).toBe('down');
    expect(edgeOf(640, 500, list, { left: true, right: true, up: true, down: true })).toBeNull();
  });
  it('moves step by step while the hand rests there, and not for a hand that passes', () => {
    const s = new EdgeScroll();
    let steps = 0;
    for (let t = 0; t < 300; t += 16) if (s.update('right', 16)) steps++;
    s.update(null, 16);
    expect(steps).toBe(0);
    for (let t = 0; t < 2400; t += 16) if (s.update('right', 16)) steps++;
    expect(steps).toBe(3);
  });
});

describe('where hands may work', () => {
  const facts = (more: Partial<PlaceFacts>): PlaceFacts => ({
    on: true,
    page: 'game',
    show: false,
    game: { phase: 'ready', stopped: false, ownHands: false, pauseSign: true },
    ...more,
  });
  const phase = (p: NonNullable<PlaceFacts['game']>['phase'], more = {}) =>
    placeFor(facts({ game: { ...facts({}).game!, phase: p, ...more } }));

  it('never presses while a round runs or counts down', () => {
    expect(phase('playing')).toEqual({ menu: false, press: false, pause: true });
    expect(phase('countdown')).toEqual({ menu: false, press: false, pause: false });
    for (const p of ['ready', 'paused', 'finished'] as const)
      expect(phase(p)).toEqual({ menu: false, press: true, pause: false });
    expect(phase('playing', { pauseSign: false }).pause).toBe(false);
  });
  it('stays out of games with own hands, of a stopped hall, and when it is switched off', () => {
    expect(phase('ready', { ownHands: true }).press).toBe(false);
    expect(phase('paused', { stopped: true }).press).toBe(false);
    expect(placeFor(facts({ on: false })).press).toBe(false);
  });
  it("the menu's camera is for the menu at home, never for the organiser's pages", () => {
    expect(placeFor(facts({ page: 'home', game: null })).menu).toBe(true);
    expect(placeFor(facts({ page: 'home', game: null, show: true })).menu).toBe(false);
    for (const page of ['desk', 'licence', 'exhibition', 'update', 'camera', 'account-home'])
      expect(placeFor(facts({ page, game: null }))).toEqual({
        menu: false,
        press: false,
        pause: false,
      });
  });
});
