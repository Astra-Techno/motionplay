# Where each requirement stands

"Verified" means by automated tests or pictures on a computer with pretended microphones, cameras and servers. **No real device, voice or hosting was used**, so everything that touches them says "physical testing pending".

Tests: **U** `tests/unit/connectVoice`, `connectFeedback`, `accountRounds`, `transport-session`; **I** `tests/integration/signaling`; **B** `tests/e2e/connect`, `pairing`, `hands`; **S** server parts 8-4 and 8-4-z; **P** pictures looked at.

| ID | Requirement | Status | Where | Evidence | What is left |
| --- | --- | --- | --- | --- | --- |
| 1.1 | Start from the integrated version, keep everything | implemented and verified | [BASELINE_AUDIT](BASELINE_AUDIT.md) | all suites | the Commercial Edition has to be joined with `main` |
| 2.1 | Random installation number, no fingerprint | implemented and verified | there before | U, S | - |
| 2.2 | Register every installation, guests too | partial | [INSTALLATION_TRACKING](INSTALLATION_TRACKING.md) | - | **owner decides**: it contradicts "nothing without a yes" |
| 2.3 | Technical facts of a device | partial | kind, name, system, version, last use | S | maker, model, processor, memory class as fields |
| 2.4 | Active and not active for 30 and 90 days | partial | Figures: active in 1, 7, 30 days | S | inactive ones; own limits |
| 2.5 | My devices, take off, sign out all | implemented and verified | there before | B, S | - |
| 2.6 | Guest's progress into an account | implemented and verified | there before | B, S | - |
| 3.1 | One way to send events, never in the way | implemented and verified | `account/queue.ts`, `store/uses.ts` | U | - |
| 3.2 | Events of the brief | partial | [ANALYTICS_EVENT_TAXONOMY](ANALYTICS_EVENT_TAXONOMY.md) | U, S | calibration, crash at the next start |
| 3.3 | Visits without idle time or invented ends | implemented and verified | `account/visits.ts` | U | - |
| 4.1 | Rounds: length, pauses, reason, replay, level | implemented and verified | `account/rounds.ts` | U, S | - |
| 4.2 | Mode, number of players | not implemented | - | - | games do not say them to the kit |
| 4.3 | Usual length, completion, replays, reasons, levels | implemented and verified | `V1/Figures.php` | S, P | - |
| 4.4 | Back after 1, 7, 30 days | implemented and verified | there before | S | - |
| 4.5 | Return by week, version, device, campaign | not implemented | - | - | see [RETENTION_ANALYTICS](RETENTION_ANALYTICS.md) |
| 4.6 | Where installations come from | not implemented | - | - | a word in the download link, Play's referrer |
| 4.7 | Smoothness, tracking, camera, errors | partial | there before | S | heat, low percentile, whole delay |
| 5.1 | "Did you have a WOW moment?" | implemented and verified | `feedback/WowCard.vue`, `prompt.ts` | U, B, P | - |
| 5.2 | Feedback page, categories, facts only after a yes | implemented and verified | `pages/FeedbackPage.vue` | U, B, P | - |
| 5.3 | Inbox: states, person, notes, answers, search, export | implemented and verified | `Desk/Feedback.php` | S, P | - |
| 5.4 | Own messages, replies, close | implemented and verified | `V1/Feedback.php` | S, B, P | - |
| 5.5 | Mail when there is an answer | production configuration pending | `Letters::feedback` | S | a real mailbox |
| 5.6 | What comes up often, without a language model | implemented and verified | `Feedback::sums` | S | - |
| 6.1 | Dashboard extended, comparison with the time before | partial | [ADMIN_DASHBOARD](ADMIN_DASHBOARD.md) | S, P | list of installations, acquisition, by model |
| 6.2 | Voice figures without words | implemented and verified | Figures | S, P | time of the recogniser itself |
| 7.1 | One list of commands for every way of asking | implemented and verified | `commands/` | U, B | keys and buttons of the game page call the same functions directly |
| 7.2 | Ask before a round is lost; no buying or deleting | implemented and verified | `commands/engine.ts` | U, B | - |
| 8.1 | Voice, off until switched on, visible, stops in the background | physical testing pending | `assistant/` | U, B, P | real microphones |
| 8.2 | English phrases | physical testing pending | [ENGLISH_VOICE_COMMANDS](ENGLISH_VOICE_COMMANDS.md) | U, as text | real voices |
| 8.3 | Tamil and mixed phrases | physical testing pending | [TAMIL_VOICE_COMMANDS](TAMIL_VOICE_COMMANDS.md) | U, as text | a native reader, real voices |
| 8.4 | Wake word "Hey Moti" | not implemented | [VOICE_ENGINE_EVALUATION](VOICE_ENGINE_EVALUATION.md) | - | a recogniser on the device |
| 8.5 | Offline recogniser of our own | not implemented | the same | compared from documents | try the 28 MB model on a TV |
| 9.1 | The phone as microphone, browser | physical testing pending | [CAMERA_COMPANION_VOICE](CAMERA_COMPANION_VOICE.md) | U, I, B | real phone; heat and battery |
| 9.2 | The phone as microphone, Android app | not implemented | - | - | a message in the Java protocol |
| 9.3 | Which microphone, level | not implemented | [MICROPHONE_SETUP](MICROPHONE_SETUP.md) | - | the systems do not tell |
| 10.1 | Cursor, holding, second hold, pause by hand | physical testing pending | there before | B | real players |
| 10.2 | The menu of a round has everything | implemented and verified | `GamePage.vue` | B, P | - |
| 10.3 | Speed, holding time, choice of hand, sitting | not implemented | - | - | - |
| 11.1 | Queue: limits, waiting, once only, accounts apart | implemented and verified | [OFFLINE_SYNCHRONIZATION](OFFLINE_SYNCHRONIZATION.md) | U, S | - |
| 11.2 | Tables with a way back | implemented and verified | `008_feedback.sql` | S | - |
| 12.1 | Consent, children, deletion, own copy | implemented and verified | [PRIVACY_AND_CONSENT](PRIVACY_AND_CONSENT.md) | U, S | a lawyer |
| 12.2 | Remote settings | partial | five new ones | U, S | see [KNOWN_LIMITATIONS](KNOWN_LIMITATIONS.md) |
| 12.3 | Guardian's controls for feedback | partial | a child's player can send only stars | U, S | a lock for the page |
| 13.1 | Free, no device limit, no checkout | implemented and verified | there before | S | - |
| 13.2 | Halls: operator first, no accounts | implemented and verified | `commands/everywhere.ts` | B | - |
| 13.3 | Voice for each station, sums of venues here | not implemented | [COMMERCIAL_INTEGRATION](COMMERCIAL_INTEGRATION.md) | - | owner's decision |
| 14.1 | No loss of speed | partial | [PERFORMANCE_REPORT](PERFORMANCE_REPORT.md) | sizes | frames, heat, battery on devices |
| 14.2 | 90% of English phrases understood | physical testing pending | - | - | real voices |
| 15.1 | Automated tests | implemented and verified | [AUTOMATED_TEST_REPORT](AUTOMATED_TEST_REPORT.md) | - | - |
| 15.2 | Physical tests | blocked | [PHYSICAL_DEVICE_TEST_REPORT](PHYSICAL_DEVICE_TEST_REPORT.md) | - | devices and people |
| 17.1 | Documents, pictures, pull request | implemented and verified | this folder | - | - |
