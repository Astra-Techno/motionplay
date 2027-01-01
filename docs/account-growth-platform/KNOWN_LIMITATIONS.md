# What it cannot do, and what nobody has checked

State: January 2, 2027, `68f3506` and the second audit. What is open and who can close it is in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md); this is what one has to know.

## Not checked

- **Nothing was tried on a real phone, tablet, TV or TV box.** That covers the Keystore, Google's sheet, the keyboard with a remote, and what a TV box calls itself.
- **No real mail was sent and no real Google account was used.** The tests talk to a pretend mail server (without encryption) and a pretend Google.
- **The server never ran on shared hosting**, behind LiteSpeed or Apache. Its tests run on GitHub with MySQL 5.7 and 8.0, MariaDB 10.3 and PHP 8.2 and 8.3.
- **Speed before and after** was measured with accounts switched off, as the app is delivered, on a computer without a graphics card. With accounts on, and on a real TV, nobody has measured it.
- **Tamil** was not read by a native speaker, and **no lawyer** has read the privacy policy and the terms.
- The tables were tried with 20,000 invented customers and 500,000 events on one computer ([SERVER_SPEED.md](SERVER_SPEED.md)), not on shared hosting.

## By design

- **Google on TVs:** only with Android 14 and new Google Play services. All others use the e-mail code. Fire TV and many boxes have no Google services at all.
- **The first sign-in needs the internet.**
- **Ending access does not reach a device that is offline.** It counts when the device is online again, or when its document ends, after 30 days at the latest as set.
- **Games lie on the device.** Somebody who changes the app can open a closed game. The server protects what lives on the server: accounts, players, progress, gifts.
- **The e-mail address of an account cannot be changed.**
- **The menu still says MotionPlay** above the games; the account pages, mails and the website say MoveNWow. The app's own name is the owner's decision.
- **Progress of a guest stays on the device** until somebody adds it to a player.
- **Figures are no proof.** Anybody can write a program that sends made-up ones; limits keep that small. Accounts, players, devices and guests are counted apart, and none of them is the number of people.
- **Active devices** are known only for a time that lasts until today, because only the last visit of each is kept.
- **A hall on one Wi-Fi counts as one network:** 120 codes an hour as set. Raise it for the day of a large event.
- **In a hall (exhibition mode) there are no accounts** and no figures.
- **Announcements** are shown in the app only. Nothing is sent by mail, and nobody counts who read them.

## Prepared, but without effect today

- Plans, subscriptions and licences: the structure is there, nothing can be bought, and subscriptions cannot be switched on.
- "Devices signed in at the same time" in a plan: the server can keep a number, nothing counts it, and the dashboard does not show it.
- A player's language, difficulty and "makes playing easier": the server can keep them, no page asks for them, because no game reads them.

## Figures that will stay empty for now

- **Usage figures** count only people who said yes. The app asks once, after the first finished round.
- **Errors** are only those that the app notices itself, three at most for each round, as one short word. An app that stops altogether cannot tell.

## Pictures

- **While a game rests, the pictures inside it cannot be opened one by one**: its gallery is a part of the running game. The page of the resting game says where they are, and that taking the app off the device or clearing the website's data deletes them.

## Safety

- **The app's signing key is public** in the repository. Anybody can build an app that Android and Google take for ours. Not for a shop.
- **After a backup was put back**, accounts that were deleted since are there again and have to be deleted once more. Compare with `customer_deletions` of the newer state.
- Errors go to the hosting's log. The owners get one mail a day when there was one, and the first page of the dashboard shows how many. When the database itself cannot be reached, nobody is told.
- No backup of the database is made by our program. That is the hosting's part. Putting a copy back was tried on one computer with the tests' data, never on a hosting.
- `ws` 8.23.0 in the meeting point of phone and screen has known faults that could stop it (fixed in 8.23.4). It was there before, and has nothing to do with accounts. Raising it changes a pinned package, which needs the owner's yes.
