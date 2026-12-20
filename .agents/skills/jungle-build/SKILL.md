---
name: jungle-build
description: Implement one playable Jungle Guardians feature in MotionPlay.
---

Read applicable AGENTS.md, CLAUDE.md, package scripts and current git status. Preserve user changes. Follow repository dependency and commit rules.

Inspect apps/web/src/games/jungle-guardians and docs/new-game.md. Trace info.ts through loading, setup, round start and replay. Reproduce current behaviour before edits.
Choose one observable outcome. For the first encounter, Momo looks toward the mango, the child steps to catch it, Ellie celebrates and a missed cue gets a forgiving retry. Keep surprise events seeded and avoid repeating the same cue too often.
Keep rules in a pure module with injected time and randomness. Import only public @mp/game-kit and Babylon APIs in game code. Use logical 1280x720 coordinates or kit world units. Support keyboard, camera and a low-impact alternative. Reserve raised hands for start and resume. Avoid strobing.
Test duplicate actions, pause, miss, scoring and restart. Show a real playing frame and explain how to reproduce it.

Report changed paths, evidence, limitations and next test.
