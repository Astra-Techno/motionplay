import { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Ray } from '@babylonjs/core/Culling/ray';
import {
  CharacterSupportedState,
  PhysicsCharacterController,
} from '@babylonjs/core/Physics/v2/characterController';
import { enableHavokPhysics } from '@mp/game-kit';
import { controls } from './controls';
import { renderer, light, STEP } from './render';
import { course } from './course';

export async function start(canvas: HTMLCanvasElement, report: (value: string) => void) {
  const engine = await renderer(canvas);
  const scene = new Scene(engine);
  const surface = engine.getRenderingCanvas()!;
  const input = controls(surface);
  const resize = () => engine.resize();
  let character: PhysicsCharacterController | undefined;
  function dispose() {
    window.removeEventListener('resize', resize);
    engine.stopRenderLoop();
    input.dispose();
    character?.dispose();
    scene.dispose();
    engine.dispose();
  }
  try {
    const gravity = new Vector3(0, -20, 0);
    if (!(await enableHavokPhysics(scene, gravity))) throw Error('Havok initialization failed');
    scene.getPhysicsEngine()!.setTimeStep(STEP);
    const { camera, shadow } = await light(scene);
    const { hero, limbs } = course(scene, shadow);
    const spawn = new Vector3(0, 1, -8);
    const body = (character = new PhysicsCharacterController(
      spawn.clone(),
      { capsuleHeight: 1.8, capsuleRadius: 0.36 },
      scene,
    ));
    body.maxStepHeight = 0.28;
    hero.position.copyFrom(spawn);
    let yaw = 0,
      pitch = 0.21,
      zoom = 5.2,
      boom = zoom,
      phase = 0,
      steps = 0,
      jumpBuffer = 0,
      grounded = false,
      pad = false;
    const down = Vector3.Down();
    // Babylon lockstep accumulates elapsed time and issues zero or more fixed
    // steps per render. Havok advances once after each controller integration.
    scene.onBeforeStepObservable.add(() => {
      const cmd = input.read(STEP);
      pad = cmd.pad;
      yaw += cmd.yaw;
      pitch = Math.max(-0.14, Math.min(1.16, pitch + cmd.pitch));
      zoom = cmd.zoom;
      if (cmd.reset || body.getPosition().y < -6) {
        body.setPosition(spawn.clone());
        body.setVelocity(Vector3.Zero());
        yaw = 0;
        pitch = 0.21;
        jumpBuffer = 0;
      }
      const support = body.checkSupport(STEP, down);
      const v = body.getVelocity().clone();
      grounded = support.supportedState === CharacterSupportedState.SUPPORTED && v.y <= 0.1;
      jumpBuffer = cmd.jump ? 0.12 : Math.max(0, jumpBuffer - STEP);
      if (grounded && jumpBuffer > 0) {
        v.y = 7.6;
        jumpBuffer = 0;
        grounded = false;
      } else v.y = grounded ? 0 : v.y + gravity.y * STEP;
      const speed = cmd.sprint ? 8 : 4.4;
      const x = (Math.cos(yaw) * cmd.x + Math.sin(yaw) * cmd.z) * speed;
      const z = (Math.cos(yaw) * cmd.z - Math.sin(yaw) * cmd.x) * speed;
      const blend = 1 - Math.exp(-STEP * (grounded ? 21 : 5));
      v.x += (x - v.x) * blend;
      v.z += (z - v.z) * blend;
      body.setVelocity(v);
      body.integrate(STEP, support, gravity);
      hero.position.copyFrom(body.getPosition());
      hero.position.y -= 0.17;
      if (Math.hypot(x, z) > 0.1) {
        const a = Math.atan2(x, z) - hero.rotation.y;
        hero.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * 0.27;
      }
      const pace = Math.hypot(v.x, v.z);
      phase += STEP * pace * 2.45;
      for (const { arm, leg, s } of limbs) {
        leg.rotation.x = s * (grounded ? Math.sin(phase) * Math.min(0.88, pace * 0.14) : 0.51);
        arm.rotation.x = -leg.rotation.x * 0.85;
      }
    });
    scene.onAfterPhysicsObservable.add(() => {
      steps++;
    });
    const ray = new Ray(Vector3.Zero(), Vector3.Zero(), zoom);
    const side = new Vector3();
    scene.onBeforeRenderObservable.add(() => {
      const target = hero.position.add(new Vector3(0, 0.69, 0));
      const cos = Math.cos(pitch);
      ray.direction.set(-Math.sin(yaw) * cos, Math.sin(pitch), -Math.cos(yaw) * cos);
      side.set(Math.cos(yaw), 0, -Math.sin(yaw));
      ray.length = zoom + 0.3;
      let safe = zoom;
      for (const offset of [-0.18, 0, 0.18]) {
        ray.origin.copyFrom(target).addInPlace(side.scale(offset));
        const hit = scene.pickWithRay(ray, (m) => m.isPickable && m.isEnabled());
        if (hit?.hit) safe = Math.min(safe, Math.max(0.18, hit.distance - 0.26));
      }
      // Clamp immediately when blocked. Dampen only the return to avoid entering walls.
      boom = Math.min(safe, boom + (safe - boom) * (1 - Math.exp(-engine.getDeltaTime() / 145)));
      camera.position.copyFrom(target).addInPlace(ray.direction.scale(boom));
      camera.setTarget(target);
    });
    let last = performance.now(),
      previous = 0,
      frames = 0;
    scene.onAfterRenderObservable.add(() => {
      frames++;
      const now = performance.now();
      if (now - last < 400) return;
      const p = hero.position;
      surface.dataset.position = [p.x, p.y, p.z].join(',');
      surface.dataset.steps = String(steps);
      surface.dataset.boom = String(boom);
      surface.dataset.yaw = String(yaw);
      report(
        [
          engine.isWebGPU ? 'WebGPU' : 'WebGL2',
          Math.round((frames * 1000) / (now - last)) + ' FPS',
          Math.round(((steps - previous) * 1000) / (now - last)) + ' Hz Havok',
          pad ? 'Gamepad' : 'Keyboard',
          grounded ? 'Grounded' : 'Airborne',
        ].join('   /   '),
      );
      last = now;
      previous = steps;
      frames = 0;
    });
    window.addEventListener('resize', resize);
    engine.runRenderLoop(() => {
      if (document.hidden) return;
      // Bound accumulated time after tab changes and shader compilation.
      // Babylon exposes this clamp on Scene globally, so scope it to this render.
      const previousLimit = Scene.MaxDeltaTime;
      try {
        Scene.MaxDeltaTime = 100;
        scene.render();
      } finally {
        Scene.MaxDeltaTime = previousLimit;
      }
    });
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}
