import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { createMoti, defineGame, mouthOpen } from '@mp/game-kit';
import DanceHUD from './DanceHUD.vue';
import { Dancer } from './dancer';
import { Power } from './guest';
import { hud, look } from './hud';
import { lines, type DanceLine } from './lines';
import { instruments, roundSeconds, twinSong } from './song';
import { createDanceStage, standAt } from './stage';
import { parseTwin } from './twin/model';
import { mirror, steps } from './twin/steps';
import { createTwin } from './twin/twin';
import { voiceClips } from './voice';
import faceUrl from './art/face.png';
import knitUrl from './art/knit.png';
import twinUrl from './art/twin.bin?url';

/** The twin's own metres to the stage's units. */
const size = 5.1;
/** Beside the title and the results. */
const asideX = 3.4;
/** Units for one body length to the side, and how far the platform goes. */
const [stride, farthest] = [1.5, 3.6];
/** Results stay this long after the guest has gone (s). */
const restAfter = 12;
const words = ['', 'NICE!', 'WOW!', 'DANCE STAR!'];
const praise: readonly DanceLine[] = ['nice', 'nice', 'wow', 'star'];
/** Somebody who stands still this long (s) is asked to move; Moti greets a guest this often (s). */
const stillFor = 7;
const helloEvery = 45;

async function load(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`the twin could not be loaded (${response.status})`);
  return response.arrayBuffer();
}

export default defineGame({
  compactHud: true,
  overlay: DanceHUD,
  roundSeconds,
  scoreName: (n) => (n === 1 ? 'star' : 'stars'),
  async setup(game) {
    void game.loadSounds(instruments);
    const body = game.cameraControls === true;
    const model = parseTwin(await load(twinUrl));
    const face = new Texture(faceUrl, game.scene);
    face.wrapU = face.wrapV = Texture.CLAMP_ADDRESSMODE;
    const stage = createDanceStage(game.stage);
    const twin = createTwin(game.scene, model, {
      face,
      knit: new Texture(knitUrl, game.scene),
    });
    twin.root.scaling.setAll(size);
    twin.root.rotation.y = Math.PI; // towards the guest
    twin.root.position.set(asideX, standAt, 0);

    const dancer = new Dancer();
    const power = new Power();
    let x = asideX;
    /** How lively the last few seconds were: the band joins in and leaves with it. */
    let mood = 0;
    let joy = 0;
    let gone = 0;
    const moti = createMoti({ lines, clips: voiceClips, muted: () => game.muted });
    let still = 0;
    let sinceHello = helloEvery;
    let worn = look.value;
    let band = false;
    twin.wear(worn);
    Object.assign(hud, { stars: 0, copying: false, rested: false });

    game.onRoundStart(() => {
      power.reset();
      dancer.reset();
      mood = still = 0;
      hud.stars = 0;
      hud.rested = false;
      // The song begins again with the dance, on its first beat.
      game.band.play(null);
      band = false;
    });
    game.onMove((move) => {
      if (body) return;
      const other = 'side' in move && move.side === 'left';
      if (move.type === 'dodge') dancer.show(other ? mirror(steps.groove) : steps.groove);
      else if (move.type === 'jump') dancer.show(steps.star);
      else if (move.type === 'duck') dancer.show(steps.sass);
      else if (move.type === 'punch') dancer.show(steps.disco);
      else if (move.type === 'kick') dancer.show(steps.kick);
    });
    game.onFrame((ms) => {
      if (!band) {
        band = true;
        game.band.play(twinSong);
        game.showMessage('DANCE!', 1300);
        moti.say('dance', { level: 'call' });
      }
      still = twin.energy > 0.12 ? 0 : still + ms / 1000;
      if (still > stillFor && moti.say('move', { gapMs: 12_000 })) still = 0;
      const lit = power.advance(ms / 1000, twin.energy);
      if (!lit) return;
      game.addScore(1);
      hud.stars = lit;
      joy = 1.6;
      stage.confetti(x, lit === 3);
      game.showMessage(words[lit]!, 1300);
      moti.say(praise[lit]!, { level: 'call' });
      game.playSound('good', { volume: 0.55, rate: 0.9 + 0.1 * lit });
    });
    game.onRoundEnd(() => {
      dancer.finish();
      joy = 2.6;
      gone = 0;
      stage.confetti(x, true);
      game.playSound('win', { volume: 0.55 });
      moti.say('done', { level: 'must', waitMs: 2500 });
    });
    game.onAnyFrame((ms, player) => {
      const dt = ms / 1000;
      const { phase } = game;
      const dancing = phase === 'playing' || phase === 'countdown' || phase === 'paused';
      if (look.value !== worn) twin.wear((worn = look.value));
      // Quietly under the title too, so the twin has something to dance to.
      if (phase === 'ready' || phase === 'finished') game.band.play(twinSong);
      const beat = game.band.beat ?? 0;
      const now = dancer.advance(dt, beat, body ? player : null, phase === 'paused');
      hud.copying = now.copying;
      sinceHello += dt;
      if (phase === 'ready' && body && now.copying && sinceHello > helloEvery) {
        sinceHello = 0;
        moti.say('hello');
      }
      const talk = mouthOpen();
      if (phase === 'finished') {
        gone = now.copying || !body ? 0 : gone + dt;
        if (gone > restAfter) hud.rested = true;
      }
      const goal = dancing
        ? Math.max(-farthest, Math.min(farthest, player.sideways * stride))
        : asideX;
      x += (goal - x) * (1 - Math.exp(-dt * (phase === 'playing' ? 9 : 3)));
      joy = Math.max(0, joy - dt);
      twin.root.position.x = x;
      twin.update({
        dt,
        pose: now.pose,
        jump: now.jump,
        squat: now.squat,
        x: x / size,
        turn: Math.PI,
        ...(talk !== null ? { talk } : {}),
        ...(joy > 0 ? { joy: 1 } : {}),
      });
      mood += (twin.energy - mood) * (1 - Math.exp(-dt / 2));
      game.band.energy = phase === 'playing' ? 0.32 + 0.75 * mood : 0.32;
      stage.update({
        dt,
        beat,
        energy: twin.energy,
        // Everything is lit under the title; the guest's own dance lights it again.
        power: phase === 'ready' || hud.rested ? 1 : power.value,
        x,
        lift: now.jump * 0.6 * size,
      });
    });
    return () => {
      game.band.play(null);
      moti.dispose();
      twin.dispose();
    };
  },
});
