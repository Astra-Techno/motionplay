import { defineGame, type BodySide, type SwingReading } from '@mp/game-kit';
// Wall Volley's sculpted player and sounds, so there is one copy of each.
import { parseModel, type PlayerModel } from '../wall-volley/model';
import playerUrl from '../wall-volley/art/player.bin?url';
import smack from '../wall-volley/art/smack.wav';
import thunk from '../wall-volley/art/thunk.wav';
import whoosh from '../wall-volley/art/whoosh.wav';
import cheer from '../wall-volley/art/cheer.wav';
import crack from '../wall-volley/art/crack.wav';
import { advice, explain, recordText, viewFromMs, viewToMs, type BallView } from './explain';
import { ground } from './ground';
import { hud, type Trace } from './hud';
import { Over, strikeMs, type BallResult } from './over';
import { settings } from './settings';
import { Steady } from './steady';
import CricketHUD from './CricketHUD.vue';

async function loadPlayer(): Promise<PlayerModel | null> {
  try {
    const response = await fetch(playerUrl);
    if (!response.ok) throw new Error(String(response.status));
    return parseModel(await response.arrayBuffer());
  } catch (err) {
    console.warn('[cricket] player model not loaded, using simple shapes:', err);
    return null;
  }
}

/** A full swing fills the small picture's height, in arm lengths per second. */
const fullHeight = 9;

const middle = (list: number[]): number | null =>
  list.sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? null;

/** The readings around a ball as a small picture. */
export function traceOf(view: BallView): Trace {
  const span = viewToMs - viewFromMs;
  const at = (t: number) => Math.min(1, Math.max(0, (t - viewFromMs) / span));
  const inside = view.readings.filter((r) => r.t >= viewFromMs && r.t <= viewToMs);
  const gaps: [number, number][] = [];
  let line = '';
  let broken = true;
  inside.forEach((r, i) => {
    if (r.hands === 'hidden' || r.hands === 'no_body') {
      const from = at(inside[i - 1]?.t ?? r.t),
        to = at(inside[i + 1]?.t ?? r.t);
      const last = gaps.at(-1);
      if (last && last[1] >= from) last[1] = to;
      else gaps.push([from, to]);
      broken = true;
      return;
    }
    const y = 1 - Math.min(1, r.speed / fullHeight);
    line += `${broken ? 'M' : 'L'}${at(r.t).toFixed(3)} ${y.toFixed(3)} `;
    broken = false;
  });
  return { line: line.trim(), gaps };
}

export default defineGame({
  compactHud: true,
  overlay: CricketHUD,
  async setup(game) {
    void game.loadSounds({ smack, thunk, whoosh, cheer, crack });
    const body = game.cameraControls === true;
    const view = ground(game.stage, await loadPlayer());
    /** The page's clock when `over.clock` was last moved on. */
    let framedAt = performance.now();
    let over: Over | null = null;
    /** Decided balls whose last readings are still coming in. */
    let open: { n: number; until: number }[] = [];
    let turned = 0;
    /** The middle of what the TV and the camera managed during the six balls. */
    let health: { fps: number; modelMs: number }[] = [];
    let healthAt = 0;
    /** Keyboard: ms since the swing key. */
    let pressed = Infinity;
    /** How long the camera has not seen the player, while playing. */
    let unseen = 0;
    /** One odd reading must not turn the whole picture round, or make the words jump. */
    const stance = new Steady<BodySide>(900);
    const hands = new Steady<typeof hud.hands>(600);
    let wasPaused = false;

    /** The hand to bat with: chosen, else as the stance shows it for a while, else as last time. */
    const sideNow = (): BodySide =>
      settings.hand !== 'auto' ? settings.hand : (stance.value ?? hud.side);
    /** A moment on the page's clock, on the test's clock. */
    const onTest = (at: number) => (over ? over.clock - (framedAt - at) : 0);

    function viewOf(r: BallResult): BallView | null {
      if (!body) return null;
      const readings = game.player.batting?.readings ?? [];
      return {
        readings: readings.map((q): SwingReading => ({
          ...q,
          t: onTest(q.t) - r.arrival - r.delay,
        })),
      };
    }
    function show(r: BallResult) {
      const seen = viewOf(r);
      const row = { result: r, said: explain(r, seen), trace: seen && traceOf(seen) };
      const i = hud.rows.findIndex((b) => b.result.n === r.n);
      hud.rows = i < 0 ? [...hud.rows, row] : hud.rows.map((b, k) => (k === i ? row : b));
    }
    function report() {
      if (!over) return;
      hud.ball = over.number;
      hud.phase = over.phase;
      hud.runs = over.runs;
      hud.delay = Math.round(over.delay);
    }

    function newTest() {
      open = [];
      pressed = Infinity;
      unseen = 0;
      turned = 0;
      health = [];
      hud.rows = [];
      hud.record = hud.advice = '';
      hud.side = sideNow();
      over = new Over(
        { side: hud.side, pace: settings.pace, delay: body ? settings.delay : 0 },
        {
          swing: (off, inMs) => view.swing(over, off, inMs),
          release: () => game.playSound('whoosh', { volume: 0.3, rate: 0.8 }),
          bounce: () => game.playSound('thunk', { volume: 0.45, rate: 1.3 }),
          hit(r) {
            const clean = r.verdict === 'perfect';
            game.playSound('crack', { volume: clean ? 1 : 0.6, rate: clean ? 1.25 : 0.95 });
            if (clean) game.playSound('smack', { volume: 0.5 });
            if (r.runs >= 4) game.playSound('cheer', { volume: r.runs === 6 ? 0.8 : 0.5 });
            if (r.runs === 6) game.playSound('good', { volume: 0.4 });
            game.addScore(r.runs);
          },
          result(r) {
            if (r.verdict === 'missed') game.playSound('warn', { volume: 0.35 });
            open.push({ n: r.n, until: r.arrival + r.delay + 1200 });
            show(r);
          },
        },
      );
      report();
    }

    game.onRoundStart(() => {
      wasPaused = false;
      newTest();
    });
    game.onAnyMove((m) => {
      if (m.type !== 'swing') return;
      hud.seenSwings++;
      // Before the test he shows at once that a swing was seen.
      if (game.phase !== 'playing') view.swing(null, null, null);
    });
    game.onMove((m) => {
      if (!over) return;
      if (m.type === 'swing') {
        const id = game.player.batting?.swing?.id;
        const first = m.power;
        over.swing({
          at: onTest(m.atMs),
          side: m.side,
          path: game.player.batting?.swing?.path ?? '',
          power: () => {
            const live = game.player.batting?.swing;
            return live && (id === undefined || live.id === id) ? live.power : first;
          },
        });
      } else if (!body && m.type === 'punch') {
        if (pressed < 450) return;
        pressed = 0;
        over.swing({
          at: onTest(performance.now()) + strikeMs,
          side: over.side,
          path: 'key',
          power: () => 0.35 + 0.65 * game.random(),
        });
      }
    });
    game.onFrame((ms, player) => {
      framedAt = performance.now();
      if (!over) return;
      if (wasPaused) {
        // Nobody comes back to a ball in their face: it is bowled again.
        wasPaused = false;
        over.restart();
      }
      // The camera lost the player: the ball waits, before the round even pauses. A few lost
      // readings are normal, and stopping for each of them would make the whole game stutter.
      unseen = body && player.hint !== 'ok' ? unseen + ms : 0;
      if (unseen > 350) {
        draw(0);
        return;
      }
      // The stance is read again before every ball.
      if (over.phase === 'wait' || (over.phase === 'runup' && over.age < 400)) {
        over.side = hud.side = sideNow();
      }
      over.advance(ms);
      if (body) {
        turned = Math.max(turned, player.batting?.turned ?? 0);
        settings.delay = over.delay;
      }
      healthAt += ms;
      if (healthAt > 1000 && game.health) {
        healthAt = 0;
        health.push(game.health);
      }
      for (const b of open) show(over.results[b.n - 1]!);
      open = open.filter((b) => over!.clock < b.until);
      report();
      draw(ms);
      if (over.phase === 'done') game.finish();
    });
    game.onAnyFrame((ms, player) => {
      pressed += ms;
      const side = player.batting?.side;
      if (side) stance.update(side, ms);
      hud.hands = hands.update(player.batting?.hands ?? 'no_body', ms);
      hud.sideKnown = settings.hand !== 'auto' || stance.value !== null;
      if (game.phase === 'playing') return;
      if (game.phase === 'paused') wasPaused = true;
      if (game.phase === 'ready' || game.phase === 'finished') hud.side = sideNow();
      const waiting = game.phase === 'countdown' || game.phase === 'paused';
      draw(waiting ? 0 : ms);
    });
    function draw(ms: number) {
      view.draw(ms, {
        over: game.phase === 'ready' ? null : over,
        side: hud.side,
        preview: game.phase === 'ready' || game.phase === 'finished',
      });
    }
    game.onRoundEnd(() => {
      if (!over) return;
      for (const b of open) show(over.results[b.n - 1]!);
      open = [];
      report();
      const balls = hud.rows.map((r) => ({ result: r.result, said: r.said }));
      hud.advice = balls.length ? advice(balls) : '';
      hud.record = recordText({
        when: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
        side: `${over.side} (${settings.hand === 'auto' ? 'stance' : 'chosen'})`,
        turned,
        pace: over.pace,
        delay: over.delay,
        spare: over.spare,
        runs: over.runs,
        fps: middle(health.map((h) => h.fps)),
        modelMs: body ? middle(health.map((h) => h.modelMs)) : null,
        balls,
      });
      game.playSound('win', { volume: 0.5 });
    });

    // The kit reads swings with the hand that was chosen on the start screen.
    let told: string | null = null;
    game.onAnyFrame(() => {
      if (told === settings.hand) return;
      told = settings.hand;
      game.setBattingSide(settings.hand === 'auto' ? null : settings.hand);
    });
    Object.assign(hud, {
      seenSwings: 0,
      rows: [],
      record: '',
      advice: '',
      runs: 0,
      ball: 1,
      phase: 'wait',
    });
    draw(0);
    return () => view.dispose();
  },
});
