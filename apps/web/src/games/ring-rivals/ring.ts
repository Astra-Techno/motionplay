/**
 * What the fight looks like: the hall as one wide picture, the ring in front of it, you from behind
 * and a robot before you. It is told what happens (`on`) and draws it (`draw`).
 */
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { BodyState, Stage } from '@mp/game-kit';
import { loadPerson } from '../wall-volley/person';
import { bits } from './bits';
import { boxer, landsAfter } from './boxer';
import { strikeMs, type FightEvent, type Side } from './fight';
import { loadModel } from './model';
import type { PoseName, V3 } from './pose';
import { robot, type Robot } from './robot';
import type { RivalId } from './rivals';
import tinkerUrl from './art/tinker.bin?url';
import tinkerLook from './art/tinker.webp';
import tinkerSmall from './art/tinker-small.webp';
import voltUrl from './art/volt.bin?url';
import voltLook from './art/volt.webp';
import voltSmall from './art/volt-small.webp';
import anvilUrl from './art/anvil.bin?url';
import anvilLook from './art/anvil.webp';
import anvilSmall from './art/anvil-small.webp';
import crownUrl from './art/crown.bin?url';
import crownLook from './art/crown.webp';
import crownSmall from './art/crown-small.webp';
import youUrl from './art/you.bin?url';
import youLook from './art/you.webp';
import shineUrl from './art/shine.webp';
import hallUrl from './art/hall.webp';
import hallSmall from './art/hall-small.webp';
import floorUrl from './art/floor.webp';
import floorSmall from './art/floor-small.webp';

const files: Readonly<Record<RivalId, readonly [bin: string, look: string, small: string]>> = {
  tinker: [tinkerUrl, tinkerLook, tinkerSmall],
  volt: [voltUrl, voltLook, voltSmall],
  anvil: [anvilUrl, anvilLook, anvilSmall],
  crown: [crownUrl, crownLook, crownSmall],
};

/** As scripts/ring_rivals/place.py took the hall: from here, degrees to each side, down and up. */
const eyeOfHall = { x: 0.25, y: 1.45, z: -1.2 };
const hall = { side: 78, low: -20, high: 38, far: 14 };
const floorSize = 7.3;

const spots = { you: { x: -0.42, z: -0.62 }, robot: { x: 0.24, z: 0.55 } };
/** The gloves glow this strongly just before they come. */
const hottest = 0.95;

export type Scene = 'menu' | 'fight' | 'result';

/** A hit: who asked for a calm picture gets a few sparks and no flash. */
export const hitLook = (count: number, few: boolean, calm: boolean) => ({
  flash: !calm,
  sparks: Math.ceil(count * (few ? 0.6 : 1) * (calm ? 0.4 : 1)),
});

export async function ring(stage: Stage, random: () => number) {
  const { scene, camera, keyLight } = stage;
  stage.usePerspective();
  stage.useGlow(false);
  scene.clearColor.set(0.004, 0.006, 0.014, 1);
  const few = stage.isLowDetail();
  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(t: T): T => (made.push(t), t);

  // ---- Light: warm from above, a blue lamp on the left, a red one on the right.
  keyLight.direction = new Vector3(0.25, -0.9, 0.55).normalize();
  keyLight.intensity = 0.7;
  keyLight.diffuse.set(1, 0.95, 0.88);
  keyLight.specular.set(0.9, 0.88, 0.84);
  const lamp = (name: string, way: Vector3, colour: Color3, strength: number) => {
    const l = keep(new DirectionalLight('rr ' + name, way.normalize(), scene));
    l.diffuse = colour;
    l.specular = colour;
    l.intensity = strength;
  };
  lamp('blue lamp', new Vector3(0.85, -0.45, -0.55), new Color3(0.2, 0.42, 1), 0.8);
  lamp('red lamp', new Vector3(-0.85, -0.45, -0.55), new Color3(1, 0.24, 0.42), 0.7);
  for (const l of scene.lights)
    if (l instanceof HemisphericLight) {
      l.direction = Vector3.Up();
      l.intensity = 1;
      l.diffuse.set(0.42, 0.43, 0.52);
      l.groundColor.set(0.13, 0.15, 0.27);
      l.specular.setAll(0);
    }

  const flat = (name: string, url: string | null) => {
    const m = keep(new StandardMaterial('rr ' + name, scene));
    m.disableLighting = true;
    m.diffuseColor.setAll(0);
    m.specularColor.setAll(0);
    m.emissiveColor.setAll(1);
    if (url) {
      const t = keep(new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE));
      t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
      t.anisotropicFilteringLevel = few ? 2 : 8;
      m.emissiveColor.setAll(0);
      m.emissiveTexture = t;
    }
    return m;
  };
  const still = <T extends Mesh>(mesh: T, m: StandardMaterial): T => {
    mesh.material = m;
    mesh.isPickable = false;
    return keep(mesh);
  };

  // ---- The hall: the inside of a piece of a ball round the place the picture was taken from.
  {
    const mesh = new Mesh('rr hall', scene);
    const p: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    const across = 36,
      up = 10;
    for (let j = 0; j <= up; j++)
      for (let i = 0; i <= across; i++) {
        const lon = ((i / across) * 2 - 1) * hall.side * (Math.PI / 180);
        const lat = (hall.low + (j / up) * (hall.high - hall.low)) * (Math.PI / 180);
        p.push(
          eyeOfHall.x + hall.far * Math.cos(lat) * Math.sin(lon),
          eyeOfHall.y + hall.far * Math.sin(lat),
          eyeOfHall.z + hall.far * Math.cos(lat) * Math.cos(lon),
        );
        uv.push(i / across, j / up);
        if (i < across && j < up) {
          const k = j * (across + 1) + i;
          idx.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
        }
      }
    const v = new VertexData();
    v.positions = p;
    v.uvs = uv;
    v.indices = idx;
    v.applyToMesh(mesh);
    const m = flat('hall', few ? hallSmall : hallUrl);
    m.backFaceCulling = false;
    still(mesh, m).freezeWorldMatrix();
  }

  // ---- The ring: its canvas with the light painted in, ropes and posts.
  const canvas = still(
    B.CreateGround('rr canvas', { width: floorSize, height: floorSize }, scene),
    flat('canvas', few ? floorSmall : floorUrl),
  );
  canvas.freezeWorldMatrix();
  const cloth = (name: string, hex: string, shine = 0.25) => {
    const m = keep(new StandardMaterial('rr ' + name, scene));
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(0.16);
    m.specularColor.setAll(shine);
    m.specularPower = 40;
    return m;
  };
  const red = cloth('red', '#e33b3b'),
    white = cloth('white', '#e8eaf2'),
    blue = cloth('blue', '#2f7bff'),
    steel = cloth('steel', '#22262e', 0.6);
  const edge = 3;
  const merged = (parts: Mesh[], m: StandardMaterial) => {
    const one = Mesh.MergeMeshes(parts, true, true);
    if (one) still(one, m).freezeWorldMatrix();
  };
  [red, white, blue].forEach((m, i) => {
    const y = 0.46 + 0.38 * i;
    const way = (points: Vector3[]) =>
      B.CreateTube('rr rope', { path: points, radius: 0.02, tessellation: few ? 6 : 10 }, scene);
    const sag = y - 0.02;
    merged(
      [
        way([new Vector3(-edge, y, edge), new Vector3(0, sag, edge), new Vector3(edge, y, edge)]),
        way([
          new Vector3(-edge, y, -1.6),
          new Vector3(-edge, sag, 0.7),
          new Vector3(-edge, y, edge),
        ]),
        way([new Vector3(edge, y, -1.6), new Vector3(edge, sag, 0.7), new Vector3(edge, y, edge)]),
      ],
      m,
    );
  });
  const posts: Mesh[] = [];
  for (const x of [-1, 1]) {
    const post = B.CreateCylinder(
      'rr post',
      { diameter: 0.11, height: 1.6, tessellation: 16 },
      scene,
    );
    post.position.set(x * (edge + 0.12), 0.7, edge + 0.12);
    const knob = B.CreateSphere('rr knob', { diameter: 0.15, segments: 10 }, scene);
    knob.position.set(x * (edge + 0.12), 1.5, edge + 0.12);
    posts.push(post, knob);
    const pad = B.CreateCapsule(
      'rr pad',
      { radius: 0.13, height: 1.18, tessellation: 14, capSubdivisions: 3 },
      scene,
    );
    pad.scaling.set(1.15, 1, 0.7);
    pad.rotation.y = (x * Math.PI) / 4;
    pad.position.set(x * (edge - 0.02), 0.78, edge - 0.02);
    merged([pad], x < 0 ? white : red);
    const ties = [-1, 1].map((k) => {
      const t = B.CreateCylinder(
        'rr tie',
        { diameter: 0.016, height: 0.76, tessellation: 6 },
        scene,
      );
      t.position.set(k > 0 ? x : x * edge, 0.84, k > 0 ? edge : 1);
      return t;
    });
    merged(ties, white);
  }
  merged(posts, steel);

  // ---- Soft shadows under everybody.
  const softDot = (name: string, stops: readonly (readonly [number, number])[]) => {
    const t = keep(new DynamicTexture('rr ' + name, { width: 128, height: 128 }, scene, true));
    t.hasAlpha = true;
    const ctx = t.getContext() as unknown as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, 128, 128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    t.update();
    return t;
  };
  const dot = softDot('dot', [
    [0, 1],
    [0.4, 0.62],
    [1, 0],
  ]);
  const shadow = (name: string, alpha: number) => {
    const m = flat(name, null);
    m.emissiveColor.set(0.006, 0.009, 0.025);
    m.opacityTexture = dot;
    m.alpha = alpha;
    m.disableDepthWrite = true;
    const mesh = still(B.CreateGround('rr ' + name, { width: 1, height: 1 }, scene), m);
    return mesh;
  };
  const under = { you: shadow('your shadow', 0.85), robot: shadow('robot shadow', 0.85) };
  const feet = {
    left: shadow('left foot shadow', 0.8),
    right: shadow('right foot shadow', 0.8),
  };
  [under.you, under.robot, feet.left, feet.right].forEach(
    (m, i) => (m.position.y = 0.008 + 0.002 * i),
  );

  // ---- The ring of light that closes on the glove before a blow, and the flash of a hit.
  const board = (name: string, texture: DynamicTexture) => {
    const m = flat(name, null);
    m.opacityTexture = texture;
    m.disableDepthWrite = true;
    m.alphaMode = Constants.ALPHA_ADD;
    const mesh = still(B.CreatePlane('rr ' + name, { size: 1 }, scene), m);
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.renderingGroupId = 1;
    mesh.setEnabled(false);
    return { mesh, m };
  };
  const hoop = board(
    'hoop',
    softDot('hoop', [
      [0, 0],
      [0.78, 0],
      [0.84, 1],
      [0.92, 1],
      [0.99, 0],
    ]),
  );
  const flash = board(
    'flash',
    softDot('flash', [
      [0, 1],
      [0.25, 0.8],
      [0.5, 0.25],
      [1, 0],
    ]),
  );
  flash.mesh.renderingGroupId = 0;
  const fly = bits(scene, few ? 110 : 220, random);

  // ---- The fighters.
  const [person, gloves] = await Promise.all([loadPerson(), loadModel(youUrl)]);
  const you = boxer(stage, person, gloves, youLook, shineUrl);
  Object.assign(you.base, spots.you);
  let foe: Robot | null = null;
  let foeId: RivalId | null = null;
  let wanted: RivalId | null = null;
  const models = new Map<RivalId, ReturnType<typeof loadModel>>();

  /** Brings another robot in. */
  async function rival(id: RivalId): Promise<void> {
    wanted = id;
    if (id === foeId) return;
    const [bin, look, small] = files[id];
    if (!models.has(id)) models.set(id, loadModel(bin));
    let model;
    try {
      model = await models.get(id)!;
    } catch (err) {
      models.delete(id);
      throw err;
    }
    if (wanted !== id || foeId === id || scene.isDisposed) return;
    const before = foe;
    foe = robot(stage, model, stage.isLowDetail() ? small : look, shineUrl);
    foeId = id;
    before?.dispose();
    arrive();
  }

  // ---- What goes on.
  let show: Scene = 'menu';
  let clock = 0;
  const later: { at: number; run: () => void }[] = [];
  const after = (s: number, run: () => void) => void later.push({ at: clock + s, run });
  let telegraph: { side: Side; foot: boolean; age: number; ms: number } | null = null;
  let flashAge = 9,
    flashSize = 0.5;
  let step = 0,
    stepTo = 0;
  let view = 0,
    back = 0;
  const look = new Vector3(),
    eye = new Vector3();
  let settled = false;

  function arrive() {
    if (!foe) return;
    foe.idle = 1;
    foe.dizzy = 0;
    foe.power = 1;
    foe.glow.L = foe.glow.R = foe.glow.foot = 0;
    foe.go(show === 'menu' ? 'stand' : 'guard', 350);
    telegraph = null;
    stepTo = 0;
  }
  const strike: Record<'hook' | 'straight' | 'sweep', readonly [PoseName, PoseName]> = {
    hook: ['hookBack', 'hookThrough'],
    straight: ['straightBack', 'straightThrough'],
    sweep: ['sweepBack', 'sweepThrough'],
  };
  function burst(at: V3, size: number, count: number, hex: readonly string[]) {
    flash.mesh.position.set(...at);
    flash.m.emissiveColor = Color3.FromHexString(hex[0]!);
    const look = hitLook(count, few, stage.reducedMotion);
    flashAge = look.flash ? 0 : 9;
    flashSize = size;
    fly.sparks(at, look.sparks, 1.6 + size, hex);
  }

  function on(e: FightEvent) {
    const f = foe;
    if (!f) return;
    switch (e.type) {
      case 'round':
        arrive();
        you.mood = 'fight';
        break;
      case 'windup': {
        const { blow, side } = e.attack;
        f.dizzy = 0;
        f.idle = 0.4;
        f.go(strike[blow][0], Math.min(420, e.ms * 0.4), side);
        telegraph = { side, foot: blow === 'sweep', age: 0, ms: e.ms + strikeMs * 0.45 };
        stepTo = 0;
        break;
      }
      case 'strike':
        f.idle = 0;
        f.go(strike[e.attack.blow][1], strikeMs * 0.62, e.attack.side);
        stepTo = 0.3;
        break;
      case 'avoided':
        telegraph = null;
        f.go('open', 420, e.attack.side);
        f.idle = 0.5;
        f.dizzy = 1;
        stepTo = 0.12;
        break;
      case 'hurt':
        telegraph = null;
        you.hurt();
        burst([you.where().x + 0.05, 1.35, you.where().z + 0.2], 0.55, 14, ['#ff6a4d', '#ffd36a']);
        after(0.12, () => {
          foe?.go('guard', 420);
          if (foe) foe.idle = 1;
          stepTo = 0;
        });
        break;
      case 'hit': {
        const target = () =>
          e.how === 'blocked'
            ? foe!.glove(e.hand === 'left' ? 'right' : 'left')
            : e.hit === 'straight' || e.hit === 'kick'
              ? foe!.chest()
              : foe!.head();
        if (e.hit === 'kick') you.kick(e.hand);
        else you.punch(e.hand, e.hit, target);
        after(e.hit === 'kick' ? 0.24 : landsAfter, () => {
          if (!foe) return;
          const at = target();
          if (e.how === 'blocked') {
            burst(at, 0.22, 5, ['#cfe0ff', '#ffffff']);
            if (!telegraph && fightPhase === 'guard') {
              foe.go('cover', 90, e.hand);
              after(0.4, () => fightPhase === 'guard' && !telegraph && foe?.go('guard', 300));
            }
            return;
          }
          const big = e.how === 'power';
          burst(at, big ? 1.5 : 0.62, big ? 70 : 24, ['#fff3c4', '#ffd36a', '#ff9b3d']);
          if (fightPhase === 'down') return;
          foe.go(big ? 'reel' : 'hit', big ? 120 : 80, e.hand === 'left' ? 'right' : 'left');
          stepTo = big ? -0.25 : 0;
          after(big ? 0.55 : 0.2, () => {
            if (fightPhase !== 'open') return;
            foe?.go('open', 260, e.hand);
            stepTo = 0.12;
          });
        });
        break;
      }
      case 'break':
        f.go('stand', 500);
        f.dizzy = 0;
        f.idle = 0.6;
        stepTo = -0.35;
        you.mood = 'rest';
        break;
      case 'down':
        telegraph = null;
        f.idle = 0;
        if (e.winner === 'you') {
          after(0.3, () => {
            if (!foe) return;
            foe.dizzy = 0;
            foe.go('sink', 520);
            stepTo = -0.3;
          });
          after(0.85, () => {
            foe?.go('sit', 460);
            if (foe) foe.power = 0;
          });
          after(1.1, () => {
            you.mood = 'won';
            fly.paper(few ? 70 : 150, paper);
          });
        } else {
          you.mood = 'lost';
          after(0.5, () => foe?.go('proud', 500));
        }
        break;
      case 'over':
        if (!e.result.knockout) {
          you.mood = e.result.won ? 'won' : 'lost';
          f.go(e.result.won ? 'stand' : 'proud', 500);
          stepTo = -0.2;
        }
        if (e.result.won) fly.paper(few ? 60 : 120, paper);
        break;
    }
  }
  const paper = ['#ffc531', '#ff4d6d', '#35c8ff', '#7be04a', '#ffffff', '#b67bff'];
  let fightPhase = 'ring';

  function moveCamera(dt: number) {
    const aspect = stage.engine.getAspectRatio(camera) || 16 / 9;
    const upright = aspect < 1;
    if (aspect < 1.5) {
      camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED;
      camera.fov = upright ? 0.5 : 0.86;
    } else {
      camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
      camera.fov = 0.585;
    }
    // It never shakes or follows a dodge: on a big TV that is hard to look at. It only glides from
    // the menu to the fight, and a step round at the end.
    const goal = show === 'fight' ? 1 : 0;
    view += (goal - view) * (settled ? 1 - Math.exp(-dt * 3.2) : 1);
    settled = true;
    const k = view;
    const mix = (a: number, b: number) => a + (b - a) * k;
    // The menu and the result lie on the left, so there the ring slides to the right.
    const away = upright ? 0 : -0.95;
    // After the fight both are shown from further back, raised arms and all.
    back += ((show === 'result' ? 1.5 : 0) - back) * (1 - Math.exp(-dt * 3.2));
    if (upright) eye.set(mix(0, 0.12), mix(1.5, 1.95), mix(-4.6, -4.7) - back);
    else eye.set(mix(away, 0.5), mix(1.35, 1.62), mix(-3.6, -3.35) - back);
    look.set(mix(away * 0.9, upright ? -0.02 : 0.06), mix(upright ? 0.75 : 1.02, 1.08), 0.6);
    camera.position.copyFrom(eye);
    camera.setTarget(look);
  }

  function draw(
    ms: number,
    now: { scene: Scene; phase: string; player: BodyState | null; copies: boolean },
  ) {
    const dt = Math.min(0.1, ms / 1000);
    clock += dt;
    fightPhase = now.phase;
    if (now.scene !== show) {
      show = now.scene;
      if (show !== 'result') {
        later.length = 0;
        fly.clear();
        arrive();
        you.mood = 'fight';
      }
    }
    for (let i = 0; i < later.length; i++)
      if (later[i]!.at <= clock) {
        const { run } = later.splice(i--, 1)[0]!;
        run();
      }
    you.show(show !== 'menu');
    under.you.setEnabled(show !== 'menu');
    you.draw(ms, now.player, now.copies);
    const at = you.where();
    under.you.position.x = at.x;
    under.you.position.z = at.z - 0.04;
    under.you.scaling.set(1.05 / (1 + at.up), 1, 0.85 / (1 + at.up));

    step += (stepTo - step) * (1 - Math.exp(-dt * 9));
    if (foe) {
      const menu = show === 'menu';
      foe.stand.x = menu ? 0.05 : spots.robot.x - 0.25 * Math.max(0, step);
      foe.stand.z = menu ? 0.1 : spots.robot.z - step;
      foe.stand.turn = menu ? 14 + 5 * Math.sin(clock * 0.7) : 4;
      if (telegraph) {
        telegraph.age += ms;
        const k = Math.min(1, telegraph.age / telegraph.ms);
        const heat = hottest * Math.min(1, k * 4);
        const side = telegraph.side === 'left' ? 'L' : 'R';
        foe.glow.L = !telegraph.foot && side === 'L' ? heat : 0;
        foe.glow.R = !telegraph.foot && side === 'R' ? heat : 0;
        foe.glow.foot = telegraph.foot ? heat : 0;
      } else {
        const cool = Math.exp(-dt * 7);
        foe.glow.L *= cool;
        foe.glow.R *= cool;
        foe.glow.foot *= cool;
      }
      foe.draw(ms);
      const hips = foe.hips();
      under.robot.position.x = hips[0];
      under.robot.position.z = hips[2] - 0.03;
      under.robot.scaling.set(1.35, 1, 1.05);
      for (const s of ['left', 'right'] as const) {
        const p = foe.foot(s);
        feet[s].position.x = p[0];
        feet[s].position.z = p[2] - 0.05;
        const k = 1 / (1 + 6 * Math.max(0, p[1] - 0.08));
        feet[s].scaling.set(0.34 * k, 1, 0.52 * k);
      }
      hoop.mesh.setEnabled(telegraph !== null);
      if (telegraph) {
        const k = Math.min(1, telegraph.age / telegraph.ms);
        const p = telegraph.foot ? foe.foot(telegraph.side) : foe.glove(telegraph.side);
        hoop.mesh.position.set(p[0], p[1], p[2]);
        hoop.mesh.scaling.setAll(0.36 + 0.95 * (1 - k));
        hoop.m.emissiveColor.set(1, 0.72 - 0.28 * k, 0.2);
        hoop.m.alpha = Math.min(1, k * 4);
      }
    }
    flashAge += dt;
    const life = 0.16 + 0.1 * flashSize;
    flash.mesh.setEnabled(flashAge < life);
    if (flashAge < life) {
      const k = flashAge / life;
      flash.mesh.scaling.setAll(flashSize * (0.45 + 0.75 * k));
      flash.m.alpha = 0.8 * (1 - k);
    }
    fly.draw(ms);
    moveCamera(dt);
  }

  return {
    rival,
    on,
    draw,
    /** A punch or a kick that hits nothing. */
    shadowbox(hand: Side, hit: 'straight' | 'side' | 'up' | 'kick') {
      if (hit === 'kick') you.kick(hand);
      else you.punch(hand, hit, () => foe?.chest() ?? [0, 1.2, 0.5]);
    },
    dispose() {
      foe?.dispose();
      for (const m of made) m.dispose();
    },
  };
}
export type Ring = Awaited<ReturnType<typeof ring>>;
