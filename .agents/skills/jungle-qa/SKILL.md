---
name: jungle-qa
description: Verify Jungle Guardians with Vitest and Playwright and inspect gameplay screenshots.
---

Read applicable AGENTS.md, CLAUDE.md, package scripts and current git status. Preserve user changes. Follow repository dependency and commit rules.

Read existing tests and Playwright configuration. Use existing fixtures and keyboard mappings. Navigate to /play/jungle-guardians?source=keyboard. Wait for game readiness, press Enter, wait for an actual playing prompt, send the matching key and assert the score changes once. Check miss, pause, resume, finish and replay. Verify canvas is not blank, all textures load and controls fit at 1280x720 and 640x360. Save screenshots before input and during celebration.
Collect console errors, request failures and renderer details. Never accept a title card as gameplay evidence. Run focused tests then repo gates. Separate timeouts and environment failures from assertion failures. Never treat fake camera tests as real tracking validation.

Report changed paths, evidence, limitations and next test.
