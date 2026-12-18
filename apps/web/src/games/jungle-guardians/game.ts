import { defineGame } from '@mp/game-kit';
import { MeshBuilder as B } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Round, adventure } from './rules';
import jungle from './cover.webp';
import ellie from './ellie.webp';
import momo from './momo.webp';
import happy from './happy.webp';
import cheer from './cheer.webp';

export default defineGame({
  roundSeconds: 90,
  setup(game) {
    const { scene } = game;
    function card(url: string, w: number, h: number, x: number, y: number, z: number) {
      const m = new StandardMaterial(url, scene);
      m.disableLighting = true;
      m.emissiveColor = Color3.White();
      m.diffuseTexture = new Texture(url, scene);
      m.diffuseTexture.hasAlpha = z < 5;
      m.useAlphaFromDiffuseTexture = z < 5;
      const p = B.CreatePlane(url, { width: w, height: h }, scene);
      p.material = m;
      p.position.set(x, y, z);
      return p;
    }
    card(jungle, 16, 9, 0, 0, 6);
    const friends = [
      card(ellie, 3.7, 3.7, -5.8, -1.7, 1),
      card(happy, 3.7, 3.7, -5.8, -1.7, 1),
      card(momo, 3.4, 3.4, 5.8, -1.8, 1),
      card(cheer, 3.4, 3.4, 5.8, -1.8, 1),
    ];
    function paint(hex: string) {
      const m = new StandardMaterial(hex, scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.emissiveColor = m.diffuseColor.scale(0.28);
      return m;
    }
    const gold = paint('#ffad13'),
      mint = paint('#00eaba'),
      violet = paint('#9951ff');
    const fruit = B.CreateSphere('mango', { diameter: 1.45, segments: 16 }, scene);
    fruit.material = gold;
    fruit.scaling.y = 1.2;
    const leaf = B.CreateSphere('leaf', { diameter: 1, segments: 8 }, scene);
    leaf.scaling.set(0.9, 0.3, 0.25);
    leaf.rotation.z = 0.45;
    leaf.position.set(0.35, 0.9, 0);
    leaf.material = paint('#70ee28');
    leaf.parent = fruit;
    const crystal = B.CreatePolyhedron('amethyst', { type: 1, size: 0.91 }, scene);
    crystal.scaling.y = 1.4;
    crystal.material = violet;
    const basket = B.CreateCylinder(
      'basket',
      { diameterTop: 2.25, diameterBottom: 1.45, height: 0.8, tessellation: 22 },
      scene,
    );
    basket.material = paint('#bd531d');
    basket.rotation.x = -0.23;
    const rim = B.CreateTorus('rim', { diameter: 2.2, thickness: 0.18 }, scene);
    rim.material = gold;
    rim.parent = basket;
    rim.position.y = 0.4;
    const sparks = Array.from({ length: 32 }, (_, i) => {
      const s = B.CreatePolyhedron('spark', { type: 1, size: 0.09 }, scene);
      s.material = i % 2 ? mint : gold;
      return s;
    });
    let round = new Round([]),
      time = 0,
      burst = 0,
      bx = 0,
      by = 0,
      shown = -1;
    function strike(move: string) {
      const points = round.act(move);
      if (!points) return;
      bx = fruit.position.x;
      by = fruit.position.y;
      burst = 1;
      game.addScore(points);
      game.playSound(
        round.current?.bonus ? 'win' : move === 'punch' || move === 'kick' ? 'smash' : 'good',
        { rate: 1 + Math.min(5, round.streak) * 0.05 },
      );
      game.showMessage('+' + points, 750);
      fruit.setEnabled(false);
      crystal.setEnabled(false);
    }
    game.onRoundStart(() => {
      round = new Round(adventure(game.random));
      shown = -1;
      burst = 0;
    });
    game.onMove((m) => strike(m.type === 'dodge' ? m.side : m.type));
    game.onFrame((dt) => {
      round.tick(dt);
      const s = round.current;
      if (shown !== round.index) {
        shown = round.index;
        game.setPanel([
          { key: 'chain', label: 'Streak', value: round.streak },
          { key: 'prize', label: 'Prize', value: s?.bonus ? 'GOLD' : '★' },
        ]);
        if (!s) {
          game.showMessage('Bravo!', 3000);
          game.playSound('win');
          burst = 1;
          bx = by = 0;
          return;
        }
        if (!round.caught) game.showMessage(s.action.toUpperCase(), s.duration);
        game.playSound(s.bonus ? 'win' : 'tick', { volume: 0.45 });
      }
    });
    game.onAnyFrame((dt, p) => {
      if (game.phase === 'paused') return;
      time += dt * 0.001;
      burst = Math.max(0, burst - dt / 950);
      const playing = game.phase === 'playing';
      const s = round.current;
      const dance = playing && !s;
      friends.forEach((f, i) => {
        f.setEnabled((i % 2 === 1) === (burst > 0.17 || dance));
        f.position.y =
          (i < 2 ? -1.7 : -1.8) +
          (dance || burst > 0 ? 0.42 * Math.abs(Math.sin(time * 7 + i)) : 0);
      });
      basket.setEnabled(playing && !!s);
      basket.position.x +=
        ((p.dodging === 'left'
          ? -3
          : p.dodging === 'right'
            ? 3
            : Math.max(-3, Math.min(3, p.sideways * 4))) -
          basket.position.x) *
        (1 - Math.exp(-dt / 45));
      basket.position.y = -3 + (p.airborne ? 1 : p.ducking ? -0.45 : 0);
      const rock = s?.action === 'punch' || s?.action === 'kick';
      const live = playing && !!s && !round.caught;
      fruit.setEnabled(live && !rock);
      crystal.setEnabled(live && rock);
      if (s) {
        const x = s.action === 'left' ? -3 : s.action === 'right' ? 3 : 0;
        fruit.position.set(x, 0.6 - (2.65 * round.elapsed) / s.duration, 0);
        fruit.rotation.z = 0.25 * Math.sin(time * 3);
        crystal.position.copyFrom(fruit.position);
        crystal.rotation.y = time * 2;
        crystal.material = s.bonus ? gold : violet;
      }
      sparks.forEach((a, i) => {
        const r = (1 - burst) * (2 + (i % 5));
        if (burst > 0)
          a.position.set(bx + r * Math.sin(i * 2.4), by + r * Math.cos(i * 2.4) - r * r * 0.08, -1);
        else
          a.position.set(
            7.6 * Math.sin(i * 37 + time * 0.08),
            3.7 * Math.cos(i * 7 + time * 0.23),
            2,
          );
        a.scaling.setAll(burst > 0 ? burst * 2 : s?.bonus || dance ? 1 : 0.35);
      });
    });
  },
});
