/**
 * What the cricket looks like: a pitch in a night stadium (`stadium.ts`), a bowler, the batter
 * in helmet and pads, and a ring that closes on the ball when it is time to swing.
 */
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { BatState, BodySide, BodySkeleton, BodyState, Stage } from '@mp/game-kit';
// The two figures are Wall Volley's sculpted player, so both games keep one person.
import { volleyPlayer } from '../wall-volley/player';
import type { PlayerModel } from '../wall-volley/model';
import { playerScale } from '../wall-volley/rally';
import { ballTrail } from '../wall-volley/trail';
import { bowler, runUpAway } from './acting';
import { BatFollower } from './follow';
import { ballRadius, contactAt, delivery, releaseAt, type Vec } from './flight';
import { batterKit, bowlerKit, dress, type Kit } from './kit';
import { flightMs, perfectMs, runUpMs, slowFor, slowPace, type Over, type Verdict } from './over';
import { rgb, Sculpt } from './sculpt';
import { stadium } from './stadium';
import { Batsman, figureOf, practiceMs, strokeFor, type StrokeName } from './strokes';

const colours: Readonly<Record<Verdict, string>> = {
  perfect: '#ffd600',
  early: '#5cc8ff',
  late: '#ff9a3c',
  missed: '#ffffff',
};
/** The batter stands beside the ball's line, so the ball is never hidden behind them. */
const batterX = -0.6;
/** The ring starts to close this long before the ball should be hit. */
const ringMs = 900;

const still = { set: false, bump: false, dig: false };
const nothing = { shot: null, age: 99 };
const noBall = { shot: null, in: Infinity };
/** What Wall Volley's player also asks for, and nobody here does. */
const plain = {
  dt: 0,
  clock: 0,
  ball: { x: 0, y: 2, z: 14 },
  last: nothing,
  held: still,
  coming: noBall,
  missAge: 99,
  cheerAge: 99,
  celebrate: false,
};
/** Changing from right- to left-handed takes this long. */
const changeMs = 420;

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
  preview: boolean;
  /** The real bat in the player's hands, when the camera looks for one. */
  bat?: BatState | null;
}

export function ground(stage: Stage, model: PlayerModel | null) {
  const { scene, camera, keyLight } = stage;
  stage.usePerspective();
  stage.useGlow(false);
  scene.clearColor.set(0.07, 0.19, 0.37, 1);
  // Floodlight from behind the batter's shoulder, so both players stand out from the grass.
  const light = new Vector3(0.62, -1, 0.5).normalize();
  keyLight.direction = light;
  keyLight.position = new Vector3(-8, 20, -10);
  const place = stadium(stage, light);
  const made: { dispose(): void }[] = [place];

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

  // ---- Both wickets in one mesh; the bails shine green.
  const solid = material('solid', '#ffffff', 0.12);
  solid.specularColor.setAll(0.14);
  const wickets = new Sculpt();
  for (const [z, k] of [
    [-0.95, 1],
    [13.3, 1.15],
  ] as const) {
    for (const x of [-0.17, 0, 0.17])
      wickets.stick([x, 0, z], [x, 1.02 * k, z], 0.036, 0.036, '#e6bd78', 10, true);
  }
  const stumps = place.mesh('wickets', wickets, solid);
  const bails = new Sculpt();
  for (const [z, k] of [
    [-0.95, 1],
    [13.3, 1.15],
  ] as const)
    for (const x of [-0.088, 0.088])
      bails.stick(
        [x - 0.076, 1.045 * k, z],
        [x + 0.076, 1.045 * k, z],
        0.026,
        0.026,
        '#19f08a',
        8,
        true,
      );
  place.mesh('bails', bails);

  // ---- The two people.
  const person = (kit: Kit) => {
    const p = volleyPlayer(stage, model && dress(model, kit));
    // Without the sculpted player he is made of simple shapes, in Wall Volley's own colours.
    p.wear({ shirt: model ? 0 : kit.batting ? 4 : 5, number: kit.number });
    return p;
  };
  const hitter = person(batterKit);
  const batterPlace = new TransformNode('cr batter place', scene);
  hitter.root.parent = batterPlace;
  const thrower = person(bowlerKit);
  const bowlerPlace = new TransformNode('cr bowler place', scene);
  bowlerPlace.rotation.y = Math.PI; // he runs towards the batter
  thrower.root.parent = bowlerPlace;

  // ---- The bat, held where the player's hands are.
  const bat = new TransformNode('cr bat', scene);
  bat.rotationQuaternion = Quaternion.Identity();
  bat.scaling.setAll(playerScale);
  const wood = new Sculpt()
    .egg([0, -0.46, 0], [0.066, 0.3, 0.026], '#d4b07a', { square: 0.35, around: 20 })
    .egg([0, -0.5, -0.022], [0.028, 0.24, 0.024], '#c39d66', { square: 0.6, around: 10 })
    .egg([0, -0.27, 0], [0.069, 0.06, 0.029], '#0d2a52', { square: 0.3, around: 20 })
    .stick([0, -0.2, 0], [0, 0.14, 0], 0.021, 0.021, '#00c767', 10, true)
    .egg([0, 0.145, 0], [0.028, 0.02, 0.028], '#00a85a', { around: 10 });
  const batMesh = place.mesh('bat', wood, solid, false);
  batMesh.parent = bat;
  stage.addShadowCaster(batMesh);

  // Shadows of their own shape, instead of a dark disc under the feet.
  for (const p of [hitter, thrower]) p.shadow.isVisible = false;
  // The eyes and the painted number lie on the figure and add nothing to its shadow.
  const outline = (p: typeof hitter) => p.meshes.filter((m) => !/number|gloss/.test(m.name));
  const far = outline(thrower).filter((m) => !/foot/.test(m.name));
  place.shadows.cast(stumps, batMesh, ...outline(hitter), ...far);

  // ---- Ball, its shadow and trail, the ring, and the spark of a hit.
  const leather = material('leather', '#ffffff', 0.55);
  leather.specularColor.setAll(0.4);
  const ball = put(
    B.CreateSphere('cr ball', { diameter: ballRadius * 2.2, segments: 14 }, scene),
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
  const trailColour = Color3.FromHexString('#ffd600');
  // A green ring stays where bat and ball meet; a white one closes on it.
  const targetColour = material('target', '#00e676', 0, true);
  const target = new TransformNode('cr target', scene);
  target.rotation.x = Math.PI / 2; // upright, facing the batter
  const goalRing = put(
    B.CreateTorus('cr goal ring', { diameter: 0.6, thickness: 0.05, tessellation: 44 }, scene),
    targetColour,
  );
  const insideColour = material('inside', '#00e676', 0, true);
  const inside = put(
    B.CreateDisc('cr inside', { radius: 0.29, tessellation: 32 }, scene),
    insideColour,
  );
  inside.rotation.x = -Math.PI / 2;
  insideColour.backFaceCulling = false;
  const ringColour = material('ring', '#ffffff', 0, true);
  const ring = put(
    B.CreateTorus('cr ring', { diameter: 1, thickness: 0.035, tessellation: 44 }, scene),
    ringColour,
  );
  for (const m of [goalRing, inside, ring]) m.parent = target;
  const spikes = new Sculpt();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const far = i % 2 ? 1 : 0.68;
    const n = [0, 0, -1] as const;
    spikes.point([c * 0.34 - s * 0.05, s * 0.34 + c * 0.05, 0], n, rgb('#ffffff'));
    spikes.point([c * 0.34 + s * 0.05, s * 0.34 - c * 0.05, 0], n, rgb('#ffffff'));
    spikes.point([c * far, s * far, 0], n, rgb('#ffffff'));
    spikes.indices.push(i * 3, i * 3 + 1, i * 3 + 2);
  }
  const flashColour = material('flash', '#ffffff', 0, true);
  flashColour.backFaceCulling = false;
  const flash = place.mesh('flash', spikes, flashColour, false);
  flash.billboardMode = Mesh.BILLBOARDMODE_ALL;

  // ---- The batter plays his own strokes; the player's swing says when.
  const batsman = new Batsman();
  const follower = new BatFollower();
  /** The hand he is drawn with, and how far he is through changing it (ms left). */
  let shown: BodySide | null = null;
  let changing = 0;
  const across = new Vector3(),
    handle = new Vector3(),
    face = new Vector3();
  let clock = 0;
  let lastBall: Vec | null = null;
  const look = new Vector3();
  /** Which side the camera stands on: 1 right-handed .. -1 left-handed. */
  let eye: number | null = null;
  let aside = 0;

  /** The player swung: `off` ms from the right moment, the bat meets the ball in `inMs`. */
  function swing(
    over: Over | null,
    off: number | null,
    inMs: number | null,
    stroke: StrokeName | null = null,
  ) {
    if (!over || off === null) {
      if (!batsman.playing) batsman.play(stroke ?? 'drive', practiceMs);
      return;
    }
    const name = stroke ?? strokeFor(off, perfectMs);
    const m = over.side === 'right' ? 1 : -1;
    if (inMs === null) return batsman.play(name);
    const at = delivery(over.clock + inMs - over.arrival, flightMs[over.pace], over.side);
    const k = playerScale;
    batsman.play(name, inMs, [(at.x * m - batterX) / k, at.y / k, at.z / k]);
  }

  function drawBatter(
    ms: number,
    side: BodySide,
    toBat: number,
    frame: object,
    real: BatState | null | undefined,
  ) {
    // Changing hands: he turns away and comes back the other way round, instead of jumping.
    if (shown === null) shown = side;
    if (side !== shown && changing <= 0) changing = changeMs;
    if (changing > 0) {
      const before = changing;
      changing -= ms;
      if (before > changeMs / 2 && changing <= changeMs / 2) shown = side;
    }
    const m = shown === 'right' ? 1 : -1;
    follower.update(ms, real, m < 0);
    batsman.hold(follower.direction, follower.weight);
    batsman.advance(ms, toBat);
    const f = figureOf(batsman.pose(), shown);
    const size = changing > 0 ? Math.max(0.02, Math.abs((2 * changing) / changeMs - 1)) : 1;
    batterPlace.scaling.set(size, 1, 1);
    batterPlace.position.set(batterX * m + f.x * playerScale, 0, f.z * playerScale);
    // `dt` 1: the figure is exactly where the pose says, not on its way there.
    hitter.update({ ...plain, ...frame, dt: 1, x: 0, player: acted(f.skeleton) });
    batterPlace.computeWorldMatrix(true);
    const at = hitter.hands();
    if (!at) return;
    // The bat lies in both hands, and its face looks where the stroke goes.
    bat.position.set(at.both.x, at.both.y, at.both.z);
    handle.set(-f.bat[0], -f.bat[1], -f.bat[2]);
    face.set(f.face[0], f.face[1], f.face[2]);
    Vector3.CrossToRef(handle, face, across);
    Vector3.CrossToRef(across, handle, face);
    Quaternion.RotationQuaternionFromAxisToRef(
      across.normalize(),
      handle.normalize(),
      face.normalize(),
      bat.rotationQuaternion!,
    );
    bat.scaling.set(playerScale * size, playerScale, playerScale);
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

    const frame = { dt, clock, ball: at ?? { x: 0, y: 2, z: 14 } };
    // A six in slow motion: the batter follows through as slowly as the ball leaves.
    const six = phase === 'shot' && over!.results.at(-1)!.runs === 6;
    const slow = six && over!.shotAge < slowFor * slowPace ? slowPace : 1;
    drawBatter(ms * slow, v.side, toBat, frame, v.bat);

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
    const big = phase === 'shot' && over!.results.at(-1)!.runs >= 4;
    const since = big ? over!.shotAge : 99;
    const woe = big ? Math.min(1, (since - 0.35) * 3) : 0;
    thrower.update({ ...plain, ...frame, x: 0, player: acted(bowler(run, clock, woe)) });

    // The ball: in the bowler's hand until he lets go.
    bowlerPlace.computeWorldMatrix(true);
    const held = !at && (phase === 'runup' || phase === 'wait') ? thrower.hands() : null;
    const spot = at ?? held?.right ?? null;
    ball.isVisible = ballShade.isVisible = spot !== null;
    if (spot) {
      ball.position.set(spot.x, spot.y, spot.z);
      // A hit ball is drawn larger the farther it is, or nobody on the sofa would see it land.
      ball.scaling.setAll(phase === 'shot' ? 1 + Math.max(0, spot.z - 3) * 0.055 : 1);
      ballShade.position.set(
        spot.x - (light.x / light.y) * spot.y,
        0.02,
        spot.z - (light.z / light.y) * spot.y,
      );
      const s = Math.max(0.5, 1.2 - spot.y * 0.06);
      ballShade.scaling.setAll(s);
    }
    const jumped = !at || !lastBall || Math.hypot(at.x - lastBall.x, at.z - lastBall.z) > 4;
    if (jumped) trail.clear();
    if (at) {
      const hit = phase === 'shot' ? colours[over!.results.at(-1)!.verdict] : '#ffd600';
      trailColour.copyFrom(Color3.FromHexString(hit));
      trail.draw(dt, at, {
        color: trailColour,
        life: phase === 'shot' ? 0.75 : 0.32,
        width: phase === 'shot' ? 0.24 + Math.max(0, at.z) * 0.012 : 0.2,
        strength: phase === 'shot' ? 0.95 : 0.7,
      });
    }
    lastBall = at;

    // The white ring closes on the green one, where bat and ball meet.
    const closing = toBat < ringMs && toBat > -160;
    target.setEnabled(closing);
    if (closing) {
      const u = Math.max(0, toBat / ringMs);
      target.position.set(contactAt.x * m, contactAt.y, contactAt.z);
      ring.scaling.setAll(0.6 + 2.2 * u);
      const now = toBat < 130;
      const seen = Math.min(1, (ringMs - toBat) / 200) * (toBat < 0 ? 1 + toBat / 160 : 1);
      ringColour.emissiveColor.set(now ? 0.5 : 1, 1, now ? 0.75 : 1);
      ringColour.alpha = targetColour.alpha = seen;
      insideColour.alpha = seen * (now ? 0.4 : 0.16);
    }

    // A hit: one burst of spikes that grows and is gone.
    const age = phase === 'shot' ? over!.shotAge : 9;
    flash.isVisible = age < 0.4 && !!over?.shot;
    if (flash.isVisible) {
      const from = over!.shot!.from;
      flash.position.set(from.x, from.y, from.z - 0.2);
      flash.scaling.setAll(0.3 + 0.55 * Math.min(1, age / 0.14));
      flashColour.emissiveColor = Color3.FromHexString(colours[over!.results.at(-1)!.verdict]);
      flashColour.alpha = Math.min(1, (0.4 - age) / 0.2);
    }
    moveCamera(dt, v, m);
    place.showScreen(!v.preview);
    place.draw(ms, phase === 'shot' ? over!.shotAge : 99, over?.results.at(-1)?.runs ?? 0, m);
  }

  function moveCamera(dt: number, v: View, m: number) {
    const aspect = stage.engine.getAspectRatio(camera) || 16 / 9;
    const upright = aspect < 1;
    if (aspect < 1.5) {
      camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED;
      camera.fov = upright ? 0.66 : 1.05;
    } else {
      camera.fovMode = Camera.FOVMODE_VERTICAL_FIXED;
      camera.fov = 0.8;
    }
    // The camera never follows, turns or shakes: on a big TV that is hard to look at. It only
    // slides across, slowly, when the batter changes hands.
    const k = eye === null ? 1 : 1 - Math.exp(-dt * 3);
    eye = (eye ?? m) + (m - (eye ?? m)) * k;
    // The menu covers the left side.
    aside += ((v.preview && aspect > 1.2 ? -1.9 : 0) - aside) * k;
    if (upright) camera.position.set(0.1 * eye, 3.5, -7.4);
    else camera.position.set(0.55 * eye + aside, 3.05, -5.4);
    look.set((upright ? 0.1 : 0.35) * eye + aside * 1.05, upright ? 2.2 : 1.05, 9);
    camera.setTarget(look);
  }

  return {
    draw,
    swing,
    say: place.say,
    dispose() {
      for (const m of made) m.dispose();
    },
  };
}
