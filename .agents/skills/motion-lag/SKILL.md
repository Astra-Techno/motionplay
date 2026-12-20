---
name: motion-lag
description: Diagnose camera, input and rendering latency in MotionPlay.
---

Read applicable AGENTS.md, CLAUDE.md, package scripts and current git status. Preserve user changes. Follow repository dependency and commit rules.

Compare identical seeded rounds using keyboard, webcam and phone where available at the same resolution. Record device, browser, renderer, warm-up and sample count. Measure frame intervals, tracking cadence, capture age, detection-to-action and action-to-render separately using aligned clocks. Report median and p95. Do not equate FPS or JS timings with physical motion-to-display delay.
Inspect worker backlog, stale frames, RemoteClock, smoothing, event thresholds and GPU contention. Keep only aggregate timings locally. Never upload video. Reproduce with synthetic body traces and check false positives, short punches and dropped frames. Change one measured bottleneck, repeat the baseline and revert regressions. Label unavailable hardware tests explicitly.

Report changed paths, evidence, limitations and next test.
