// @vitest-environment jsdom
/**
 * Dance Twin on Babylon's NullEngine: the twin copies like a mirror, stays whole in odd poses, and
 * the whole game runs on the kit's real round flow with a made-up dancer. No screen, no camera, no
 * sound: it checks that it works, not how it looks.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, reactive, type App } from 'vue';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { BodySkeleton, BodyState, Clip, Game } from '@mp/game-kit';
import { changeExhibition } from '../../packages/game-kit/src/exhibition/store';
import { GameRuntime, NO_BODY } from '../../packages/game-kit/src/game/runtime';
import { BodyMotion } from '../../packages/motion-core/src/body/bodyMotion';
import { BODY, type BodyDetection } from '../../packages/motion-core/src/body/types';
import { Dancer } from '../../apps/web/src/games/dance-twin/dancer';
import { Hop, Power, fullAfter, mirrored } from '../../apps/web/src/games/dance-twin/guest';
import {
  change,
  hud,
  loadLook,
  look,
  surprise,
  wear,
} from '../../apps/web/src/games/dance-twin/hud';
import game from '../../apps/web/src/games/dance-twin/game';
import info from '../../apps/web/src/games/dance-twin/info';
import DanceHUD from '../../apps/web/src/games/dance-twin/DanceHUD.vue';
import { bpm, instruments, roundSeconds, twinSong } from '../../apps/web/src/games/dance-twin/song';
import { Expression } from '../../apps/web/src/games/dance-twin/twin/face';
import { Follower, between } from '../../apps/web/src/games/dance-twin/twin/follow';
import {
  checkLook,
  hairStyles,
  outfits,
  usualLook,
} from '../../apps/web/src/games/dance-twin/twin/look';
import { MATERIALS, parseTwin } from '../../apps/web/src/games/dance-twin/twin/model';
import { Puppet } from '../../apps/web/src/games/dance-twin/twin/puppet';
import {
  mirror,
  ownDance,
  poseOf,
  steps,
  type Step,
} from '../../apps/web/src/games/dance-twin/twin/steps';
import {
  Routine,
  dances,
  joins,
  levelOf,
  moves,
  planOf,
  type DanceId,
  type MoveId,
} from '../../apps/web/src/games/dance-twin/routines';
import { act, studio } from '../../apps/web/src/games/dance-twin/studio';
import { freshParts, gameParts, noteTo, reports } from './helpers/gameParts';
import { fakeStage, fakeStudio, noCanvas } from './helpers/nullStage';

const bin = readFileSync(resolve(__dirname, '../../apps/web/src/games/dance-twin/art/twin.bin'));
const bytes = () => bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
const model = parseTwin(bytes() as ArrayBuffer);

/** Shows a pose for long enough to arrive in it. */
function settle(puppet: Puppet, pose: BodySkeleton, frames = 60, extra = {}) {
  for (let i = 0; i < frames; i++) puppet.update({ dt: 1 / 60, pose, ...extra });
}
/** Where a bone is in the twin's own space, from the puppet's turns. */
function placeOf(puppet: Puppet, name: string): Vector3 {
  const chain: string[] = [];
  for (let n: string | null = name; n; n = model.bones.find((b) => b.name === n)!.parent)
    chain.unshift(n);
  let at = Vector3.Zero();
  let turn = puppet.turns.get(chain[0]!)!.clone();
  chain.forEach((n, i) => {
    if (i === 0) at = puppet.hips.clone();
    else {
      const from = new Vector3(...model.bones.find((b) => b.name === chain[i - 1])!.at);
      const own = new Vector3(...model.bones.find((b) => b.name === n)!.at).subtract(from);
      at = at.add(own.applyRotationQuaternion(turn));
      turn = turn.multiply(puppet.turns.get(n)!);
    }
  });
  return at;
}

describe("the twin's body", () => {
  it('has every colour, all hair styles, and stays small enough for a TV', () => {
    expect(new Set(model.parts.map((p) => p.material))).toEqual(new Set(MATERIALS));
    const names = model.parts.map((p) => p.name);
    for (const { id } of hairStyles) expect(names).toContain('hair_' + id);
    const shown = (style: string) =>
      model.parts
        .filter((p) => !p.name.startsWith('hair_') || p.name === 'hair_' + style)
        .reduce((n, p) => n + p.indices.length / 3, 0);
    for (const { id } of hairStyles) expect(shown(id)).toBeLessThan(56_000);
    expect(bin.byteLength).toBeLessThan(1_500_000);
    for (const p of model.parts)
      for (let i = 0; i < p.weights.length; i += 4)
        expect(
          p.weights[i]! + p.weights[i + 1]! + p.weights[i + 2]! + p.weights[i + 3]!,
        ).toBeCloseTo(1, 1);
  });

  it('refuses a file it does not know', () => {
    const head = new TextEncoder().encode('{"version":9,"scale":1,"bones":[],"entries":[]}');
    const file = new Uint8Array(4 + head.length);
    new DataView(file.buffer).setUint32(0, head.length, true);
    file.set(head, 4);
    expect(() => parseTwin(file.buffer)).toThrow('unknown twin model');
  });
});

describe('copying', () => {
  it('raises the hand that is raised, and the other one in the mirror', () => {
    const wave = poseOf(steps.wave);
    const puppet = new Puppet(model.bones);
    settle(puppet, wave);
    expect(placeOf(puppet, 'hand_r').y).toBeGreaterThan(placeOf(puppet, 'hand_l').y + 0.15);
    const opposite = new Puppet(model.bones);
    settle(opposite, mirrored(wave));
    expect(placeOf(opposite, 'hand_l').y).toBeGreaterThan(placeOf(opposite, 'hand_r').y + 0.15);
    // Left and right of the mirror give the same picture, turned round.
    expect(placeOf(opposite, 'hand_l').x).toBeCloseTo(-placeOf(puppet, 'hand_r').x, 1);
  });

  it('keeps its feet on the floor, lifts a knee, and jumps', () => {
    const puppet = new Puppet(model.bones);
    const rest = model.bones.find((b) => b.name === 'foot_r')!.at[1];
    for (const step of [steps.stand, steps.star, steps.groove, steps.sass]) {
      settle(puppet, poseOf(step));
      const low = Math.min(placeOf(puppet, 'foot_r').y, placeOf(puppet, 'foot_l').y);
      expect(low).toBeCloseTo(rest, 1);
    }
    settle(puppet, poseOf(steps.kick));
    expect(placeOf(puppet, 'foot_r').y).toBeGreaterThan(placeOf(puppet, 'foot_l').y + 0.05);
    settle(puppet, poseOf(steps.stand), 60, { jump: 0.4 });
    expect(placeOf(puppet, 'foot_r').y).toBeGreaterThan(rest + 0.15);
  });

  it('keeps its hands out of its big head', () => {
    const puppet = new Puppet(model.bones);
    // Both hands behind the head, as a dancer does.
    const arms = [
      [1, 0.5, 0],
      [-1, 0.45, -0.1],
    ] as const;
    settle(puppet, poseOf({ right: arms, left: arms }));
    const head = placeOf(puppet, 'head').add(new Vector3(0, 0.196, 0));
    for (const hand of ['hand_r', 'hand_l'])
      expect(Vector3.Distance(placeOf(puppet, hand), head)).toBeGreaterThan(0.17);
  });

  it('never breaks, whatever the camera sends', () => {
    const puppet = new Puppet(model.bones);
    let seed = 5;
    const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 600; i++) {
      const joints = Object.fromEntries(
        Object.keys(poseOf(steps.stand).joints).map((k) => [
          k,
          {
            x: i % 50 === 0 ? 0 : chance() * 2 - 1,
            y: i % 50 === 0 ? 0 : chance() * 2 - 1,
            z: i % 50 === 0 ? 0 : chance() * 2 - 1,
            visible: chance() > 0.3,
          },
        ]),
      ) as unknown as BodySkeleton['joints'];
      puppet.update({
        dt: chance() * 0.1,
        pose: i % 7 === 0 ? null : { joints, face: i % 3 ? null : { x: 1, y: 0, z: 0 } },
      });
      for (const [name, q] of puppet.turns)
        expect(Math.hypot(q.x, q.y, q.z, q.w), name).toBeCloseTo(1, 2);
      expect(Number.isFinite(puppet.hips.y)).toBe(true);
      expect(puppet.energy).toBeGreaterThanOrEqual(0);
      expect(puppet.energy).toBeLessThanOrEqual(1);
    }
  });

  it('glides between few readings and waits for none when there are many', () => {
    const [a, b] = [poseOf(steps.stand), poseOf(steps.star)];
    const many = new Follower();
    for (let i = 0; i < 60; i++) many.advance(33, poseOf(steps.stand));
    expect(many.delay).toBe(0);
    const few = new Follower();
    for (let i = 0; i < 112; i++) few.advance(16, i % 16 < 8 ? a : b);
    expect(few.delay).toBeGreaterThan(90);
    const heights = [few.advance(16, a), few.advance(16, a), few.advance(16, a)].map(
      (p) => p!.joints.rightWrist.y,
    );
    expect(heights[0]).toBeGreaterThan(heights[1]!);
    expect(heights[1]).toBeGreaterThan(heights[2]!);
    expect(few.advance(16, null)).toBeNull();
    expect(between(a, b, 0.5).joints.rightWrist.y).toBeCloseTo(
      (a.joints.rightWrist.y + b.joints.rightWrist.y) / 2,
    );
  });

  it('jumps with the guest, but not when they only come nearer', () => {
    const hop = new Hop();
    for (let i = 0; i < 60; i++) hop.advance(1 / 60, 0);
    let highest = 0;
    for (let i = 0; i < 30; i++)
      highest = Math.max(highest, hop.advance(1 / 60, 0.6 * Math.sin((Math.PI * i) / 30)));
    expect(highest).toBeGreaterThan(0.15);
    hop.reset();
    let drift = 0;
    for (let i = 0; i < 600; i++) drift = Math.max(drift, hop.advance(1 / 60, i / 600));
    expect(drift).toBeLessThan(0.05);
  });
});

describe('the dance', () => {
  it('has steps with whole poses, both ways, that repeat', () => {
    for (const step of Object.values(steps)) {
      const right = poseOf(step).joints.rightWrist,
        left = poseOf(mirror(step)).joints.leftWrist;
      expect(left.x).toBeCloseTo(-right.x);
      expect(left.y).toBeCloseTo(right.y);
    }
    expect(ownDance(3.5)).toEqual(ownDance(19.5));
    expect(ownDance(-1).joints.nose.visible).toBe(true);
  });

  it('dances alone, glides to the guest and back again', () => {
    const d = new Dancer();
    const guest = poseOf(steps.star);
    const player: BodyState = { ...NO_BODY, hint: 'ok', skeleton: guest };
    expect(d.advance(1 / 60, 0, null).copying).toBe(false);
    let now = d.advance(1 / 60, 0, player);
    expect(now.copying).toBe(true);
    for (let i = 0; i < 60; i++) now = d.advance(1 / 60, 0, player);
    expect(now.pose.joints.leftWrist.y).toBeCloseTo(guest.joints.rightWrist.y);
    // A short miss of the camera changes nothing.
    for (let i = 0; i < 10; i++) now = d.advance(1 / 60, 0, NO_BODY);
    expect(now.copying).toBe(true);
    for (let i = 0; i < 120; i++) now = d.advance(1 / 60, 0, NO_BODY);
    expect(now.copying).toBe(false);
    expect(now.pose).toEqual(ownDance(0));
    d.finish(1);
    expect(d.advance(1 / 60, 0, player).pose).toEqual(poseOf(steps.star));
  });

  it('lights the arches one after the other, and none for standing about', () => {
    const p = new Power();
    const lit: number[] = [];
    for (let i = 0; i < fullAfter * 60 + 2; i++) lit.push(p.advance(1 / 60, 1));
    expect(lit.filter(Boolean)).toEqual([1, 2, 3]);
    expect(p.value).toBe(1);
    p.reset();
    for (let i = 0; i < 6000; i++) p.advance(1 / 60, 0.1);
    expect(p.stars).toBe(0);
  });

  it('blinks, beams now and then, and never flickers', () => {
    const face = new Expression();
    let shut = 0,
      happy = 0,
      changes = 0,
      last = '';
    for (let i = 0; i < 60 * 30; i++) {
      const now = face.advance(1 / 60, 0.8);
      if (now.eyes === 'shut') shut++;
      if (now.eyes === 'happy') happy++;
      if (now.mouth !== last) changes++;
      last = now.mouth;
    }
    expect(shut).toBeGreaterThan(5);
    expect(happy).toBeGreaterThan(60);
    expect(changes).toBeLessThan(20);
  });

  it('plays only its own instruments, on whole bars, and the round ends with a bar', () => {
    expect(twinSong.steps % 16).toBe(0);
    expect(((roundSeconds * bpm) / 60) % 4).toBeCloseTo(0);
    for (const part of twinSong.parts) {
      expect(Object.keys(instruments)).toContain(part.sound);
      for (const n of part.notes) {
        expect(Number.isInteger(n.step)).toBe(true);
        expect(n.step).toBeLessThan(twinSong.steps);
        expect(n.volume).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('the look', () => {
  beforeEach(() => localStorage.clear());
  it('steps through every choice and remembers only colours', () => {
    let now = usualLook;
    const open = outfits.filter((o) => o.after === undefined).length;
    expect(open).toBe(9); // all that were there before the extras came
    for (let i = 0; i < open; i++) now = change('outfit', now);
    expect(now).toEqual(usualLook);
    expect(change('style', usualLook).style).not.toBe(usualLook.style);
    wear(change('hair', usualLook));
    expect(loadLook()).toEqual(change('hair', usualLook));
    expect(Object.keys(localStorage)).toEqual(['dancetwin.look.v1']);
    localStorage.setItem('dancetwin.look.v1', '{"style":"wig","hair":99,"skin":-1,"outfit":2.5}');
    expect(loadLook()).toEqual(usualLook);
    localStorage.setItem('dancetwin.look.v1', 'not json');
    expect(loadLook()).toEqual(usualLook);
    expect(checkLook({ hair: 3 }).hair).toBe(3);
  });
  it('surprises with another outfit and leaves the skin alone', () => {
    for (const r of [0, 0.4, 0.999]) {
      const next = surprise(usualLook, () => r);
      expect(next.outfit).not.toBe(usualLook.outfit);
      expect(next.skin).toBe(usualLook.skin);
      expect(checkLook(next)).toEqual(next);
    }
  });
});

// ---- The camera side: a dancer is followed where another game's player would be measured again.
type P = readonly [x: number, y: number, z: number];
const standing: Readonly<Partial<Record<keyof typeof BODY, P>>> = {
  nose: [0, -0.68, -0.12],
  leftShoulder: [0.17, -0.5, 0],
  rightShoulder: [-0.17, -0.5, 0],
  leftElbow: [0.24, -0.25, 0],
  rightElbow: [-0.24, -0.25, 0],
  leftWrist: [0.25, 0, 0],
  rightWrist: [-0.25, 0, 0],
  leftHip: [0.1, 0, 0],
  rightHip: [-0.1, 0, 0],
  leftKnee: [0.1, 0.42, 0],
  rightKnee: [-0.1, 0.42, 0],
  leftAnkle: [0.1, 0.82, 0],
  rightAnkle: [-0.1, 0.82, 0],
};
function seen(t: number, near = 1, hidden: readonly (keyof typeof BODY)[] = []): BodyDetection {
  const world = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 1 }));
  for (const [name, p] of Object.entries(standing))
    world[BODY[name as keyof typeof BODY]] = { x: p[0], y: p[1], z: p[2], visibility: 1 };
  const landmarks = world.map((p) => ({
    x: 0.5 + p.x * 0.25 * near,
    y: 0.55 + p.y * 0.4 * near,
    z: 0,
    visibility: 1,
  }));
  for (const name of hidden) landmarks[BODY[name]]!.visibility = 0.1;
  return {
    timestampMs: t,
    landmarks,
    worldLandmarks: world,
    sourceWidth: 640,
    sourceHeight: 480,
  } as unknown as BodyDetection;
}

describe('a dancing player', () => {
  it('has a 3D body from the first look, before standing still', () => {
    const [dancing, other] = [new BodyMotion({ dancing: true }), new BodyMotion()];
    expect(dancing.update(seen(0), 0).state.hint).toBe('stand_still');
    expect(dancing.update(seen(33), 33).state.skeleton).toBeTruthy();
    expect(other.update(seen(33), 33).state.skeleton).toBeFalsy();
  });
  it('stays the player side-on and after coming nearer', () => {
    const run = (motion: BodyMotion) => {
      let t = 0;
      for (; t < 2500; t += 33) motion.update(seen(t), t);
      const bad: string[] = [];
      for (const end = t + 9000; t < end; t += 33) {
        const { state } = motion.update(seen(t, 1.35, ['leftShoulder', 'leftHip']), t);
        if (state.hint !== 'ok' || !state.skeleton) bad.push(state.hint);
      }
      return bad.length;
    };
    expect(run(new BodyMotion({ dancing: true }))).toBe(0);
    expect(run(new BodyMotion())).toBeGreaterThan(0);
  });
  it('is what the game asks the kit for', () => {
    expect(info).toMatchObject({ dancing: true, autoResume: true, crowd: true });
  });
});

// ---- The whole game.
async function start(camera = true, low = true) {
  const room = fakeStudio({ blob: new Blob(['film']), seconds: 15 } as Clip);
  const r = new GameRuntime(
    { roundSeconds: game.roundSeconds! },
    {
      seed: 4,
      autoResumeMs: 1200,
      onReport: noteTo,
      onError: (e) => {
        throw e;
      },
    },
  );
  const stage = fakeStage(low);
  const songs: unknown[] = [];
  const sounds: string[] = [];
  let beat = 0;
  const g = {
    cameraControls: camera,
    scene: stage.scene,
    stage,
    muted: false,
    get score() {
      return r.score;
    },
    get player() {
      return r.player;
    },
    get phase() {
      return r.getView().phase;
    },
    onRoundStart: r.onRoundStart,
    onRoundEnd: r.onRoundEnd,
    onFrame: r.onFrame,
    onAnyFrame: r.onAnyFrame,
    onMove: r.onMove,
    onAnyMove: r.onAnyMove,
    addScore: r.addScore,
    showMessage: r.showMessage,
    ...gameParts(r),
    playSound: (name: string) => void sounds.push(name),
    loadSounds: () => Promise.resolve(),
    band: {
      play: (song: unknown) => void (songs.at(-1) !== song && songs.push(song)),
      energy: 0,
      get beat() {
        return beat;
      },
    },
    studio: room.studio,
  } as unknown as Game;
  const stop = (await game.setup(g)) as () => void;
  const run = (ms: number, body: BodyState | ((t: number) => BodyState)) => {
    for (let t = 0; t < ms; t += 33) {
      beat += (33 / 60_000) * bpm;
      r.tick(typeof body === 'function' ? body(t) : body, 33);
      stage.scene.render();
    }
    return r.getView().phase;
  };
  return { r, g, run, stop, songs, sounds, room, scene: stage.scene };
}
/** Somebody who really dances, seen 15 times a second. */
const lively = (t: number): BodyState => ({
  ...NO_BODY,
  hint: 'ok',
  readyProgress: 1,
  sideways: Math.sin(t / 900),
  skeleton: ownDance(Math.floor(t / 66) * 0.14),
});
const raise: BodyState = { ...lively(0), raised: 'right' };

describe('Dance Twin, the game', () => {
  beforeAll(noCanvas);
  beforeEach(() => {
    localStorage.clear();
    freshParts();
    hud.way = 'free';
    wear(usualLook);
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(bytes() as ArrayBuffer)));
  });

  it('keeps its party lights and the glow of its bulbs on a weak device (G17)', async () => {
    const { stop, scene } = await start(true, true);
    const lights = scene.meshes.filter((m) => /^dt (halos|far lights)/.test(m.name));
    expect(lights.length).toBeGreaterThan(3);
    for (const m of lights) expect((m as Mesh).getLODLevels()).toEqual([]);
    stop();
  });
  it(
    'copies before the round, lights the arches and ends by itself',
    { timeout: 60_000 },
    async () => {
      const { r, run, stop, songs, sounds, scene } = await start();
      const twin = scene.getTransformNodeByName('twin')!;
      expect(run(500, NO_BODY)).toBe('ready');
      expect(hud.copying).toBe(false);
      run(500, lively);
      expect(hud.copying).toBe(true);
      expect(twin.position.x).toBeGreaterThan(3);
      run(1500, raise);
      expect(run(4000, lively)).toBe('playing');
      expect(Math.abs(twin.position.x)).toBeLessThan(2);
      expect(songs).toContain(twinSong);
      expect(run(roundSeconds * 1000, lively)).toBe('finished');
      expect(hud.stars).toBe(3);
      expect(r.score).toBe(3);
      expect(reports.at(-1)).toMatchObject({ mode: 'free', ended: 'done', score: 3 });
      expect(sounds.filter((s) => s === 'good')).toHaveLength(3);
      expect(sounds).toContain('win');
      // The guest walks off: the results make room for the next one.
      run(13_000, NO_BODY);
      expect(hud.rested).toBe(true);
      stop();
    },
  );

  it('gives a still guest no star, and waits for one who leaves', { timeout: 60_000 }, async () => {
    const { run, stop } = await start(true, false);
    const still: BodyState = { ...lively(0), skeleton: poseOf(steps.stand), sideways: 0 };
    run(1500, { ...still, raised: 'right' });
    expect(run(8000, still)).toBe('playing');
    expect(run(3000, NO_BODY)).toBe('paused');
    run(1300, still);
    expect(run(4500, still)).toBe('playing');
    run(roundSeconds * 1000, still);
    expect(hud.stars).toBe(0);
    stop();
  });

  it('changes clothes at once, and dances with the keys', { timeout: 60_000 }, async () => {
    const { r, run, stop, scene } = await start(false);
    const jumper = scene.getMeshByName('twin jumper')!.material as unknown as {
      diffuseColor: { toHexString(): string };
    };
    wear({ ...usualLook, outfit: 3, style: 'buns' });
    run(100, NO_BODY);
    expect(jumper.diffuseColor.toHexString().toLowerCase()).toBe(outfits[3]!.hex);
    expect(scene.getMeshByName('twin hair_buns')!.isEnabled()).toBe(true);
    expect(scene.getMeshByName('twin hair_waves')!.isEnabled()).toBe(false);
    run(1500, { ...NO_BODY, hint: 'ok', raised: 'right' });
    run(4000, { ...NO_BODY, hint: 'ok' });
    r.move({ type: 'jump', sequence: 1, timestampMs: 0 } as never);
    expect(run(500, { ...NO_BODY, hint: 'ok' })).toBe('playing');
    stop();
    expect(scene.getMeshByName('twin jumper')).toBeNull();
  });

  it(
    'has a studio: asks, counts down, records and shows the clip',
    { timeout: 60_000 },
    async () => {
      let clock = 0;
      vi.spyOn(performance, 'now').mockImplementation(() => clock);
      URL.createObjectURL = () => 'blob:clip';
      URL.revokeObjectURL = vi.fn();
      const { r, run, stop, scene, room } = await start(true);
      const play = (seconds: number) => {
        for (let t = 0; t < seconds; t += 0.1) {
          clock += 100;
          run(33, lively(clock));
        }
      };
      act.open();
      expect(studio).toMatchObject({ step: 'setup', canRecord: true, hasCamera: true });
      act.showCamera(true);
      expect(scene.getMeshByName('dt platform')!.isEnabled()).toBe(false);
      expect(scene.getMeshByName('dt shade')!.isEnabled()).toBe(true);
      studio.seconds = 15;
      expect(room.log).not.toContain('record');
      act.begin(); // everybody said yes
      play(4);
      expect([studio.step, room.log.includes('record')]).toEqual(['count', false]);
      play(1.5);
      expect([studio.step, room.log.at(-1)]).toEqual(['record', 'record']);
      play(15);
      await Promise.resolve();
      expect([studio.step, studio.url]).toEqual(['review', 'blob:clip']);
      act.save();
      await vi.waitFor(() => expect(studio.saved).toContain('Movies/MotionPlay'));
      act.again();
      expect(studio.url).toBe('');
      // The game itself never began, and it comes back as it was.
      expect(r.getView().phase).toBe('ready');
      act.close();
      expect(studio.step).toBe('off');
      expect(scene.getMeshByName('dt platform')!.isEnabled()).toBe(true);
      expect(room.log.at(-1)).toBe('close');
      // Leaving in the middle of a recording keeps nothing.
      act.open();
      act.begin();
      play(7);
      expect(studio.step).toBe('record');
      stop();
      expect([studio.step, room.log.at(-1)]).toEqual(['off', 'close']);
      vi.restoreAllMocks();
    },
  );

  it('deletes a clip that nobody looks at, and one whose dancer has gone (G6)', async () => {
    URL.createObjectURL = () => 'blob:clip';
    URL.revokeObjectURL = vi.fn();
    const { r, run, stop } = await start(true);
    const film = async () => {
      let clock = performance.now();
      const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
      act.open();
      studio.seconds = 15;
      act.begin();
      for (let i = 0; i < 220 && studio.step !== 'making'; i++) {
        clock += 100;
        run(33, lively(clock));
      }
      await vi.waitFor(() => expect(studio.step).toBe('review'));
      now.mockRestore();
    };
    await film();
    // Somebody stands there, or presses a key: it stays.
    run(20_000, lively(0));
    run(40_000, NO_BODY);
    expect([studio.step, studio.goesIn]).toEqual(['review', 20]);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    run(1000, NO_BODY);
    expect([studio.step, studio.goesIn]).toEqual(['review', null]);
    run(61_000, NO_BODY);
    expect([studio.step, studio.url]).toEqual(['off', '']);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:clip');
    r.setPlayer('p1');
    await film();
    r.setPlayer('p2');
    expect([studio.step, studio.url]).toEqual(['off', '']);
    stop();
  }, 60_000);
});

describe('a dance to join in with', () => {
  const beats = 80;
  const levels = ['easy', 'normal', 'advanced'] as const;
  const stand = poseOf(steps.stand);
  /** Runs a whole round; `dance` says what the guest does for what the twin shows. */
  const play = (
    r: Routine,
    dance: (slot: Routine['plan'][number] | null, at: number) => BodySkeleton | null,
    until = beats,
  ) => {
    const lit: number[] = [];
    let slot: Routine['plan'][number] | null = null;
    let missed = 0;
    for (let at = 0; at < until; at += 0.06) {
      const now = r.advance((0.06 * 60) / bpm, at, dance(slot, at));
      ({ slot } = now);
      if (now.lit) lit.push(now.lit);
      if (now.missed) missed++;
    }
    return { lit, missed };
  };

  it('fills the round at every level, and the harder one has more moves', () => {
    for (const dance of Object.keys(dances) as DanceId[]) {
      const plans = levels.map((l) => planOf(dance, l, beats));
      for (const plan of plans) {
        plan.forEach((s, i) => i && expect(s.from).toBe(plan[i - 1]!.from + plan[i - 1]!.beats));
        const last = plan.at(-1)!;
        expect(last.from + last.beats).toBeLessThanOrEqual(beats - 6);
        expect(last.from + last.beats).toBeGreaterThan(beats - 17);
      }
      expect(plans[0]!.length).toBeLessThan(plans[1]!.length);
      expect(plans[1]!.length).toBeLessThan(plans[2]!.length);
    }
    expect(levelOf({ level: null, slower: false })).toBe('normal');
    expect(levelOf({ level: 'advanced', slower: true })).toBe('easy');
  });

  it('counts a guest who joins in a little late, on either side, and lights all arches', () => {
    for (const level of levels) {
      const r = new Routine('corner', level, beats);
      // What the twin showed 0.6 beats ago, the wrong way round.
      const before: (BodySkeleton | null)[] = [];
      const { lit, missed } = play(r, (slot) => {
        before.push(slot ? mirrored(slot.pose) : stand);
        return before.at(-11) ?? stand;
      });
      expect([lit, missed]).toEqual([[1, 2, 3], 0]);
      expect(r.joined).toBe(r.plan.length);
    }
  });

  it('counts nothing for somebody who stands there, or is not there', () => {
    for (const seen of [stand, null])
      for (const dance of Object.keys(dances) as DanceId[]) {
        const r = new Routine(dance, 'easy', beats);
        const { lit, missed } = play(r, () => seen);
        expect([r.joined, lit, missed], dance).toEqual([0, [], r.plan.length]);
        expect(r.marks.every((m) => m === 'missed')).toBe(true);
      }
  });

  it('does not count an arm that only passes through', () => {
    const star = poseOf(moves.star.step);
    expect(joins(star, star, 'normal')).toBe(true);
    const r = new Routine('sunshine', 'normal', beats);
    const { from } = r.plan.find((s) => s.move === 'star')!;
    play(r, (_, at) => (at > from + 2 && at < from + 2.2 ? star : stand));
    expect(r.joined).toBe(0);
  });

  it('gives more room to who asked for bigger targets or more time, and no gift to hanging arms', () => {
    const star = poseOf(moves.star.step);
    // The arms sink from the star to hanging: the roomy rule still counts some way further down.
    const { right, left } = moves.star.step;
    const sink = (arm: NonNullable<Step['right']>, k: number): Step['right'] =>
      [0, 1].map((i) =>
        arm[i]!.map((v, axis) => v * (1 - k) + (axis === 1 ? -k : 0)),
      ) as unknown as Step['right'];
    const lowest = (roomy: boolean): number => {
      let k = 0;
      while (k < 1) {
        const pose = poseOf({ ...moves.star.step, right: sink(right!, k), left: sink(left!, k) });
        if (!joins(star, pose, 'normal', roomy)) break;
        k += 0.02;
      }
      return k;
    };
    expect(lowest(true)).toBeGreaterThan(lowest(false) + 0.03);
    expect(lowest(true)).toBeLessThan(0.95);
    expect(joins(star, stand, 'easy', true)).toBe(false);
  });

  it('can be joined from a chair: the legs do not matter', () => {
    for (const { step } of Object.values(moves)) {
      const sitting: Step = { ...step, rightLeg: undefined, leftLeg: undefined };
      expect(joins(poseOf(step), poseOf(sitting), 'advanced')).toBe(true);
    }
  });

  it('counts on the beat, and goes on in step with the music after a pause', () => {
    const r = new Routine('sunshine', 'normal', beats);
    const count = (beat: number) => r.advance(0.03, beat, null).count;
    const seen: number[] = [];
    for (let at = 0; at < 12; at += 0.5) seen.push(count(at));
    expect(seen.slice(0, 8)).toEqual(Array(8).fill(0));
    expect(seen.slice(8, 20)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 1, 1, 2, 2]);
    // The music ran on for 20.5 beats while the round waited: only the half beat counts.
    expect([count(32), count(32.5), count(33)]).toEqual([1, 1, 2]);
  });

  it('is played in the game, reported, and gone for the next guest in a hall', async () => {
    hud.way = 'free';
    freshParts();
    const { r, run, stop } = await start(true);
    hud.way = 'corner';
    const shown = (): BodyState => ({
      ...lively(0),
      sideways: 0,
      skeleton: mirrored(poseOf(hud.move ? moves[hud.move as MoveId].step : steps.stand)),
    });
    run(1500, raise);
    expect(run(4000, shown)).toBe('playing');
    expect(hud.follows).toBe(true);
    expect(run(roundSeconds * 1000, shown)).toBe('finished');
    expect(hud.stars).toBe(3);
    expect(r.score).toBe(3);
    const { length } = hud.marks;
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      mode: 'corner',
      level: 'normal',
      ended: 'done',
      score: 3,
      stats: { stars: 3, moves: length, joined: length },
    });
    changeExhibition({ on: true });
    r.setPlayer('a');
    r.setPlayer('b');
    expect(hud.way).toBe('free');
    changeExhibition({ on: false });
    stop();
  }, 60_000);

  it('can be tried with the keys', async () => {
    freshParts();
    const { r, run, stop } = await start(false);
    hud.way = 'knees';
    run(1500, { ...NO_BODY, hint: 'ok', raised: 'right' });
    run(4000, { ...NO_BODY, hint: 'ok' });
    for (let i = 0; i < 200 && hud.move !== 'kick'; i++) run(33, { ...NO_BODY, hint: 'ok' });
    r.move({ type: 'jump', sequence: 1, timestampMs: 0 } as never); // the star: not this move
    run(66, { ...NO_BODY, hint: 'ok' });
    expect(hud.marks.filter((m) => m === 'joined')).toHaveLength(0);
    r.move({ type: 'kick', side: 'left', sequence: 2, timestampMs: 0 } as never);
    run(66, { ...NO_BODY, hint: 'ok' });
    expect(hud.marks.filter((m) => m === 'joined')).toHaveLength(1);
    stop();
  }, 60_000);
});

describe('Dance Twin screens', () => {
  const mounted: App[] = [];
  function mount(props: Record<string, unknown>) {
    const p = reactive({ phase: 'ready', source: 'phone', hint: 'no_body', ...props });
    const started: number[] = [];
    const el = document.createElement('div');
    document.body.append(el);
    const app = createApp({
      render: () => h(DanceHUD, { ...p, onStart: () => started.push(1) }),
    });
    app.mount(el);
    mounted.push(app);
    return { el, p, started };
  }
  const at = (el: HTMLElement, id: string) =>
    el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  beforeEach(() => {
    for (const app of mounted.splice(0)) app.unmount();
    document.body.innerHTML = '';
    localStorage.clear();
    wear(usualLook);
    Object.assign(hud, { stars: 0, copying: false, rested: false, way: 'free', follows: false });
  });

  it('picks a look and starts from the title', async () => {
    const { el, p, started } = mount({});
    await nextTick();
    expect(at(el, 'dt-camera')!.textContent).toContain('Step in front of the camera');
    p.hint = 'ok';
    await nextTick();
    expect(at(el, 'dt-camera')!.textContent).toContain('Raise a hand to start');
    at(el, 'dt-outfit')!.click();
    await nextTick();
    expect(look.value.outfit).toBe(1);
    expect(at(el, 'dt-outfit')!.textContent).toContain(outfits[1]!.name);
    at(el, 'dt-style')!.click();
    at(el, 'dt-hair')!.click();
    at(el, 'dt-skin')!.click();
    at(el, 'dt-surprise')!.click();
    expect(checkLook(look.value)).toEqual(look.value);
    at(el, 'dt-start')!.click();
    expect(started).toHaveLength(1);
  });

  it('moves with a TV remote', async () => {
    mount({});
    await nextTick();
    await nextTick();
    const key = (k: string) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: k, cancelable: true }));
    expect((document.activeElement as HTMLElement).dataset['testid']).toBe('dt-start');
    key('ArrowDown');
    expect((document.activeElement as HTMLElement).dataset['testid']).toBe('dt-outfit');
    key('ArrowRight');
    expect((document.activeElement as HTMLElement).dataset['testid']).toBe('dt-style');
    // The dance to pick stands beside the start button, over this one.
    key('ArrowUp');
    expect((document.activeElement as HTMLElement).dataset['testid']).toBe('dt-way');
    key('ArrowLeft');
    expect((document.activeElement as HTMLElement).dataset['testid']).toBe('dt-start');
  });

  it('offers the dances, shows the move, its count and the next, and what was joined', async () => {
    const { el, p } = mount({});
    await nextTick();
    expect(at(el, 'dt-level')).toBeNull();
    at(el, 'dt-way')!.click();
    await nextTick();
    expect(at(el, 'dt-way')!.textContent).toMatch(/Sunshine|சன்ஷைன்/);
    expect(at(el, 'dt-level')).toBeTruthy();
    Object.assign(hud, { follows: true, move: 'star', next: 'sass', count: 3 });
    hud.marks = ['joined', 'missed', 'joined', ''];
    p.phase = 'playing';
    await nextTick();
    expect(at(el, 'dt-move')!.textContent).toMatch(/star|நட்சத்திரம்/);
    expect(at(el, 'dt-moves')!.querySelector('.on')!.textContent).toBe('3');
    expect(at(el, 'dt-moves')!.textContent).toMatch(/hips|இடுப்பில்/);
    p.phase = 'finished';
    await nextTick();
    expect(at(el, 'dt-joined')!.textContent).toContain('2 / 4');
    Object.assign(hud, { follows: false, way: 'free', marks: [], move: null, next: null });
  });

  it('shows stars and time while dancing, the results after it, and the title again', async () => {
    const { el, p } = mount({ phase: 'playing', remaining: 12_400 });
    hud.stars = 2;
    await nextTick();
    expect(at(el, 'dt-time')!.textContent).toContain('13');
    expect(at(el, 'dt-stars')!.querySelectorAll('.lit')).toHaveLength(2);
    p.phase = 'paused';
    await nextTick();
    expect(at(el, 'dt-paused')!.textContent).toContain('COME BACK!');
    p.phase = 'finished';
    await nextTick();
    expect(at(el, 'dt-results')!.textContent).toContain('WOW, WHAT A DANCE!');
    hud.rested = true;
    await nextTick();
    expect(at(el, 'dt-title')).toBeTruthy();
  });
});
