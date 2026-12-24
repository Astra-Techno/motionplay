import { defineGame } from '@mp/game-kit';
import { arena } from './arena';
import { Rally, courtX, courtHalf, type Effect, type Vec } from './rally';
import { NO_POSE, readPose, shotsOf, type PoseRead } from './poses';
import { hud, loadBest, saveBest } from './hud';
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
  roundSeconds,
  compactHud: true,
  overlay: VolleyHUD,
  async setup(game) {
    void game.loadSounds({ pok, smack, thunk, chime, cheer, whoosh });
    const body = game.cameraControls === true;
    const view = arena(game.stage, await loadPlayer());
    let best = loadBest();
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
      hud.left = Math.max(0, Math.ceil(game.remainingMs / 1000));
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
    function reset() {
      r = new Rally(game.random, sound);
      view.reset();
      goalKey = holdMs = 0;
      slowMs = 0;
      lastSide = null;
      keyPose.set = keyPose.bump = keyPose.dig = 0;
      hud.newBest = false;
      hud.pops = [];
      report();
    }

    game.onRoundStart(reset);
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
      if (r.score > game.score) game.addScore(r.score - game.score);
      view.draw(r, dt, pose, body ? player : null);
      report();
      if (r.done) game.finish();
    });
    game.onAnyFrame((ms, player) => {
      const phase = game.phase;
      if (phase === 'playing') return;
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
    game.onRoundEnd(() => {
      report();
      if (r.bestRally > best) {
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
  },
});
