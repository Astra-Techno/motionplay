# Without the internet

| | Figures | Messages to us |
| --- | --- | --- |
| Kept at most | 400, oldest go first | 20 |
| Kept for | 14 days | 30 days |
| Sent in | batches of 50, 24,000 bytes | one by one |
| The same twice | kept once by its `id` | kept once by its `id` |
| Said no meanwhile | deleted | still sent: writing it was the yes |
| Signed in as somebody else meanwhile | goes under the code of then | goes without an account, so nobody reads a stranger's message |

Waiting between tries grows and has chance in it. Nothing is sent while a round runs. Times are the device's; the server writes its own beside them. The brief names batches of 100; 50 is what the server takes, and a round makes about four events.

What waits is in the browser's storage: no tokens, no address. Tokens of the Android app are in its own safe store.

Tests: `tests/unit/connectFeedback.test.ts`, `tests/unit/account.test.ts`, server parts 8-3 and 8-4-z.
