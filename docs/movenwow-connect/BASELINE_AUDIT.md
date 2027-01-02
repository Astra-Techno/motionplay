# What was there before

The work starts at `9affc68`, the head of `feature/commercial-edition-v1-fp7utw`. That branch already holds the games, the accounts and the Commercial Edition together, so it is the integrated baseline. Joining `main` into it at the start gave conflicts in files of the Commercial Edition; that join was left to whoever merges the Commercial Edition. On 2027-01-02 the owner asked for `main` after all: it was joined into this branch, and the pull request now goes to `main` with the Commercial Edition in it.

| Area of the brief | Already there and reused | Missing at the start |
| --- | --- | --- |
| Installation number | `X-Install`: random, made by the device, kept only as a one-way code | a registration for guests who said no to figures (see [INSTALLATION_TRACKING.md](INSTALLATION_TRACKING.md)) |
| Accounts, devices, players | complete ([account platform](../account-growth-platform/IMPLEMENTATION_STATUS.md)) | - |
| Usage figures | consent, queue, daily sums, return after 1, 7 and 30 days, dashboard | visits, pauses, reasons for leaving, replays, usual length, comparison with the time before |
| Feedback and support | a form on the website for business enquiries only | everything |
| Commands | each button and key did its own thing | one list of commands for every way of asking |
| Voice | Moti speaks; the app can listen for a name | commands, matching, questions back, the microphone on the phone |
| Hands | cursor, holding, asking twice, crossed arms for pause | the menu of a round had no way to change the difficulty |
| Remote settings | ten, with history and a way back | feedback, voice, hands |
| Commercial use | halls, studios, sessions, licences | - |

## Faults found on the way

| Fault | What was done |
| --- | --- |
| `UpdateNewsTest.java` did not compile on this branch: one argument too many | mended |
| The server forbade the microphone for every page (`Permissions-Policy: microphone=()`), so no browser could have listened | now allowed for our own pages only |
| The website did not build on this branch: its camera demos had no words for "move to the middle", which the Commercial Edition added | words added in both languages |
| `camera-errors.spec.ts` had a failing test in CI: a webcam that went away while the model was loading was never missed | mended, see [AUTOMATED_TEST_REPORT.md](AUTOMATED_TEST_REPORT.md) |
