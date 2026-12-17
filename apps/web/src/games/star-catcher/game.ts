/** Star Catcher: the starter game. Copy this folder to begin a new game (see docs/new-game.md). */
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { createRoom, defineGame } from '@mp/game-kit';
import { CATCH_Y, StarRules, TOP, type Lane } from './rules';

const LANE_WIDTH = 4.5;

export default defineGame({
  roundSeconds: 60,
  scoreName: 'stars',
  setup(game) {
    const { scene, stage } = game;
    createRoom(stage);
    const glowing = (name: string, color: Color3): StandardMaterial => {
      const m = new StandardMaterial(name, scene);
      m.emissiveColor = color;
      m.disableLighting = true;
      return m;
    };
    const basket = MeshBuilder.CreateTorus('basket', { diameter: 2, thickness: 0.35 }, scene);
    basket.position.y = CATCH_Y;
    basket.rotation.x = -0.5;
    basket.material = glowing('basket-mat', new Color3(0.1, 0.85, 1));
    stage.glow.addIncludedOnlyMesh(basket);
    const starMaterial = glowing('star-mat', new Color3(1, 0.8, 0.2));

    const rules = new StarRules(game.random);
    const drawn = new Map<number, Mesh>();
    const draw = (): void => {
      const live = new Set(rules.stars.map((s) => s.id));
      for (const [id, mesh] of drawn) {
        if (live.has(id)) continue;
        mesh.dispose();
        drawn.delete(id);
      }
      for (const s of rules.stars) {
        let mesh = drawn.get(s.id);
        if (!mesh) {
          mesh = MeshBuilder.CreatePolyhedron('star', { type: 1, size: 0.45 }, scene);
          mesh.material = starMaterial;
          mesh.position.set(s.lane * LANE_WIDTH, TOP, 0);
          stage.glow.addIncludedOnlyMesh(mesh);
          drawn.set(s.id, mesh);
        }
        mesh.position.y = s.y;
        mesh.rotation.y = s.y;
      }
    };

    let lane: Lane = 0;
    game.onRoundStart(() => {
      rules.reset();
      draw();
    });
    game.onFrame((dtMs, player) => {
      lane = player.dodging === 'left' ? -1 : player.dodging === 'right' ? 1 : 0;
      game.addScore(rules.update(dtMs, lane));
      draw();
    });
    game.onAnyFrame((dtMs) => {
      const ease = 1 - Math.exp(-dtMs / 60);
      basket.position.x += (lane * LANE_WIDTH - basket.position.x) * ease;
    });
  },
});
