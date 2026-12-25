/**
 * What the swing test looks like: a plain pitch on a green field, a bowler, the batter with a bat,
 * and a ring that closes on the ball when it is time to swing. The full stadium comes later.
 */
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { BodySide, BodySkeleton, BodyState, Stage } from '@mp/game-kit';
// The two figures are Wall Volley's sculpted player, so both games keep one person.
import { volleyPlayer } from '../wall-volley/player';
import type { PlayerModel } from '../wall-volley/model';
import { playerScale } from '../wall-volley/rally';
import { ballTrail } from '../wall-volley/trail';
import { batter, bowler, holding, runUpAway } from './acting';
import { ballRadius, boundary, delivery, releaseAt, type Vec } from './flight';
import { flightMs, runUpMs, type Over, type Verdict } from './over';

const colours: Readonly<Record<Verdict, string>> = {
  perfect: '#ffd23f',
  early: '#46c8ff',
  late: '#ff8a3c',
  missed: '#ffffff',
};
/** The batter stands beside the ball's line, so the ball is never hidden behind them. */
const batterX = -0.52;
/** The ring starts to close this long before the ball should be hit. */
const ringMs = 900;

const still = { set: false, bump: false, dig: false };
const nothing = { shot: null, age: 99 };
const noBall = { shot: null, in: Infinity };

/** A body state that only carries a 3D body. */
function acted(skeleton: BodySkeleton): BodyState {
  return {
    timestampMs: 0,
    hint: 'ok',
    readyProgress: 1,
    sideways: 0,
    lean: 0,
    rise: 0,
    drop: 0,
    arms: { left: null, right: null },
    legs: { left: null, right: null },
    dodging: null,
    airborne: false,
    ducking: false,
    raised: null,
    joints: null,
    placement: null,
    skeleton,
  };
}

export interface View {
  over: Over | null;
  side: BodySide;
  /** The real player; null with the keyboard and while nobody is seen. */
  player: BodyState | null;
  /** Ms since the swing key was pressed; null with a camera or when nobody swung. */
  acted: number | null;
  preview: boolean;
}

export function ground(stage: Stage, model: PlayerModel | null) {
  const { scene, camera, keyLight, reducedMotion } = stage;
  stage.usePerspective();
  stage.useGlow(false);
  scene.clearColor.set(0.55, 0.78, 0.95, 1);
  keyLight.direction = new Vector3(0.35, -1, 0.45).normalize();
  keyLight.position = new Vector3(-8, 20, -10);
  const made: { dispose(): void }[] = [];

  function material(name: string, hex: string, glow = 0.12, flat = false) {
    const m = new StandardMaterial('cr ' + name, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = flat ? m.diffuseColor.clone() : m.diffuseColor.scale(glow);
    m.specularColor.setAll(flat ? 0 : 0.06);
    m.disableLighting = flat;
    made.push(m);
    return m;
  }
  function put<T extends Mesh>(mesh: T, m: StandardMaterial, x = 0, y = 0, z = 0): T {
    mesh.material = m;
    mesh.position.set(x, y, z);
    mesh.isPickable = false;
    return mesh;
  }
  const flat = (
    name: string,
    w: number,
    d: number,
    m: StandardMaterial,
    x: number,
    y: number,
    z: number,
  ) => {
    const g = put(B.CreateGround('cr ' + name, { width: w, height: d }, scene), m, x, y, z);
    g.freezeWorldMatrix();
    return g;
  };

  // ---- Field, sky and pitch: painted in the points, so there is no picture to load.
  const white = material('white', '#ffffff', 0, true);
  const painted = material('painted', '#ffffff', 0, true);
  const field = new Mesh('cr field', scene);
  {
    const positions: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    const quad = (z0: number, z1: number, a: readonly number[]) => {
      const k = positions.length / 3;
      for (const [x, z] of [
        [-90, z0],
        [90, z0],
        [90, z1],
        [-90, z1],
      ] as const) {
        positions.push(x, 0, z);
        // Paler far away, like through a little haze.
        const haze = Math.min(1, Math.max(0, z / 110)) * 0.55;
        colors.push(...a.map((c, i) => c + ([0.62, 0.8, 0.72][i]! - c) * haze), 1);
      }
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    for (let i = 0; i < 26; i++)
      quad(-14 + i * 5, -9 + i * 5, i % 2 ? [0.25, 0.56, 0.22] : [0.29, 0.62, 0.25]);
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.colors = colors;
    data.normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
    data.applyToMesh(field);
    painted.backFaceCulling = false;
    field.material = painted;
    field.freezeWorldMatrix();
  }
  const sky = new Mesh('cr sky', scene);
  {
    const positions: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    const rows: readonly (readonly [y: number, r: number, g: number, b: number])[] = [
      [0, 0.2, 0.42, 0.26],
      [3.2, 0.24, 0.47, 0.3],
      [3.2, 0.86, 0.95, 1],
      [22, 0.5, 0.78, 0.98],
      [70, 0.2, 0.5, 0.88],
    ];
    const around = 24;
    for (const [y, r, g, b] of rows)
      for (let i = 0; i <= around; i++) {
        const a = -Math.PI * 0.62 + (i / around) * Math.PI * 1.24;
        // The hedge at the far end goes up and down a little.
        const bump = y === 3.2 ? 0.7 * Math.sin(i * 2.1) + 0.4 * Math.sin(i * 5.3) : 0;
        positions.push(Math.sin(a) * 88, y + bump, Math.cos(a) * 88 + 8);
        colors.push(r, g, b, 1);
      }
    for (const row of [0, 2, 3])
      for (let i = 0; i < around; i++) {
        const k = row * (around + 1) + i;
        indices.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1);
      }
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.colors = colors;
    data.applyToMesh(sky);
    sky.material = painted;
    sky.freezeWorldMatrix();
  }
  const strip = material('strip', '#cfae76', 0, true);
  flat('strip', 4.4, 21, strip, 0, 0.006, 5.9);
  for (const z of [1.9, 11.3]) flat('crease ' + z, 4.4, 0.11, white, 0, 0.012, z);
  for (const x of [-1.9, 1.9]) flat('side crease ' + x, 0.09, 3, white, x, 0.012, 0.4);
  const rope = put(
    B.CreateTorus('cr rope', { diameter: boundary * 2, thickness: 0.35, tessellation: 64 }, scene),
    white,
    0,
    0.1,
    6,
  );
  rope.freezeWorldMatrix();
  const wood = material('wood', '#c9a468', 0.1);
  for (const z of [-0.55, 13.7])
    for (const x of [-0.17, 0, 0.17]) {
      const h = 1.03;
      const stump = put(
        B.CreateCylinder('cr stump', { diameter: 0.06, height: h, tessellation: 8 }, scene),
        wood,
        x,
        h / 2,
        z,
      );
      stump.freezeWorldMatrix();
    }

  // ---- The two people.
  const hitter = volleyPlayer(stage, model);
  hitter.wear({ shirt: 6, number: 7 });
  const batterPlace = new TransformNode('cr batter place', scene);
  hitter.root.parent = batterPlace;
  const thrower = volleyPlayer(stage, model);
  thrower.wear({ shirt: 5, number: 11 });
  const bowlerPlace = new TransformNode('cr bowler place', scene);
  bowlerPlace.rotation.y = Math.PI; // he runs towards the batter
  thrower.root.parent = bowlerPlace;

  // ---- The bat: a blade and a handle, held where the player's hands are.
  const bat = new TransformNode('cr bat', scene);
  bat.rotationQuaternion = Quaternion.Identity();
  bat.scaling.setAll(playerScale);
  const willow = material('willow', '#c9a86a', 0.12);
  const grip = material('grip', '#d62f3f', 0.25);
  const blade = put(
    B.CreateBox('cr blade', { width: 0.125, height: 0.56, depth: 0.05 }, scene),
    willow,
    0,
    -0.44,
  );
  const spine = put(
    B.CreateBox('cr spine', { width: 0.04, height: 0.4, depth: 0.05 }, scene),
    willow,
    0,
    -0.5,
    -0.03,
  );
  const handle = put(
    B.CreateCylinder('cr handle', { diameter: 0.042, height: 0.36, tessellation: 10 }, scene),
    grip,
    0,
    0.01,
  );
  for (const m of [blade, spine, handle]) {
    m.parent = bat;
    stage.addShadowCaster(m);
  }

  // ---- Ball, its shadow and trail, the ring, and the flash of a hit.
  const leather = material('leather', '#d3202c', 0.45);
  leather.specularColor.setAll(0.5);
  const ball = put(
    B.CreateSphere('cr ball', { diameter: ballRadius * 2, segments: 12 }, scene),
    leather,
  );
  stage.addShadowCaster(ball);
  const shade = material('shade', '#0b2410', 0, true);
  shade.alpha = 0.35;
  const ballShade = put(
    B.CreateDisc('cr ball shade', { radius: ballRadius * 1.25, tessellation: 16 }, scene),
    shade,
  );
  ballShade.rotation.x = Math.PI / 2;
  const trail = ballTrail(scene, camera, 'cr trail');
  const trailColour = Color3.FromHexString('#ffffff');
  const ringColour = material('ring', '#ffffff', 0, true);
  const ring = put(
    B.CreateTorus('cr ring', { diameter: 1, thickness: 0.045, tessellation: 40 }, scene),
    ringColour,
  );
  ring.rotation.x = Math.PI / 2; // upright, facing the batter
  const flashColour = material('flash', '#ffffff', 0, true);
  const flash = put(B.CreateDisc('cr flash', { radius: 1, tessellation: 28 }, scene), flashColour);
  flash.billboardMode = Mesh.BILLBOARDMODE_ALL;

  const hands = new Vector3(0, 1.3, 0.3);
  const down = new Vector3(0, -1, 0);
  const batDir = new Vector3(0, -1, 0);
  const wanted = new Vector3();
  const goal = new Quaternion();
  const look = new Vector3();
  let clock = 0;
  let lastBall: Vec | null = null;
  let lookY = 1.2,
    lookX = 0;

  function drawBat(dt: number, m: number) {
    batterPlace.computeWorldMatrix(true);
    const at = hitter.hands();
    if (!at) return;
    hands.set(at.both.x, at.both.y, at.both.z);
    // The camera sees hands, not a bat: it goes on where the arms point, and stands up behind the
    // batter when the hands go back.
    const chest = { x: batterX * m, y: 1.32 * playerScale, z: 0 };
    wanted.set(hands.x - chest.x, hands.y - chest.y, hands.z - chest.z);
    const reach = Math.max(0.2, wanted.length());
    wanted.scaleInPlace(1 / reach);
    const back = Math.min(1, Math.max(0, (-hands.z - 0.05) / 0.4));
    const over = Math.min(1, Math.max(0, (hands.y - chest.y + 0.1) / 0.5));
    wanted.y += 1.7 * back + 0.5 * over;
    wanted.x += 0.12 * m;
    wanted.normalize();
    const k = 1 - Math.exp(-dt * 22);
    Vector3.LerpToRef(batDir, wanted, k, batDir);
    if (batDir.lengthSquared() < 1e-4) batDir.copyFrom(wanted);
    batDir.normalize();
    Quaternion.FromUnitVectorsToRef(down, batDir, goal);
    bat.rotationQuaternion!.copyFrom(goal);
    bat.position.copyFrom(hands);
  }

  function draw(ms: number, v: View) {
    const dt = ms / 1000;
    clock += dt;
    const m = v.side === 'right' ? 1 : -1;
    const over = v.over;
    const phase = over?.phase ?? 'wait';
    const flying = phase === 'flight' || phase === 'shot' || phase === 'past';
    const at = over?.ball ?? null;
    const toBat = over && phase === 'flight' ? over.arrival - over.clock : Infinity;

    // The batter copies the player; without a camera he waits and plays by himself.
    const body = v.player?.skeleton
      ? { ...v.player, skeleton: holding(v.player.skeleton) }
      : acted(batter(v.side, clock, Number.isFinite(toBat) ? 1 - toBat / 900 : 0, v.acted));
    const frame = {
      dt,
      clock,
      ball: at ?? { x: 0, y: 2, z: 14 },
      last: nothing,
      held: still,
      coming: noBall,
      missAge: 99,
      cheerAge: 99,
      celebrate: false,
    };
    batterPlace.position.set(batterX * m, 0, 0);
    hitter.update({ ...frame, x: 0, player: body });
    hitter.shadow.position.set(batterX * m, 0.014, 0);
    drawBat(dt, m);

    // The bowler.
    const run =
      phase === 'runup'
        ? over!.age
        : phase === 'flight'
          ? runUpMs + over!.clock - over!.arrival + flightMs[over!.pace]
          : flying
            ? runUpMs + 2000
            : 0;
    const back = phase === 'wait' || phase === 'done' || !over ? 6.5 : runUpAway(run);
    const follow = Math.min(1, Math.max(0, (run - runUpMs) / 500)) * 0.7;
    // Right-handed, and facing us: his arm comes over on the left of the picture.
    const bx = releaseAt.x * m + 0.35;
    bowlerPlace.position.set(bx, 0, releaseAt.z + 0.2 + back - follow);
    thrower.update({ ...frame, x: 0, player: acted(bowler(run, clock)) });
    thrower.shadow.position.set(bx, 0.014, bowlerPlace.position.z);

    // The ball: in the bowler's hand until he lets go.
    bowlerPlace.computeWorldMatrix(true);
    const held = !at && (phase === 'runup' || phase === 'wait') ? thrower.hands() : null;
    const spot = at ?? held?.right ?? null;
    ball.isVisible = ballShade.isVisible = spot !== null;
    if (spot) {
      ball.position.set(spot.x, spot.y, spot.z);
      ballShade.position.set(spot.x, 0.02, spot.z);
      const s = Math.max(0.5, 1.2 - spot.y * 0.06);
      ballShade.scaling.setAll(s);
    }
    const jumped = !at || !lastBall || Math.hypot(at.x - lastBall.x, at.z - lastBall.z) > 4;
    if (jumped) trail.clear();
    if (at) {
      const hit = phase === 'shot' ? colours[over!.results.at(-1)!.verdict] : '#ffffff';
      trailColour.copyFrom(Color3.FromHexString(hit));
      trail.draw(dt, at, {
        color: trailColour,
        life: phase === 'shot' ? 0.6 : 0.28,
        width: 0.2,
        strength: phase === 'shot' ? 0.9 : 0.55,
      });
    }
    lastBall = at;

    // The ring closes on the place where bat and ball meet.
    const closing = toBat < ringMs && toBat > -160;
    ring.isVisible = closing;
    if (closing) {
      const c = delivery(0, flightMs[over!.pace], v.side);
      const u = Math.max(0, toBat / ringMs);
      ring.position.set(c.x, c.y, c.z);
      ring.scaling.setAll(ballRadius * 3 + 2.6 * u);
      const now = toBat < 130;
      ringColour.emissiveColor.set(1, now ? 0.85 : 1, now ? 0.2 : 1);
      ringColour.alpha = Math.min(1, (ringMs - toBat) / 200) * (toBat < 0 ? 1 + toBat / 160 : 1);
    }

    // A hit: one soft flash that grows and is gone.
    const age = phase === 'shot' ? over!.shotAge : 9;
    flash.isVisible = age < 0.28 && !!over?.shot;
    if (flash.isVisible) {
      const from = over!.shot!.from;
      flash.position.set(from.x, from.y, from.z - 0.15);
      flash.scaling.setAll(0.25 + age * 3.2);
      flashColour.emissiveColor = Color3.FromHexString(colours[over!.results.at(-1)!.verdict]);
      flashColour.alpha = 0.55 * (1 - age / 0.28);
    }
    moveCamera(dt, v, at, phase, m);
  }

  function moveCamera(dt: number, v: View, at: Vec | null, phase: string, m: number) {
    const aspect = stage.engine.getAspectRatio(camera) || 16 / 9;
    if (aspect < 1.5) {
      camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED;
      camera.fov = 1.05;
    } else {
      camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
      camera.fov = 0.74;
    }
    // Follows a hit ball with its eyes only, gently; the menu covers the left side.
    const follow = phase === 'shot' && at && !reducedMotion;
    const wantY = follow ? Math.min(6, 1.2 + Math.max(0, at.y - 2) * 0.5) : 1.2;
    const wantX = follow ? Math.max(-7, Math.min(7, (at.x / Math.max(12, at.z + 6)) * 9)) : 0;
    const k = 1 - Math.exp(-dt * 2.6);
    lookY += (wantY - lookY) * k;
    lookX += (wantX - lookX) * k;
    const aside = v.preview && aspect > 1.2 ? -1.9 : 0;
    camera.position.set(0.55 * m + aside, 3.05, -5.4);
    look.set(0.12 * m + aside * 1.05 + lookX, lookY, 9);
    camera.setTarget(look);
  }

  return {
    draw,
    dispose() {
      for (const m of made) m.dispose();
    },
  };
}
