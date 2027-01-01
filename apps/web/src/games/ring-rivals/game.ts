import { defineGame, exhibition } from '@mp/game-kit';
// One copy of each sound that another game has already.
import whoosh from '../wall-volley/art/whoosh.ogg';
import cheer from '../wall-volley/art/cheer.ogg';
import crowd from '../cricket/sounds/crowd.ogg';
import roar from '../cricket/sounds/roar.ogg';
import groan from '../cricket/sounds/groan.ogg';
import bell from './sounds/bell.wav';
import hit from './sounds/hit.wav';
import guard from './sounds/guard.wav';
import windup from './sounds/windup.wav';
import off from './sounds/off.wav';
import charged from './sounds/charged.wav';
import dodge from './sounds/dodge.wav';
import { landsAfter } from './boxer';
import { Fight, breakMs, type FightEvent, type Hit } from './fight';
import { hud, type Said } from './hud';
import { ring } from './ring';
import { levelOf, rivalFor, rivals, suited, type Answer, type Blow } from './rivals';
import { loadRecords, noRecords, saveRecords, withResult } from './store';
import { w, type RingWord } from './words';
import RingHUD from './RingHUD.vue';

/** A round nobody comes back to ends after this long, so that the next player can start. */
const abandonMs = 10_000;
/** The camera may lose the player for a moment; then the fight waits. */
const lostMs = 350;
/** Every blow sounds different before it comes. */
const pitch: Readonly<Record<Blow, number>> = { hook: 1, straight: 1.3, sweep: 0.72 };
const nextTime: Readonly<Record<Answer, RingWord>> = {
  duck: 'nextDuck',
  dodge: 'nextDodge',
  jump: 'nextJump',
};
const hitWords: readonly RingWord[] = ['hit1', 'hit2', 'hit3', 'hit4'];

export default defineGame({
  compactHud: true,
  overlay: RingHUD,
  async setup(game) {
    void game.loadSounds({
      whoosh,
      cheer,
      roar,
      groan,
      bell,
      hit,
      guard,
      windup,
      off,
      charged,
      dodge,
    });
    void game.setMusic(crowd);
    const body = game.cameraControls === true;
    const view = await ring(game.stage, () => game.random());
    // A hall's visitors start from nothing and leave nothing behind.
    const hall = exhibition.on;
    hud.records = hall ? noRecords : loadRecords();
    if (hall || game.style.level) hud.rival = rivalFor(game.style.level);
    hud.result = null;
    hud.said = hud.cue = null;
    let fight: Fight | null = null;
    let shown = hud.rival;
    await view.rival(shown);
    let unseen = 0;
    let pausedMs = 0;
    let abandoned = false;
    let wasPaused = false;
    /** The robot fights more gently than usual, as the player asked: no record of it is kept. */
    let gentle = false;
    let saidFor = 0;
    let count = 0;
    /** Sounds that wait for the glove to land. */
    let soon: { in: number; run: () => void }[] = [];

    function say(text: string, sub: string, tone: Said['tone'], ms = 1100) {
      hud.said = { n: ++count, text, sub, tone };
      saidFor = ms;
    }
    function on(e: FightEvent) {
      view.on(e);
      switch (e.type) {
        case 'round':
          game.playSound('bell', { volume: 0.7 });
          say(w('round', { n: e.n }), e.n === 1 ? w('waitGlow') : '', 'plain', 1400);
          break;
        case 'windup':
          hud.cue = e.attack.answer;
          hud.said = null;
          game.playSound('windup', { volume: 0.5, rate: pitch[e.attack.blow] });
          break;
        case 'strike':
          game.playSound('whoosh', { volume: 0.6, rate: 0.85 });
          break;
        case 'avoided':
          hud.cue = null;
          game.addScore(e.points);
          game.playSound('dodge', { volume: 0.55 });
          say(w('missedYou'), w('nowPunch'), 'good');
          break;
        case 'hurt':
          hud.cue = null;
          game.playSound('guard', { volume: 0.9, rate: 0.75 });
          game.playSound('groan', { volume: 0.35 });
          say(w('ouch'), w(nextTime[e.attack.answer]), 'bad', 1500);
          break;
        case 'hit': {
          game.addScore(e.points);
          const big = e.how === 'power';
          const volume = e.how === 'blocked' ? 0.45 : big ? 1 : 0.8;
          soon.push({
            in: landsAfter * 1000,
            run: () => {
              game.playSound(e.how === 'blocked' ? 'guard' : 'hit', {
                volume,
                rate: (big ? 0.7 : 0.94) + 0.12 * game.random(),
              });
              if (big) game.playSound('roar', { volume: 0.8 });
              else if (e.run > 0 && e.run % 5 === 0) game.playSound('cheer', { volume: 0.5 });
            },
          });
          if (big) say(w('power'), `+${e.points}`, 'power', 1500);
          else if (e.how === 'clean')
            say(
              w(hitWords[(e.run - 1) % hitWords.length]!),
              e.run > 1 ? w('inRow', { points: e.points, n: e.run }) : `+${e.points}`,
              'good',
            );
          else say(w('blocked'), w('waitMiss'), 'plain', 700);
          break;
        }
        case 'charged':
          soon.push({ in: 200, run: () => game.playSound('charged', { volume: 0.6 }) });
          break;
        case 'break':
          hud.cue = hud.said = null;
          game.playSound('bell', { volume: 0.7 });
          game.playSound('cheer', { volume: 0.35 });
          break;
        case 'down':
          hud.cue = null;
          if (e.winner === 'you') {
            say(w('knockout'), w('switchesOff', { name: rivals[hud.rival].name }), 'power', 3000);
            soon.push({ in: 420, run: () => game.playSound('off', { volume: 0.8 }) });
            soon.push({ in: 1000, run: () => game.playSound('roar', { volume: 1 }) });
          } else {
            say(w('noEnergy'), w('nextTime'), 'bad', 3000);
            game.playSound('groan', { volume: 0.7 });
          }
          break;
        case 'over':
          game.addScore(e.result.score - game.score);
          hud.result = e.result;
          break;
      }
    }

    game.onPlayerChange(({ previous }) => {
      if (previous === null) return;
      hud.result = null;
      hud.rival = rivalFor(game.style.level);
      if (hall) hud.records = noRecords;
    });
    game.onRoundStart(() => {
      wasPaused = false;
      soon = [];
      unseen = 0;
      abandoned = false;
      hud.result = null;
      hud.said = hud.cue = null;
      hud.top = false;
      const own = suited(rivals[hud.rival], game.style);
      gentle = own !== null;
      fight = new Fight(own ?? rivals[hud.rival], () => game.random(), on);
      fight.begin();
      report();
    });
    game.onAnyMove((m) => {
      if (game.phase !== 'countdown') return;
      if (m.type === 'punch')
        view.shadowbox(m.hand, m.direction === 'forward' ? 'straight' : m.direction);
      if (m.type === 'kick') view.shadowbox(m.leg, 'kick');
    });
    game.onMove((m) => {
      if (!fight) return;
      const strikeWith = (hand: 'left' | 'right', h: Hit) => {
        const before = fight!.score;
        fight!.punch(h, hand);
        // Nothing to hit right now: the arm goes out all the same.
        if (fight!.score === before && fight!.phase !== 'down') view.shadowbox(hand, h);
      };
      if (m.type === 'duck') fight.answer('duck');
      else if (m.type === 'dodge') fight.answer('dodge');
      else if (m.type === 'jump') fight.answer('jump');
      else if (m.type === 'kick') strikeWith(m.leg, 'kick');
      else if (m.type === 'punch')
        // The keyboard knows only straight punches; every other one is a hook there.
        strikeWith(
          m.hand,
          m.direction === 'forward'
            ? !body && m.hand === 'left'
              ? 'side'
              : 'straight'
            : m.direction,
        );
    });
    game.onFrame((ms, player) => {
      if (!fight) return;
      if (wasPaused) {
        wasPaused = false;
        fight.resume();
      }
      unseen = body && player.hint !== 'ok' ? unseen + ms : 0;
      if (unseen > lostMs) return draw(0);
      if (player.ducking) fight.answer('duck');
      if (player.dodging) fight.answer('dodge');
      if (player.airborne) fight.answer('jump');
      fight.advance(ms);
      if (saidFor > 0 && (saidFor -= ms) <= 0) hud.said = null;
      play(ms);
      report();
      draw(ms);
      if (fight.phase === 'over') game.finish();
    });
    game.onAnyFrame((ms) => {
      if (game.phase === 'playing') return;
      if (shown !== hud.rival) {
        shown = hud.rival;
        void view.rival(shown).catch((err) => console.warn('[ring-rivals] robot not loaded:', err));
      }
      if (game.phase === 'paused') wasPaused = true;
      pausedMs = body && game.phase === 'paused' ? pausedMs + ms : 0;
      if (pausedMs > abandonMs) {
        pausedMs = 0;
        abandoned = true;
        game.finish();
        return;
      }
      if (game.phase === 'finished') play(ms);
      draw(game.phase === 'paused' ? 0 : ms);
    });
    function play(ms: number) {
      const due = soon.filter((s) => (s.in -= ms) <= 0);
      soon = soon.filter((s) => s.in > 0);
      for (const s of due) s.run();
    }
    function report() {
      if (!fight) return;
      hud.phase = fight.phase;
      hud.round = fight.round;
      hud.left = Math.ceil(fight.left / 1000);
      hud.you = fight.you;
      hud.robot = fight.robot;
      hud.meter = fight.meter;
      hud.score = fight.score;
      hud.rest = fight.phase === 'break' ? Math.ceil((breakMs - fight.age) / 1000) : 0;
    }
    function draw(ms: number) {
      const p = game.phase;
      view.draw(ms, {
        scene:
          p === 'finished' && hud.result
            ? 'result'
            : p === 'ready' || p === 'finished'
              ? 'menu'
              : 'fight',
        phase: fight?.phase ?? 'ring',
        player: game.player,
        copies: body,
      });
    }
    game.onRoundEnd(() => {
      hud.said = hud.cue = null;
      const { result } = hud;
      game.report({
        mode: hud.rival,
        level: levelOf(hud.rival),
        ended: !result ? 'left' : result.won ? 'done' : 'failed',
        score: game.score,
        stats: {
          won: +(result?.won ?? false),
          knockout: +(result?.knockout ?? false),
          landed: result?.landed ?? 0,
          avoided: result?.avoided ?? 0,
          attacks: result?.attacks ?? 0,
          bestRun: result?.bestRun ?? 0,
          gentle: +gentle,
        },
      });
      if (abandoned || !result) {
        // The player walked off: the start screen waits for the next one.
        hud.result = null;
        return;
      }
      // A gentler robot can be beaten too, but its points are of another fight.
      const counts = gentle ? 0 : result.score;
      const { top, records } = withResult(hud.records, hud.rival, counts, result.won);
      hud.top = top;
      hud.records = records;
      if (!hall) saveRecords(records);
    });
    return () => view.dispose();
  },
});
