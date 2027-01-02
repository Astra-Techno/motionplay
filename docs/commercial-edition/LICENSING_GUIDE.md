# Licensing guide

How a licence for the Commercial Edition is made, given to a customer, renewed, moved and taken back.
**As it is now licences are switched off:** the app has no licence keys, so it asks for none and
limits nothing. That changes only when you make keys (step 1) and build an app with them (step 2).

Nothing here has run on a real TV yet. What is tested is named at the end.

## What a licence does

| State | When | What happens |
| --- | --- | --- |
| `off` | the app has no keys (now) | nothing is asked for, nothing is limited |
| `demo` | the first 14 days on a device, or a demo licence | everything works, with a small "Demo" on the screen |
| `ok` | a licence that runs | what the licence allows |
| `grace` | it has run out, for the days of grace (7 unless you say otherwise) | everything goes on; only the staff reads it |
| `ended` | after that | **no new paid sessions.** Free play, free demonstrations and everything recorded so far stay open |

A licence that ends never cuts a session that runs. The app asks only when something new begins.

Each kind has its features (`packages/game-kit/src/venue/licenceFeatures.json`; `--features` changes
them for one licence):

| Feature | demo | studio | school | event | gaming_centre |
| --- | --- | --- | --- | --- | --- |
| `studio_sessions` paid sessions | ✓ | ✓ | ✓ | ✓ | ✓ |
| `billing` payments and receipts | ✓ | ✓ | | | ✓ |
| `queue` | ✓ | ✓ | | ✓ | ✓ |
| `leaderboards` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `branding` name and colours | ✓ | ✓ | | ✓ | ✓ |
| `operator_console` the operator's phone | ✓ | ✓ | | ✓ | ✓ |
| `multi_station` several screens | ✓ | | | | ✓ |
| `analytics_export` numbers to take away | ✓ | ✓ | ✓ | ✓ | ✓ |
| `school_classes` | ✓ | | ✓ | | |
| `event_personalisation` | ✓ | ✓ | | ✓ | ✓ |

`analytics_export` also works after the end: what was recorded belongs to the studio. This table is a
first proposal; what each kind is sold with is yours to decide.

**What the app really closes today** (2 January 2027):

| In the licence | In the app |
| --- | --- |
| Its end, after the days of grace | No new paid session (`venue/rules.ts`) |
| `--games` | The studio's menu leaves the other games out (`pages/offered.ts`) |
| `operator_console` | No phone is let in (`venue/deskLinks.ts`) |
| Every other feature, and `--stations` | **Written on the licence page, and closes nothing yet.** A school licence can still write receipts, for example |

Whoever wants to sell a feature apart has to ask for it in the program first: `can('billing')` where a
bill begins, `mayStartPaid(game)` where a paid session begins. Both are there, and nobody calls them yet
for this. Until then the difference stands in the contract, not in the app. In the demo days everything
is open, so a demo shows more than a small licence is meant to hold: say so to the customer.

## 1. Make the key (once)

On your own computer, with Node 22 and this repository. The key must be **outside** the repository,
which is public; the tools refuse any place inside one.

```sh
export MOTIONPLAY_LICENCE_PASSPHRASE='a long sentence of your own'
node scripts/licence/make-keys.mjs --out ~/motionplay-keys/licence-key.pem
```

(Make the folder first. Without the passphrase the file is not locked.) It prints the public half.
Make a second key the same way, `licence-key-2.pem`, and keep it unused: if the first is ever lost or
stolen, devices already know the next one.

**Keep two copies** of the folder on USB sticks in two places. Use this key for licences only, never
for the app or its updates.

## 2. Build an app that knows the keys

The public halves, comma between them, are no secret:

```sh
./gradlew -Pcommercial -PlicenceKeys="PUBLIC1,PUBLIC2" …
```

Only the commercial app takes them. For the releases that GitHub builds, put the same line into the
repository variable `COMMERCIAL_LICENCE_KEYS` (and, when you need them, `COMMERCIAL_LICENCE_WITHDRAWN`
and `COMMERCIAL_LICENCE_SERVER`). For a browser version the same line goes into
`VITE_LICENCE_KEYS` before `npm run build`. The first start of such an app begins its 14 demo days,
so **give a customer's device its licence before or soon after that update.**

## 3. Make a licence

The customer opens **Settings → General → Licence → Look** on the TV and sends you the device code (16 letters, or a
photo of the code beside it). Two of the letters are check letters, so a wrong one is found:

```sh
node scripts/licence/read.mjs --device "k7qm 2xrp 9fht w3lc"
```

```sh
node scripts/licence/issue.mjs --key ~/motionplay-keys/licence-key.pem \
  --kind studio --holder "Name of the studio" --device K7QM-2XRP-9FHT-W3LC --until 2028-01-01
```

`--until 2028-01-01` means until the end of 31 December 2027, in India's time. The command prints one
long line that begins with `MPLIC1`. Send all of it; it works on that device only, so it is no secret.
Every licence is also written into `licences.jsonl` beside the key: that is your register, with your
customers' names. Keep it with the key, and never in the repository.

| Option | |
| --- | --- |
| `--until DAY` or `none` | the agreed end |
| `--lease-days 30` | it also stops 30 days from now unless you renew it: the way to be able to take it back |
| `--grace-days 7` | days it goes on after its end (0 for `demo` and `event` unless you say so) |
| `--from DAY` | begins later; the device takes it now and waits |
| `--devices A,B --stations 2` | one licence for several TVs |
| `--games cricket,skybound` | paid sessions only with these |
| `--features a,b` | instead of what the kind has |
| `--out FILE`, `--qr FILE.svg` | the text as a file; a QR code when it is short enough |

On the device: **Settings → General → Licence → Look**, then "Enter a licence". A TV has no camera for a code, so paste the
line (the phone apps that work as a remote have a keyboard that can paste), or choose a text file.
"Scan a code" shows only in a browser that can read codes.

**A demo for longer:** `--kind demo --until …`. **An event:** `--kind event --from … --until …`.

## 4. Later

**Renew.** Same number, new end. It can be given early: the newer one takes the place of the old one.

```sh
node scripts/licence/issue.mjs --key KEY.pem --renew MP-2027-0001 --until 2029-01-01
```

**Another TV** (broken, sold, app taken off the device: the code is then a new one).

```sh
node scripts/licence/issue.mjs --key KEY.pem --move MP-2027-0001 --device NEW-CODE
```

The new licence has a new number and says which one it replaces. The old device does not hear of it:
there the old licence goes on until its own end. So for a customer you don't know well, sell with
`--lease-days 30` and renew each month; after a move the old TV then stops by itself.

**Take one back.** Simply don't renew its lease. If it has none:

```sh
node scripts/licence/withdraw.mjs --key KEY.pem --numbers MP-2027-0001
```

It prints a signed line (`MPWDN1…`) with every number taken back so far. A device learns of it when
somebody pastes it into its licence page, or with the next app built with
`-PlicenceWithdrawn="MPWDN1…"`. A device that gets neither goes on until its licence ends. That is
the honest limit of licences without the internet.

**The key is lost.** Licences that are out go on. You can't make new ones with it: use the second key
(devices know it already), and make a new second one for the next app. **The key is stolen.** Whoever
has it can make licences. Build an app with only the second key and a new one, make every customer's
licence again with the second key, and give both out together: the new app no longer knows the old
key.

**The clock.** A device counts with the latest time it has ever seen, so turning the clock back gives
no extra days; the licence page then says that the clock is wrong. If a box was once far in the future
by mistake, its licence looks over. Set the clock right and make the licence again (`--renew` with the
same end): a newer licence carries its own signed date and puts the device right.

## The form

Text: `MPLIC1.` key id `.` JSON in base64url `.` signature in base64url. The signature is ECDSA P-256
with SHA-256 (DER, as Java, PHP and Node write it) over the exact JSON bytes. The key id is the first 8
letters of the base64url SHA-256 of the public key (SPKI).

```json
{
  "v": 1,
  "licence": "MP-2027-0001",
  "kind": "studio",
  "holder": "Name of the studio",
  "device": "K7QM-2XRP-9FHT-W3LC",
  "stations": 1,
  "features": ["studio_sessions", "billing"],
  "games": "all",
  "issuedAt": 1798828800,
  "notBefore": 1798828800,
  "until": 1830277800,
  "leaseUntil": null,
  "offlineGraceDays": 7
}
```

- Times are whole seconds since 1970. `until` and `leaseUntil` must both be there; `null` is no end.
  The earlier one counts, and the days of grace come after it.
- `devices` (a list) in place of `device` for several. `games` is `"all"` or a list of game ids.
  `replaces` is the number of the licence it takes the place of.
- A field that an app does not know is left alone, as long as it is a text, a whole number, `null` or
  a list of texts. Anything else makes older apps refuse the licence. What changes the meaning needs
  `"v": 2`.
- The list of withdrawn ones: `MPWDN1.…` with `{"v":1,"issuedAt":…,"withdrawn":["MP-2027-0001"]}`. The
  newest list replaces the one before.
- The device code: 14 letters of 5 bits from the SHA-256 of the device's public key, and two check
  letters (the sum of place times value, modulo 1021), from `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`.

`scripts/licence/make-vectors.mjs` writes the test file that all three programs are held to.

## How a device checks

| | Android app | Browser |
| --- | --- | --- |
| Who checks | the app, in Java (`Licence`, `LicenceCheck`, `LicenceStore`); the page is only told | the page itself (`venue/licenceCheck.ts`) |
| The device's key | made in the Android Keystore, can't be taken out | a key in IndexedDB that can't be read out |
| Kept in | the app's storage, in a space the page can't write | localStorage |

**The browser is the weaker way:** clearing the site's data makes a new device and a new demo, and
whoever can change the page can skip the check. Sell the app, not the browser version.

On a box whose Keystore fails, the app keeps the device's key in its own folder instead
(`DeviceKey.java`). Somebody with full access to that box could copy it to another one.

What this does not stop: somebody who takes the app apart and builds one without the check. Taking the
app off the device and putting it on again makes a new code and a new demo.

In the page's code there are `licence()` (reactive), `can('billing')`, `mayStartPaid('cricket')`, and
`commercialFact()` for the accounts' access decision (`{licensed, until, games}`; in a version without
keys it says "not licensed", because not asking is not giving a right). Ask when something begins,
never while it runs.

## The server, later

Leases are renewed by hand until there is a server. The app is ready for one and does nothing while
`-PlicenceServer` is empty. It would ask from the middle of the lease on, at most every six hours
(`LicenceRenewal`, `HttpLicenceServer`). The server belongs into the website's PHP
(`website/server`), called from Java, where no browser rules stand in the way:

| Call | Body | Answer |
| --- | --- | --- |
| `POST /activate` | `{code, publicKey, at, nonce}`: a code the customer typed | `{"licence": "MPLIC1…"}` |
| `POST /renew` | `{licence, publicKey, at, nonce}` | `{"licence": "MPLIC1…"}`, or an `MPWDN1…` list in the same field when it was taken back |
| `GET /status` | | `{"now": seconds}`, for a look whether it is there |

- `publicKey` is base64 (SPKI). The header `X-Device-Signature` is base64 of the device's own
  signature (ECDSA P-256, SHA-256, DER) over the exact body. The server must check it, that the
  licence's device code belongs to that key, that `at` is within five minutes, and that the `nonce` is
  new.
- Answers that are not 200 mean "try later"; the lease and its grace go on. Limits per address and per
  licence.
- PHP signs with `openssl_sign($json, $signature, $key, OPENSSL_ALGO_SHA256)`.
- Use a key of its own for the server (a third public key in the app), so that the one on your USB
  sticks never goes onto shared hosting. Keep short leases for what the server signs.
- `/activate` is described only: the app's page has no field for such a code yet.

## What is tested, and what is not

Tested on a computer: the same 40 cases in Java, TypeScript and Node (signatures, other devices,
withdrawn ones, every border between the states), the device's storage with a clock that jumps, the
commands above, the page with a remote's keys, and a whole round in a real browser with real keys.
**Not tested:** the Android Keystore, the app's storage of licences and the page on a real TV. Before
the first sale try on one TV: the code stays the same after a restart and an update, a licence goes in
and survives pulling the plug.
