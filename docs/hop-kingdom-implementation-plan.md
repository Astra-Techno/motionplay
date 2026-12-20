# Hop Kingdom: Coin Quest — Complete Implementation Plan

**Target Repository:** `motionplay-main`  
**Game Folder:** `apps/web/src/games/hop-kingdom/`  
**Target AI Coding Agent:** GPT-6.3 Astra / Codex CLI  
**Date:** December 18, 2026  

---

## 1. Executive Summary & Core Vision

**Hop Kingdom: Coin Quest** delivers the classic, joyful 3D platformer experience (mystery blocks, warp pipes, spinning gold coins, enemy stomps, shell kicks, and a castle bell finale) while staying **100% compliant** with MotionPlay's strict content rules—using MotionPlay's built-in 3D Frog Hero (`hero-frog.glb`) and original/CC0 assets with zero third-party copyrighted characters or brands.

### Architectural Alignment with MotionPlay
* **90-Second Platformer Arc:** Runs a 90-second (`roundSeconds: 90`) meadow-to-castle course with a **Castle Bell Finale** at 90 seconds.
* **Strict Import Boundaries:** Game code inside `apps/web/src/games/hop-kingdom/` imports **only** from `@mp/game-kit` and `@babylonjs/core`.
* **Pure Deterministic Rules:** All game logic, RNG, scoring, **Star-Berry Frenzy** multipliers, and timing windows live in `rules.ts` with zero 3D dependencies and a frozen `RULES` object.
* **Gesture & Accessibility Compliance:**
  * Never prompts for a raised hand inside the game (reserved by `GameSession` to start/resume rounds).
  * Supports stepping (`dodge`) as an accessible alternative alongside `jump`, `duck`, `punch`, and `kick`.
  * Enforces TV readability (large counters/icons readable from 2–3 meters) and photosensitivity safety (no pulsing or strobing faster than `0.25 Hz`).
  * Full compatibility with `?source=keyboard`, local webcam, and phone-side tracking.

---

## 2. Gameplay Mechanics & Move Mapping

| MotionPlay Move | Platformer Element | 3D Visual & Audio Payoff |
| :--- | :--- | :--- |
| **`punch`** (Left/Right) | **Floating Gold Mystery Cubes** | Smashes glowing gold cubes to pop out spinning coins or a **Star-Berry** power-up (+25 pts). |
| **`jump`** | **Waddling Armored Beetles** | Leaps onto armored beetles, bouncing them off the bridge with a cartoon *boing* (+15 pts). |
| **`kick`** | **Curled Acorn Shells** | Punts curled acorn shells forward to bowl over bonus target pins (+25 pts). |
| **`duck`** | **Swooping Castle Owls** | Crouches cleanly underneath low-swooping owls across stone bridges (+15 pts). |
| **`dodge`** (Left/Right) | **Green Stone Pipes & Coin Trails** | Steps between 3 lanes to avoid pipe steam puffs and scoop up rows of spinning gold coins (+10 pts). |

### Replayability Hooks
1. **Star-Berry Frenzy (Every 10 Successful Moves):** Collecting 10 coins/hits activates an 8-second **Star-Berry Frenzy** that doubles all points (`2x`) and surrounds the frog hero with a gentle golden aura (pulsing strictly below `0.25 Hz`).
2. **Forgiving 5-Heart System:** Kids start with 5 Heart Berries; missing an obstacle causes a harmless *bonk* animation rather than an abrupt game over.
3. **Castle Bell Finale:** At the end of the 90-second course, the frog leaps to ring a giant golden Castle Bell, triggering celebratory fireworks scaled to total coins collected.

---

## 3. Step-by-Step Terminal Setup & Scaffold

Run these commands from the root of `motionplay-main`:

```bash
# 1. Verify Node 22 and ensure dependencies + MediaPipe tracking files are ready
node -v
npm ci
npm run setup:assets

# 2. Scaffold the new game folder from star-catcher
cp -r apps/web/src/games/star-catcher apps/web/src/games/hop-kingdom
mkdir -p apps/web/src/games/hop-kingdom/assets
```

---

## 4. Starter Source Code (`info.ts`, `rules.ts`, `world.ts`, `game.ts`)

### `apps/web/src/games/hop-kingdom/info.ts`

```typescript
export const gameInfo = {
  id: 'hop-kingdom',
  title: 'Hop Kingdom: Coin Quest',
  description:
    'Smash gold mystery cubes, stomp waddling beetles, and kick acorn shells across a colorful 3D castle bridge!',
  order: 2,
  featured: true,
} as const;

export default gameInfo;
```

### `apps/web/src/games/hop-kingdom/rules.ts`

```typescript
export type Lane = -1 | 0 | 1;

export type PlatformerEntityKind =
  | 'coin-trail'    // dodge left/right into lane
  | 'beetle'        // jump to stomp
  | 'swooping-owl'  // duck under
  | 'mystery-cube'  // punch
  | 'acorn-shell';  // kick

export type PlatformerMove = 'dodge' | 'jump' | 'duck' | 'punch' | 'kick';

export interface PlatformerSpawn {
  readonly id: number;
  readonly kind: PlatformerEntityKind;
  readonly requiredMove: PlatformerMove;
  readonly lane: Lane;
  readonly spawnTimeMs: number;
  readonly impactTimeMs: number;
  readonly grantsStarBerry: boolean;
}

export interface HopKingdomState {
  score: number;
  coins: number;
  hearts: number;
  streak: number;
  frenzyRemainingMs: number;
}

export const RULES = Object.freeze({
  roundSeconds: 90,
  startingHearts: 5,
  earlyWindowMs: 650,
  lateWindowMs: 250,
  spawnIntervalStartMs: 2600,
  spawnIntervalEndMs: 1650,
  travelTimeStartMs: 2700,
  travelTimeEndMs: 1950,
  pointsCoin: 10,
  pointsStompOrDuck: 15,
  pointsCubeOrShell: 25,
  frenzyEveryHits: 10,
  frenzyDurationMs: 8000,
  frenzyMultiplier: 2,
} as const);

export function createInitialHopState(): HopKingdomState {
  return {
    score: 0,
    coins: 0,
    hearts: RULES.startingHearts,
    streak: 0,
    frenzyRemainingMs: 0,
  };
}

export function getRequiredMove(kind: PlatformerEntityKind): PlatformerMove {
  switch (kind) {
    case 'coin-trail':
      return 'dodge';
    case 'beetle':
      return 'jump';
    case 'swooping-owl':
      return 'duck';
    case 'mystery-cube':
      return 'punch';
    case 'acorn-shell':
      return 'kick';
  }
}

export function isMoveInTimingWindow(
  moveTimeMs: number,
  impactTimeMs: number,
): boolean {
  const delta = moveTimeMs - impactTimeMs;
  return delta >= -RULES.earlyWindowMs && delta <= RULES.lateWindowMs;
}

export function isFrenzyActive(state: HopKingdomState): boolean {
  return state.frenzyRemainingMs > 0;
}

export function calculateSpawnPoints(
  kind: PlatformerEntityKind,
  frenzyActive: boolean,
): number {
  let base = RULES.pointsCoin;
  if (kind === 'beetle' || kind === 'swooping-owl') {
    base = RULES.pointsStompOrDuck;
  } else if (kind === 'mystery-cube' || kind === 'acorn-shell') {
    base = RULES.pointsCubeOrShell;
  }
  return frenzyActive ? base * RULES.frenzyMultiplier : base;
}

export function createPlatformerSpawn(
  id: number,
  elapsedMs: number,
  rng: () => number,
): PlatformerSpawn {
  const kinds: readonly PlatformerEntityKind[] = [
    'coin-trail',
    'beetle',
    'swooping-owl',
    'mystery-cube',
    'acorn-shell',
  ];
  const lanes: readonly Lane[] = [-1, 0, 1];

  const kind = kinds[Math.floor(rng() * kinds.length)] ?? 'coin-trail';
  const lane: Lane =
    kind === 'swooping-owl'
      ? 0
      : (lanes[Math.floor(rng() * lanes.length)] ?? 0);

  const progress = Math.max(
    0,
    Math.min(1, elapsedMs / (RULES.roundSeconds * 1000)),
  );
  const travelTimeMs = Math.round(
    RULES.travelTimeStartMs +
      (RULES.travelTimeEndMs - RULES.travelTimeStartMs) * progress,
  );

  return {
    id,
    kind,
    requiredMove: getRequiredMove(kind),
    lane,
    spawnTimeMs: elapsedMs,
    impactTimeMs: elapsedMs + travelTimeMs,
    grantsStarBerry: kind === 'mystery-cube' && rng() < 0.35,
  };
}
```

### `apps/web/src/games/hop-kingdom/world.ts`

```typescript
import {
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Scene,
  Vector3,
} from '@babylonjs/core';

export interface HopWorldHandles {
  update(dtMs: number, frenzyActive: boolean): void;
  dispose(): void;
}

export function createHopWorld(scene: Scene): HopWorldHandles {
  scene.clearColor = new Color4(0.36, 0.72, 0.98, 1);

  const hemi = new HemisphericLight('hopHemi', new Vector3(0, 1, 0), scene);
  hemi.intensity = 0.85;

  const sun = new DirectionalLight(
    'hopSun',
    new Vector3(-0.35, -0.9, 0.3),
    scene,
  );
  sun.position = new Vector3(5, 11, -4);
  sun.intensity = 1.45;

  // 3-Lane Stone Castle Bridge (16 x 9 stage scale)
  const bridge = MeshBuilder.CreateBox(
    'castleBridge',
    { width: 7.5, height: 0.6, depth: 26 },
    scene,
  );
  bridge.position = new Vector3(0, -0.3, 8);
  const bridgeMat = new PBRMaterial('bridgePbr', scene);
  bridgeMat.albedoColor = new Color3(0.84, 0.78, 0.65);
  bridgeMat.roughness = 0.8;
  bridge.material = bridgeMat;

  // Decorative Green Stone Pipes lining the bridge
  const pipeMat = new PBRMaterial('pipePbr', scene);
  pipeMat.albedoColor = new Color3(0.14, 0.72, 0.24);
  pipeMat.roughness = 0.35;

  const pipes: Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -4.3 : 4.3;
    const zPos = 3 + Math.floor(i / 2) * 6;
    const pipe = MeshBuilder.CreateCylinder(
      `decorPipe_${i}`,
      { diameter: 1.1, height: 1.5 },
      scene,
    );
    pipe.position = new Vector3(side, 0.75, zPos);
    pipe.material = pipeMat;
    pipes.push(pipe);
  }

  // Distant Castle Goal Arch & Golden Bell
  const castleArch = MeshBuilder.CreateBox(
    'castleGoalArch',
    { width: 8.5, height: 5.5, depth: 1.5 },
    scene,
  );
  castleArch.position = new Vector3(0, 2.75, 19.5);
  const archMat = new PBRMaterial('archPbr', scene);
  archMat.albedoColor = new Color3(0.75, 0.68, 0.56);
  archMat.roughness = 0.85;
  castleArch.material = archMat;

  let clockSec = 0;

  return {
    update(dtMs: number, frenzyActive: boolean) {
      clockSec += dtMs / 1000;
      // Gentle sky/ambient shift strictly below 0.25 Hz (0.16 Hz)
      const pulse = 0.9 + 0.1 * Math.sin(clockSec * Math.PI * 2 * 0.16);
      if (frenzyActive) {
        bridgeMat.emissiveColor = new Color3(0.25 * pulse, 0.2 * pulse, 0.02);
      } else {
        bridgeMat.emissiveColor = new Color3(0, 0, 0);
      }
    },

    dispose() {
      bridge.dispose();
      castleArch.dispose();
      for (const p of pipes) p.dispose();
      hemi.dispose();
      sun.dispose();
    },
  };
}
```

### `apps/web/src/games/hop-kingdom/game.ts`

```typescript
import {
  Color3,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  Vector3,
} from '@babylonjs/core';
import {
  createHero,
  defineGame,
  logicalToWorld,
  MOVES,
  type GameMove,
} from '@mp/game-kit';
import {
  calculateSpawnPoints,
  createInitialHopState,
  createPlatformerSpawn,
  isFrenzyActive,
  isMoveInTimingWindow,
  RULES,
  type HopKingdomState,
  type Lane,
  type PlatformerEntityKind,
  type PlatformerMove,
  type PlatformerSpawn,
} from './rules';
import { createHopWorld, type HopWorldHandles } from './world';

interface ActiveEntity {
  spawn: PlatformerSpawn;
  mesh: Mesh;
}

function mapMove(move: GameMove): {
  action: PlatformerMove | null;
  laneDelta: -1 | 0 | 1;
} {
  if (move.type === MOVES.dodge) {
    return {
      action: 'dodge',
      laneDelta: move.side === 'left' ? -1 : 1,
    };
  }
  if (move.type === MOVES.jump) return { action: 'jump', laneDelta: 0 };
  if (move.type === MOVES.duck) return { action: 'duck', laneDelta: 0 };
  if (move.type === MOVES.punch) return { action: 'punch', laneDelta: 0 };
  if (move.type === MOVES.kick) return { action: 'kick', laneDelta: 0 };
  return { action: null, laneDelta: 0 };
}

function colorForEntity(kind: PlatformerEntityKind): Color3 {
  switch (kind) {
    case 'mystery-cube':
      return new Color3(1.0, 0.82, 0.12); // Gold Cube
    case 'coin-trail':
      return new Color3(1.0, 0.92, 0.25); // Bright Coin
    case 'beetle':
      return new Color3(0.85, 0.22, 0.22); // Red Beetle
    case 'swooping-owl':
      return new Color3(0.22, 0.58, 0.98); // Blue Owl
    case 'acorn-shell':
      return new Color3(0.18, 0.78, 0.32); // Green Shell
  }
}

export default defineGame({
  roundSeconds: RULES.roundSeconds,

  async setup(game) {
    const hero = await createHero(game.scene);
    const world: HopWorldHandles = createHopWorld(game.scene);

    let state: HopKingdomState = createInitialHopState();
    let playerLane: Lane = 0;
    let elapsedMs = 0;
    let nextSpawnMs = 1500;
    let nextId = 1;
    const activeEntities: ActiveEntity[] = [];

    function laneToWorldX(lane: Lane): number {
      const logicalX = 640 + lane * 240;
      return logicalToWorld(logicalX, 360).x;
    }

    function updateHud(banner: string) {
      const frenzyTag = isFrenzyActive(state) ? ' | STAR FRENZY 2X!' : '';
      game.setPanel(
        `${banner}  |  Coins: ${state.coins}  |  Hearts: ${state.hearts}${frenzyTag}`,
      );
    }

    function clearEntities() {
      while (activeEntities.length > 0) {
        const item = activeEntities.pop();
        item?.mesh.dispose();
      }
    }

    return {
      onRoundStart() {
        clearEntities();
        state = createInitialHopState();
        playerLane = 0;
        elapsedMs = 0;
        nextSpawnMs = 1500;
        nextId = 1;
        hero.root.position.x = laneToWorldX(playerLane);
        updateHud('Collect Coins & Smash Mystery Cubes!');
      },

      onFrame(dtMs) {
        elapsedMs += dtMs;

        if (state.frenzyRemainingMs > 0) {
          state.frenzyRemainingMs = Math.max(0, state.frenzyRemainingMs - dtMs);
        }

        if (elapsedMs >= nextSpawnMs) {
          const spawn = createPlatformerSpawn(nextId++, elapsedMs, () =>
            game.random(),
          );
          const mesh = MeshBuilder.CreateBox(
            `entity_${spawn.id}`,
            { size: spawn.kind === 'mystery-cube' ? 1.15 : 0.9 },
            game.scene,
          );
          const mat = new PBRMaterial(`mat_${spawn.id}`, game.scene);
          const col = colorForEntity(spawn.kind);
          mat.albedoColor = col;
          mat.emissiveColor = col.scale(0.35);
          mat.roughness = 0.35;
          mesh.material = mat;

          const startY =
            spawn.kind === 'mystery-cube' || spawn.kind === 'swooping-owl'
              ? 2.0
              : 0.65;
          mesh.position = new Vector3(laneToWorldX(spawn.lane), startY, 16);
          activeEntities.push({ spawn, mesh });

          const progress = Math.min(
            1,
            elapsedMs / (RULES.roundSeconds * 1000),
          );
          const spacing =
            RULES.spawnIntervalStartMs +
            (RULES.spawnIntervalEndMs - RULES.spawnIntervalStartMs) * progress;
          nextSpawnMs = elapsedMs + spacing;
        }

        // Advance entities along the bridge toward player (z = 0)
        for (let i = activeEntities.length - 1; i >= 0; i--) {
          const item = activeEntities[i];
          if (!item) continue;
          const totalTravel =
            item.spawn.impactTimeMs - item.spawn.spawnTimeMs;
          const t =
            totalTravel > 0
              ? (elapsedMs - item.spawn.spawnTimeMs) / totalTravel
              : 1;
          item.mesh.position.z = 16 * (1 - t);
          item.mesh.rotation.y += (dtMs / 1000) * 2.2;

          // Auto-collect coin trails if player is in the matching lane
          if (
            item.spawn.kind === 'coin-trail' &&
            item.spawn.lane === playerLane &&
            isMoveInTimingWindow(elapsedMs, item.spawn.impactTimeMs)
          ) {
            const pts = calculateSpawnPoints(
              item.spawn.kind,
              isFrenzyActive(state),
            );
            state.coins += 1;
            state.score += pts;
            state.streak += 1;
            game.addScore(pts);
            if (state.streak % RULES.frenzyEveryHits === 0) {
              state.frenzyRemainingMs = RULES.frenzyDurationMs;
            }
            item.mesh.dispose();
            activeEntities.splice(i, 1);
            updateHud('Coin Collected!');
            continue;
          }

          if (elapsedMs > item.spawn.impactTimeMs + RULES.lateWindowMs) {
            if (item.spawn.kind !== 'coin-trail') {
              state.hearts = Math.max(1, state.hearts - 1);
              state.streak = 0;
              updateHud('Bonk! Keep hopping!');
            }
            item.mesh.dispose();
            activeEntities.splice(i, 1);
          }
        }

        world.update(dtMs, isFrenzyActive(state));
      },

      onMove(move) {
        const { action, laneDelta } = mapMove(move);
        if (!action) return;

        if (action === 'dodge' && laneDelta !== 0) {
          const nextLane = Math.max(-1, Math.min(1, playerLane + laneDelta));
          playerLane = nextLane as Lane;
          hero.root.position.x = laneToWorldX(playerLane);
        }

        const hitIndex = activeEntities.findIndex(
          (item) =>
            item.spawn.requiredMove === action &&
            isMoveInTimingWindow(elapsedMs, item.spawn.impactTimeMs),
        );

        if (hitIndex === -1) return;
        const hit = activeEntities[hitIndex];
        if (!hit) return;

        const pts = calculateSpawnPoints(hit.spawn.kind, isFrenzyActive(state));
        state.score += pts;
        state.coins += hit.spawn.kind === 'mystery-cube' ? 3 : 1;
        state.streak += 1;
        game.addScore(pts);

        if (
          hit.spawn.grantsStarBerry ||
          state.streak % RULES.frenzyEveryHits === 0
        ) {
          state.frenzyRemainingMs = RULES.frenzyDurationMs;
        }

        hit.mesh.dispose();
        activeEntities.splice(hitIndex, 1);
        updateHud(
          hit.spawn.kind === 'mystery-cube'
            ? 'MYSTERY CUBE SMASHED!'
            : 'GREAT MOVE!',
        );
      },

      onRoundEnd() {
        clearEntities();
        updateHud('CASTLE BELL RUNG! Quest Complete!');
      },

      dispose() {
        clearEntities();
        world.dispose();
        hero.dispose();
      },
    };
  },
});
```

---

## 5. CC0 Assets & Blender Menu Covers Checklist

1. **CC0 3D Models (`.glb`):**
   * **Platformer Props:** *Platformer Kit* by [Kenney](https://kenney.nl/assets/platformer-kit) (CC0) — gold blocks, coins, pipes, castle bricks, trees.
   * **Enemies:** *Cute Animated Animals / Bugs* by [Quaternius](https://quaternius.com) (CC0) — beetle and owl models.
   * **Player Hero:** Built-in `hero-frog.glb` via `createHero` from `@mp/game-kit`.
2. **CC0 Audio (`.ogg`):**
   * Upbeat chiptune/marimba platformer loop + coin chime, block smash, spring boing, and bell fanfare from [Kenney Audio Packs](https://kenney.nl/assets?q=audio) (CC0).
   * Record all sources in `THIRD_PARTY_NOTICES.md`.
3. **Menu Covers:**
   * Render `cover.webp` (`1920 x 1080`) and `cover-small.webp` (`640 x 360`) in `apps/web/src/games/hop-kingdom/`.

---

## 6. Master Execution Prompt for GPT-6.3 Astra

Open `motionplay-main` in the ChatGPT Desktop App (with **Persistent Mode `∞`** enabled) or Codex CLI and paste this prompt:

> "Read `CLAUDE.md`, `docs/new-game.md`, and `apps/web/src/games/meteor-dodge/` to align with MotionPlay's strict rules and quality gates.
>
> I have created `info.ts`, `rules.ts`, `world.ts`, and `game.ts` in `apps/web/src/games/hop-kingdom/` for **Hop Kingdom: Coin Quest** (an original, brand-free platformer starring MotionPlay's 3D frog hero). Complete and polish the game:
>
> 1. **3D Platformer Visuals & Audio:**
>    * Enhance `world.ts` and `game.ts` with CC0 `.glb` models from Kenney's Platformer Kit (or rich Babylon.js PBR meshes for gold mystery cubes, spinning coins, beetles, owls, and acorn shells), particle coin bursts on cube smashes, and CC0 sound effects via `loadSounds`/`playSound`/`setMusic`.
>    * Ensure large, high-contrast TV prompts readable from 2–3 meters away and keep all glow/pulse effects strictly below `0.25 Hz`.
> 2. **Strict Compliance & Unit Tests:**
>    * Verify zero copyrighted third-party brand names or likenesses appear anywhere in code, titles, or assets.
>    * Import **only** from `@mp/game-kit` and `@babylonjs/core`.
>    * Write comprehensive unit tests for `hop-kingdom/rules.ts` in `tests/unit/hopKingdomRules.test.ts` covering Star-Berry Frenzy activation, scoring multipliers, and timing windows.
>    * Verify full playability with `?source=keyboard` and run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` until all gates pass."

---

## 7. Local Verification Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm start
```
