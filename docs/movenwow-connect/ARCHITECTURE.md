# How it fits together

```
 button, key, remote ─┐
 hand in the air ─────┤
 voice ─ matcher ─────┼─> dispatchCommand ─> page that is open ─> game
 phone ─ matcher ─────┘        │
                               └─ "That ends this round. Shall I?" (only for what was heard)

 game page ─> rounds, visits, uses ─> queue on the device ─> POST /v1/analytics/batch ─> daily sums ─> dashboard
 feedback page, short question ─────> box on the device ───> POST /v1/feedback ────────> inbox of the team
```

| Part | Folder | Knows nothing of |
| --- | --- | --- |
| Commands | `packages/game-kit/src/commands/` | pages, voice, accounts |
| Moti listens | `packages/game-kit/src/assistant/` | games: their names come from `info.ts` |
| Feedback | `packages/game-kit/src/feedback/`, `pages/FeedbackPage.vue` | - |
| Figures | `packages/game-kit/src/account/` (`rounds`, `visits`, `usage`, `queue`) | Babylon |
| Remote switches | `packages/game-kit/src/store/remote.ts` | accounts |
| Server | `website/server/app/V1/Feedback.php`, `V1/Figures.php`, `Desk/Feedback.php` | - |
| What may be sent | `website/contracts/*.json`, read by the app and the server alike | - |

**What loads when.** Whoever never switches voice control on does not load the matcher or its words. Without a server address for accounts, no account, feedback or figures code loads at all (`tests/unit/accountOff.test.ts` holds this). Nothing here runs in the drawing loop of a game.

**Halls and studios.** Commands that lead away, voice and feedback do nothing in exhibition mode and in the studio. The operator's rules come first.
