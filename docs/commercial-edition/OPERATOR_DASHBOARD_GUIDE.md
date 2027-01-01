# The studio desk: a guide for owners and operators

The desk runs the day: sessions, the queue, the money, the numbers and the settings. It is a page of the same app, at `/desk`, and works without the internet. This guide says how to use it. What is billed and how is in `BILLING_GUIDE.md`; what is kept about players is in `PRIVACY_AND_SAFETY.md`.

Nothing here has been tried on a real TV box, tablet or phone yet. It was tested in a browser on a computer, at the sizes of a TV, a tablet and a phone.

## The first time

1. Open the desk: Exhibition, then "Studio desk", or Settings, then "Studio desk".
2. Choose the owner's PIN: 4 to 8 digits, twice. PINs like 1234, 0000 or 2468 are refused. Write it down somewhere safe.
3. Go to **Settings**. Write the price of each package you sell. The app has no prices of its own: a package without a price can't be sold. Free demonstrations work at once.
4. Write the name of the studio, the name of the station, and the letters in front of its receipts (S1, S2, and so on). With more than one station, each needs its own letters. They are fixed after the first receipt.
5. Add your staff. Each person gets a PIN of their own, so the record says who did what.
6. Switch **Studio mode** on. From now on visitors see only the games.

## Coming back to the desk

- In a game: open the menu, then **Staff**.
- On a touch screen: hold a finger in the top left corner for 3 seconds.
- On a laptop with the game on a second screen: open `/desk` in a second window of the same browser. Both windows share the same record, and the desk's orders reach the game in the other window. That way the game keeps running while you work.

Opening the desk on the screen of the game itself leaves the game page, so a round that is running there is over. The paid time is not touched.

## Now

Who plays, how much time is left, and the big buttons:

| Button | What it does |
| --- | --- |
| Start a session | Package, made-up name, payment, start |
| Pause / Go on | The time stands still |
| + Time | Sold (a package) or free (with a reason). Also works up to 30 minutes after the time was up, if nobody else has begun |
| End | Ends the session. What was left can't be taken up again |
| Change game | The session and its time stay |
| Change player | The camera looks for the new person |
| Reset station | Game and camera start afresh. The session stays |
| Emergency stop | Everything stands still, also after a restart, until somebody with a PIN says that all is well |

Only real play uses paid time. While the camera does not see the player, in a menu, between rounds, after a failure or during a restart the time stands still.

## Queue, Numbers, Checks

- **Queue**: add with a made-up name or none, move, remove, start. Names are suggested, so nobody has to give a real one.
- **Numbers** (owner): sessions, play time, games, rounds played to the end, trouble, busiest hours, takings by package and station. "Came again" counts only players who agreed to a visit code.
- **Checks**: where the record is kept, whether it is whole, who did what on a day, the tables for Excel, and the copies.

## Owner and operator

| | Operator | Owner |
| --- | --- | --- |
| Sessions, queue, emergency stop | yes | yes |
| Free extra time, with a reason in the record | yes | yes |
| Confirm a payment, put a wrong method right | yes | yes |
| Give money back | up to the limit | up to what was paid |
| Discounts, free sessions | only if set to "All staff" | yes, unless set to "Nobody" |
| Totals, Numbers, tables | only if switched on | yes |
| Settings, staff, PINs, copies | no | yes |

Settings stay with the owner always: who may change them could give themselves every other right.

## PINs

- After 5 wrong PINs the desk waits 30 seconds, then 1 minute, 2, 5, 15, 30 minutes, and at most an hour. Starting the app again does not shorten it.
- The desk signs out by itself when nobody touches it (5 minutes, can be changed), and after every restart.
- **The owner's PIN is forgotten:** on the PIN page press "Forgotten?" and ask for a new one. 24 hours later, on the same device, a new owner PIN can be chosen; the offer stands for two days. If the owner signs in meanwhile the request ends, and they are told that somebody asked. Nothing of the studio is lost.
- The other way is to clear the app's data on the device. That also deletes the sessions, the money record and the settings. Save a copy first if you can.

**What a PIN can't do.** It keeps visitors out. It does not stop somebody who opens the browser's developer tools on the device, changes the device's clock, or takes the device home. Lock the computer or TV box itself as you would a cash drawer.

## Copies, and several stations

Under Checks, choose a day or a month and press **Save a copy**. On the owner's computer press **Add another station's copy**. The money, sessions and rounds are then shown together, with the takings of each station. The same file twice, or two that overlap, count once. Names of players are never in a copy.

Save a copy every week, and one each month that stays somewhere else. In a browser, clearing the browser's data deletes the record. On Android the files go to Download/MotionPlay (a new version of the app is needed for this).

Nothing is sent over the internet. For a later server there is only the shape of it in the code (`DeskSync` in `venue/transfer.ts`).

## When something is red

- **NOT SAVED**: the device could not write the last entry. That command did not happen. Write it on paper, free some storage, try again.
- **This browser keeps nothing**: a private window, or storage is blocked. Use a normal window or the app.
- **The record can't be read**: nothing can be written. Start again; do not clear anything before somebody has looked at it.

## For developers

- `venue/types.ts` the words; `ledger.ts` events to state; `rules.ts` a command to events; `controller.ts` the one desk of a device; `backend.ts` where the log is kept; `snapshot.ts` the fast start; `access.ts` and `lock.ts` the PINs and the door; `desk/` the pages.
- One command is one entry of the log, so it happens whole or not at all. Entries are known by station and count, commands by their id.
- Progress of the running time is written over and over in one small value beside the log, and goes into the log with every pause, extension and end.
- Measured on the build computer with storage in memory: 90 made-up days with 30 sessions each opened in about 0.1 s with the snapshot and 0.5 s without. Not measured on a TV box. Such a day takes about 0.2 MB, and the Android app's storage holds 64 MB, so a busy station fills it in roughly a year. A way to archive old months is still missing.
