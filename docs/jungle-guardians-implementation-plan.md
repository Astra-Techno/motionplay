# Jungle Guardians: The Lost Kingdom — Complete Implementation & Improvement Plan

**Target Repository:** `motionplay-main`  
**Game Folder:** `apps/web/src/games/jungle-guardians/`  
**Target AI Coding Agent:** GPT-6.3 Astra / Codex CLI  
**Date:** December 18, 2026  

---

## 1. Executive Summary & Core Vision

**Jungle Guardians: The Lost Kingdom** is a story-driven, non-punitive 3D jungle adventure built on MotionPlay's Babylon.js 9 (`16 x 9` world units) and MediaPipe body-tracking stack. Instead of a stressful runner where mistakes trigger a "Game Over," kids team up with animated 3D animal companions (**Ellie** the elephant and **Momo** the monkey) to wake a sleeping Stone Guardian statue and hatch a collectible Mystery Egg.

### Architectural Alignment with MotionPlay
* **90-Second Prototype First:** Implements a 90-second (`roundSeconds: 90`), 28-prompt prototype matching `defineGame` in `@mp/game-kit` before expanding to multi-chapter adventure modes.
* **Strict Import Boundaries:** Game code inside `apps/web/src/games/jungle-guardians/` imports **only** from `@mp/game-kit` and `@babylonjs/core`.
* **Pure Deterministic Rules:** All game logic, RNG, scoring, branching path state, and adaptive timing live in `rules.ts` with zero 3D dependencies and a frozen `RULES` object.
* **Gesture & Accessibility Compliance:**
  * Never prompts for a raised hand or wave inside the game (reserved by `GameSession` to start/resume rounds).
  * Supports stepping/sidestepping (`dodge`) as an accessible alternative to `jump`.
  * Enforces TV readability (large high-contrast icons/text readable from 2–3 meters) and photosensitivity safety (no strobing or pulsing faster than `0.25 Hz`).
  * Full compatibility with `?source=keyboard`, local webcam, and phone-side tracking.

---

## 2. Replayability & Kid-Engagement Mechanics

To ensure kids aged 4–10 want to replay repeatedly, the design incorporates five layered engagement hooks:

1. **Branching Secret Paths (At ~30s and ~60s):**
   * Twice per 90-second round, players get a 3-second choice to step **Left** or **Right** at a jungle fork:
     * **Left -> Glowing Crystal Cave:** Bi-luminescent crystals, echoing xylophone audio motifs, and `punch`/`kick` gem-clearing cues.
     * **Right -> Splash Lagoon:** Tropical water fountains, hippo splashes, and `jump`/`duck` wave and vine cues.
   * Dynamic path branching ensures two consecutive playthroughs rarely share the exact same sequence of environments and cues.
2. **The Waking Stone Guardian (Visual Progress Meter):**
   * A giant mossy Stone Guardian statue stands beside the background waterfall.
   * Each completed move channels a beam of golden energy into the statue, progressively waking it up (eyes illuminate -> vines fall away -> waterfall turns golden -> full victory celebration at 90s).
3. **Hatchable Mystery Egg (End-of-Round Collectible):**
   * A spotted Mystery Egg rests beside Ellie throughout the round.
   * Successful moves warm and crack the shell; at the 90-second finale, it hatches into one of four random baby companions (**Dino the Hatchling**, **Tara the Tiger Cub**, **Bamboo the Panda**, or **Rio the Parrot**) who joins the background cheer squad.
4. **Cooperative Guardian Combos & Surprise Events:**
   * **5-Streak Team-Up:** Hitting 5 cues in a row triggers a 3-second celebratory spectacle where Ellie boosts Momo onto a giant jungle gong for bonus points.
   * **Golden Fruit Shower:** A seeded 3-cue bonus streak during each round rains golden mangoes worth `2x` points.
   * **Adaptive Kid-Assist Timing:** If a player misses two consecutive cues, `rules.ts` automatically widens the timing window (`earlyWindowMs` / `lateWindowMs`) so younger kids stay in the flow without frustration.
5. **Color-Coded TV Telegraphing (No Reading Required):**
   * **Yellow Ground Ring / Glow:** Footwork (`dodge` or `jump`).
   * **Blue Overhead Vine Arch:** Go low (`duck`).
   * **Orange/Red Target Gem:** Strike (`punch` or `kick`).

---

## 3. Step-by-Step Terminal Setup & Scaffold

Run these commands from the root of `motionplay-main`:

```bash
# 1. Verify Node 22 and install dependencies + MediaPipe tracking assets
node -v
npm ci
npm run setup:assets

# 2. Scaffold the new game folder from star-catcher
cp -r apps/web/src/games/star-catcher apps/web/src/games/jungle-guardians
mkdir -p apps/web/src/games/jungle-guardians/assets
```

---

## 4. Starter Source Code (`info.ts` & Upgraded `rules.ts`)

### `apps/web/src/games/jungle-guardians/info.ts`

```typescript
export const gameInfo = {
  id: 'jungle-guardians',
  title: 'Jungle Guardians: The Lost Kingdom',
  description:
    'Help Ellie and Momo wake the sleeping guardian! Choose secret paths, duck under vines, and hatch a mystery jungle friend.',
  order: 2,
  featured: true,
} as const;

export default gameInfo;
```

### `apps/web/src/games/jungle-guardians/rules.ts`

```typescript
export type JungleBranch = 'canopy-trail' | 'crystal-cave' | 'splash-lagoon';

export type GuardianAction = 'dodge' | 'jump' | 'duck' | 'punch' | 'kick';

export type CompanionId = 'momo' | 'ellie';

export type HatchlingId = 'dino' | 'tara' | 'bamboo' | 'rio';

export interface GuardianCue {
  readonly index: number; // 0 to 27 (28 prompts total)
  readonly branch: JungleBranch;
  readonly companion: CompanionId;
  readonly primaryMove: GuardianAction;
  readonly allowStepAlternative: boolean;
  readonly demoStartMs: number;
  readonly promptTimeMs: number;
  readonly isGoldenShower: boolean;
  readonly isForkChoice: boolean; // True at cues 9 (~31s) and 19 (~61s)
}

export interface RoundProgressState {
  score: number;
  streak: number;
  consecutiveMisses: number;
  completedCues: number;
  activeBranch: JungleBranch;
  guardianAwakeRatio: number; // 0.0 to 1.0
  eggWarmthRatio: number;     // 0.0 to 1.0
  hatchedCompanion: HatchlingId | null;
}

export const RULES = Object.freeze({
  roundSeconds: 90,
  totalPrompts: 28,
  demoLeadTimeMs: 1100,
  baseEarlyWindowMs: 650,
  baseLateWindowMs: 250,
  kidAssistExtraMs: 200, // Added when consecutiveMisses >= 2
  pointsStandard: 15,
  pointsStrike: 25,
  comboBonusStreak: 5,
  comboBonusPoints: 30,
  goldenShowerMultiplier: 2,
  firstPromptMs: 4000,
  promptSpacingMs: 3000,
  forkPromptIndices: Object.freeze([9, 19]),
} as const);

export function createInitialState(): RoundProgressState {
  return {
    score: 0,
    streak: 0,
    consecutiveMisses: 0,
    completedCues: 0,
    activeBranch: 'canopy-trail',
    guardianAwakeRatio: 0,
    eggWarmthRatio: 0,
    hatchedCompanion: null,
  };
}

export function getTimingWindowMs(consecutiveMisses: number): {
  earlyMs: number;
  lateMs: number;
} {
  const assist = consecutiveMisses >= 2 ? RULES.kidAssistExtraMs : 0;
  return {
    earlyMs: RULES.baseEarlyWindowMs + assist,
    lateMs: RULES.baseLateWindowMs + assist,
  };
}

export function isCueInTimingWindow(
  moveTimeMs: number,
  promptTimeMs: number,
  consecutiveMisses: number,
): boolean {
  const { earlyMs, lateMs } = getTimingWindowMs(consecutiveMisses);
  const delta = moveTimeMs - promptTimeMs;
  return delta >= -earlyMs && delta <= lateMs;
}

export function isMoveAccepted(
  inputMove: GuardianAction,
  cue: GuardianCue,
): boolean {
  if (cue.isForkChoice) {
    // Any directional dodge or strike chooses a path at a fork
    return inputMove === 'dodge' || inputMove === 'punch' || inputMove === 'kick';
  }
  if (inputMove === cue.primaryMove) return true;
  if (cue.allowStepAlternative && inputMove === 'dodge') return true;
  return false;
}

export function calculateCuePoints(cue: GuardianCue, newStreak: number): number {
  const base =
    cue.primaryMove === 'punch' || cue.primaryMove === 'kick'
      ? RULES.pointsStrike
      : RULES.pointsStandard;
  const mult = cue.isGoldenShower ? RULES.goldenShowerMultiplier : 1;
  const streakBonus =
    newStreak > 0 && newStreak % RULES.comboBonusStreak === 0
      ? RULES.comboBonusPoints
      : 0;
  return base * mult + streakBonus;
}

export function pickBranchFromChoice(side: 'left' | 'right'): JungleBranch {
  return side === 'left' ? 'crystal-cave' : 'splash-lagoon';
}

export function selectHatchling(
  eggWarmthRatio: number,
  rng: () => number,
): HatchlingId {
  const pool: readonly HatchlingId[] = ['dino', 'tara', 'bamboo', 'rio'];
  if (eggWarmthRatio >= 0.85) {
    // High completion biases toward rare Dino hatchling
    return rng() < 0.5 ? 'dino' : (pool[Math.floor(rng() * pool.length)] ?? 'tara');
  }
  return pool[Math.floor(rng() * pool.length)] ?? 'rio';
}

export function buildRoundTimeline(rng: () => number): readonly GuardianCue[] {
  const cues: GuardianCue[] = [];
  const defaultMoves: readonly GuardianAction[] = [
    'dodge',
    'punch',
    'kick',
    'jump',
    'duck',
  ];

  // Seed one 3-cue Golden Fruit Shower streak
  const goldenStartIndex = 5 + Math.floor(rng() * 17);

  for (let i = 0; i < RULES.totalPrompts; i++) {
    const isForkChoice = (RULES.forkPromptIndices as readonly number[]).includes(i);
    const primaryMove: GuardianAction = isForkChoice
      ? 'dodge'
      : (defaultMoves[(i + Math.floor(rng() * 2)) % defaultMoves.length] ?? 'dodge');
    const companion: CompanionId = i % 2 === 0 ? 'momo' : 'ellie';
    const promptTimeMs = RULES.firstPromptMs + i * RULES.promptSpacingMs;
    const isGoldenShower =
      !isForkChoice && i >= goldenStartIndex && i < goldenStartIndex + 3;

    cues.push({
      index: i,
      branch: 'canopy-trail',
      companion,
      primaryMove,
      allowStepAlternative: primaryMove === 'jump',
      demoStartMs: Math.max(0, promptTimeMs - RULES.demoLeadTimeMs),
      promptTimeMs,
      isGoldenShower,
      isForkChoice,
    });
  }

  return Object.freeze(cues);
}
```

---

## 5. CC0 Assets & Blender Menu Cover Checklist

All third-party assets must be public domain (**CC0**) and documented in `THIRD_PARTY_NOTICES.md`.

1. **3D Models (`.glb`):**
   * **Companions & Hatchlings:** *Cute Animated Animals Pack* by Quaternius (CC0) — elephant (Ellie), monkey (Momo), dinosaur (Dino), tiger (Tara), panda (Bamboo), parrot (Rio).
   * **Jungle & Ruins:** *Ultimate Stylized Nature Pack* by Quaternius (CC0) — waterfalls, trees, vines, rocks, glowing crystals.
   * **Fruits:** *Food Kit* by Kenney (CC0) — mangoes, pineapples, bananas.
   * **Player Avatar:** Reuse MotionPlay's built-in `hero-frog.glb` via `createHero` from `@mp/game-kit`.
2. **Audio (`.ogg`):**
   * `music.ogg`: Cheerful jungle marimba/percussion loop (CC0 from OpenGameArt, leveled around `-4 dB`).
   * `effects`: `fountain.ogg`, `chime.ogg`, `crystal.ogg`, `egg-hatch.ogg`, `cheer.ogg` (CC0 from Kenney Audio Packs).
3. **Menu Covers (Rendered in Blender):**
   * `apps/web/src/games/jungle-guardians/cover.webp` (**1920 x 1080**)
   * `apps/web/src/games/jungle-guardians/cover-small.webp` (**640 x 360**)

---

## 6. Master Execution Prompt for GPT-6.3 Astra

Open `motionplay-main` in the ChatGPT Desktop App (with **Persistent Mode `∞`** enabled) or Codex CLI and paste this prompt:

> "Read `CLAUDE.md`, `docs/new-game.md`, and `apps/web/src/games/meteor-dodge/` to follow MotionPlay's exact architecture, import restrictions, and quality gates.
>
> I have created `apps/web/src/games/jungle-guardians/info.ts` and `rules.ts` for **Jungle Guardians: The Lost Kingdom**. Build the complete 3D game and tests:
>
> 1. **3D World & Visual Progression (`world.ts`, `guardianView.ts`, `game.ts`):**
>    * Use `defineGame` from `@mp/game-kit` on a `16 x 9` Babylon.js 9 stage featuring a lush waterfall clearing, swaying foliage, a giant background **Stone Guardian statue** that progressively lights up as `guardianAwakeRatio` increases, and a **Mystery Egg** beside Ellie that cracks open at the 90s finale to reveal `hatchedCompanion`.
>    * Create stylized 3D companions **Ellie** (elephant) and **Momo** (monkey) using CC0 `.glb` models or procedural Babylon.js meshes. Animate them demonstrating each cue at `demoStartMs` and performing celebratory animations (Ellie water fountain, Momo backflip, 5-streak team-up) on hits.
>    * Support **Branching Secret Paths** at fork cues (`isForkChoice`), smoothly transitioning stage lighting and props between `canopy-trail`, `crystal-cave`, and `splash-lagoon`.
>    * Use color-coded visual cues (Yellow = step/jump, Blue = duck, Orange = punch/kick) readable from 2–3 meters away on a TV.
> 2. **Optional `@mp/motion-core` Expansion (Full 7-Stop Prep):**
>    * Add pure, unit-tested detectors in `packages/motion-core/src/body/bodyMotion.ts` for **arm-flapping/gliding** (`arms` landmarks) and **running-in-place** (`legs` cadence) while keeping existing `BodyFrame` fields backwards-compatible.
> 3. **Strict Repo Rules & Quality Gates:**
>    * Inside `apps/web/src/games/jungle-guardians/`, import **only** from `@mp/game-kit` and `@babylonjs/core`.
>    * Never prompt for a raised hand or wave during gameplay, and keep all glow/pulse effects strictly below `0.25 Hz`.
>    * Ensure full playability with `?source=keyboard`.
>    * Write unit tests in `tests/unit/jungleGuardiansRules.test.ts` covering branching paths, adaptive kid-assist timing, streak bonuses, and Mystery Egg hatching.
>    * Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` and fix any errors until every gate passes."

---

## 7. Playtesting & Verification Commands

```bash
# Run all automated quality gates
npm run lint
npm run typecheck
npm run test
npm run build

# Start local server for keyboard (?source=keyboard) or webcam testing
npm start
# Open http://localhost:9443

# Start with motion diagnostics logging enabled to tune real-camera latency
DIAG_LOG=logs/diag.jsonl npm start
```
