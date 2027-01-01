# Accounts in the Android app, on phones and TVs

The games run in a WebView inside the app. A page must never hold a sign-in, so the app's native part does:
the page asks, the app puts the tokens on the question, and takes them out of the answer.

**Off until there is an address.** With an empty `api` in `config/accounts.json` the app answers
`{"t":"account","state":"ready","on":false,...}` and does nothing else: no thread, no file, no key, no look at
the device. Every game, the pairing and the Update button are as before.

| File (`android/app/src/main/java/com/astratechno/motionplay/`) | What |
| --- | --- |
| `Account.java` | Hears the page, runs one question after the other on one quiet thread, answers the page that asked |
| `AccountSession.java` | Tokens: keeping, exchanging, signing out. No Android in it, unit tested |
| `AccountHttp.java` | One request to the server. Unit tested against a small server |
| `AccountAsk.java`, `AccountJson.java`, `JsonParts.java` | Reading and checking the page's messages, writing ours. Unit tested |
| `AccountConfig.java`, `DeviceKind.java`, `AccountStop.java` | The address, what this device is, taking a question back. Unit tested |
| `TokenVault.java` | Keeps the sign-in locked with a key in the Android Keystore |
| `GoogleSignIn.java` | Android's own "Sign in with Google" sheet |

## Setting it up

`config/accounts.json`:

- `api`: the server's address **with its `/v1`**: `https://api.movenwow.com/v1`, or
  `https://www.movenwow.com/api/v1`. https only, no port, small letters. Anything else stops the build.
- `googleWebClientId`: the **web** client id from Google's console (`...apps.googleusercontent.com`). Not a secret.
  Empty: no Google button in the app; the e-mail code works.

For a test: `./gradlew -PaccountsApi=http://10.0.2.2:8080/v1 -PgoogleWebClientId=... assembleDebug`. Only with
`-PaccountsApi`, and only to this computer (`10.0.2.2`, `127.0.0.1`, `localhost`), may the address be http; that
build alone gets `src/accountstest/AndroidManifest.xml`, which allows it.

Google must also know the app, or its sheet refuses: in the same Google project, one client of the kind **Android**
for each app id that is given out, with the key's SHA-1:

- package `com.astratechno.motionplay.debug`
- SHA-1 `FE:97:CC:57:D3:A0:46:B1:BD:11:DB:A0:AA:E1:DD:9E:F3:A6:76:CE` (`android/app/debug.keystore`)

The learning, boxing and painting test apps are other apps to Google, so their builds have no Google button.
That test key is public: anybody can build an app that Google takes for ours. For a shop release the app
needs a key of its own, and then a second Android client with that SHA-1.

## Messages

Only from the app's own origin and its main frame, as all others.

| Page to app | |
| --- | --- |
| `{"t":"account","do":"hello","lang"?}` | Are there accounts, and who is this device? `lang` (`en`, `ta`), here or in a call: the language of the server's own words. Left out: the device's language. |
| `{"t":"account","do":"call","id","method","path","body"?,"lang"?}` | One question to the server. `GET`, `POST`, `PATCH`, `DELETE`. |
| `{"t":"account","do":"google","id"}` | Google's sheet. Other fields are ignored. |
| `{"t":"account","do":"cancel","id"}` | Take a question back. |

| App to page | |
| --- | --- |
| `{"t":"account","state":"ready","on","google","signedIn","install","device":{"kind","name","os"},"version","remember"}` | `version` is `""` in test builds. `remember:false`: this device can't keep a sign-in, it lasts until the app is closed. |
| `{"t":"account","id","status","body"}` | The server's answer, without tokens. Refusals come this way too, such as `409 prove_email`. |
| `{"t":"account","id","problem"}` | `offline`, `timeout`, `cancelled`, `no_google` or `failed` (not allowed, or not our server). |
| `{"t":"account","state":"signedOut","why"}` | The server ended the sign-in (`why` as in API_CONTRACTS). Comes before the answer that found out. |

Every `id` gets one answer. An answer that was quicker than `cancel` still comes.

- **Path:** `^/[a-z0-9/-]{1,120}(\?[a-z0-9=&._:%-]{0,300})?$`, small letters only, no `//`, no slash at the end.
  `/auth/refresh` and everything under `/auth/google` are the app's own business: `failed`.
- **Body:** an object of at most 256 kB; the page's numbers and texts go out exactly as written.
- **Time:** 10 s to connect, 20 s of silence, 60 s for a whole answer, 2 MB. The app follows no redirect at all.
- **Signing out** (`POST /auth/logout`) always answers `200 {"ok":true}`: the tokens are gone from the device first.
  Without internet the server hears of it after the next question that gets through (one try in each start of the
  app). Signing out everywhere and deleting the account do need the server.
- **A cancelled sign-in** never leaves the app signed in, also when the server had already said yes.

## Tokens

- An access token that is about to end is exchanged *before* a question, not only after a `401`: open pages such as
  `/entitlements` answer an old token as if nobody was signed in.
- `401 sign_in`: one exchange, one more try. Exchanges can never run twice at once: there is one session for the
  whole app, and every question waits for the one before.
- The new pair is on the disk before it is used. If the answer with it got lost, the old one is good for one more
  exchange (`Sessions.php`). So neither a bad line nor a power cut signs anybody out.
- Only the server's `401 signed_out` signs out. No internet, `503`, `429` or a Wi-Fi with a sign-in page never do.

**The vault.** The pair lies in the app's private preferences (`motionplay-account`), locked with AES-256-GCM. The key
is made in the Android Keystore, can't be taken out, and needs no fingerprint: a TV has none. Each start tries the key
once. Where it doesn't work (some TV boxes), the tokens stay in memory only and the page hears `remember:false`;
they are never written openly. Text that no key opens any more is thrown away; a keystore that is only busy
deletes nothing.

**The installation's number** is a random UUID made at the first question, in the same file. No IMEI, serial number,
hardware address, Android id or advertising id is ever read. Android 12 and later can copy an app's files to a
new phone in spite of `allowBackup="false"`; `res/xml/transfer_rules.xml` leaves this one file behind, so two
devices never share a number. Everything else moves as before.

## What a device is called

1. Android calls it a TV, or it has no touch screen: `android-tv` when its picture is on a screen of its own,
   `android-tv-box` when it goes through a cable. Android 12 and later say which. Before that, a loudspeaker of its own
   makes it a TV.
2. Else, a screen of 600 dp or more at its smallest: `android-tablet`. Else `android-phone`.

The name is the one its owner gave it (Android's settings), else maker and model. A wrong guess only shows another
word in the family's list of devices.

## Google

`POST /auth/google/start` gives a nonce; Android shows Google's own sheet over the app (Credential Manager,
`GetSignInWithGoogleOption`, which is the option for a button); the ID token goes to `POST /auth/google`. Never in the
WebView: Google refuses that. Nothing of it is loaded before somebody presses the button.

Versions, as Google's pages showed them on 2027-01-01: `androidx.credentials:credentials` and
`credentials-play-services-auth` 1.6.0 (stable, 2026-04-08; 1.7.0 is alpha), `googleid` 1.2.1 (2026-09-16).

| Device | Google button (`google` in the ready message) |
| --- | --- |
| Phone, tablet | With Google Play services 23.08.15 or newer, the oldest the library takes |
| TV, TV box | Android 14 **and** Play services 26.30 or newer: what Google supports on TVs ([form factors](https://developer.android.com/identity/form-factors)) |
| No Play services (many boxes, Fire TV, new Huawei phones) | No |

So most of today's TVs show the e-mail code only. That is meant: the code works on all of them, and a button that fails is
worse than none. "No Google account", "not supported" and "no provider" come back as `no_google`, "the person closed it" as
`cancelled`, and anything else as `failed`. A wrong set-up in Google's console often looks like `cancelled`.

## Typing with a remote

The app turns the remote's OK into Enter, because the games listen for Enter. In a text field that kept the keyboard
shut: Chromium opens it for the remote's own OK key (when the key comes up), and not for Enter. Now, only while a text field has the
focus, OK goes to the WebView as it is, and the app asks Android for the keyboard as well. The same for boxes whose
remote says Enter; a real keyboard, which has letters, still sends the form with Enter. Everywhere else, and so in every game,
the keys are as before. This also holds for the name fields that were there already: OK there opens the keyboard,
and its Done key sends the form.

For the page:

- `focus()` in the handler of a key press opens the keyboard by itself. Later than that (after an answer of the server) it only puts the
  cursor there, and the player presses OK.
- The keyboard lies over the lower half of the page; the app runs edge to edge and nothing moves up. Put the
  field and its words in the **upper half**.
- `type="email"` with `enterkeyhint`, and `inputmode="numeric"` with `autocomplete="one-time-code"`, give the right keyboard.
- OK in a field reaches the page as no key at all.

## Not checked yet

The Android build has not run with this (it has to fetch the three libraries), so the classes with Android in
them are only compiled against hand-written stand-ins. Nothing was tried on a phone, a TV or an emulator, nor
against the real server or Google. In particular:

- whether the three libraries fit the app's other ones and compileSdk 36, and how much bigger the APK gets
- the Keystore on real TV boxes
- Google's sheet, in landscape and over a running page
- the keyboard with a real remote, and which part of the page it covers
- how TVs and boxes before Android 12 call themselves

## Test list for the owner

With a build that has the address in it:

1. **Phone.** Sign in with the e-mail code. Close the app fully, open it: still signed in.
2. **Phone.** Sign out, then *Continue with Google*: the sheet opens, and the account is there. Once more, and close the
   sheet: the page offers the e-mail code.
3. **Phone.** Flight mode, sign out: signed out at once. Flight mode off, open the menu again: on another device the list
   no longer shows this phone as signed in.
4. **TV.** With the remote alone: move to the e-mail field, press OK. The keyboard opens, the field can be seen above it.
   Type, Done. The code field the same way.
5. **TV.** Is there a Google button? Note the TV's Android version. Close and open the app: still signed in?
6. **TV.** In *My devices*: is the TV called a TV, and a box a box?
7. **TV and phone.** Play a round of Skybound and of Wall Volley signed in: as smooth as before, and OK does in the game what it did.
8. Settings, App, **Update**: as before.
