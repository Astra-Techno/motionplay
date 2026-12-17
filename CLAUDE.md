# CLAUDE.md

Guidance for Claude Code agents working in this repository (MotionPlay platform).

- Always prefix node/npm/npx commands with `source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && ` (system Node is 18).
- Never git commit. Work one task at a time. Progress is in `PROGRESS.md`; architecture in `docs/architecture.md`.
- Vision: cloud-delivered, rich (WebGPU) motion-gesture games. Camera video and hand tracking stay on the player's device; never upload video.
- Stack: TypeScript, Vue 3 (screens), Babylon.js 9 (3D, WebGPU with WebGL2 fallback), Havok physics, MediaPipe Tasks (hand tracking in a Web Worker).
- Layout: `packages/motion-core` (tracking, body moves, rounds; no Vue/Babylon), `packages/game-kit` (everything around a game: menu, camera and phone, stage, round screens, score, logging), `apps/web/src/games/<id>/` (one folder per game, found automatically).
- A new game is a new folder only: follow `docs/new-game.md`. Games import `@mp/game-kit` and Babylon.js, never kit internals (lint enforces this). Something several games need goes into the kit.
- Pure modules (filters, gestures, calibration math, game rules) have no DOM, Vue, Babylon or WebRTC dependencies and use injected monotonic time and seeded RNG.
- Logical game space is 1280x720. Never use CSS pixels for gameplay. Mirroring is applied once, in calibration.
- Reference implementation: `../ironman` (read-only; do not edit it).
- Gate commands: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`. All must pass before a task is done.
- Never claim hardware tests passed without owner confirmation.
- Do not add dependencies without approval. Pin exact versions (`.npmrc` has `save-exact=true`).
- Assets: our own, or CC0 files listed in `THIRD_PARTY_NOTICES.md` (owner OK 2026-12-17). No third-party branding or likenesses. No strobing.
- Ask before installing system software, tunnels, firewall changes, cloud services or spending money.
