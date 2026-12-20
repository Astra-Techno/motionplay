---
name: tv-performance
description: Profile MotionPlay on low power devices and improve TV playability.
---

Read applicable AGENTS.md, CLAUDE.md, package scripts and current git status. Preserve user changes. Follow repository dependency and commit rules.

Review stage quality tiers and WebGL2 fallback. Benchmark a fixed scene with the same seed before and after changes. Measure p95 frame time, long frames, draw calls and memory growth across replays. Use 33.3 ms per frame as a provisional 30 FPS target.
Try reduced internal resolution, baked lighting, instancing and fewer particles one change at a time. Preserve readable cues, hit windows and input sampling. Verify remote focus, directional navigation, select, back and reconnect paths where available. Record actual TV model and camera support only after hardware tests. Treat desktop emulation as a proxy.

Report changed paths, evidence, limitations and next test.
