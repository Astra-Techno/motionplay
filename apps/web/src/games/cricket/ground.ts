/**
 * What the cricket looks like: a pitch in a night stadium (`stadium.ts`), real-looking people on it
 * (`figures.ts`), and a ring that closes on the ball when it is time to swing.
 */
import { Camera } from '@babylonjs/core/Cameras/camera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import {
  freezeStatic,
  makeBillboard,
  type BatState,
  type BodySide,
  type Stage,
} from '@mp/game-kit';
import { ballTrail } from '../wall-volley/trail';
import { bowlerAt, drawn, type BowlerMoment } from './acting';
import { blendPosed, mix, soft } from './body';
import { figuresIn, type Loads } from './figures';
import { BatFollower } from './follow';
import { ballRadius, contactAt, type Vec } from './flight';
import { flightMs, perfectMs, runUpMs, slowFor, slowPace, type Over, type Verdict } from './over';
import { fielderAt, umpireNow, type PlayMoment } from './people';
import { rgb, Sculpt } from './sculpt';
import { lamps, stadium } from './stadium';
import { Batsman, batterFigure, practiceMs, strokeFor, type StrokeName } from './strokes';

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
/** Changing from right- to left-handed takes this long. */
const changeMs = 650;
/** In his hand the ball is smaller than on its way, when everybody has to see it. */
const ballInHand = 0.075;

export interface View {
  over: Over | null;
  side: BodySide;
  preview: boolean;
  /** The real bat in the player's hands, when the camera looks for one. */
  bat?: BatState | null;
}

export async function ground(stage: Stage, from?: Loads) {
  const { scene, camera, keyLight } = stage;
  stage.usePerspective();
  stage.useGlow(false);
  scene.clearColor.set(0.02, 0.03, 0.06, 1);
  const place = stadium(stage);
  const cast = await figuresIn(stage, from);
  const made: { dispose(): void }[] = [place, cast];

  // ---- The floodlights on the people. The place has its light painted in.
  // Two lamps behind the camera light what we see; those ahead draw a bright edge round everybody.
  const towards = (l: (typeof lamps)[number]) => new Vector3(-l.x, -l.y * 1.5, 7 - l.z).normalize();
  keyLight.direction = towards(lamps[2]);
  keyLight.position = new Vector3(-8, 20, -10);
  keyLight.intensity = 0.7;
  keyLight.diffuse.set(1, 0.985, 0.95);
  const lamp = (name: string, way: Vector3, strength: number) => {
    const l = new DirectionalLight('cr ' + name, way, scene);
    l.diffuse.set(1, 0.985, 0.95);
    l.intensity = strength;
    made.push(l);
    return l;
  };
  // A weak chip gets one lamp behind the camera in place of two.
  if (stage.isLowDetail()) {
    keyLight.direction = towards(lamps[2]).add(towards(lamps[3]).scale(0.55)).normalize();
    keyLight.intensity = 1.1;
  } else lamp('second lamp', towards(lamps[3]), 0.55);
  lamp('lamp ahead', new Vector3(0.12, -0.62, -0.78).normalize(), 0.55);
  // A little from all round: the sky full of light, and the green ground below.
  for (const l of scene.lights)
    if (l instanceof HemisphericLight) {
      l.direction = Vector3.Up();
      l.intensity = 1;
      l.diffuse.set(0.42, 0.43, 0.47);
      l.groundColor.set(0.15, 0.17, 0.09);
      l.specular.setAll(0);
    }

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

  // ---- The people.
  const { batter, bowler, umpire, fielders, bat, ball } = cast;
  const few = stage.isLowDetail();
  // Far away two pale shadows look like four, so there a weak chip draws two.
  const far = few ? [2, 3] : undefined;
  place.shadows.cast(batter.shade, () => batter.root.position);
  for (const man of [bowler, umpire, ...fielders])
    place.shadows.cast(man.shade, () => man.root.position, far);
  bat.rotationQuaternion = Quaternion.Identity();
  bat.scaling.setAll(drawn);
  place.shadows.cast(cast.part('Bat'), () => bat.position);
  // The wickets: one behind the batter, one where the bowler comes from.
  const wickets = [-0.95, 13.3].map((z) => {
    const w = z < 0 ? cast.stumps : (cast.stumps.clone('cr far stumps', null) as TransformNode);
    w.position.set(0, 0, z);
    w.scaling.setAll(drawn);
    return w;
  });
  for (const w of wickets) {
    const part = w.getChildMeshes()[0] as Mesh;
    place.shadows.cast(part, () => w.position, w === wickets[0] ? undefined : far);
    // The wickets never move once planted: freeze matrix and bounds (the far set is a clone
    // sharing the near set's geometry and picture, so it costs one drawing call and no upload).
    freezeStatic([part]);
  }

  // ---- The ball's shadow and trail, the ring, and the spark of a hit.
  const shade = material('shade', '#0b2410', 0, true);
  shade.alpha = 0.35;
  const ballShade = put(
    B.CreateDisc(
      'cr ball shade',
      { radius: ballRadius * 1.25, tessellation: few ? 12 : 16 },
      scene,
    ),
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
    B.CreateTorus(
      'cr goal ring',
      { diameter: 0.6, thickness: 0.05, tessellation: few ? 24 : 44 },
      scene,
    ),
    targetColour,
  );
  const insideColour = material('inside', '#00e676', 0, true);
  const inside = put(
    B.CreateDisc('cr inside', { radius: 0.29, tessellation: few ? 20 : 32 }, scene),
    insideColour,
  );
  inside.rotation.x = -Math.PI / 2;
  insideColour.backFaceCulling = false;
  const ringColour = material('ring', '#ffffff', 0, true);
  const ring = put(
    B.CreateTorus('cr ring', { diameter: 1, thickness: 0.035, tessellation: few ? 24 : 44 }, scene),
    ringColour,
  );
  for (const m of [goalRing, inside, ring]) m.parent = target;
  // A hit: a soft puff of light and fine sparks, gone in a moment.
  const sparks = new Sculpt();
  {
    const n = [0, 0, -1] as const;
    const white = rgb('#ffffff');
    const round = (k: number, steps: number, r: number) => {
      const a = (k / steps) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r, 0] as const;
    };
    const mid = sparks.point([0, 0, 0], n, white, 0.85);
    const steps = 20;
    for (const [r, alpha] of [
      [0.3, 0.34],
      [0.72, 0],
    ] as const)
      for (let i = 0; i < steps; i++) sparks.point(round(i, steps, r), n, white, alpha);
    for (let i = 0; i < steps; i++) {
      const [p, q] = [mid + 1 + i, mid + 1 + ((i + 1) % steps)];
      sparks.indices.push(mid, p, q, p, p + steps, q + steps, p, q + steps, q);
    }
    for (let i = 0; i < 22; i++) {
      // No two sparks are alike: long and short, and never evenly spread.
      const at = i + 0.6 * Math.sin(i * 7.3);
      const [from, to] = [
        0.28 + 0.1 * Math.sin(i * 3.1),
        0.62 + 0.36 * Math.abs(Math.sin(i * 5.7)),
      ];
      const k = sparks.point(round(at - 0.05, 22, from), n, white, 0);
      sparks.point(round(at + 0.05, 22, from), n, white, 0);
      sparks.point(round(at + 0.045, 22, to), n, white, 0.95);
      sparks.point(round(at - 0.045, 22, to), n, white, 0.95);
      sparks.indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  const flashColour = material('flash', '#ffffff', 0, true);
  flashColour.backFaceCulling = false;
  flashColour.disableDepthWrite = true;
  flashColour.alphaMode = Constants.ALPHA_ADD;
  const flash = place.mesh('flash', sparks, flashColour, false);
  flash.hasVertexAlpha = true;
  // A billboard impostor: the puff has no depth, so it simply faces the camera. (The batter
  // never gets this treatment: he copies the player and must turn with him.)
  makeBillboard(flash);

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
  /** The ball he watches leave for six. */
  let watched: object | null = null;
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
    const at = over.ballIn(inMs);
    const k = drawn;
    batsman.play(name, inMs, [(at.x * m - batterX) / k, at.y / k, at.z / k]);
  }

  function drawBatter(
    ms: number,
    side: BodySide,
    toBat: number,
    waitMs: number,
    real: BatState | null | undefined,
  ) {
    if (shown === null) shown = side;
    if (side !== shown && changing <= 0) {
      changing = changeMs;
      shown = side;
    }
    const m = shown === 'right' ? 1 : -1;
    follower.update(ms, real, m < 0);
    batsman.hold(follower.direction, follower.weight);
    batsman.advance(ms, toBat, waitMs);
    const pose = batsman.pose();
    const figure = (hand: BodySide) => batterFigure(pose, hand, batter.build, batsman.steps());
    let f = figure(shown);
    let x = batterX * m;
    if (changing > 0) {
      // Changing hands: he turns round to the other side of the wicket instead of jumping there.
      changing -= ms;
      const was = figure(shown === 'right' ? 'left' : 'right');
      const u = soft(1 - changing / changeMs);
      x *= 2 * u - 1;
      f = {
        ...blendPosed(was, f, u),
        bat: {
          at: mix(was.bat.at, f.bat.at, u),
          dir: mix(was.bat.dir, f.bat.dir, u),
          face: mix(was.bat.face, f.bat.face, u),
        },
      };
    }
    batter.set(f, { x, z: 0, yaw: 0 });
    // The bat lies in both hands, and its face looks where the stroke goes.
    const { at, dir } = f.bat;
    bat.position.set(x + at[0] * drawn, at[1] * drawn, at[2] * drawn);
    handle.set(-dir[0], -dir[1], -dir[2]);
    face.set(f.bat.face[0], f.bat.face[1], f.bat.face[2]);
    Vector3.CrossToRef(handle, face, across);
    Vector3.CrossToRef(across, handle, face);
    Quaternion.RotationQuaternionFromAxisToRef(
      across.normalize(),
      handle.normalize(),
      face.normalize(),
      bat.rotationQuaternion!,
    );
  }

  function draw(ms: number, v: View) {
    const dt = ms / 1000;
    clock += dt;
    const m = v.side === 'right' ? 1 : -1;
    const over = v.over;
    const phase = over?.phase ?? 'wait';
    const at = over?.ball ?? null;
    const toBat = over && phase === 'flight' ? over.arrival - over.clock : Infinity;
    const last = over?.results.at(-1);

    // A six in slow motion: the batter follows through as slowly as the ball leaves.
    const six = phase === 'shot' && last!.runs === 6;
    if (six && watched !== last) {
      watched = last!;
      batsman.watch();
    }
    const slow = six && over!.shotAge < slowFor * slowPace ? slowPace : 1;
    drawBatter(ms * slow, v.side, toBat, over?.waits ?? 0, v.bat);

    // Everybody else goes by the same clock: the run-up, and what became of the ball.
    const decided = phase === 'shot' || phase === 'past';
    const flown = over ? flightMs[over.pace] : 0;
    const now: BowlerMoment & PlayMoment = {
      run:
        phase === 'runup'
          ? over!.age
          : phase === 'flight'
            ? runUpMs + over!.clock - over!.arrival + flown
            : decided
              ? runUpMs + flown + over!.age
              : null,
      card: decided ? over!.age : null,
      runs: decided ? last!.runs : 0,
      clock,
      shot: phase === 'shot' ? over!.shot : null,
      ball: at,
    };
    const b = bowlerAt(now, v.side, bowler.build);
    bowler.set(b, b.root);
    const u = umpireNow(now, v.side, umpire.build);
    umpire.set(u, u.root);
    fielders.forEach((man, i) => {
      const f = fielderAt(i, now, man.build);
      man.set(f, f.root);
    });

    // The ball: in the bowler's hand until he lets go.
    const spot = at ?? (phase === 'runup' || phase === 'wait' ? b.hand : null);
    ball.setEnabled(spot !== null);
    ballShade.isVisible = at !== null;
    if (spot) {
      ball.position.set(spot.x, spot.y, spot.z);
      // A hit ball is drawn larger the farther it is, or nobody on the sofa would see it land.
      const far = phase === 'shot' ? 1 + Math.max(0, spot.z - 3) * 0.055 : 1;
      ball.scaling.setAll(at ? ballRadius * far : ballInHand);
      // It spins backwards on its way, and forwards off the bat.
      if (at) ball.rotation.x += dt * (phase === 'shot' ? 9 : -16);
      ballShade.position.set(spot.x, 0.02, spot.z);
      ballShade.scaling.setAll(Math.max(0.5, 1.2 - spot.y * 0.06));
    }
    const jumped = !at || !lastBall || Math.hypot(at.x - lastBall.x, at.z - lastBall.z) > 4;
    if (jumped) trail.clear();
    if (at) {
      const hit = phase === 'shot' ? colours[over!.results.at(-1)!.verdict] : '#ffd600';
      trailColour.copyFrom(Color3.FromHexString(hit));
      trail.draw(dt, at, {
        color: trailColour,
        life: phase === 'shot' ? 0.75 : 0.32,
        width: phase === 'shot' ? 0.17 + Math.max(0, at.z) * 0.012 : 0.13,
        strength: phase === 'shot' ? 0.75 : 0.5,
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

    // The puff and the sparks of a hit grow and are gone.
    const age = phase === 'shot' ? over!.shotAge : 9;
    flash.isVisible = age < 0.26 && !!over?.shot;
    if (flash.isVisible) {
      const from = over!.shot!.from;
      flash.position.set(from.x, from.y, from.z - 0.2);
      flash.scaling.setAll(0.3 + 0.5 * (1 - (1 - age / 0.26) ** 3));
      flashColour.emissiveColor = Color3.FromHexString(colours[over!.results.at(-1)!.verdict]);
      flashColour.alpha = Math.min(1, (0.26 - age) / 0.2);
    }
    moveCamera(dt, v, m);
    place.showScreen(!v.preview);
    place.draw(ms, phase === 'shot' ? over!.shotAge : 99, last?.runs ?? 0);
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
