import type { Stage } from '@mp/game-kit';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { loadTexture, valley } from './valley';
import { trackArt } from './trackArt';
import { runner } from './runner';
import { who, type Who } from './mode';
import { castShadow } from './cast';
import { puff } from './air';
import { type Run, type Entity, type Effect } from './run';
import skyImage from './art/sky.webp';
import { trails } from './trails';
import { live } from './live';
import { fogEnd } from './land';

const unit = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => unit(v) ** 2 * (3 - 2 * unit(v));
const path = (d: number) => 9 * Math.sin(d / 32) + 4 * Math.sin(d / 19 + 0.38);

export async function world(stage: Stage) {
  const { camera, scene, keyLight, reducedMotion } = stage;
  stage.usePerspective();
  scene.clearColor.set(0.67, 0.87, 0.96, 1);
  scene.fogMode = 3;
  scene.fogStart = 14;
  scene.fogEnd = fogEnd;
  scene.fogColor.set(0.66, 0.77, 0.86);
  const fill = scene.getLightByName('fill');
  if (fill) {
    fill.intensity = 0.58;
    fill.diffuse.set(0.8, 0.9, 1);
  }
  // The sun stands ahead on the right, as in the backdrop and in the light baked into the valley.
  keyLight.position.set(11.7, 12.9, 9.8);
  keyLight.direction.set(-0.587, -0.643, -0.492);
  keyLight.intensity = 0.8;
  keyLight.diffuse.set(1, 0.9, 0.72);
  stage.shadows.bias = 0.0008;
  stage.shadows.normalBias = 0.012;
  // Baked emissive inlays and the kit's bloom are enough. Skip a second scene pass.
  stage.useGlow(false);
  const sky = B.CreatePlane('Horizon', { width: 348, height: 180 }, scene);
  const skyMat = new StandardMaterial('distant ridges', scene);
  skyMat.disableLighting = true;
  const skyMap = loadTexture(stage, skyImage);
  skyMap.wrapU = skyMap.wrapV = Texture.CLAMP_ADDRESSMODE;
  skyMat.emissiveColor.setAll(1);
  skyMat.diffuseTexture = skyMap;
  sky.applyFog = false;
  // The backdrop impostor is always in view; skip its frustum test entirely.
  sky.alwaysSelectAsActiveMesh = true;
  sky.isPickable = false;
  sky.material = skyMat;
  sky.position.set(0, -13, 117);
  const [land, art, first] = await Promise.all([
    valley(stage, skyMap),
    trackArt(stage),
    runner(stage, who.value),
  ]);
  type Hero = typeof first;
  const heroes = new Map<Who, Promise<Hero>>([[who.value, Promise.resolve(first)]]);
  let hero = first;
  const effects = trails(stage);
  const tint = new Color3();
  const sunlit = new Color3(0.66, 0.77, 0.86);
  const sunset = new Color3(1, 0.68, 0.42);
  const moonlit = new Color3(0.21, 0.34, 0.55);
  const horizon = new Color3();
  const twilight = new Color3(1, 0.76, 0.52);
  const night = new Color3(0.39, 0.54, 0.78);
  const noon = Color3.White();
  /** Party mode on New Year's Eve: the whole run is moonlit, for the fireworks. */
  let nightSky = false;
  const bright = live(stage, {
    pool: land.pool,
    mirrored: () => [...land.meshes, sky, ...art.copies],
    casters: () => [...art.copies, ...land.shady],
    switched(mirror) {
      land.water.reflect(mirror);
      art.road.liveShade(!!mirror);
    },
  });
  function lightCourse(distance: number) {
    const cycle = distance % 1000;
    const amber = nightSky ? 0 : ease((cycle - 195) / 55) * (1 - ease((cycle - 700) / 65));
    const evening = nightSky ? 1 : ease((cycle - 440) / 60) * (1 - ease((cycle - 690) / 60));
    Color3.LerpToRef(sunlit, sunset, amber, horizon);
    Color3.LerpToRef(horizon, moonlit, evening, scene.fogColor);
    Color3.LerpToRef(noon, twilight, amber, horizon);
    Color3.LerpToRef(horizon, night, evening, tint);
    land.setLight(tint);
    const dim = 1 - (nightSky ? 0.62 : 0.5) * evening;
    skyMat.emissiveColor.set(
      dim * (1 - 0.5 * evening),
      dim * (1 - 0.22 * amber - 0.28 * evening),
      dim * (1 - 0.42 * amber),
    );
    art.lamps(Math.min(1, evening + 0.35 * amber));
    art.setLight(tint, bright.on ? 0 : 1 - 0.45 * evening, evening);
    bright.setLight(tint, (1 - evening) * (1 - 0.3 * amber));
    keyLight.diffuse.set(
      1 - 0.42 * evening,
      0.9 - 0.21 * amber,
      0.72 - 0.23 * amber + 0.51 * evening,
    );
    keyLight.intensity = 0.8 - 0.2 * evening;
    sunny = 1 - 0.45 * evening;
  }
  // A soft dark patch under him, where neither sun nor sky reaches, and his shadow.
  const shade = new StandardMaterial('footprint', scene);
  shade.disableLighting = true;
  shade.emissiveColor = Color3.FromHexString('#0c0d16');
  shade.opacityTexture = puff(stage, true);
  shade.disableDepthWrite = true;
  const shadow = B.CreateGround('contact', { width: 1, height: 1 }, scene);
  shadow.material = shade;
  const cast = castShadow(stage);
  cast.of(hero.shade);
  let sunny = 1;
  // Slots recycle in camera order. Keep the same footprint but omit subpixel
  // bevels and small plants beyond 30 m. The last span ends inside full fog.
  const tiles = Array.from({ length: 19 }, (_, i) => ({
    node: i < 8 ? art.tile() : art.distantTile(),
    shear: Matrix.Identity(),
  }));
  // Mesh pools are allocated once. Only pickups leave the road on contact.
  const pool = (build: () => TransformNode, n: number) => Array.from({ length: n }, build);
  const pieces = {
    barrier: pool(art.barrier, 20),
    hurdle: pool(art.hurdle, 5),
    overhang: pool(art.overhang, 5),
    coin: pool(art.coin, 72),
  };
  const gates = pieces.overhang.map(
    (group) => group.getChildTransformNodes(true, (n) => n.name === 'lintel')[0]!,
  );
  const used = { barrier: 0, hurdle: 0, overhang: 0, coin: 0 };
  const kinds = Object.keys(pieces) as (keyof typeof pieces)[];
  let lean = 0,
    follow = 0,
    phase = 0,
    landAt = -10,
    clock = 0,
    road = 0,
    base = 0;
  const offset = (z: number) => path(road + z) - base;
  const look = Vector3.Zero();
  /** Gap positions this frame, refilled in place: draw allocates nothing. */
  const gaps: number[] = [];
  function signal(s: Effect, r: Run, obj?: Entity) {
    if (s === 'land') landAt = clock;
    effects.burst(s, r, obj);
  }
  function draw(r: Run, dt: number, preview = false) {
    clock += dt;
    road = r.distance;
    base = path(road);
    bright.set(stage.hasSparePower());
    land.update(road, clock, offset);
    lightCourse(road);
    const origin = Math.floor(road / 6) - 2;
    gaps.length = 0;
    for (const o of r.objects) if (o.kind === 'gap') gaps.push(o.at);
    for (let i = 0; i < tiles.length; i++) {
      const { node, shear } = tiles[i]!;
      const d = (origin + i) * 6;
      const z = d - road;
      node.setEnabled(!gaps.includes(d));
      const a = offset(z - 3),
        b = offset(z + 3);
      node.position.set((a + b) * 0.5, 0, z);
      // Matching shear at shared edges avoids holes on tight bends.
      shear.setRowFromFloats(2, (b - a) / 6, 0, 1, 0);
      node.setPreTransformMatrix(shear);
    }
    for (const k of kinds) used[k] = 0;
    let tunnel = 0;
    for (const o of r.objects) {
      const z = o.at - road;
      const k = o.kind;
      if (z < -12 || z > 100 || k === 'gap' || (o.taken && k === 'coin')) continue;
      const node = pieces[k][used[k]++];
      if (!node) continue;
      node.setEnabled(true);
      node.position.set(offset(z) + o.x, o.y, z);
      if (k === 'barrier') node.metadata.lane(o.x);
      if (k === 'coin') {
        node.rotation.y = o.at * 0.23 + clock * 3.25;
        node.position.y += 0.06 * Math.sin(clock * 6 + o.at);
        if (r.rush > 0) {
          const pull = ease((7 - z) / 5.8);
          node.position.x += (r.x - node.position.x) * pull;
          node.position.y += (r.y + 1 - node.position.y) * pull;
        }
      } else if (k === 'overhang') {
        // The runner trips a counterweight on exit. Keep the lintel down throughout
        // collision testing, then pull it up above the following camera.
        const lift = o.taken ? ease((-z - 0.79) / 3.4) : 0;
        gates[used.overhang - 1]!.position.y = 3.6 + 3.7 * lift;
        if (!reducedMotion && !r.hit) {
          const dive = z > 0 ? r.slide * ease((5 - z) / 4) : 1;
          tunnel = Math.max(tunnel, dive * (1 - ease((-z - 1) / 6)));
        }
      }
    }
    for (const k of kinds)
      for (let n = used[k]; n < pieces[k].length; n++) pieces[k][n]!.setEnabled(false);
    const gap = r.hit === 'gap';
    const fall = r.hit && !gap ? ease((r.hitTime - 0.055) / 0.54) : 0;
    const push = fall * r.push;
    const bounce = 0.3 * Math.sin(fall * Math.PI);
    lean += (r.lateral / 13.8 - lean) * (1 - Math.exp(-dt * 17));
    follow += (r.x - follow) * (1 - Math.exp(-dt * 9));
    if (!r.hit && !preview) phase += dt * (14.6 + (r.speed - 12) * 0.54);
    const angle = Math.atan((offset(2) - offset(-2)) * 0.25);
    const intro = preview ? 1 : reducedMotion ? 0 : 1 - ease(r.time / 0.56);
    hero.root.position.set(r.x + push, r.y + bounce, -fall * 0.87);
    hero.root.rotation.y = angle + lean * 0.31 + intro * (Math.PI - 0.38) + push * 0.45;
    hero.move({
      stride: phase,
      speed: preview ? 0 : r.speed,
      lean,
      air: gap ? 1 : unit(r.y / 2),
      slide: r.slide,
      crash: fall,
      time: clock,
    });
    let hole = gap;
    if (!hole) for (const g of gaps) if (Math.abs(g - road) < 3) hole = true;
    shadow.setEnabled(!hole);
    shadow.position.set(r.x + push, 0.026, -0.05 - fall * 0.95);
    const flat = Math.max(r.slide, fall);
    shadow.scaling.set(1.15 + 0.2 * flat + 0.25 * r.y, 1, 1.25 + 1.1 * flat + 0.25 * r.y);
    shade.alpha = 0.62 * Math.max(0, 1 - r.y * 0.55);
    cast.update(hero.root.position, hole || bright.on ? 0 : 0.6 * sunny);
    effects.update(r, dt, offset, preview);
    const impact =
      reducedMotion || !r.hit || gap
        ? 0
        : Math.sin(r.hitTime * 79) * Math.exp(-r.hitTime * 9) * 0.24;
    const landing = reducedMotion ? 0 : Math.sin(unit((clock - landAt) / 0.21) * Math.PI) * 0.16;
    const aimZ = 5.5 - 4.9 * intro - 4 * fall;
    const eyeZ = -6.36 + 3.63 * intro + 0.91 * fall;
    const camX = offset(eyeZ) + follow * 0.72 + impact + fall * r.push * 1.75;
    const camY =
      3.26 - 1.83 * intro + Math.max(0, r.y) * 0.31 - landing + impact * 0.48 + 0.58 * fall;
    const low = tunnel * (1 - intro) * 0.88;
    camera.position.set(camX, camY + (0.74 - camY) * low, eyeZ);
    const focusY = 1.32 - 0.37 * intro + Math.max(0, r.y) * 0.18 - 0.78 * fall;
    look.set(
      offset(aimZ) + follow * 0.45 - 1.06 * intro,
      focusY + (0.77 - focusY) * low - (gap ? ease(r.hitTime / 0.7) * 4.3 : 0),
      aimZ,
    );
    camera.setTarget(look);
    camera.rotation.z = reducedMotion ? 0 : -lean * 0.036 + push * 0.08;
    camera.fov =
      0.862 -
      0.115 * intro +
      (reducedMotion ? 0 : (r.speed - 12) * 0.007 + 0.064 * unit(r.rush) + impact * 0.18);
    sky.position.x = camera.position.x + Math.sin(camera.rotation.y) * 105;
    sky.scaling.x = Math.max(1, stage.engine.getAspectRatio(camera) / 1.7);
  }
  return {
    signal,
    draw,
    setLight: effects.setLight,
    /** The other runner is loaded on the first use, and takes over as soon as they are ready. */
    async setRunner(id: Who) {
      let coming = heroes.get(id);
      if (!coming) heroes.set(id, (coming = runner(stage, id)));
      try {
        const next = await coming;
        const mine = who.value === id;
        if (next !== hero) next.root.setEnabled(mine);
        if (!mine || next === hero) return;
        hero.root.setEnabled(false);
        next.root.position.copyFrom(hero.root.position);
        next.root.rotation.copyFrom(hero.root.rotation);
        hero = next;
        cast.of(hero.shade);
      } catch (error) {
        heroes.delete(id);
        throw error;
      }
    },
    /** A night sky for party mode, or the usual day that turns to evening along the run. */
    setNight(on: boolean) {
      nightSky = on;
      if (on) scene.clearColor.set(0.05, 0.07, 0.17, 1);
      else scene.clearColor.set(0.67, 0.87, 0.96, 1);
      lightCourse(road);
    },
    reset() {
      lean = follow = phase = clock = 0;
      landAt = -10;
      effects.reset();
    },
  };
}
