# What was tested, and what was not

State of January 2, 2027: the run of `3981178`, and the same again on the last commit of pull request 51. Everything ran on computers. **No real phone, tablet, TV, Google account, mailbox or hosting was part of any test.** Mails went into files and to a pretended mail server, and "Google" was a small server of our own that plays Google with its own keys.

| What | Where | Result |
| --- | --- | --- |
| Types and lint | GitHub | clean |
| Unit tests | GitHub | 2,322 passed |
| Server: sign-in, codes, sessions, devices, players, progress, access, settings, figures, dashboard, `/admin` interface, security | GitHub, five ways: MySQL 5.7 and 8.0 with PHP 8.2 and 8.3, MariaDB 10.3 with PHP 8.3 | 2,094 checks passed in each |
| The app and all eight games in a browser: pairing, phone as camera, remote, exhibition, updates, account pages with a played server | GitHub, three parts | 186 passed |
| The website in a browser | GitHub, three parts | 167 passed; 6 need a server set up by hand and skip themselves, as before |
| The whole path: app and website against the real server program, with codes read from the mails | GitHub | 19 passed |
| What the team changes in the dashboard reaches the players | GitHub | 6 passed |
| Pictures of every screen with a check for cut, covered or hidden words and the ring of the remote | GitHub, five parts | 46 walks passed |
| The Android app: built, with its own tests | GitHub | built, passed |
| Database exported, emptied and put back | this computer | 42 tables, the same content |

## The whole path, in words

Sign in by code; wrong, old and too many codes; Google done, cancelled and with an address that has to be proved first; a guest's progress moved into the account; players made, changed and removed; progress from two browsers joined; devices listed, renamed and signed out from elsewhere; a start without internet; an account paused and opened again; deletion; the same on the website; a TV app driven only with a remote.

## Looking at the pictures

About 300 pictures: phone upright and lying, tablet, TV and desktop, in English and Tamil; the dashboard in English.

- **First look (`568b0e6`)**, faults found and mended: the two ways to sign in stood side by side in narrow columns; the game picture behind the account pages fought with the words; Tamil pages shrank on phones; long names broke in the middle; Tamil menus of the website were too wide; checkboxes on the dashboard had different sizes; an opened customer ran off a phone's screen; the page of a resting game did not say where its pictures are.
- **Second look (`3981178`)**: these are gone, and no new fault was found. The question about usage figures on a TV is small but readable.

Not done: a check of contrast with a tool, a screen reader, a Tamil reader.

## Found by tests and mended

The security review and its second part ([SECURITY_REVIEW.md](SECURITY_REVIEW.md)) mended 18 faults, none critical. The browsers showed, among others: signing out on the privacy page left a page without a focus; "signed out from elsewhere" was missed when it came while the page loaded; a resting game asked for the camera first; a remote could not reach "Sign out" and "Delete the account"; on small phones a line could stand below the screen when the Tamil letters loaded late, which showed in one run of several.

## Still to be tried by people

The list is in [ANDROID_AND_TV.md](ANDROID_AND_TV.md), "Test list for the owner", and in the last part of [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).
