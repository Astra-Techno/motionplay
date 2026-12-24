import { defineGame, getVoice, nameFromSpeech } from '@mp/game-kit';
import { arena } from './arena';
import { Rally, courtX, courtHalf, type Effect, type Vec } from './rally';
import { NO_POSE, readPose, shotsOf, type PoseRead } from './poses';
import { actions, hud, loadBest, saveBest } from './hud';
import { Announcer } from './announcer';
import { Guide } from './guide';
import { Usher } from './usher';
import { Practice } from './practice';
import { createSpeaker, playClip } from './speaker';
import { voiceClips } from './voiceClips';
import { settings } from './settings';
import {
  addPlayer,
  current,
  isUnnamed,
  markPractised,
  nameCurrent,
  needsPractice,
  recordTurn,
  turnState,
} from './turnStore';
import VolleyHUD from './VolleyHUD.vue';
import pok from './art/pok.wav';
import smack from './art/smack.wav';
import thunk from './art/thunk.wav';
import chime from './art/chime.wav';
import cheer from './art/cheer.wav';
import whoosh from './art/whoosh.wav';
import playerUrl from './art/player.bin?url';
import { parseModel, type PlayerModel } from './model';

/** Endless Rally: keep the rally going for two minutes; three missed balls end it sooner. */
export const roundSeconds = 120;
/** Keyboard: a tapped arrow moves this far; held, the player runs. */
const keyStep = 1.1;
const keyRun = 5;
/** Keyboard: how long a key's shot shows on the character. */
const keyShow = 0.35;

/** The Blender-made player; null (simple shapes) if it cannot be loaded. */
async function loadPlayer(): Promise<PlayerModel | null> {
  try {
    const response = await fetch(playerUrl);
    if (!response.ok) throw new Error(String(response.status));
    return parseModel(await response.arrayBuffer());
  } catch (err) {
    console.warn('[wall-volley] player model not loaded, using simple shapes:', err);
    return null;
  }
}

export default defineGame({
  // The game keeps its own clock: practice does not use up the round.
  compactHud: true,
  overlay: VolleyHUD,
  async setup(game) {
    void game.loadSounds({ pok, smack, thunk, chime, cheer, whoosh });
    const body = game.cameraControls === true;
    const view = arena(game.stage, await loadPlayer());
    let best = loadBest();
    // ---- The voice.
    const deviceVoice = getVoice();
    const speaker = createSpeaker({
      voice: deviceVoice,
      clips: voiceClips,
      choice: () => settings.voice,
      muted: () => game.muted,
      play: playClip,
    });
    const voice = new Announcer(speaker.speak, speaker.stop, () => performance.now());
    const guide = new Guide(voice);
    const usher = new Usher(voice);
    let practice: Practice | null = null;
    /** Practice begins with the round's first frame, after the 3-2-1. */
    let practiceNext = false;
    let leftMs = roundSeconds * 1000;
    let wasPaused = false;
    let voiceCheckMs = 0;
    // Big moments play in slow motion for a moment (not with reduced motion).
    let slowMs = 0,
      lastSlow = -10_000,
      now = 0;
    const slowDown = (ms: number) => {
      if (game.stage.reducedMotion || now - lastSlow < 2500) return;
      slowMs = ms;
      lastSlow = now;
    };
    const sound = (effect: Effect, at?: Vec) => {
      view.signal(effect, at);
      if (practice) practice.signal(effect);
      else if (game.phase === 'playing') guide.signal(effect, r, best);
      const pan = at ? Math.max(-1, Math.min(1, at.x / 5)) : 0;
      switch (effect) {
        case 'hit':
          game.playSound('pok', { volume: 0.7, rate: 0.95 + game.random() * 0.1, pan });
          break;
        case 'perfect':
          game.playSound('pok', { volume: 0.85, rate: 1.12, pan });
          game.playSound('good', { volume: 0.35, pan });
          break;
        case 'smash':
          game.playSound('smack', { volume: 0.95, pan });
          game.playSound('whoosh', { volume: 0.55, pan });
          slowDown(260);
          break;
        case 'wall':
          game.playSound('thunk', { volume: 0.55, rate: 0.9 + game.random() * 0.2, pan });
          break;
        case 'target':
          game.playSound('chime', { volume: 0.75, pan });
          game.playSound('cheer', { volume: 0.35, rate: 0.95 + game.random() * 0.1 });
          slowDown(320);
          break;
        case 'gold':
          game.playSound('chime', { volume: 0.85, rate: 1.26, pan });
          game.playSound('good', { volume: 0.4, pan });
          game.playSound('cheer', { volume: 0.5, rate: 1.05 });
          slowDown(420);
          break;
        case 'miss':
          game.playSound('warn', { volume: 0.6, pan });
          break;
        case 'floor':
          game.playSound('thunk', { volume: 0.3, rate: 0.7, pan });
          break;
        case 'combo':
          game.playSound('win', { volume: 0.45 });
          game.playSound('cheer', { volume: 0.55 });
          break;
        case 'level':
          game.playSound('win', { volume: 0.45 });
          break;
      }
    };
    let r = new Rally(game.random, sound);
    let goalKey = 0,
      holdMs = 0,
      lastSide: 'left' | 'right' | null = null;
    const keyPose = { set: 0, bump: 0, dig: 0 };
    let pose: PoseRead = NO_POSE;

    function report() {
      hud.score = r.score;
      hud.level = r.level;
      hud.rally = r.rally;
      hud.best = Math.max(best, r.bestRally);
      hud.lives = r.lives;
      hud.left = Math.max(0, Math.ceil(leftMs / 1000));
      hud.lesson = practice?.lesson ?? null;
      hud.lessonNumber = practice?.number ?? 0;
      const cue = r.cue;
      hud.cueShot = cue?.shot ?? null;
      hud.cueMove = cue?.move ?? null;
      hud.cueNow = cue?.now ?? false;
      if (hud.pops.at(-1)?.id !== r.pops.at(-1)?.id) hud.pops = r.pops.slice();
      hud.bestRally = r.bestRally;
      hud.hits = r.hits;
      hud.perfects = r.perfects;
      hud.smashes = r.smashes;
      hud.targets = r.targetsHit;
    }
    function newRally() {
      practice = null;
      r = new Rally(game.random, sound);
      guide.startRound();
      leftMs = roundSeconds * 1000;
    }
    function startPractice() {
      practiceNext = false;
      let first = true;
      practice = new Practice(r, {
        teach: (lesson, again) => {
          guide.teach(lesson, again, first);
          first = false;
        },
        praise: () => guide.praiseLesson(),
      });
    }
    function endPractice() {
      markPractised(hud.player);
      newRally();
      guide.realGame();
      report();
    }
    actions.skipPractice = () => practice?.skip();

    // ---- Names for taking turns: asked out loud, heard once; a miss keeps "Player 3".
    let asking = 0;
    async function askName() {
      if (!deviceVoice.canListen()) return;
      const run = ++asking;
      const live = () => run === asking;
      turnState.asking = 'asking';
      await voice.sayAndWait('askName');
      if (!live()) return;
      turnState.asking = 'listening';
      const name = nameFromSpeech(await deviceVoice.listen({ ms: 5000 }));
      if (!live()) return;
      turnState.asking = name ? 'idle' : 'missed';
      if (!name) return;
      nameCurrent(name);
      await voice.sayAndWait('hello', name);
    }
    function stopAsking() {
      asking++;
      turnState.asking = 'idle';
      voice.hush();
    }
    /** New players are asked once by themselves; after that with the button. */
    const asked = new Set<string>();
    actions.askName = () => void askName();
    actions.tryVoice = () => {
      hud.voice = speaker.status();
      voice.say('raiseHand', { level: 'must' });
    };
    let farewell = 0;
    /** After a round: how it went, then whose turn it is. */
    async function sayResult(newBest: boolean) {
      const run = ++farewell;
      const last = settings.turns ? turnState.last : null;
      await voice.sayAndWait(newBest ? 'best' : 'wellDone');
      if (run !== farewell) return;
      if (last?.leads) await voice.sayAndWait('topRally', last.name);
      if (run !== farewell || !last || current.value === last.name) return;
      await voice.sayAndWait('yourTurn', current.value);
    }

    function reset() {
      newRally();
      view.reset();
      goalKey = holdMs = 0;
      slowMs = 0;
      lastSide = null;
      keyPose.set = keyPose.bump = keyPose.dig = 0;
      hud.newBest = false;
      hud.pops = [];
      report();
    }

    game.onRoundStart(() => {
      farewell++;
      stopAsking();
      usher.reset();
      wasPaused = false;
      if (settings.turns && !current.value) addPlayer();
      hud.player = settings.turns ? current.value : '';
      practiceNext = settings.practice && needsPractice(hud.player);
      reset();
    });
    game.onMove((m) => {
      if (m.type === 'punch') {
        r.show('smash');
        return;
      }
      if (body) {
        // With a camera, poses come from the body picture each frame; a squat also counts at once.
        if (m.type === 'duck') r.show('dig');
        return;
      }
      if (m.type === 'dodge') {
        goalKey = Math.max(
          -courtHalf,
          Math.min(courtHalf, goalKey + (m.side === 'left' ? -1 : 1) * keyStep),
        );
        lastSide = m.side;
        holdMs = 0;
      } else if (m.type === 'jump') {
        r.show('set');
        keyPose.set = keyShow;
      } else if (m.type === 'kick') {
        r.show('bump');
        keyPose.bump = keyShow;
      } else if (m.type === 'duck') {
        r.show('dig');
        keyPose.dig = keyShow;
      }
    });
    game.onFrame((ms, player) => {
      now += ms;
      if (wasPaused) {
        // The ball starts from the wall again, so nobody comes back to a ball in their face.
        wasPaused = false;
        r.restart();
      }
      if (practiceNext) startPractice();
      if (practice?.done) endPractice();
      // The camera lost the player: everything waits at once, before the round even pauses.
      if (body && player.hint !== 'ok') {
        view.draw(r, 0, NO_POSE, null);
        return;
      }
      // Slow motion eases in and out: 40 % speed at its deepest.
      const slow = slowMs > 0 ? 0.4 + 0.6 * (1 - Math.sin(Math.PI * Math.min(1, slowMs / 420))) : 1;
      slowMs = Math.max(0, slowMs - ms);
      const dt = (ms / 1000) * slow;
      if (body) {
        pose = player.hint === 'ok' ? readPose(player) : NO_POSE;
        for (const shot of shotsOf(pose)) r.show(shot);
        r.aim = pose.aim;
        if (player.hint === 'ok') r.steer(courtX(player.sideways));
      } else {
        // Held arrows run after a short tap delay.
        if (player.dodging && player.dodging === lastSide) {
          holdMs += ms;
          if (holdMs > 220)
            goalKey = Math.max(
              -courtHalf,
              Math.min(courtHalf, goalKey + (player.dodging === 'left' ? -1 : 1) * keyRun * dt),
            );
        }
        r.steer(goalKey);
        keyPose.set = Math.max(0, keyPose.set - dt);
        keyPose.bump = Math.max(0, keyPose.bump - dt);
        keyPose.dig = Math.max(0, keyPose.dig - dt);
        pose = { set: keyPose.set > 0, bump: keyPose.bump > 0, dig: keyPose.dig > 0, aim: 0 };
      }
      r.advance(dt);
      if (practice) practice.advance(ms / 1000);
      else {
        leftMs -= ms;
        guide.time(leftMs / 1000);
      }
      if (r.score > game.score) game.addScore(r.score - game.score);
      view.draw(r, dt, pose, body ? player : null);
      report();
      if (r.done || leftMs <= 0) game.finish();
    });
    game.onAnyFrame((ms, player) => {
      const phase = game.phase;
      voiceCheckMs -= ms;
      if (voiceCheckMs <= 0) {
        // The app tells what its voice can do a moment after the page loads.
        voiceCheckMs = 1000;
        hud.voice = speaker.status();
        hud.canAsk = deviceVoice.canListen();
      }
      if (phase === 'playing') {
        usher.resumed();
        return;
      }
      if (body) guidePlayer(phase, ms, player);
      if (phase === 'paused') wasPaused = true;
      const dt = ms / 1000;
      // Between rounds the character still copies the player's arms and squats.
      const shown = body && player.hint === 'ok' ? readPose(player) : NO_POSE;
      view.draw(
        r,
        phase === 'countdown' || phase === 'paused' ? 0 : dt,
        shown,
        body ? player : null,
        phase !== 'countdown' && phase !== 'paused',
      );
      if (phase === 'countdown' || phase === 'paused') report();
    });
    /** Between rounds and during a pause: where to stand, how to start, and new players' names. */
    function guidePlayer(phase: typeof game.phase, ms: number, player: typeof game.player) {
      if (phase === 'paused') usher.paused(ms, player.hint);
      else if (phase === 'countdown') usher.resumed();
      else {
        const quiet = turnState.asking === 'asking' || turnState.asking === 'listening';
        const name = current.value;
        if (
          settings.turns &&
          settings.voice !== 'off' &&
          !quiet &&
          !voice.busy &&
          player.hint === 'ok' &&
          isUnnamed(name) &&
          !asked.has(name)
        ) {
          asked.add(name);
          void askName();
          return;
        }
        usher.waiting(ms, player.hint, quiet);
      }
    }
    game.onRoundEnd(() => {
      practice = null;
      report();
      const beaten = r.bestRally > best;
      if (settings.turns) recordTurn(r.bestRally, r.score);
      if (settings.voice !== 'off') void sayResult(beaten);
      if (beaten) {
        best = r.bestRally;
        hud.newBest = true;
        saveBest(best);
      }
      hud.best = best;
      game.playSound('win', { volume: 0.55 });
    });
    hud.best = best;
    report();
    view.draw(r, 0, NO_POSE, null, true);
    return () => {
      asking++;
      farewell++;
      speaker.stop();
      actions.skipPractice = actions.askName = actions.tryVoice = () => {};
    };
  },
});
