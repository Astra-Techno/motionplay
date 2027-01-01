import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { createMoti, defineGame, exhibition, mouthOpen } from '@mp/game-kit';
import DanceHUD from './DanceHUD.vue';
import { Dancer } from './dancer';
import { Power, mirrored } from './guest';
import { Routine, levelOf, type MoveId } from './routines';
import { hud, look, wear } from './hud';
import { lines, type DanceLine } from './lines';
import { bpm, instruments, roundSeconds, twinSong } from './song';
import { createDanceStage, standAt } from './stage';
import { Alone, Shelf, Take, act, countFrom, idle, problems, studio } from './studio';
import { parseTwin } from './twin/model';
import { mirror, steps } from './twin/steps';
import { usualLook } from './twin/look';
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
/** A dance to join in with, in beats: the whole round. */
const roundBeats = Math.round((roundSeconds * bpm) / 60);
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
    /** A dance that the twin shows; null while it copies the guest. */
    let routine: Routine | null = null;
    let missed = 0;
    let reported = false;
    twin.wear(worn);
    Object.assign(hud, { stars: 0, copying: false, rested: false, way: 'free', follows: false });

    // ---- The studio: between rounds, with no score and no end of its own.
    const room = game.studio;
    const shelf = new Shelf();
    const alone = new Alone();
    let take: Take | null = null;
    /** The clip runs by the real clock: a frame that took long must not make it longer. */
    let clock = 0;
    /** The twin's side of the picture, away from the dancer. */
    let side = 1;
    const inStudio = () => studio.step !== 'off';
    /** The song from its first beat. */
    const fromTheTop = () => {
      game.band.play(null);
      if (room.song) room.playSong();
    };
    const setCamera = (on: boolean) => {
      studio.camera = on && room.hasCamera;
      room.showCamera(studio.camera);
      stage.showPlace(!studio.camera);
    };
    async function endTake() {
      take = null;
      studio.step = 'making';
      const clip = await room.finish();
      if (!inStudio()) return; // left in the meantime
      if (clip) {
        shelf.put(clip);
        studio.note = '';
        studio.step = 'review';
        room.stopSong();
      } else {
        studio.note = 'The recording did not work on this device this time.';
        studio.step = 'failed';
      }
    }
    Object.assign(act, {
      open() {
        if (game.phase !== 'ready' && game.phase !== 'finished') return;
        room.open();
        moti.hush();
        Object.assign(studio, { step: 'setup', note: '', camera: false, song: '', playing: false });
        Object.assign(studio, { canRecord: room.canRecord, hasCamera: room.hasCamera });
        hud.rested = true;
      },
      close() {
        take = null;
        shelf.clear();
        setCamera(false);
        room.dropSong();
        room.close();
        studio.step = 'off';
        game.stage.resize();
      },
      async pickSong(file: File) {
        studio.loading = true;
        studio.note = '';
        const result = await room.useSong(file);
        studio.loading = false;
        if (!inStudio()) return room.dropSong();
        if (!result.ok) {
          studio.note = problems[result.problem];
          return;
        }
        studio.song = result.song.name;
        fromTheTop();
      },
      ourSong() {
        room.dropSong();
        studio.song = '';
      },
      listen() {
        if (room.songBeat === null) fromTheTop();
        else room.stopSong();
      },
      showCamera: setCamera,
      begin() {
        studio.note = '';
        room.stopSong();
        take = new Take(countFrom(body), studio.seconds);
        clock = performance.now();
        studio.count = countFrom(body);
        studio.step = 'count';
      },
      stop: () => void endTake(),
      async save() {
        const { clip } = shelf;
        if (!clip || studio.saving) return;
        studio.saving = true;
        const saved = await room.save(clip);
        if (shelf.clip !== clip) return;
        studio.saving = false;
        studio.note = saved.ok ? '' : 'The clip could not be saved. Is there room on this device?';
        studio.saved = saved.ok ? `Saved in ${saved.where ?? 'your gallery'}.` : '';
      },
      again() {
        shelf.clear();
        studio.note = '';
        studio.step = 'setup';
      },
    });
    /** A clip, or the camera's picture, does not wait on the screen for whoever comes by. */
    function watchClip(dt: number, here: boolean) {
      const waits =
        studio.step === 'review' || (studio.camera && !take && studio.step !== 'making');
      if (!waits || studio.saving) {
        alone.reset();
        studio.goesIn = null;
        return;
      }
      studio.goesIn = alone.advance(dt, here);
      if (studio.goesIn === 0) act.close();
    }
    const touched = () => alone.reset();
    window.addEventListener('keydown', touched, true);
    window.addEventListener('pointerdown', touched, true);
    game.onPlayerChange(({ previous }) => {
      if (previous === null) return;
      if (exhibition.on) hud.way = 'free';
      // Somebody else stands there now: the clip was not made of them.
      if (studio.step === 'review') act.close();
      if (exhibition.on) wear(usualLook);
    });
    /** Leaving the app in the middle would record nothing but a standstill. */
    const onHidden = () => {
      if (!document.hidden || !take) return;
      take = null;
      room.cancel();
      studio.note = 'The recording stopped because the app was left. Nothing was kept.';
      studio.step = 'failed';
    };
    document.addEventListener('visibilitychange', onHidden);
    game.onAnyMove((move) => {
      if (body || !inStudio()) return;
      const other = 'side' in move && move.side === 'left';
      if (move.type === 'dodge') dancer.show(other ? mirror(steps.groove) : steps.groove);
      else if (move.type === 'jump') dancer.show(steps.star);
      else if (move.type === 'duck') dancer.show(steps.sass);
      else if (move.type === 'punch') dancer.show(steps.disco);
      else if (move.type === 'kick') dancer.show(steps.kick);
    });
    function runTake() {
      if (!take) return;
      const at = performance.now();
      const now = take.advance((at - clock) / 1000);
      clock = at;
      studio.count = now.count;
      studio.left = now.left;
      if (now.event === 'tick') game.playSound('tick', { volume: 0.6 });
      else if (now.event === 'start') {
        fromTheTop();
        studio.step = 'record';
        if (!room.record('Dance Twin')) void endTake();
      } else if (now.event === 'end') void endTake();
    }
    /**
     * How much of the world the studio's picture shows. On an upright phone the twin would be tiny
     * in the whole 16 units, so the view comes closer.
     */
    function frameView() {
      const { camera } = game.stage;
      const [right, top] = [camera.orthoRight ?? 8, camera.orthoTop ?? 4.5];
      const zoom = top > right ? 0.56 : 1;
      camera.fov = 2 * Math.atan((top * zoom) / Math.abs(camera.position.z || 1));
      return { right: right * zoom, top: top * zoom };
    }

    game.onRoundStart(() => {
      power.reset();
      dancer.reset();
      mood = still = 0;
      hud.stars = 0;
      hud.rested = reported = false;
      const { biggerTargets, longerWindows } = game.style;
      const roomy = biggerTargets || longerWindows;
      routine =
        hud.way === 'free' ? null : new Routine(hud.way, levelOf(game.style), roundBeats, roomy);
      missed = 0;
      Object.assign(hud, { follows: routine !== null, move: null, next: null, count: 0 });
      hud.marks = routine ? routine.marks : [];
      // The song begins again with the dance, on its first beat.
      game.band.play(null);
      band = false;
    });
    const keyMoves: Readonly<Record<string, MoveId>> = {
      dodge: 'groove',
      jump: 'star',
      duck: 'sass',
      punch: 'disco',
      kick: 'kick',
    };
    game.onMove((move) => {
      if (body) return;
      const other = 'side' in move && move.side === 'left';
      const step = keyMoves[move.type];
      if (routine && step) {
        const { joined, lit } = routine.press(step);
        if (joined) joinedIn(lit);
        return;
      }
      if (move.type === 'dodge') dancer.show(other ? mirror(steps.groove) : steps.groove);
      else if (move.type === 'jump') dancer.show(steps.star);
      else if (move.type === 'duck') dancer.show(steps.sass);
      else if (move.type === 'punch') dancer.show(steps.disco);
      else if (move.type === 'kick') dancer.show(steps.kick);
    });
    function lightUp(lit: number) {
      game.addScore(1);
      hud.stars = lit;
      joy = 1.6;
      stage.confetti(x, lit === 3);
      game.showMessage(words[lit]!, 1300);
      moti.say(praise[lit]!, { level: 'call' });
      game.playSound('good', { volume: 0.55, rate: 0.9 + 0.1 * lit });
    }
    function joinedIn(lit: number) {
      missed = 0;
      joy = Math.max(joy, 0.7);
      if (lit) lightUp(lit);
      else {
        game.playSound('good', { volume: 0.3, rate: 1.25 });
        moti.say('like', { gapMs: 9000 });
      }
    }
    /** The twin leads; the guest's arms are compared with its own. */
    function followDance(r: Routine, ms: number) {
      const { skeleton } = game.player;
      const seen = body && skeleton ? mirrored(skeleton) : null;
      const now = r.advance(ms / 1000, game.band.beat ?? 0, seen);
      dancer.lead = now.slot?.pose ?? null;
      const { move, next, count } = hud;
      const [a, b] = [now.slot?.move ?? null, now.next?.move ?? null];
      if (a !== move) hud.move = a;
      if (b !== next) hud.next = b;
      if (now.count !== count) hud.count = now.count;
      if (now.joined) joinedIn(now.lit);
      else if (now.missed && ++missed > 1 && moti.say('arms', { gapMs: 12_000 })) missed = 0;
      const marks = r.marks;
      if (marks.some((m, i) => m !== hud.marks[i])) hud.marks = marks;
    }
    /** Once for every round: the kit tells of one that was taken away by itself. */
    function tellReport() {
      if (reported) return;
      reported = true;
      const moves = routine?.plan.length ?? 0;
      const joined = routine?.joined ?? 0;
      game.report({
        mode: routine ? hud.way : 'free',
        level: routine ? routine.level : 'normal',
        ended: 'done',
        score: game.score,
        stats: { stars: hud.stars, moves, joined, power: Math.round(power.value * 100) },
      });
    }
    game.onFrame((ms) => {
      if (!band) {
        band = true;
        game.band.play(twinSong);
        game.showMessage('DANCE!', 1300);
        moti.say(routine ? 'follow' : 'dance', { level: 'call' });
      }
      if (routine) return followDance(routine, ms);
      still = twin.energy > 0.12 ? 0 : still + ms / 1000;
      if (still > stillFor && moti.say('move', { gapMs: 12_000 })) still = 0;
      const lit = power.advance(ms / 1000, twin.energy);
      if (lit) lightUp(lit);
    });
    game.onRoundEnd(() => {
      tellReport();
      dancer.lead = null;
      hud.move = hud.next = null;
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
      const free = inStudio();
      if (free) {
        runTake();
        watchClip(dt, body && player.hint !== 'no_body');
      }
      if (free && (room.song || studio.step === 'review' || studio.step === 'making'))
        game.band.play(null);
      else if (phase === 'ready' || phase === 'finished') game.band.play(twinSong);
      studio.playing = room.songBeat !== null;
      const beat = room.songBeat ?? game.band.beat ?? 0;
      const now = dancer.advance(dt, beat, body ? player : null, phase === 'paused');
      hud.copying = now.copying;
      sinceHello += dt;
      if (!free && phase === 'ready' && body && now.copying && sinceHello > helloEvery) {
        sinceHello = 0;
        moti.say('hello');
      }
      const talk = mouthOpen();
      if (phase === 'finished') {
        gone = now.copying || !body ? 0 : gone + dt;
        if (gone > restAfter) hud.rested = true;
      }
      // It stays in the middle while it leads.
      let goal =
        dancing && routine
          ? 0
          : dancing
            ? Math.max(-farthest, Math.min(farthest, player.sideways * stride))
            : asideX;
      let big = size;
      let floor = standAt;
      if (free) {
        const view = frameView();
        const panel = studio.step === 'setup' || studio.step === 'consent';
        if (studio.camera) {
          // Beside the dancer, smaller, with the feet at the bottom of the picture.
          big = Math.min((1.24 * view.top) / 1.6, view.right / 1.15);
          floor = -view.top + 0.3;
          const across = player.placement ? 1 - player.placement.x : null; // as in a mirror
          if (across !== null && Math.abs(across - 0.5) > 0.08) side = across > 0.5 ? -1 : 1;
          goal = side * view.right * 0.56;
        } else if (view.right > view.top) goal = panel ? asideX : player.sideways * stride;
        else goal = player.sideways * 0.6;
        const most = Math.max(0, view.right - 1.4);
        goal = Math.max(-most, Math.min(most, goal));
      }
      x += (goal - x) * (1 - Math.exp(-dt * (phase === 'playing' ? 9 : 3)));
      joy = Math.max(0, joy - dt);
      twin.root.position.x = x;
      twin.root.position.y = floor;
      twin.root.scaling.setAll(big);
      twin.update({
        dt,
        pose: now.pose,
        jump: now.jump,
        squat: now.squat,
        x: x / big,
        turn: Math.PI,
        ...(talk !== null ? { talk } : {}),
        ...(joy > 0 ? { joy: 1 } : {}),
      });
      mood += (twin.energy - mood) * (1 - Math.exp(-dt / 2));
      game.band.energy = phase === 'playing' || free ? 0.32 + 0.75 * mood : 0.32;
      stage.update({
        dt,
        beat,
        energy: twin.energy,
        // Everything is lit under the title; the guest's own dance lights it again.
        power: phase === 'ready' || hud.rested || free ? 1 : routine ? hud.stars / 3 : power.value,
        x,
        floor,
        lift: now.jump * 0.6 * big,
      });
    });
    return () => {
      game.band.play(null);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('keydown', touched, true);
      window.removeEventListener('pointerdown', touched, true);
      act.close();
      Object.assign(act, idle);
      moti.dispose();
      twin.dispose();
    };
  },
});
