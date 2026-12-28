/**
 * The real Dance Twin on the page: the game's own stage, twin and music, for a short dance. The
 * game's files are used as they are.
 */
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { createSounds } from '@mp/game-kit/internal/game/sounds';
import { createStage } from '@mp/game-kit/internal/stage/createStage';
import type { BodyState } from '@mp/motion-core';
import faceUrl from '@games/dance-twin/art/face.png';
import knitUrl from '@games/dance-twin/art/knit.png';
import twinUrl from '@games/dance-twin/art/twin.bin?url';
import { Dancer } from '@games/dance-twin/dancer';
import { Power } from '@games/dance-twin/guest';
import { instruments, twinSong } from '@games/dance-twin/song';
import { createDanceStage, standAt } from '@games/dance-twin/stage';
import { parseTwin } from '@games/dance-twin/twin/model';
import { createTwin } from '@games/dance-twin/twin/twin';

/** The arches fill in about this many seconds of lively dancing in the game; here it is shorter. */
const inGame = 19;
const size = 5.1;

export interface TwinStage {
  /** Copies this player from now on; null: the character moves by itself. */
  follow(player: (() => BodyState | null) | null): void;
  /** A new dance begins: the arches go dark. */
  begin(seconds: number): void;
  finish(): void;
  /** Without a player: the character dances by itself, with every light on. */
  show(): void;
  /** Arches lit, 0 to 3. */
  readonly stars: number;
  readonly copying: boolean;
  /** Called by a press: an iPhone gives sound only then. */
  wake(): void;
  dispose(): void;
}

export async function createTwinStage(canvas: HTMLCanvasElement): Promise<TwinStage> {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = await createStage(canvas, {
    initialTier: 'low',
    forceWebGL: true, // its first picture comes sooner than with WebGPU
    reducedMotion: calm,
    shareWithTracker: true,
  });
  const { scene } = stage;
  const watcher = new ResizeObserver(() => stage.resize());
  watcher.observe(canvas);
  stage.setLoading(true);
  const sounds = createSounds();
  const end = () => {
    watcher.disconnect();
    sounds.dispose();
    stage.dispose();
  };
  try {
    const answer = await fetch(twinUrl);
    if (!answer.ok) throw new Error('twin: ' + answer.status);
    const model = parseTwin(await answer.arrayBuffer());
    void sounds.load(instruments);
    const face = new Texture(faceUrl, scene);
    face.wrapU = face.wrapV = Texture.CLAMP_ADDRESSMODE;
    const place = createDanceStage(stage);
    const twin = createTwin(scene, model, { face, knit: new Texture(knitUrl, scene) });
    twin.root.scaling.setAll(size);
    twin.root.rotation.y = Math.PI;
    twin.root.position.set(0, standAt, 0);
    stage.setLoading(false);

    const dancer = new Dancer();
    const power = new Power();
    let player: (() => BodyState | null) | null = null;
    let dancing = false;
    let alone = false;
    let faster = 1;
    let copying = false;
    let x = 0;
    let joy = 0;
    /** Without sound, or before the browser allows it, the beat still goes on. */
    let own = 0;
    let heard: number | null = null;
    sounds.setPhase('ready');

    /** On an upright phone the whole 16 units would make the character tiny: the view comes closer. */
    function frameView() {
      const { camera } = stage;
      const [right, top] = [camera.orthoRight ?? 8, camera.orthoTop ?? 4.5];
      const wanted = Math.max(4.4 / right, 4.5 / top);
      camera.fov = 2 * Math.atan((top * Math.min(1, wanted)) / Math.abs(camera.position.z || 1));
    }
    stage.onFrame((ms) => {
      const dt = Math.min(ms, 100) / 1000;
      frameView();
      const { beat: fromBand } = sounds.band;
      own = fromBand !== null && fromBand !== heard ? fromBand : own + (dt * twinSong.bpm) / 60;
      heard = fromBand;
      const beat = own;
      const now = dancer.advance(dt, beat, player?.() ?? null);
      copying = now.copying;
      if (dancing) {
        const lit = power.advance(dt * faster, copying ? twin.energy : 0);
        if (lit) {
          joy = 1.6;
          place.confetti(x, lit === 3);
          sounds.play('good', { volume: 0.55, rate: 0.9 + 0.1 * lit });
        }
      }
      const seen = player?.();
      const goal = copying && seen ? Math.max(-1.6, Math.min(1.6, seen.sideways * 1.5)) : 0;
      x += (goal - x) * (1 - Math.exp(-dt * 6));
      joy = Math.max(0, joy - dt);
      twin.root.position.x = x;
      twin.update({
        dt,
        pose: now.pose,
        jump: now.jump,
        squat: now.squat,
        x: x / size,
        turn: Math.PI,
        ...(joy > 0 ? { joy: 1 } : {}),
      });
      sounds.band.energy = dancing ? 0.45 + 0.6 * twin.energy : 0.32;
      place.update({
        dt,
        beat,
        energy: twin.energy,
        power: alone ? 1 : power.value,
        x,
        lift: now.jump * 0.6 * size,
      });
    });
    return {
      follow(p) {
        player = p;
        alone = false;
        if (p) power.reset();
        if (p) sounds.band.play(twinSong);
      },
      begin(seconds) {
        power.reset();
        faster = (inGame / seconds) * 1.15;
        dancing = true;
        sounds.band.play(twinSong);
        sounds.setPhase('playing');
        sounds.play('go');
      },
      show() {
        player = null;
        dancing = false;
        alone = true;
        sounds.band.play(twinSong);
        sounds.setPhase('playing');
      },
      finish() {
        dancing = false;
        joy = 3;
        dancer.finish(2.6);
        place.confetti(x, true);
        sounds.play('win', { volume: 0.55 });
        sounds.setPhase('finished');
      },
      get stars() {
        return power.stars;
      },
      get copying() {
        return copying;
      },
      // Asking for a sound wakes the others; this one does not exist.
      wake: () => sounds.play(''),
      dispose() {
        sounds.band.play(null);
        twin.dispose();
        end();
      },
    };
  } catch (err) {
    end();
    throw err;
  }
}
