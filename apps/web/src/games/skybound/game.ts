import { watch } from 'vue';
import {
  createMoti,
  defineGame,
  exhibition,
  inWords,
  type BodyState,
  type PlayLevel,
} from '@mp/game-kit';
import { Run, cameraDelay, resumeClear, type Course, type Entity, type Effect } from './run';
import { world } from './world';
import {
  courseChoice,
  easy,
  mode,
  modeFor,
  movesFor,
  party,
  partyRemembered,
  practice,
  who,
} from './mode';
import { Demo } from './demo';
import { lines } from './lines';
import { IdleTimer } from './party';
import { nextPlayer, partyState, recordRound } from './partyStore';
import { voiceClips } from './voice';
import SkyHUD from './SkyHUD.vue';
import { coinWavBytes } from './optimise';
import theme from './art/pursuit.ogg';
import foot from './art/foot.ogg';
import rush from './art/fanfare.ogg';
import crash from './art/crash.ogg';
import gust from './art/wind.ogg';
import land from './art/thud.ogg';
import { bestKeyOf, type Kind } from './bests';
import { doneIn, reached as reachedIn, type Mission } from './missions';
import { finishRun, progressState, startGoals } from './progress';
import { fill, words } from './words';

/** Seated: a lean moves the shoulders less than a step does. */
const leanReach = 1.7;
/** A paused round nobody comes back to ends after this long, so the next player can start. */
const abandonMs = 12_000;
/** Party: the player has left the results screen this long: a new player gets a fresh name. */
const leftMs = 2_500;
/** A wrist above the nose. The kit's own `raised` is silent while the start is held. */
function handUp({ joints }: BodyState): boolean {
  const nose = joints?.nose;
  if (!nose?.visible) return false;
  return [joints!.leftWrist, joints!.rightWrist].some((w) => w.visible && w.y < nose.y - 10);
}
function personalBest(key: string) {
  try {
    return Math.max(0, Number(localStorage.getItem(key)) || 0);
  } catch {
    return 0;
  }
}
export default defineGame({
  compactHud: true,
  overlay: SkyHUD,
  async setup(game) {
    // The coin is synthesised in code (optimise.ts); the rest are sampled.
    void game.loadSounds({ coin: coinWavBytes(), foot, rush, crash, gust, land });
    void game.setMusic(theme);
    const view = await world(game.stage);
    const moti = createMoti({ lines, clips: voiceClips, muted: () => game.muted });
    /** Metres called out in this run. */
    let called = 0;
    // A hall gets the easy course, without the party's names and photos. What its visitors reach
    // is not this device's own record: the kit keeps the day's best there.
    const hall = exhibition.on;
    const bests = new Map<string, number>();
    const bestOf = (kind: Kind): number => {
      const key = bestKeyOf(kind);
      if (!bests.has(key)) bests.set(key, hall ? 0 : personalBest(key));
      return bests.get(key)!;
    };
    let nextStep = 0,
      steps = 0,
      reported = '',
      newRecord = false;
    const body = game.cameraControls === true;
    /** The camera saw no jump where one was needed: that helps more than a joke about the fall. */
    const crashed = () =>
      body && r.missed === 'unseen' && r.hit !== 'overhang'
        ? moti.say('noJumpSeen', { level: 'call', gapMs: 12_000 })
        : moti.say('crash', { level: 'call', gapMs: 8000 });
    const signal = (effect: Effect, o?: Entity) => {
      view.signal(effect, r, o);
      const pan = r.x * 0.22;
      switch (effect) {
        case 'coin':
          game.playSound('coin', {
            volume: 0.46,
            rate: [1, 1.12, 1.26, 1.5, 1.68, 2][(r.coins - 1) % 6],
            pan,
          });
          break;
        case 'rush':
          game.playSound('rush', { volume: 0.68 });
          moti.say('rush', { gapMs: 30_000 });
          break;
        case 'launch':
          game.playSound('gust', { rate: 1.33, volume: 0.51 });
          break;
        case 'slide':
          game.playSound('gust', { rate: 0.62, volume: 0.69 });
          break;
        case 'dodge':
          game.playSound('gust', { rate: 1.92, volume: 0.31, pan });
          break;
        case 'impact':
          game.playSound('crash', { volume: 1, rate: 0.88, pan });
          crashed();
          break;
        case 'fall':
          game.playSound('gust', { rate: 0.32 });
          crashed();
          break;
        case 'checkpoint':
          view.reset();
          game.showMessage(inWords(words.checkpoint), 1600);
          moti.say('checkpoint', { level: 'call' });
          break;
        case 'land':
          game.playSound('land', { volume: 0.44, pan });
          break;
      }
    };
    const { level } = game.style;
    mode.value =
      !hall && partyRemembered()
        ? 'party'
        : level
          ? modeFor(level)
          : body || hall
            ? 'easy'
            : 'full';
    courseChoice.moves = movesFor(game.style);
    courseChoice.checkpoints = false;
    progressState.on = !hall;
    /** What the start screen and the player's own style make of the course. */
    const course = (): Course => {
      const { moves, checkpoints } = courseChoice;
      const { slower, longerWindows, biggerTargets } = game.style;
      return {
        noJump: moves === 'noJump' || moves === 'seated',
        noSquat: moves === 'noSquat' || moves === 'seated',
        ...(slower ? { pace: 0.8 } : {}),
        forgiving: longerWindows || biggerTargets,
        mix: mode.value === 'advanced',
        checkpoints: checkpoints && (mode.value === 'full' || mode.value === 'advanced'),
        adapt: game.style.level === 'adaptive' && easy.value,
      };
    };
    const kindOf = (c: Course): Kind => {
      const levels: Partial<Record<typeof mode.value, PlayLevel>> = {
        full: 'normal',
        advanced: 'advanced',
      };
      return {
        level: levels[mode.value] ?? (c.adapt ? 'adaptive' : 'easy'),
        gentle: !!(c.noJump || c.noSquat || c.pace || c.forgiving),
      };
    };
    const seated = () => courseChoice.moves === 'seated';
    view.setNight(party.value);
    const newRun = () =>
      new Run(game.random, signal, body, practice.value, easy.value, party.value, course());
    let r = newRun();
    /** The list of the run that was started; the mode may change on the screen after it. */
    let kind = kindOf(r.course);
    /** Goals called out in this run. */
    let goalsCalled: readonly Mission[] = [];
    // Party: nobody around for a while plays a demo run to draw people in. It makes no sounds.
    const idle = new IdleTimer(hall ? 8000 : undefined);
    let hallDemo = false;
    /** Nobody came back to a paused round. */
    let abandoned = false;
    const demo = new Demo(game.random, (effect, o) => view.signal(effect, demo.run, o));
    let pausedMs = 0,
      awayMs = 0,
      tick = 0;
    /** The round stood still: the way is made clear as soon as it counts down again. */
    let wasPaused = false;
    function resume() {
      if (!wasPaused) return;
      wasPaused = false;
      // Not over the edge of a gap: that fall goes on as it began.
      if (!r.hit) r.clearAhead(resumeClear);
      view.draw(r, 0);
    }
    const poke = () => idle.poke();
    /** While the party asks for a photo, a raised hand is the answer and starts no round. */
    let holding = false;
    const asks = () => ['ask', 'smile'].includes(partyState.greet.step);
    function holdStart(on: boolean) {
      if (holding === on) return;
      holding = on;
      if (on) game.studio.open();
      else game.studio.close();
    }
    window.addEventListener('keydown', poke, true);
    window.addEventListener('pointerdown', poke, true);
    function report() {
      const cue = r.cue;
      const values = {
        cue: cue?.action ?? '',
        timing: cue?.timing ?? '',
        best: bestOf(game.phase === 'ready' ? kindOf(course()) : kind),
        practice: +r.practice,
        easy: +r.easy,
        record: +newRecord,
        metres: Math.floor(r.distance),
        coins: r.coins,
        charge: r.charge,
        rush: Math.ceil(r.rush * 10),
        hit: r.hit ?? '',
        clears: r.clears,
        party: +r.party,
        left: r.party ? Math.ceil(r.timeLeft) : '',
        stumbles: r.stumbles,
        missed: r.missed ?? '',
        lives: r.lives ?? '',
        abandoned: +abandoned,
      };
      const key = Object.values(values).join('/');
      if (key === reported) return;
      reported = key;
      game.setPanel(Object.entries(values).map(([key, value]) => ({ key, label: key, value })));
    }
    function reset() {
      r = newRun();
      kind = kindOf(r.course);
      goalsCalled = [];
      abandoned = false;
      startGoals();
      view.setLight(hall ? 'sky' : progressState.data.light);
      view.reset();
      newRecord = false;
      nextStep = steps = called = 0;
      report();
    }
    game.onRoundStart(() => {
      wasPaused = false;
      idle.poke();
      partyState.attract = false;
      partyState.results = false;
      tick = 0;
      reset();
      game.setLevel(r.practice ? null : r.easy ? 'easy' : 'normal');
      moti.say('run', { level: 'call' });
    });
    game.onMove((m) => {
      const late = body ? cameraDelay(performance.now(), m.timestampMs, m.inferenceMs) : 0;
      if (m.type === 'dodge') {
        // With a camera the lane follows where the player stands instead.
        if (!body) r.input(m.side);
      } else if (m.type === 'duck') r.input('slide', late);
      else if (m.type === 'jump') r.input('jump', late);
    });
    game.onFrame((ms, player) => {
      resume();
      if (body && player.hint === 'ok') r.steer(player.sideways * (seated() ? leanReach : 1));
      const dt = ms * 0.001;
      r.advance(dt);
      if (!r.hit && r.time >= nextStep && !r.slide && r.y === 0) {
        game.playSound('foot', {
          volume: 0.27,
          rate: steps % 2 ? 1.12 : 0.94,
          pan: steps++ % 2 ? 0.17 : -0.17,
        });
        nextStep = r.time + Math.PI / (14.6 + (r.speed - 12) * 0.54);
      }
      if (r.distance >= 500 && called < 500) {
        called = 500;
        moti.say('far', { waitMs: 1500 });
      } else if (r.distance >= 1000 && called < 1000) {
        called = 1000;
        moti.say('veryFar', { waitMs: 1500 });
      }
      if (progressState.on && !r.practice && !r.party) {
        const now = reachedIn(progressState.data.done, doneIn(r));
        if (now.length > goalsCalled.length) {
          const goal = now.find((m) => !goalsCalled.includes(m))!;
          const name = fill(inWords(words[`goal${goal.stat}`]), goal.goal);
          game.showMessage(fill(inWords(words.missionDone), name), 1800);
          moti.say('mission', { gapMs: 6000 });
          goalsCalled = now;
        }
      }
      if (r.score > game.score) game.addScore(r.score - game.score);
      view.draw(r, dt);
      // Party: the last five seconds tick.
      const left = Math.ceil(r.timeLeft);
      if (left <= 5 && left > 0 && left !== tick) {
        tick = left;
        game.playSound('tick', { volume: 0.6 });
      }
      report();
      if (r.done) game.finish();
    });
    game.onAnyFrame((ms, player) => {
      const dt = ms * 0.001;
      const phase = game.phase;
      if (phase === 'paused') wasPaused = true;
      else if (phase === 'countdown') resume();
      partyState.lite = game.stage.isLowDetail();
      partyState.hand = body && handUp(player);
      // The hand that said yes comes down before a hand can start the round.
      if (holding && !asks() && !partyState.hand) holdStart(false);
      // A round paused because the player walked off ends after a while (score kept).
      pausedMs = body && phase === 'paused' ? pausedMs + ms : 0;
      if (pausedMs > abandonMs) {
        pausedMs = 0;
        abandoned = true;
        game.finish();
        return;
      }
      if (!party.value) {
        partyState.attract = false;
        const demoNow =
          hall && phase === 'ready' && idle.update(ms, body && player.hint !== 'no_body');
        if (demoNow) {
          if (!hallDemo) view.reset();
          view.draw(demo.advance(dt), dt);
        } else {
          if (hallDemo) reset();
          if (phase === 'ready') view.draw(r, dt, true);
        }
        hallDemo = demoNow;
        return;
      }
      const waiting = phase === 'ready' || phase === 'finished';
      const present = body && player.hint !== 'no_body';
      // Someone new steps up after the last player left the results screen.
      awayMs = body && phase === 'finished' && !present ? awayMs + ms : 0;
      if (awayMs > leftMs && partyState.results) {
        nextPlayer();
        reset();
      }
      const was = partyState.attract;
      partyState.attract = waiting && idle.update(ms, present);
      if (partyState.attract) {
        if (!was) view.reset();
        view.draw(demo.advance(dt), dt);
      } else if (was) {
        // Back from the demo: a fresh title screen for whoever is there.
        nextPlayer();
        reset();
        view.draw(r, 0, true);
      } else if (phase === 'ready' || (phase === 'finished' && !partyState.results)) {
        view.draw(r, dt, true);
      }
    });
    game.onRoundEnd(() => {
      game.report({
        mode: mode.value,
        level: kind.level,
        // An endless run always ends with a crash: that is how it is done.
        ended: abandoned ? 'left' : r.practice ? 'practice' : 'done',
        score: game.score,
        stats: {
          metres: Math.floor(r.distance),
          coins: r.coins,
          clears: r.clears,
          stumbles: r.stumbles,
          walls: r.bestWalls,
          jumps: r.jumps,
          slides: r.slides,
          rushes: r.rushes,
          gentle: +kind.gentle,
          checkpoints: +(r.lives !== null),
        },
      });
      if (r.party) {
        const last = recordRound({
          score: game.score,
          metres: r.distance,
          coins: r.coins,
          stumbles: r.stumbles,
        });
        game.playSound(last.highScore ? 'rush' : 'win', { volume: last.highScore ? 0.8 : 0.5 });
        moti.say(last.highScore ? 'best' : 'again', { level: 'must', waitMs: 3000 });
        report();
        return;
      }
      if (abandoned) return report(); // the start screen waits for the next player
      // A practice run has no obstacles, and with checkpoints a crash costs little: no record.
      const metres = Math.floor(r.distance);
      if (!r.practice && r.lives === null && metres > bestOf(kind)) {
        newRecord = true;
        bests.set(bestKeyOf(kind), metres);
        try {
          if (!hall) localStorage.setItem(bestKeyOf(kind), String(metres));
        } catch {
          /* Private sessions still keep a local best. */
        }
      }
      if (!r.practice && progressState.on) finishRun(doneIn(r));
      if (!r.practice) moti.say(newRecord ? 'best' : 'again', { level: 'must', waitMs: 3000 });
      report();
    });
    game.onPlayerChange(({ previous }) => {
      if (previous === null) return;
      courseChoice.moves = movesFor(game.style);
      courseChoice.checkpoints = false;
      if (hall) mode.value = 'easy';
      // The name and the photo of the last player go; scores on the board stay.
      if (party.value) nextPlayer();
    });
    startGoals();
    view.setLight(hall ? 'sky' : progressState.data.light);
    report();
    view.draw(r, 0, true);
    const stopStyle = watch(
      () => ({ ...game.style }),
      (style, old) => {
        courseChoice.moves = movesFor(style);
        if (style.level !== old.level && style.level && !party.value)
          mode.value = modeFor(style.level);
      },
    );
    /** The start screen shows the best of the course that is chosen on it. */
    const stopChoice = watch([mode, courseChoice, () => progressState.data.light], () => {
      view.setLight(hall ? 'sky' : progressState.data.light);
      if (game.phase === 'ready') report();
    });
    // Switching party mode on or off between rounds shows that mode's start screen at once.
    const stopAsk = watch(
      () => partyState.greet.step,
      (step, was) => {
        if (asks()) holdStart(true);
        // Broken off, for example by the start button: nothing may hold that start.
        else if (step === 'idle') holdStart(false);
        else if (was !== 'smile' && was !== 'ask') holdStart(false);
      },
      { flush: 'sync' },
    );
    const stopWatch = watch(party, () => {
      view.setNight(party.value);
      if (game.phase !== 'ready' && game.phase !== 'finished') return;
      idle.poke();
      partyState.attract = false;
      nextPlayer();
      reset();
      view.draw(r, 0, true);
    });
    // The start screens show the chosen runner at once; a failed load keeps the one there is.
    const stopRunner = watch(who, (id) => {
      idle.poke();
      view.setRunner(id).then(
        () => (game.phase === 'ready' ? view.draw(r, 0, true) : undefined),
        () => (who.value = id === 'man' ? 'woman' : 'man'),
      );
    });
    // "Next player" on the results screen: show the start screen with a fresh runner.
    const stopResults = watch(
      () => partyState.results,
      (on) => {
        if (on || game.phase !== 'finished') return;
        reset();
        view.draw(r, 0, true);
      },
    );
    return () => {
      moti.dispose();
      stopWatch();
      stopStyle();
      stopChoice();
      stopAsk();
      holdStart(false);
      stopResults();
      stopRunner();
      window.removeEventListener('keydown', poke, true);
      window.removeEventListener('pointerdown', poke, true);
    };
  },
});
