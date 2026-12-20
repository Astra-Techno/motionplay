import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Stage } from '@mp/game-kit';
import { bridge } from './bridge';
import cast from './art/cast.glb?url';
import type { Quest } from './quest';
import type { PlatformerMove } from './rules';
export async function course(stage: Stage, footstep: (pan: number) => void) {
  const { scene } = stage;
  const [{ paint, gate, update, create }, data] = await Promise.all([
    bridge(stage),
    LoadAssetContainerAsync(cast, scene, { pluginExtension: '.glb' }),
  ]);
  data.addAllToScene();
  const hero = new TransformNode('runner', scene);
  const velvet = paint('fabric', '#ffffff');
  velvet.diffuseColor.setAll(0.92);
  function joint(name: string, parent: TransformNode = hero) {
    const m = data.meshes.find((it) => it.name === name);
    if (!(m instanceof Mesh)) throw Error('Missing joint ' + name);
    m.rotationQuaternion = null;
    m.parent = parent;
    const colors = m.getVerticesData(VertexBuffer.ColorKind);
    if (colors) {
      for (let i = 0; i < colors.length; i++)
        if (i % 4 !== 3) colors[i] = Math.pow(colors[i]!, 1 / 2.2);
      m.setVerticesData(VertexBuffer.ColorKind, colors);
    }
    m.material = velvet;
    stage.addShadowCaster(m);
    return m;
  }
  joint('jacket');
  const head = joint('head');
  const limbs = ['L', 'R'].map((side) => {
    const arm = joint('arm' + side),
      fore = joint('fore' + side),
      leg = joint('thigh' + side),
      shin = joint('shin' + side);
    fore.setParent(arm);
    shin.setParent(leg);
    fore.rotationQuaternion = shin.rotationQuaternion = null;
    return { arm, fore, leg, shin };
  });
  const item = new TransformNode('encounter', scene);
  const beetle = joint('beetle', item),
    nut = joint('acorn', item),
    owl = joint('owl', item);
  const wings = [joint('wingL', owl), joint('wingR', owl)];
  const hanger = new TransformNode('bell pivot', scene);
  hanger.parent = gate;
  const bell = create('victory-bell', hanger, 0, -2.16, 0, 1.06);
  const cube = create('star-cube', item, 0, 0, 0, 0.79);
  const trail = new TransformNode('trail', scene);
  trail.parent = item;
  const coins = Array.from({ length: 3 }, (_, i) =>
    create('crown-coin', trail, 0, 0, i * 1.12, 0.57),
  );
  const berry = create('star-berry');
  const pieces = {
    'mystery-cube': cube,
    'coin-trail': trail,
    beetle,
    'swooping-owl': owl,
    'acorn-shell': nut,
  };
  const arrow = create('arrow', item, 0, 0.055, -0.81, 0.87);
  arrow.rotation.y = Math.PI;
  const arch = create('wind-arch', item, 0, 0, -0.46);
  const guide = paint('lane', '#ffcf60', 0.51);
  guide.alpha = 0.49;
  const borders = [-1, 1].map(() => {
    const strip = B.CreateBox('guide', { width: 0.047, height: 0.008, depth: 7.7 }, scene);
    strip.material = guide;
    return strip;
  });
  const ring = B.CreateTorus(
    'target',
    { diameter: 2.01, thickness: 0.081, tessellation: 36 },
    scene,
  );
  const cue = paint('signal', '#ffba11', 1.1);
  ring.material = cue;
  ring.parent = item;
  ring.position.y = 0.065;
  const hues = {
    'mystery-cube': '#ffb51c',
    beetle: '#f41b4a',
    'swooping-owl': '#19b8ff',
    'acorn-shell': '#42fa51',
    'coin-trail': '#ffdb1a',
  };
  const shade = paint('contact', '#171634');
  shade.alpha = 0.56;
  shade.backFaceCulling = false;
  const shadow = B.CreateDisc('runner shadow', { radius: 0.49 }, scene);
  shadow.material = shade;
  shadow.rotation.x = Math.PI / 2;
  shadow.position.y = 0.035;
  shadow.scaling.y = 0.82;
  const sparks = Array.from({ length: stage.reducedMotion ? 8 : 28 }, () => create('star'));
  const fountain = Array.from({ length: 5 }, () => create('crown-coin'));
  const boost = Array.from({ length: 6 }, (_, i) => {
    const ribbon = B.CreateBox('rainbow', { width: 0.19, height: 0.018, depth: 5 }, scene);
    ribbon.material = paint(
      'prism' + i,
      ['#ff3872', '#fc882f', '#ffef61', '#00e596', '#36bafa', '#964afa'][i]!,
      0.5,
    );
    return ribbon;
  });
  const pins = Array.from({ length: 3 }, () => create('pin'));
  let action: PlatformerMove | 'bonk' = 'jump',
    age = 1,
    burst = 1,
    bx = 0,
    bz = 0;
  function react(move: typeof action) {
    action = move;
    age = 0;
  }
  let impact = 1,
    damage = 1,
    road = 0,
    phase = 0,
    speed = 1,
    vx = 0,
    side = 1,
    evaded = false,
    airborne = false;
  const wave = B.CreateTorus(
    'impact ring',
    { diameter: 1, thickness: 0.052, tessellation: 32 },
    scene,
  );
  const shock = paint('impact light', '#ffdd73', 1);
  wave.material = shock;
  function collide(q: Quest) {
    react('bonk');
    damage = 0;
    burst = impact = 1;
    side = q.lane || (q.number % 2 ? 1 : -1);
    bx = item.position.x;
    bz = q.last === 'mystery-cube' ? 1.31 : 0.74;
    speed = 0.14;
  }
  function hit(q: Quest) {
    evaded = q.resolved === 'dodge' && q.last !== 'coin-trail';
    if (!evaded && q.resolved !== 'duck' && q.last !== 'coin-trail') impact = 0;
    if (q.resolved === 'jump') age = 0.39;
    if (q.resolved === 'kick') age = 0.175;
    if (q.resolved === 'punch') age = 0.135;
    burst = 0;
    bx = item.position.x;
    bz = q.contactDepth;
  }
  function draw(q: Quest, dt: number) {
    const t = q.time / 1000;
    const end = Math.min(1, Math.max(0, (t - 86) / 4));
    const leap = Math.max(0, (t - 89.15) / 0.85);
    const freeze = !stage.reducedMotion && (impact < 0.055 || damage < 0.07);
    const step = freeze ? 0 : dt;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const recoil = clamp(1 - damage / 0.55);
    const stagger = Math.sin(Math.PI * recoil);
    const slam = clamp(1 - impact / 0.23);
    const shake = stage.reducedMotion
      ? 0
      : Math.sin(94 * (damage < 0.55 ? damage : impact)) * (slam * 0.055 + recoil * recoil * 0.14);
    speed += ((q.state.frenzyRemainingMs ? 1.18 : 1) - speed) * (1 - Math.exp(-step * 4));
    road += step * speed;
    const lastStep = Math.floor(phase / Math.PI);
    phase += step * speed * 13.4;
    const sprint = Math.sin(phase);
    update(t, end, road, shake, stage.reducedMotion ? 0 : (speed - 1) * 0.057 + slam * 0.027);
    if (q.pending) {
      action = q.pending.move;
      age = (q.time - q.pending.start) / 1000;
    } else age += step;
    burst += step;
    impact += dt;
    damage += dt;
    const pose = (kind: typeof action, peak: number, hold: number, release: number) => {
      if (action !== kind) return 0;
      const rise = clamp(age / peak);
      const fall = clamp((age - peak - hold) / release);
      return rise * rise * (3 - 2 * rise) * (1 - fall * fall * (3 - 2 * fall));
    };
    const punch = pose('punch', 0.135, 0.038, 0.235);
    const kick = pose('kick', 0.175, 0.04, 0.29);
    const duck = pose('duck', 0.16, 0.24, 0.19);
    const dash = pose('dodge', 0.1, 0.09, 0.19);
    const flight = action === 'jump' ? clamp(age / 0.49) : 0;
    const jump = 4 * flight * (1 - flight) + Math.sin(Math.min(1, leap) * 2.15);
    const land = action === 'jump' ? Math.sin(Math.PI * clamp((age - 0.47) / 0.17)) : 0;
    if (
      !freeze &&
      ((airborne && !jump) ||
        (lastStep !== Math.floor(phase / Math.PI) && !jump && !duck && !kick && damage > 0.52))
    )
      footstep(lastStep % 2 ? 0.22 : -0.22);
    airborne = jump > 0;
    const x =
      2.31 *
      (q.pending
        ? q.lane
        : q.steering ||
          (q.target && q.target.kind !== 'coin-trail'
            ? q.target.lane * clamp((q.progress - 0.24) * 2.15)
            : q.lane));
    borders.forEach((strip, i) => {
      strip.position.set(
        (q.steering || Math.round(x / 2.31)) * 2.31 + (i ? 1 : -1) * 1.13,
        0.023,
        2.3,
      );
    });
    // Analytic damped spring keeps the same lateral response at different frame rates.
    const w = dash || q.pending ? 25 : 15;
    const dx = hero.position.x - x;
    const v = vx + w * dx;
    const decay = Math.exp(-w * step);
    hero.position.x = x + (dx + v * step) * decay;
    if (!stage.reducedMotion) stage.camera.position.x += hero.position.x * 0.16;
    vx = (vx - w * v * step) * decay;
    const lean = Math.tanh(vx / 11);
    const stride = (1 - Math.max(kick, punch * 0.7, duck, jump, stagger, dash * 0.75)) * sprint;
    hero.position.y = 0.024 + 0.104 * Math.abs(stride) + 1.57 * jump + 0.21 * stagger + 0.09 * dash;
    hero.position.z = leap * 3.81 + 0.31 * punch + 0.26 * kick - 0.72 * stagger;
    hero.scaling.set(0.88, 0.88 - 0.17 * land - 0.24 * duck - 0.1 * stagger, 0.88);
    hero.rotation.z = -0.38 * lean + 0.43 * side * stagger - 0.063 * stride;
    hero.rotation.x =
      0.145 + 0.62 * duck - 0.31 * kick - 0.78 * stagger + 0.17 * punch + 0.21 * land;
    hero.rotation.y =
      0.18 * stride - 0.48 * punch + 0.38 * kick + 0.37 * lean + side * 0.46 * stagger;
    head.rotation.x = -0.08 - 0.06 * stride - 0.39 * duck + 0.48 * stagger;
    head.rotation.y = 0.34 * punch - 0.21 * lean;
    shadow.position.x = hero.position.x;
    shadow.position.z = hero.position.z;
    shadow.scaling.x = 1 - 0.35 * jump;
    shade.alpha = 0.56 - 0.3 * jump;
    velvet.emissiveColor.set(recoil * 0.65, recoil * 0.065, recoil * 0.025);
    limbs.forEach(({ arm, fore, leg, shin }, i) => {
      const a = i ? -1 : 1;
      arm.rotation.x =
        -a * stride * 0.97 +
        (i ? -1.92 : 0.68) * punch -
        jump * 1.81 +
        duck * 0.69 -
        1.28 * stagger;
      arm.rotation.z = a * (-0.23 - jump * 0.49 - stagger * 0.98 - dash * 0.63);
      fore.rotation.x = -0.99 + (i ? 0.96 : -0.32) * punch;
      leg.rotation.x = a * stride * 0.97 - (i ? 0 : 1.74 * kick) - 0.62 * jump + a * 0.69 * stagger;
      leg.rotation.z = a * (-0.31 * dash - 0.12 * land);
      shin.rotation.x = 0.12 + Math.max(0, a * Math.cos(phase)) * 1.18 * (1 - kick) + 0.55 * jump;
      leg.rotation.x += (-1.44 - leg.rotation.x) * duck;
      shin.rotation.x += (1.77 - shin.rotation.x) * duck;
    });
    const target = q.target;
    const reacting = !target && (burst < 0.52 || damage < 0.5);
    item.setEnabled(!!target || reacting);
    ring.setEnabled(!!target);
    arch.setEnabled(target?.kind === 'swooping-owl');
    arrow.setEnabled(target?.kind === 'acorn-shell');
    if (target) {
      item.scaling.setAll(1);
      item.rotation.setAll(0);
      const approach = 1 - Math.min(1, q.progress);
      // Ease into the strike zone so near-edge inputs still contact the target.
      const depth = q.depth;
      const fill = 1 - approach;
      ring.scaling.setAll(1.57 - 0.61 * fill);
      ring.position.y = 0.068;
      if (target.kind === 'acorn-shell') arrow.position.z = -0.92 + 0.12 * Math.sin(t * 6);
      for (const [name, m] of Object.entries(pieces)) m.setEnabled(name === target.kind);
      item.position.set(target.lane * 2.31, 0, depth);
      const bounce = Math.sin(t * 5) * 0.12;
      cube.position.y = 0.58 + bounce;
      cube.rotation.y = 0.43 * Math.sin(t * 2);
      owl.position.y = 1.89 + bounce;
      wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * 0.63 * Math.sin(t * 10)));
      beetle.rotation.z = 0.11 * Math.sin(t * 13);
      nut.rotation.z = 0.37 * Math.sin(t * 4);
      trail.position.y = 0.414 + bounce;
      coins.forEach((c, i) => (c.rotation.y = t * 4 + i));
      cue.diffuseColor = Color3.FromHexString(hues[target.kind]);
      cue.emissiveColor = cue.diffuseColor.scale(q.progress > 0.7 ? 1.33 : 0.43);
    } else if (reacting) {
      const u = Math.min(1, Math.min(burst, damage) / 0.52);
      const shrink = Math.max(0, 1 - u * u * u);
      item.position.set(bx, 0, bz);
      item.scaling.setAll(shrink);
      if (damage < 0.5) {
        item.position.set(bx - side * u * 2.4, 4 * u * (1 - u), bz + u * 2.7);
        item.rotation.z = side * 3.2 * u;
        item.rotation.x = u * 3;
      } else if (evaded) {
        item.scaling.setAll(1);
        item.position.z = bz - 13 * u;
      } else
        switch (q.last) {
          case 'beetle':
            item.scaling.y *= Math.max(0.18, 1 - 6 * u);
            item.position.z = bz + u * 2;
            item.position.y = 2.1 * Math.sin(Math.PI * u);
            item.rotation.x = 6 * u;
            break;
          case 'swooping-owl':
            item.position.z = bz - u * (bz + 4);
            item.position.y = u * 2;
            break;
          case 'acorn-shell':
            item.position.z = bz + u * 7;
            item.rotation.x = u * 10;
            item.position.y = 0.36 * Math.sin(Math.PI * u);
            break;
          case 'mystery-cube':
            item.scaling.setAll(Math.max(0.001, 1 - u * 4));
            item.position.y = u * 3.8;
            item.position.z = bz + u * 3;
            item.rotation.y = u * 4;
            break;
          case 'coin-trail':
            item.position.z = bz * (1 - u);
            item.position.y = u * 1.8;
            coins.forEach((coin, i) => (coin.rotation.y = t * 9 + i));
        }
    }
    const pulse = Math.min(damage, impact) / 0.24;
    wave.setEnabled(pulse < 1 && !stage.reducedMotion);
    if (pulse < 1) {
      wave.position.set(
        bx,
        q.last === 'beetle' ? 0.1 : q.last === 'acorn-shell' ? 0.65 : 1.22,
        bz - (q.last === 'mystery-cube' ? 0.78 : 0.22),
      );
      wave.rotation.x = q.last === 'beetle' ? 0 : Math.PI / 2;
      wave.scaling.setAll(0.44 + 2.5 * pulse);
      shock.alpha = 1 - pulse;
      shock.emissiveColor.set(1, damage < 0.5 ? 0.12 : 0.8, 0.1);
    }
    fountain.forEach((coin, i) => {
      const u = burst / 0.75;
      coin.setEnabled(u < 1 && !evaded && q.last === 'mystery-cube');
      if (u >= 1) return;
      const a = i * 2.4;
      coin.position.set(
        bx + Math.sin(a) * u * 2,
        1.3 + u * (6 + i * 0.61) - 8 * u * u,
        bz + Math.cos(a) * u * 2,
      );
      coin.rotation.y = a + t * 12;
      coin.scaling.setAll(0.29 * (1 - u * u));
    });
    pins.forEach((pin, i) => {
      const flying = !evaded && !target && burst < 0.67 && q.last === 'acorn-shell';
      pin.setEnabled(flying || target?.kind === 'acorn-shell');
      const u = flying ? Math.max(0, burst - 0.137) : 0;
      pin.position.set(
        item.position.x + (i - 1) * (0.48 + u * 2),
        u * (6 - 9 * u),
        (flying ? bz : item.position.z) + 1.86 + (i === 1 ? 0 : 0.37) + u * 4,
      );
      pin.rotation.z = u * (i - 1.4) * 8;
    });
    const frenzy = q.state.frenzyRemainingMs > 0;
    boost.forEach((r, i) => {
      r.isVisible = frenzy;
      r.position.set(hero.position.x + (i - 2.5) * 0.197, 0.046, -2.66);
    });
    sparks.forEach((m, i) => {
      const b = !evaded && burst < 0.73,
        u = b ? burst / 0.73 : (t * 1.3 + i * 0.173) % 1;
      m.isVisible = b || frenzy || end > 0.78;
      if (!m.isVisible) return;
      const a = i * 2.4,
        r = (0.65 + (i % 6) * 0.29) * (b ? u : 1);
      m.position.set(
        (b ? bx : hero.position.x) + Math.sin(a) * r,
        b ? 1 + u * (5 + (i % 4)) - 7 * u * u : u * 3,
        (b ? bz : -u * 3) + Math.cos(a) * r,
      );
      m.rotation.y = a + u * 6;
      m.scaling.setAll((1 - u) * 0.72);
    });
    hanger.position.y = 5.75 - 1.04 * end;
    hanger.rotation.z = 0.066 * Math.sin(t * 2) + leap * 0.51;
    bell.rotation.y = 0.08 * Math.sin(t);
    berry.setEnabled(!!target?.grantsStarBerry || frenzy);
    if (target?.grantsStarBerry)
      berry.position.set(item.position.x, 2.15 + 0.12 * Math.sin(t * 6), item.position.z);
    else
      berry.position.set(
        hero.position.x + 0.8 * Math.cos(t * 4),
        1.91 + 0.17 * Math.sin(3 * t),
        hero.position.z + 0.8 * Math.sin(t * 4),
      );
    berry.scaling.setAll(target?.grantsStarBerry ? 0.72 : 0.45);
    berry.rotation.y = t * 2;
  }
  return {
    react,
    draw,
    hit,
    collide,
    reset() {
      age = burst = damage = impact = speed = 1;
      road = phase = vx = 0;
      airborne = evaded = false;
      hero.position.x = 0;
    },
  };
}
