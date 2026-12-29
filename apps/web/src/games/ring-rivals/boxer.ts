/**
 * You in the ring, seen from behind: Wall Volley's real-looking person in red with boxing gloves.
 * With a camera the arms copy the player's own; a punch that was seen is then shown as a full one,
 * so that it lands. Faces the robot (+z); origin between the feet.
 */
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { BodyState, Stage } from '@mp/game-kit';
import {
  person as buildPerson,
  restingHand,
  type PersonData,
  type Rig,
} from '../wall-volley/person';
import { shirts } from '../wall-volley/shirts';
import type { Hit, Side } from './fight';
import type { Model } from './model';
import type { V3 } from './pose';
import { paint, partMesh, picture, shineFrom } from './robot';

const sides = ['left', 'right'] as const;
const down = new Vector3(0, -1, 0);
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const ease = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);

/** From the first move of the glove until it lands, stays, and is back, s. */
export const landsAfter = 0.12;
const stays = 0.07,
  back = 0.24;
const kickFor = 0.55;

export type Mood = 'fight' | 'won' | 'lost' | 'rest';

export function boxer(
  stage: Stage,
  data: PersonData,
  gloves: Model,
  gloveLook: string,
  shineUrl: string,
) {
  const { scene } = stage;
  const root = new TransformNode('rr you', scene);
  const human = buildPerson(stage, data, root);
  human.wear({ shirt: shirts.findIndex((s) => s.name === 'Red'), number: 1 });

  // ---- The joints that `person.ts` follows.
  const joint = (name: string) => data.joints[data.bones.findIndex(([n]) => n === name)]!;
  const sum = (...names: string[]) =>
    names.map(joint).reduce<V3>((v, w) => [v[0] + w[0], v[1] + w[1], v[2] + w[2]], [0, 0, 0]);
  const node = (name: string, parent: TransformNode, at: V3) => {
    const n = new TransformNode('rr ' + name, scene);
    n.parent = parent;
    n.position.set(...at);
    n.rotationQuaternion = Quaternion.Identity();
    return n;
  };
  const hips = node('hips', root, joint('pelvis'));
  const torso = node('torso', hips, joint('spine'));
  const head = node('head', torso, sum('chest', 'neck', 'head'));
  const arm = (s: 'L' | 'R') => {
    const shoulder = node('shoulder' + s, torso, sum('chest', 'clavicle' + s, 'arm' + s));
    return { shoulder, elbow: node('elbow' + s, shoulder, sum('biceps' + s, 'fore' + s)) };
  };
  const leg = (s: 'L' | 'R') => {
    const hip = node('hip' + s, hips, joint('thigh' + s));
    const knee = node('knee' + s, hip, joint('shin' + s));
    return { hip, knee, ankle: node('ankle' + s, knee, joint('foot' + s)) };
  };
  const rig: Rig = {
    hips,
    torso,
    head,
    arms: { left: arm('L'), right: arm('R') },
    legs: { left: leg('L'), right: leg('R') },
  };
  const upperLong = Math.hypot(...sum('bicepsR', 'foreR'));
  const foreLong = Math.hypot(...sum('cuffR', 'handR'));
  const hands = { left: restingHand(), right: restingHand() };
  for (const h of [hands.left, hands.right]) h.curl = 1;

  // ---- The gloves sit on the wrists.
  const shine = shineFrom(stage, shineUrl);
  const leather = paint(stage, 'rr your gloves', picture(stage, gloveLook), shine, 0.4);
  for (const part of gloves.parts) {
    const s = part.name === 'gloveL' ? 'L' : 'R';
    const at = (name: string) => data.bones.findIndex(([n]) => n === name);
    const bind = (name: string) => Vector3.FromArray([...data.bind[at(name)]!]);
    const mesh = partMesh(stage, 'rr your ' + part.name, part);
    mesh.material = leather;
    mesh.parent = human.nodes[at('hand' + s)]!;
    // The glove's y runs along the hand, its z is on the palm's side.
    const y = bind('grip' + s)
      .subtract(bind('hand' + s))
      .normalize();
    const palm = Vector3.FromArray([...data.palm[s]]);
    palm.rotateByQuaternionToRef(
      Quaternion.Inverse(Quaternion.FromArray([...data.rest[at('hand' + s)]!])),
      palm,
    );
    const z = palm.subtract(y.scale(Vector3.Dot(palm, y))).normalize();
    const x = Vector3.Cross(y, z);
    const turn = new Matrix();
    Matrix.FromXYZAxesToRef(x, y, z, turn);
    mesh.rotationQuaternion = Quaternion.FromRotationMatrix(turn);
    mesh.position.copyFrom(y.scale(-0.012));
    human.meshes.push(mesh);
  }

  // ---- What he does.
  let punch: { hand: Side; hit: Hit; age: number; to: () => V3 } | null = null;
  let kick: { leg: Side; age: number } | null = null;
  let hurt = 9;
  let clock = 0;
  let mood: Mood = 'fight';
  /** Eased: aside in metres, how low, how high. */
  const now = { x: 0, lean: 0, low: 0, up: 0, lunge: 0, twist: 0, cheer: 0, sad: 0 };
  const base = { x: 0, z: 0, turn: 0 };

  const q = new Quaternion(),
    q2 = new Quaternion(),
    inv = new Quaternion(),
    bodyQ = new Quaternion();
  const u = new Vector3(),
    f = new Vector3(),
    t = new Vector3(),
    h = new Vector3(),
    w = new Vector3();
  const goal = { left: new Vector3(), right: new Vector3() };
  const held = { left: new Vector3(-0.1, 0.3, 0.3), right: new Vector3(0.12, 0.28, 0.24) };

  /** Bends an arm so that the wrist gets to `to` (in the chest's space). */
  function reach(side: Side, to: Vector3, elbowOut: number) {
    const { shoulder, elbow } = rig.arms[side];
    const s = side === 'left' ? -1 : 1;
    to.subtractToRef(shoulder.position, t);
    const far = clamp(t.length(), 0.12, (upperLong + foreLong) * 0.997);
    t.normalize();
    const x = (upperLong ** 2 - foreLong ** 2 + far * far) / (2 * far);
    const y = Math.sqrt(Math.max(0, upperLong ** 2 - x * x));
    h.set(s * elbowOut, -1 + 0.75 * elbowOut, -0.25);
    t.scaleAndAddToRef(-Vector3.Dot(h, t), h);
    h.normalize();
    t.scaleToRef(x, u);
    h.scaleAndAddToRef(y, u);
    t.scaleToRef(far, f);
    f.subtractInPlace(u).normalize();
    u.normalize();
    Quaternion.FromUnitVectorsToRef(down, u, shoulder.rotationQuaternion!);
    Quaternion.FromUnitVectorsToRef(down, f, q);
    Quaternion.InverseToRef(shoulder.rotationQuaternion!, inv);
    inv.multiplyToRef(q, elbow.rotationQuaternion!);
  }
  /** Lays a leg: how far the thigh is ahead and the shin behind, radians. */
  function stand(side: Side, ahead: number, behind: number, wide: number) {
    const s = side === 'left' ? -1 : 1;
    const { hip, knee, ankle } = rig.legs[side];
    u.set(s * wide, -Math.cos(ahead), Math.sin(ahead)).normalize();
    f.set(s * wide * 0.4, -Math.cos(behind), -Math.sin(behind)).normalize();
    Quaternion.FromUnitVectorsToRef(down, u, hip.rotationQuaternion!);
    Quaternion.FromUnitVectorsToRef(down, f, q);
    Quaternion.InverseToRef(hip.rotationQuaternion!, inv);
    inv.multiplyToRef(q, knee.rotationQuaternion!);
    // The foot stays flat.
    Quaternion.InverseToRef(q, ankle.rotationQuaternion!);
  }

  function draw(ms: number, player: BodyState | null, copies: boolean) {
    const dt = Math.min(0.1, ms / 1000);
    clock += dt;
    hurt += dt;
    if (punch && (punch.age += dt) > landsAfter + stays + back) punch = null;
    if (kick && (kick.age += dt) > kickFor) kick = null;
    const soft = ease(dt, 12),
      quick = ease(dt, 20);
    const fighting = mood === 'fight';
    const aside =
      !fighting || !player ? 0 : player.dodging ? (player.dodging === 'left' ? -1 : 1) : 0;
    const wander = player && fighting ? clamp(player.sideways, -0.6, 0.6) : 0;
    now.x += ((aside ? aside * 0.46 : wander * 0.4) - now.x) * soft;
    now.lean += (aside * 0.42 + wander * 0.2 - now.lean) * soft;
    const low = !player || !fighting ? 0 : player.ducking ? 1 : clamp(player.drop * 1.1, 0, 0.8);
    now.low += (low - now.low) * soft;
    const up = player && fighting ? (player.airborne ? 0.34 : clamp(player.rise * 0.5, 0, 0.2)) : 0;
    now.up += (up - now.up) * soft;
    now.cheer += ((mood === 'won' ? 1 : 0) - now.cheer) * ease(dt, 5);
    now.sad += ((mood === 'lost' ? 1 : 0) - now.sad) * ease(dt, 4);

    // A punch goes out fast, stays a moment, and comes back.
    let out = 0;
    if (punch) {
      const a = punch.age;
      out =
        a < landsAfter
          ? smooth(a / landsAfter)
          : a < landsAfter + stays
            ? 1
            : 1 - smooth((a - landsAfter - stays) / back);
    }
    const kicked = kick ? Math.sin(Math.PI * smooth(kick.age / kickFor)) : 0;
    const s = punch ? (punch.hand === 'left' ? 1 : -1) : 0;
    now.lunge += (Math.max(out, 0.5 * kicked) - now.lunge) * quick;
    now.twist += (s * out * 0.62 - now.twist) * quick;
    const shaken = Math.max(0, 1 - hurt / 0.45);
    const bounce = 0.5 + 0.5 * Math.sin(clock * 6.2);

    root.position.set(
      base.x + now.x,
      now.up + (mood === 'won' ? 0.06 * Math.abs(Math.sin(clock * 6)) : 0),
      base.z + 0.34 * now.lunge - 0.16 * shaken * (hurt < 0.45 ? 1 : 0),
    );
    root.rotation.y = base.turn;

    // Hips and chest: his left side is ahead; a punch turns him.
    const side = 0.34 * (1 - now.cheer);
    Quaternion.RotationYawPitchRollToRef(side + now.twist * 0.45, 0, 0, hips.rotationQuaternion!);
    Quaternion.RotationYawPitchRollToRef(
      now.twist * 0.7,
      0.16 +
        0.5 * now.low +
        0.08 * out -
        0.3 * kicked -
        0.35 * shaken -
        0.2 * now.cheer +
        0.28 * now.sad,
      -now.lean,
      torso.rotationQuaternion!,
    );
    hips.rotationQuaternion!.multiplyToRef(torso.rotationQuaternion!, bodyQ);
    // He keeps looking at the robot.
    Quaternion.RotationYawPitchRollToRef(0, 0.1 * now.low + 0.55 * now.sad - 0.25 * shaken, 0, q2);
    Quaternion.InverseToRef(bodyQ, inv);
    inv.multiplyToRef(q2, q);
    Quaternion.SlerpToRef(Quaternion.Identity(), q, 0.85, head.rotationQuaternion!);

    // Legs.
    const deep = now.low * 0.62 + 0.06 * bounce * (fighting ? 1 : 0.3);
    const plain = Math.max(now.cheer, now.sad);
    const lift = (l: Side) => (kick?.leg === l ? kicked : 0);
    const l = lift('left'),
      r = lift('right');
    const mix = (a: number, b: number, k: number) => a + (b - a) * k;
    stand(
      'left',
      mix(mix(0.5, 0.05, plain) + deep, 1.45, l),
      mix(mix(0.15, 0.05, plain) + deep, -1.2, l),
      0.12,
    );
    stand(
      'right',
      mix(mix(0.05, 0.05, plain) + deep, 1.45, r),
      mix(mix(0.5, 0.05, plain) + deep, -1.2, r),
      0.16,
    );

    // Arms.
    root.computeWorldMatrix(true);
    hips.computeWorldMatrix(true);
    const toChest = torso.computeWorldMatrix(true).clone().invert();
    const sk = copies ? player?.skeleton : null;
    for (const a of sides) {
      const k = a === 'left' ? -1 : 1;
      const at = goal[a];
      const from = rig.arms[a].shoulder.position;
      // His own guard: gloves by the chin.
      at.set(from.x * 0.62, from.y + 0.02 - 0.03 * bounce, 0.26 + (a === 'left' ? 0.09 : 0));
      const j = sk?.joints;
      const sh = j?.[`${a}Shoulder`],
        wr = j?.[`${a}Wrist`],
        el = j?.[`${a}Elbow`];
      if (fighting && sh?.visible && wr?.visible && el) {
        // The player's own arm, as long as this one.
        const own =
          Math.hypot(el.x - sh.x, el.y - sh.y, el.z - sh.z) +
          Math.hypot(wr.x - el.x, wr.y - el.y, wr.z - el.z);
        const size = (upperLong + foreLong) / Math.max(0.2, own);
        w.set(wr.x - sh.x, wr.y - sh.y, (wr.z - sh.z) * 0.85).scaleInPlace(size);
        Quaternion.InverseToRef(bodyQ, inv);
        w.rotateByQuaternionToRef(inv, w);
        at.copyFrom(from).addInPlace(w);
        at.z = Math.max(at.z, from.z + 0.04);
      }
      if (now.cheer > 0.02) {
        w.set(k * 0.34, from.y + 0.5 + 0.03 * Math.sin(clock * 9 + k), 0.06);
        Vector3.LerpToRef(at, w, now.cheer, at);
      }
      if (now.sad > 0.02 || mood === 'rest') {
        w.set(k * 0.26, from.y - 0.5, 0.1);
        Vector3.LerpToRef(at, w, Math.max(now.sad, mood === 'rest' ? 0.7 : 0), at);
      }
      const free = held[a];
      Vector3.LerpToRef(free, at, sk ? ease(dt, 26) : ease(dt, 14), free);
      at.copyFrom(free);
      let elbowOut = 0.25 + 0.5 * now.cheer;
      if (punch?.hand === a) {
        const target = punch.to();
        // The wrist stops a glove's length before the target.
        w.set(...target);
        Vector3.TransformCoordinatesToRef(w, toChest, w);
        w.subtractToRef(from, t);
        const far = t.length();
        t.scaleInPlace(Math.max(0.2, far - 0.2) / far);
        w.copyFrom(from).addInPlace(t);
        const way = Math.sin(Math.PI * clamp(out, 0, 1));
        Vector3.LerpToRef(free, w, out, at);
        // A hook swings round from outside, an uppercut comes from below.
        if (punch.hit === 'side') at.x += k * 0.26 * way;
        if (punch.hit === 'up') at.y -= 0.26 * way;
        elbowOut = punch.hit === 'side' ? 0.25 + 1.0 * out : 0.25;
      }
      reach(a, at, Math.min(1.2, elbowOut));
    }
    human.pose(rig, hands, dt);
  }

  return {
    root,
    meshes: human.meshes,
    base,
    punch(hand: Side, hit: Hit, to: () => V3) {
      punch = { hand, hit, age: 0, to };
    },
    kick(leg: Side) {
      kick = { leg, age: 0 };
    },
    hurt() {
      hurt = 0;
    },
    set mood(m: Mood) {
      mood = m;
      if (m !== 'fight') punch = kick = null;
    },
    /** Where he is now, and how far he is off the floor. */
    where: () => ({ x: root.position.x, z: root.position.z, up: root.position.y }),
    draw,
    show(on: boolean) {
      for (const m of human.meshes) m.setEnabled(on);
    },
  };
}
export type Boxer = ReturnType<typeof boxer>;
