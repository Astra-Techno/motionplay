# Hop Kingdom: Coin Quest — Rich UI & 3D Game Asset Plan

**Target Repository:** `motionplay-main`  
**Game Folder:** `apps/web/src/games/hop-kingdom/`  
**Target AI Coding Agent:** GPT-6.3 Astra / Codex CLI  
**Date:** December 18, 2026  

---

## 1. Design Philosophy: Living-Room TV UI & Joyful 3D World

**Hop Kingdom: Coin Quest** is played standing 2–3 meters away from a TV or computer monitor. Because kids are moving continuously, both the **UI/HUD** and the **3D environment** must communicate everything through bold silhouettes, spatial 3D signifiers, and high-contrast color coding—with zero third-party copyrighted characters or brands.

### Core Visual Pillars
1. **Diegetic 3D World Feedback (Show, Don't Just Tell):**
   * Instead of tiny text popups, the 3D world reacts physically: gold mystery cubes shatter into spinning 3D coin fountains, stomped beetles launch like bouncy rubber balls, and **Star-Berry Frenzy** turns the stone bridge tiles into a shimmering golden rainbow path.
2. **TV-Distance HUD Readability (2–3 Meter Rule):**
   * Every UI element uses oversized rounded typography, dark translucent pill backdrops (`rgba(15, 23, 42, 0.78)`), and vibrant icon badges so kids ages 4–10 can read their coin count, hearts, and streak at a glance.
3. **MotionPlay Safety & Brand Compliance:**
   * All animations, shaders, and UI glows stay strictly below `0.25 Hz` (no rapid strobing).
   * Never prompt for a raised hand inside the game (reserved for `GameSession` round start/resume).
   * 100% original/CC0 assets documented in `THIRD_PARTY_NOTICES.md`.

---

## 2. Rich UI & Diegetic HUD Architecture

Because MotionPlay games use `game.setPanel(...)` and Babylon.js 9 (`@babylonjs/core` + `@mp/game-kit`), build a **two-layer UI system**: a clean top HUD bar paired with **3D world-space diegetic indicators**.

### A. Top TV HUD Layout (High-Contrast Badges)

| HUD Zone | Visual Design | Dynamic Behavior |
| :--- | :--- | :--- |
| **Top-Left: Heart Berries** | 5 large ruby-red Heart Berry icons (`48px` scale) inside a frosted pill container. | Gentle bounce animation when full; if a hazard bonks the frog, one heart dims softly without harsh flashing. |
| **Top-Center: Action Banner & Frenzy Meter** | Oversized action callout (`PUNCH GOLD CUBE!`, `STOMP BEETLE!`, `DUCK OWL!`) + a glowing **10-Segment Star-Berry Progress Bar**. | Progress bar fills with every coin/hit; at 10/10, transforms into a golden **`★ STAR FRENZY 2X ★`** banner with an 8-second countdown drain. |
| **Top-Right: Coin Counter & Streak** | Spinning gold coin icon + oversized numeric counter (`Coins: 042`) + `x5 STREAK` badge. | Numbers punch-scale (`1.0 -> 1.3 -> 1.0`) whenever coins are collected. |

### B. 3D World-Space Diegetic Cues (In-Scene Readability)
To help young kids react without reading text, give every lane and incoming object a clear **3D spatial telegraph**:

*   **3-Lane Ground Guide Strips:** Subtle inlaid gold/stone lane borders on the castle bridge that illuminate when the player steps left, center, or right.
*   **Color-Coded Target Halos (Around Incoming Objects):**
    *   **Gold / Amber Halo:** `punch` (Floating Mystery Cube) or `dodge` (Coin Trail).
    *   **Crimson / Yellow Bounce Ring:** `jump` (Waddling Armored Beetle — bounce ring appears under the beetle).
    *   **Sky-Blue Overhead Arch:** `duck` (Swooping Castle Owl — blue wind-streamers show safe ducking height).
    *   **Emerald Floor Arrow:** `kick` (Curled Acorn Shell — glowing floor arrow points forward toward bonus target pins).
*   **3D Floating Score Popups (`+25!`, `2X!`):** World-space 3D billboards that drift upward and fade out smoothly over `700 ms` right where a cube was smashed or a beetle was stomped.
*   **90-Second Castle Bell Finale Overlay:** At 90 seconds, the frog hero leaps to ring the giant golden **Castle Bell**, triggering a full-screen celebration banner displaying **Total Coins**, **Longest Streak**, and a **Rank Title** (*Meadow Hopper*, *Bridge Explorer*, or *Kingdom Champion*).

---

## 3. Complete 3D Game Asset Plan (CC0 & Procedural PBR)

Organize all assets cleanly inside `apps/web/src/games/hop-kingdom/assets/` and keep total folder size lightweight (`< 12 MB`) for fast browser loading.

### A. Environment & Architecture (`world.ts`)

| Asset File | Source (CC0) | 3D Role & Visual Styling | Optimization & PBR Setup |
| :--- | :--- | :--- | :--- |
| `bridge_tile.glb` | [Kenney Platformer Kit](https://kenney.nl/assets/platformer-kit) (CC0) | Modular 3-lane stone castle bridge with mossy brick edges. | Tile via Babylon **Thin Instances**; warm stone `PBRMaterial` (`roughness: 0.82`). |
| `warp_pipe.glb` | [Kenney Platformer Kit](https://kenney.nl/assets/platformer-kit) (CC0) | Glossy emerald-green stone pipes lining both sides of the bridge, emitting gentle white steam puffs. | Clearcoat-like `PBRMaterial` (`albedo: #18A838`, `roughness: 0.28`, `metallic: 0.1`). |
| `castle_gate.glb` | [Kenney Castle Kit](https://kenney.nl/assets/castle-kit) (CC0) | Grand stone castle archway at the far end of the bridge (`z = 19.5`) holding the **Golden Victory Bell**. | Soft directional sunlight shadows (`ShadowGenerator`). |
| `meadow_hills.glb` & `clouds.glb` | [Quaternius Ultimate Stylized Nature](https://quaternius.com) (CC0) | Rolling green hills, stylized pine/oak trees, and puffy white clouds floating in a bright azure sky (`#5BB8FA`). | Distant parallax clouds drift slowly (`< 0.1 Hz`) across the horizon. |

### B. Interactive Gameplay Props & Critters (`hopView.ts`)

| Asset File | Source (CC0) | 3D Role & Animation | Audio Pairing (CC0) |
| :--- | :--- | :--- | :--- |
| `hero-frog.glb` | Built-in `@mp/game-kit` (`createHero`) | Player avatar running along the 3-lane castle bridge; mirrors player jumps, ducks, punches, and kicks. | `hop.ogg` (springy jump sound) |
| `mystery_cube.glb` | Custom / [Kenney Platformer Kit](https://kenney.nl/assets/platformer-kit) (CC0) | Floating golden cube with embossed star emblem; rotates gently and bobs in place. Shatters into 8 spinning mini-cubes on `punch`. | `cube_smash.ogg` (bright chime + block break) |
| `gold_coin.glb` | [Kenney Platformer Kit](https://kenney.nl/assets/platformer-kit) (CC0) | Spinning faceted gold coins arranged in 3-coin trails across lanes; triggers sparkle burst on pickup. | `coin.ogg` (classic two-tone arpeggio chime) |
| `star_berry.glb` | [Kenney Food Kit](https://kenney.nl/assets/food-kit) (CC0) | Iridescent rainbow-gold fruit that pops out of special Mystery Cubes to trigger **Star-Berry Frenzy (2x)**. | `frenzy_fanfare.ogg` (upbeat 3-second melody) |
| `armored_beetle.glb` | [Quaternius Cute Animated Bugs](https://quaternius.com) (CC0) | Plump red-shelled beetle waddling down a lane; squashes flat then launches skyward when stomped (`jump`). | `stomp_boing.ogg` (cartoon rubber boing) |
| `castle_owl.glb` | [Quaternius Cute Animated Animals](https://quaternius.com) (CC0) | Plump blue feathered owl gliding at head height (`y = 2.0`); flaps wings rhythmically so kids duck underneath. | `swoosh.ogg` (soft wind whoosh) |
| `acorn_shell.glb` | [Quaternius Nature Pack](https://quaternius.com) (CC0) | Glossy green-and-brown curled shell sliding along the floor; rockets forward into distant **Bonus Bowling Pins** when kicked (`kick`). | `shell_kick.ogg` (woody thwack + pin scatter) |
| `victory_bell.glb` | [Kenney Holiday / Castle Kit](https://kenney.nl/assets/castle-kit) (CC0) | Giant swinging golden bell suspended in the Castle Arch; rings with a golden shockwave at 90s. | `castle_bell.ogg` (triumphant bell toll) |

### C. Menu Covers (Blender Render Specs)
Render two high-resolution promotional covers in Blender using the Frog Hero, a glowing Gold Mystery Cube, spinning coins, and the Castle Arch:
*   `apps/web/src/games/hop-kingdom/cover.webp` — **1920 × 1080** (Full-screen menu hero backdrop)
*   `apps/web/src/games/hop-kingdom/cover-small.webp` — **640 × 360** (Carousel card thumbnail)

---

## 4. Particle Effects & Shader "Juice" (Babylon.js 9)

To make every body move feel tactile and rewarding at 60 FPS:

1.  **Mystery Cube Coin Fountain (`ParticleSystem`):** When punched, burst 24 gold sparkle particles upward in a fountain arc (`gravity = -9.8`) that bounce once off the stone bridge.
2.  **Star-Berry Frenzy Trail:** While `frenzyRemainingMs > 0`, emit a trailing ribbon of pastel stars behind the frog hero and shift the bridge tile emissive tint gently (strictly `< 0.25 Hz`).
3.  **Acorn Shell Strike Bowling:** Place 3 decorative golden target pins near the castle gate; kicking an acorn shell sends a projectile straight into the pins, scattering them with confetti particles for `+25` bonus points.

---

## 5. Master Execution Prompt for GPT-6.3 Astra

Open `motionplay-main` in the ChatGPT Desktop App (with **Persistent Mode `∞`** enabled) or Codex CLI and paste this prompt:

> "Read `CLAUDE.md`, `docs/new-game.md`, `THIRD_PARTY_NOTICES.md`, and inspect `apps/web/src/games/hop-kingdom/`.
>
> Upgrade **Hop Kingdom: Coin Quest** with a rich living-room TV UI and full 3D PBR platformer assets in Babylon.js 9:
>
> 1. **Rich 3D Environment & Props (`world.ts`, `hopView.ts`):**
>    * Load any CC0 `.glb` models present in `apps/web/src/games/hop-kingdom/assets/` (with stylized Babylon.js PBR fallbacks if any file is absent) for gold mystery cubes, spinning gold coins, green warp pipes, armored beetles, swooping owls, curled acorn shells, and the Castle Goal Arch with a swinging Golden Victory Bell.
>    * Add 3-lane inlaid ground guide strips, color-coded 3D target halos around incoming objects (Gold = punch/coin, Crimson = jump stomp, Blue = duck, Emerald = kick shell), and Babylon.js particle bursts (coin fountains, star-berry frenzy trails, and castle bell fireworks).
>    * When an acorn shell is kicked, animate it rocketing down the lane into bonus target pins near the castle gate.
> 2. **TV-Readable HUD & Diegetic Feedback (`game.ts`):**
>    * Format `game.setPanel(...)` and world-space 3D floating score popups (`+10`, `+15`, `+25`, `2X!`) so coin counts, 5 Heart Berries, streak counters, and the 10-hit **Star-Berry Frenzy** meter are effortlessly readable from 2–3 meters away on a TV.
>    * Integrate CC0 audio cues (`loadSounds`, `playSound`, `setMusic`) for coin chimes, cube smashes, beetle stomps, shell kicks, frenzy fanfare, and the 90-second Castle Bell finale.
> 3. **Strict Repo Rules & Verification:**
>    * Import **only** from `@mp/game-kit` and `@babylonjs/core`.
>    * Zero copyrighted brand names or likenesses, no raised-hand prompts in-game, and keep all glow/pulse animations strictly below `0.25 Hz`.
>    * Update `THIRD_PARTY_NOTICES.md` with all CC0 asset attributions, verify `?source=keyboard` compatibility, and run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` until every gate passes."
