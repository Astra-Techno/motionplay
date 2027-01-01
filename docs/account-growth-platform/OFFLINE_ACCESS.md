# Playing without the internet

Somebody who signed in can go on without the internet. For this the server gives the app a small signed document: what this customer may play on this device, and until when. The app checks the signature with the public key that is built into it.

**Guests need no document.** While every game is free, the app lets everybody play offline anyway. The document matters for what not everybody has: early access today, perhaps plans one day.

## What is in it

A compact JWS (`ES256`, P-256), in `document` of `GET /entitlements`:

```
{"alg":"ES256","typ":"JWT","kid":"<name of the key>"}
{"iss":"movenwow-access","sub":"<customer>","dev":"<installation>","ver":"<version>",
 "games":["cricket",...],"features":[],"iat":...,"exp":...}
```

- `sub`: the customer's random number. No e-mail and no name.
- `dev`: the installation's own number (`X-Install`). The app refuses a document of another one.
- `ver`: the `version` of the entitlements it was made from.
- `games`, `features`: only what is allowed. "Commercial use is not enforced" is no right, so it is not listed.
- `exp`: 30 days after `iat`, or `accounts.offline_days` in `config.php` (1 to 365). **Earlier when something in it ends earlier**, such as a grant until Friday. The device then has to ask once.

There is a document only for somebody signed in, with an active account, on the device that the session belongs to.

## Setting it up

1. On the server: `php bin/offline-key.php /home/YOU/site-private/offline-key.pem`. It writes the private key into that file, readable for you only, and prints the public half.
2. In `config.php`: `'accounts' => ['offline_key' => '/home/YOU/site-private/offline-key.pem', ...]`.
3. Put the printed public half into `config/accounts.json` at `offlineKeys`, and publish an app with it.
4. Keep a copy of the key file in a safe place. **Never in git, in a chat or in the public folder.** The helper refuses folders with the usual public names.

Without a key `document` is `null`, and everything else works.

**A new key:** first add its public half beside the old one and publish the app. When most people have that app, name the new file in `config.php`. Take the old public half out after the last documents have run out. If the private key got out: change it at once and take the old public half out of the app.

## What it cannot do

- **Taking something back does not reach a device that is offline.** Pausing an account, signing a device out or ending a grant counts there only when the device is online again, or when the document ends. Shorter days mean less of that, and more people who are stopped on a trip.
- **The games lie on the device.** Somebody who changes the app can skip the check, and a wrong clock can stretch the days (the app remembers the latest time it has seen, which helps against turning it back). The signature stops made-up documents, not a changed app.
- **What the server does protect:** everything that lives there. Progress, players, the account, other people's data, grants, plans and licences are checked there each time.

So do not build on the document where real money is at stake. Content that has to be protected must come from the server when it is needed, not with the app.
