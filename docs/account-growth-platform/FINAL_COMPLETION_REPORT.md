# The end of "MoveNWow Account & Subscription-Ready Platform 1.0"

January 2, 2027. In short: **everything of the plan that can be built without the owner's accounts is built and tested on computers. Nobody can sign in yet**, because mail, Google and the hosting are not set up, and nothing was tried on a real device.

## What works

- Signing in with a code by e-mail or with Google, in the app and on the website, in English and Tamil. No password, no phone number.
- Playing without an account, as before. Every game is free; there are no payments, prices or locks.
- Players of a family in one account, with progress that joins over devices and survives a time without internet.
- Devices: see, rename, sign out, sign out everywhere. Deleting the account in the app and on the website.
- One place that decides what may be played, ready for plans, gifts, founding members and licences, all switched off.
- The dashboard: customers, games, plans and groups, settings of the app, announcements, figures, a second step for the team.
- Usage figures only after a clear yes, without pictures, sound, movements or places, and with nothing that points to a child.

With an empty address in `config/accounts.json` all of it is hidden, and the app works as before. That is how it is joined into `main`.

## Status of the 916 requirements

See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), made by somebody who did not write the code. Most are implemented and verified on computers; those that need a device, Google, a mailbox or the hosting are marked so.

## What the owner has to do

1. A mailbox on `movenwow.com` with its DNS records: [EMAIL_OTP_SETUP.md](EMAIL_OTP_SETUP.md). Without it nobody can sign in.
2. A Google project with two clients: [GOOGLE_SIGNIN_SETUP.md](GOOGLE_SIGNIN_SETUP.md).
3. The hosting: database, https, daily job, private settings file: [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md).
4. The second step for every owner of the dashboard on the first day: [ADMIN_GUIDE.md](ADMIN_GUIDE.md).
5. A lawyer for privacy, terms and children; somebody who reads Tamil well.
6. A try on a real phone, tablet and TV.
7. The yes to go online, after which the address goes into the app and a new version is built.

Passwords and keys go into the server's own settings file and never into the repository or a message.

## What to know before joining it into main

- A new version of the app appears on everybody's Update button, with accounts hidden.
- Since January 2 `main` also puts the website on the hosting by itself (`deploy-website.yml`) once its settings and certificate are there. The server part of this work goes up with it, switched off; its tables wait for the button in the dashboard.
- The way back: revert the merge, or install the app that was kept from before.

Known limits: [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md). Tests: [TEST_REPORT.md](TEST_REPORT.md). Speed: [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).
