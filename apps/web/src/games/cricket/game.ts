import { watch } from 'vue';
import {
  BRAND,
  createMoti,
  defineGame,
  exhibition,
  newPlayerIn,
  stillToday,
  type BatLook,
  type BodySide,
  type SwingReading,
} from '@mp/game-kit';
// Some of Wall Volley's sounds, so there is one copy of each. The bounce thunk is
// synthesised in code there now; the rest are ogg samples.
import smack from '../wall-volley/art/smack.ogg';
import { sfxWav } from '../wall-volley/sfx';
import whoosh from '../wall-volley/art/whoosh.ogg';
import cheer from '../wall-volley/art/cheer.ogg';
// The stadium's own sounds, as ogg: the crowd loop and roar stay sampled (a crowd is not a
// sine wave), and so do the clap and the willow crack — the two sounds a player hears most,
// kept as recordings rather than synthesised approximations. The kit's tick/go/good/warn/hit
// calls are synthesised in code and need no files at all.
import crowd from './sounds/crowd.ogg';
import roar from './sounds/roar.ogg';
import clap from './sounds/clap.ogg';
import groan from './sounds/groan.ogg';
import willow from './sounds/willow.ogg';
import rocket from '../wall-volley/art/rocket.ogg';
import { bestOf, emptyBoard, loadBoard, place, saveBoard } from './board';
import { bursts } from './fireworks';
import { ShowOver, ShowTimer } from './show';
import { advice, explain, recordText, viewFromMs, viewToMs, type BallView } from './explain';
import { ground } from './ground';
import { actions, hud, type Trace } from './hud';
import { Over, ballsInTest, runUpMs, strikeMs, type BallResult } from './over';
import { forgetPlayer, learnDelay, letVisitorsChoose, settings } from './settings';
import { motiLines, motiSays, shouts } from './moti';
import { PaceMeter } from './pace';
import {
  afterMatch,
  chaseTarget,
  freshPlay,
  levelOf,
  listOf,
  newCup,
  nextPace,
  play,
} from './play';
import { Steady } from './steady';
import { voiceClips } from './voice';
import CricketHUD from './CricketHUD.vue';

const device = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage blocked
  }
};
/** The crowd claps the bowler in, faster and faster: ms before he lets go. */
const clapsAt = [1480, 1130, 830, 580, 370, 190].map((before) => runUpMs - before);
/** A round nobody comes back to ends after this long, so that the next player can start. */
const abandonMs = 10_000;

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
    void game.loadSounds({
      smack,
      thunk: sfxWav('thunk'),
      whoosh,
      cheer,
      roar,
      clap,
      groan,
      willow,
      rocket,
    });
    // The murmur of the stadium, all the time.
    void game.setMusic(crowd);
    const body = game.cameraControls === true;
    const view = await ground(game.stage);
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
    const bat = new Steady<BatLook>(700);
    const pace = new PaceMeter();
    /** Readings of the round, and those with a real bat in them. */
    let reads = { all: 0, bat: 0, last: 0, lastBat: 0 };
    let wasPaused = false;
    const moti = createMoti({
      lines: motiLines,
      clips: voiceClips,
      muted: () => game.muted,
      ownWords: (key) => key in shouts,
    });
    let lastCalled = false;
    /** Claps and rockets still to come: on the test's clock. */
    let clapped = 0;
    let rockets: number[] = [];
    let pausedMs = 0;
    let abandoned = false;
    const hall = exhibition.on;
    letVisitorsChoose(hall);
    /** What this player adds by habit, once they have batted; null starts from the camera's own. */
    let habit: number | null = null;
    /** What the player chose for all games: the ball, the hand, and help with the bat. */
    function suit() {
      const pace = freshPlay(game.style);
      if (pace) settings.pace = pace;
      if (game.style.hand !== 'auto') settings.hand = game.style.hand;
    }
    // The hand and the ball that were chosen here belong to whoever played last.
    if (newPlayerIn('cricket')) forgetPlayer();
    suit();
    /** Practice ends with its button only. */
    let stopNow = false;
    actions.stop = () => void (stopNow = true);
    hud.board = loadBoard(device(), Date.now(), hall);
    hud.show = hud.results = false;
    hud.placed = null;
    // Nobody ready to play for a while: the batter plays by himself. It makes no sounds.
    const timer = new ShowTimer();
    const demo = new ShowOver((o) => ({ swing: (off, inMs) => view.swing(o(), off, inMs) }));
    const poke = () => timer.poke();
    window.addEventListener('keydown', poke, true);
    window.addEventListener('pointerdown', poke, true);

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
      const rows = i < 0 ? [...hud.rows, row] : hud.rows.map((b, k) => (k === i ? row : b));
      // Practice goes on and on: the last six are enough to look at.
      hud.rows = rows.slice(-ballsInTest);
    }
    function report() {
      if (!over) return;
      hud.ball = over.number;
      hud.phase = over.phase;
      hud.runs = over.runs;
      hud.delay = Math.round(over.delay);
      hud.pace = over.pace;
    }

    function newTest() {
      open = [];
      pressed = Infinity;
      unseen = 0;
      turned = 0;
      health = [];
      reads = { all: 0, bat: 0, last: 0, lastBat: 0 };
      clapped = 0;
      rockets = [];
      abandoned = false;
      hud.rows = [];
      hud.record = hud.advice = '';
      hud.results = hud.show = false;
      hud.placed = null;
      hud.board = stillToday(hud.board.at, Date.now(), hall) ? hud.board : emptyBoard;
      timer.poke();
      hud.side = sideNow();
      hud.way = play.way;
      hud.won = stopNow = false;
      const ball = play.follows ? 'slow' : settings.pace;
      const random = () => game.random();
      if (play.way === 'cup') {
        if (!play.cup || play.cup.state !== 'on') play.cup = newCup(ball, random);
        hud.target = play.cup.totals[play.cup.match]!;
      } else hud.target = play.way === 'chase' ? chaseTarget(ball, random) : null;
      over = new Over(
        {
          side: hud.side,
          pace: ball,
          delay: body ? (habit ?? settings.delay) : 0,
          assist: play.assist,
          ...(play.way === 'practice' ? { balls: Infinity } : {}),
        },
        {
          swing(off, inMs, stroke) {
            // Two or three readings a second: hands on their way back look like a swing. Nobody
            // wants to see him strike while the bowler still runs in.
            const early = over?.phase === 'wait' || over?.phase === 'runup';
            if (!(pace.slow && early)) view.swing(over, off, inMs, stroke);
          },
          release: () => game.playSound('whoosh', { volume: 0.3, rate: 0.8 }),
          bounce: () => game.playSound('thunk', { volume: 0.45, rate: 1.3 }),
          hit(r) {
            const clean = r.verdict === 'perfect';
            game.playSound('willow', { volume: clean ? 1 : 0.6, rate: clean ? 1 : 0.86 });
            if (clean) game.playSound('smack', { volume: 0.4 });
            if (r.runs === 6) {
              game.playSound('roar', { volume: 1 });
              rockets = bursts.map((b) => over!.clock + b.at * 1000);
            } else if (r.runs === 4) game.playSound('roar', { volume: 0.65, rate: 1.08 });
            else game.playSound('cheer', { volume: 0.3 });
            if (hud.way !== 'practice') game.addScore(r.runs);
          },
          result(r) {
            if (r.verdict === 'missed') game.playSound('groan', { volume: 0.55 });
            if (play.follows && over) over.pace = nextPace(over.pace, over.results);
            open.push({ n: r.n, until: r.arrival + r.delay + 1200 + over!.camera.ageMs });
            show(r);
            const said = hud.rows.at(-1)?.said;
            const shout = said && motiSays(r.runs, said.why);
            // The joke about mosquitoes is funny now and then, not after every ball.
            if (shout) moti.say(shout, { level: 'call', gapMs: shout === 'miss' ? 14_000 : 0 });
          },
        },
      );
      report();
    }

    game.onPlayerChange(({ previous }) => {
      if (previous === null) return;
      habit = null;
      stance.value = null;
      hud.side = 'right';
      forgetPlayer();
      suit();
    });
    game.onRoundStart(() => {
      wasPaused = lastCalled = false;
      newTest();
      moti.say(play.way === 'six' ? 'start' : play.way === 'practice' ? 'practice' : 'chase', {
        level: 'call',
      });
    });
    game.onAnyMove((m) => {
      if (m.type !== 'swing') return;
      // Before the test he shows at once that a swing was seen.
      if (game.phase !== 'playing') view.swing(null, null, null, m.stroke ?? m.hands ?? null);
    });
    game.onMove((m) => {
      if (!over) return;
      if (m.type === 'swing') {
        // The move comes before the frame that shows its swing: only its own words are right now.
        const first = m.power;
        const mine = () => {
          const live = game.player.batting?.swing;
          return live && live.id === m.id ? live : null;
        };
        over.swing({
          at: onTest(m.atMs),
          side: m.side,
          path: m.path ?? '',
          // A real bat says it best, but not on a slow camera; the hands always say it.
          stroke: () => (!pace.slow && m.stroke) || (mine()?.hands ?? m.hands ?? null),
          power: () => mine()?.power ?? first,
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
      if (body) over.camera = pace.read();
      over.advance(ms);
      if (body) {
        turned = Math.max(turned, player.batting?.turned ?? 0);
        habit = over.delay;
        countReadings();
      }
      healthAt += ms;
      if (healthAt > 1000 && game.health) {
        healthAt = 0;
        health.push(game.health);
      }
      if (hud.ball === over.balls && over.phase === 'wait' && !lastCalled)
        lastCalled = moti.say('lastBall', { level: 'call', waitMs: 1200 });
      if (over.phase !== 'runup') clapped = 0;
      else if (clapped < clapsAt.length && over.age >= clapsAt[clapped]!) {
        game.playSound('clap', {
          volume: 0.22 + 0.05 * clapped,
          rate: 0.96 + 0.08 * game.random(),
        });
        clapped++;
      }
      while (rockets.length && over.clock >= rockets[0]!) {
        rockets.shift();
        game.playSound('rocket', { volume: 0.4, rate: 0.9 + 0.3 * game.random() });
      }
      for (const b of open) show(over.results[b.n - 1]!);
      open = open.filter((b) => over!.clock < b.until);
      report();
      draw(ms);
      // A target that is passed ends the round, once the shot has been seen.
      const passed = hud.target !== null && over.runs > hud.target && over.phase !== 'shot';
      if (over.phase === 'done' || passed || stopNow) game.finish();
    });
    game.onAnyFrame((ms, player) => {
      pressed += ms;
      pace.update(player.batting?.readings.at(-1)?.t, performance.now());
      const side = player.batting?.side;
      if (side) stance.update(side, ms);
      // A hand was raised: another player, perhaps. Until the new stance shows, the last one stands.
      else if (player.batting) stance.value = null;
      hud.hands = hands.update(player.batting?.hands ?? 'no_body', ms);
      hud.bat = bat.update(pace.slow ? 'off' : (player.batting?.bat?.look ?? 'off'), ms);
      hud.sideKnown = settings.hand !== 'auto' || stance.value !== null;
      sayOnScreen();
      if (game.phase === 'playing') return;
      // The countdown is the time to take the stance: he turns with the player.
      if (game.phase === 'countdown' && over?.phase === 'wait') over.side = hud.side = sideNow();
      if (game.phase === 'paused') wasPaused = true;
      pausedMs = body && game.phase === 'paused' ? pausedMs + ms : 0;
      if (pausedMs > abandonMs) {
        pausedMs = 0;
        abandoned = true;
        game.finish();
        return;
      }
      if (game.phase === 'ready' || game.phase === 'finished') {
        hud.side = sideNow();
        // With the keyboard nobody is seen: the show starts when no key was pressed for a while.
        const here = body && player.hint === 'ok';
        const was = hud.show;
        hud.show = timer.update(ms, here);
        if (hud.show) {
          if (!was) demo.restart();
          hud.results = false;
          demo.advance(ms);
        }
      }
      draw(game.phase === 'paused' ? 0 : ms);
    });
    function countReadings() {
      const b = game.player.batting;
      const last = b?.readings.at(-1)?.t ?? 0;
      const lastBat = b?.bat?.readings.at(-1)?.t ?? 0;
      if (last > reads.last) reads.all++;
      if (lastBat > reads.lastBat) reads.bat++;
      reads.last = last;
      reads.lastBat = lastBat;
    }
    function draw(ms: number) {
      const between = game.phase === 'ready' || game.phase === 'finished';
      view.draw(ms, {
        over: hud.show ? demo.over : between && !hud.results ? null : over,
        side: hud.show ? demo.over.side : hud.side,
        preview: between && !hud.show,
        bat: hud.show || pace.slow ? null : game.player.batting?.bat,
      });
    }
    /** The big screen in the stadium: large enough to read from the back of a hall. */
    function sayOnScreen() {
      const top = bestOf(hud.board, listOf(settings.pace, play.follows, play.assist))[0]?.runs ?? 0;
      const now = hud.show ? demo.over : game.phase === 'ready' ? null : over;
      const last = now?.phase === 'shot' ? now.results.at(-1) : null;
      if (last && last.runs >= 4)
        view.say({
          small: hud.show ? 'SIX BALL CHALLENGE' : `${hud.runs} RUNS`,
          large: last.runs === 6 ? 'SIX!' : 'FOUR!',
          colour: last.runs === 6 ? '#ffd23c' : '#3cf0a0',
        });
      else if (now && !hud.show && game.phase !== 'finished')
        view.say({
          small: `PLAYER ${hud.board.next}`,
          large: `${hud.runs} ${hud.runs === 1 ? 'RUN' : 'RUNS'}`,
          colour: '#ffffff',
        });
      else if (top) view.say({ small: 'TOP SCORE TODAY', large: String(top), colour: '#ffd23c' });
      else view.say({ small: 'SIX BALL CHALLENGE', large: BRAND.caps, colour: '#ffffff' });
    }
    /** The score against its target, and the cup one match further. */
    function settle(runs: number) {
      if (hud.target === null) return;
      hud.won = runs > hud.target;
      if (hud.way === 'cup' && play.cup) play.cup = afterMatch(play.cup, runs);
    }
    function tellReport(o: Over) {
      const count = (runs: number) => o.results.filter((b) => b.runs === runs).length;
      const timed = o.results.filter((b) => b.verdict === 'perfect').length;
      const lost = hud.target !== null && !hud.won;
      game.report({
        mode: hud.way,
        level: levelOf(o.pace, play.follows),
        ended: abandoned ? 'left' : hud.way === 'practice' ? 'practice' : lost ? 'failed' : 'done',
        score: game.score,
        stats: {
          balls: o.results.length,
          runs: o.runs,
          sixes: count(6),
          fours: count(4),
          perfect: timed,
          missed: count(0),
          target: hud.target ?? 0,
          won: +hud.won,
          assist: +play.assist,
        },
      });
    }
    game.onRoundEnd(() => {
      if (!over) return;
      for (const b of open) show(over.results[b.n - 1]!);
      open = [];
      report();
      if (!abandoned) settle(over.runs);
      tellReport(over);
      if (abandoned) {
        // The player walked off: the start screen waits for the next one.
        hud.results = false;
        return;
      }
      hud.results = true;
      timer.poke();
      if (over.results.length === ballsInTest && hud.way !== 'practice' && body)
        learnDelay(over.delay);
      if (over.results.length === ballsInTest && hud.way === 'six') {
        const sixes = over.results.filter((r) => r.runs === 6).length;
        hud.placed = place(hud.board, {
          runs: over.runs,
          sixes,
          at: Date.now(),
          list: listOf(over.pace, play.follows, play.assist),
        });
        hud.board = hud.placed.board;
        saveBoard(device(), hud.board);
      }
      const balls = hud.rows.map((r) => ({ result: r.result, said: r.said }));
      hud.advice = balls.length ? advice(balls) : '';
      hud.record = recordText({
        bat: hud.bat === 'off' || !reads.all ? null : Math.min(1, reads.bat / reads.all),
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
      const end =
        hud.target === null
          ? 'done'
          : play.cup?.state === 'won'
            ? 'cupWon'
            : hud.won
              ? 'won'
              : 'lost';
      moti.say(end, { level: 'must', waitMs: 4000 });
    });

    const stopStyle = watch(() => ({ ...game.style }), suit);
    // The kit reads swings with the hand that was chosen on the start screen.
    let told: string | null = null;
    game.onAnyFrame(() => {
      if (told === settings.hand) return;
      told = settings.hand;
      game.setBattingSide(settings.hand === 'auto' ? null : settings.hand);
    });
    Object.assign(hud, {
      rows: [],
      record: '',
      advice: '',
      runs: 0,
      ball: 1,
      phase: 'wait',
    });
    draw(0);
    return () => {
      window.removeEventListener('keydown', poke, true);
      window.removeEventListener('pointerdown', poke, true);
      moti.dispose();
      view.dispose();
      stopStyle();
      actions.stop = () => undefined;
      letVisitorsChoose(false);
    };
  },
});
