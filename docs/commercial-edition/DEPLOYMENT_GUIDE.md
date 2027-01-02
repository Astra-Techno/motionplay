# Deployment guide: signing and giving out the Commercial Edition

How the sold Android app is built, signed and updated. **The sold app is prepared and
switched off.** What runs today is the test app: GitHub builds it on every push to the commercial branch.
Nothing of it has been seen on a device yet; the parts that are tested are named at the end.

## What exists

| App | Id | Signed with | For |
| --- | --- | --- | --- |
| MoveNWow (free) | `com.astratechno.motionplay.debug` | the public test key | everybody: from our own website, `movenwow.com/app`, and its updates too. `android-latest` holds the same file for older apps |
| MoveNWow Commercial (test) | `com.astratechno.motionplay.commercial.debug` | the public test key | trying it, `android-commercial-test` |
| MoveNWow Commercial | `com.astratechno.motionplay.commercial` | **your own key** | customers |

The test app is built by `.github/workflows/commercial.yml` on every push to
`feature/commercial-edition-v1-fp7utw`. It finds no updates by itself and has no licence keys: it asks
for no licence and limits nothing. Never give it to a customer: anybody can sign an app with the
test key, and it can be opened with a debugger. Each of the three has its own data on the device;
nothing moves from the test app to the sold one.

Every commercial build has a higher version number than the one before (minutes since 1 January
2026). Android does not install a lower number over a higher one, so to go back to an older test app,
uninstall the newer one first (its data goes too).

## 1. Make the two keys (once, on your own computer)

Two different keys, for two different jobs. Keep both away from the repository, which is public.

**The app key** signs the app. If it is lost, no installed app can ever be updated again; if somebody
else has it, they can make an app that replaces yours. You need Java's `keytool` (it comes with
Android Studio):

```sh
keytool -genkeypair -v -keystore motionplay-commercial.jks -storetype PKCS12 \
  -alias motionplay -keyalg RSA -keysize 4096 -validity 10950
```

It asks for a password (use a long one; with PKCS12 the key has the same password) and for your name.

**The update key** signs the news "there is a new version". A phone or TV believes only news signed
with it. Make two, the one in use and the next one, so that you can change over one day without
leaving a device behind:

```sh
openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt -out update-key-1.pem
openssl ecparam -name prime256v1 -genkey -noout | openssl pkcs8 -topk8 -nocrypt -out update-key-2.pem
```

The public halves, on one line with a comma between them. These are not secret:

```sh
echo "$(openssl pkey -in update-key-1.pem -pubout -outform DER | openssl base64 -A),$(openssl pkey -in update-key-2.pem -pubout -outform DER | openssl base64 -A)"
```

**Keep a copy offline**: put `motionplay-commercial.jks`, its password and both `.pem` files on two
USB sticks, kept in two places. Nobody can make them again.

## 2. Put them on GitHub

In the repository on GitHub, **Settings**:

1. **Environments → New environment**, name it `commercial-release`. Tick **Required reviewers** and
   add yourself: each signing then waits for your press. Under **Deployment branches and tags** allow
   only the branch that releases come from.
2. In that environment, **Add environment secret** (not a repository secret, which every workflow
   could read):

   | Secret | Value |
   | --- | --- |
   | `MOTIONPLAY_KEYSTORE_BASE64` | the output of `openssl base64 -A -in motionplay-commercial.jks` |
   | `MOTIONPLAY_KEYSTORE_PASSWORD` | the password |
   | `MOTIONPLAY_KEY_ALIAS` | `motionplay` |
   | `MOTIONPLAY_KEY_PASSWORD` | the same password |
   | `MOTIONPLAY_UPDATE_KEY` | the whole text of `update-key-1.pem` |

3. **Secrets and variables → Actions → Variables**: `COMMERCIAL_UPDATE_KEYS` is the line with the two
   public halves, and `COMMERCIAL_RELEASES` is `on`. Without `on` the release workflow does nothing.

`update-key-2.pem` stays offline until the day you need it.

## 3. Release

**Actions → Commercial release → Run workflow** (GitHub shows the button once the workflow is on the
default branch).

1. Choose **beta**. It runs the checks, builds the app without any key, signs it in a second job after
   your approval, and replaces the files on the page `android-commercial-beta`.
2. Install or update it on your own devices and play every game.
3. Choose **stable**. The very same file goes to `android-commercial-stable`, with news of its own.
   Nothing is built again, so customers get exactly what you tried.

A device is on the stable channel unless its page sends `{"t":"update","do":"beta"}` to the app;
`"stable"` takes it back. No screen has a button for this yet.

The news runs out after 90 days. A device that only finds news that has run out offers no update; the
app itself goes on working. Run **stable** again to renew it.

**Going back to an older version:** Android refuses a lower number. Build the older source again (it
gets a new, higher number), try it as beta, then promote it.

**On your own computer**, without GitHub: put the four values (`MOTIONPLAY_KEYSTORE` is the path of
the key file) into environment variables or into `android/release-signing.properties`, which Git
ignores, then:

```sh
npm ci && npm run setup:assets && npm run build && npm run android:assets
cd android && ./gradlew -Pcommercial -PmainBuild -PupdateKeys="<the public line>" \
  -PbuildTime=$(date -u +%s) assembleRelease
```

Without a key, a time or `-Pcommercial` the build stops and says what is missing.

## What a device checks before it offers an update

`UpdateNews.java`, `Updater.java`. The address of the page is in the app; the web page can only ask.

- `update.json.sig` is a valid signature of the exact bytes of `update.json` by one of the two keys.
- It is for this app and this channel, has not run out, and is not older than the newest version this
  device ever saw (also when the device's clock is wrong).
- The downloaded file has exactly the size and SHA-256 from the news, the same app id, the version
  number from the news and the same signing key as the running app.
- Then Android's own installer asks the person, as always.

**Where devices look** is fixed when the app is built: the pages `android-commercial-stable` and
`-beta` on GitHub. `-PcommercialPages=https://your.site/folder/app-` puts them on a server of your own: a
device then asks `https://your.site/folder/app-stable/` for `update.json`, its signature and the file, and
takes them from that host only. So decide before the first sale: **if the repository becomes private one
day, the addresses on GitHub stop working for every app that was sold with them.** Two things have to be
changed for it, and are not yet: `commercial-release.yml` does not pass that property on, and it puts the
files and the address in the news on GitHub, not on your server.

## The build for an app store

`./gradlew -Pcommercial -Pstore …` leaves out the Update button, the permission to install apps and
the file provider, because stores update apps themselves and do not allow the rest. The page then
hears `state: "off"`. The page behind the TV's QR code points to the store instead of a download.
Google Play wants an app bundle: `bundleRelease` instead of `assembleRelease` (not tried).

## Changing the name

`productName` in `android/gradle.properties` is the name under the icon, on the app's own screens and
on the page behind the QR code. The games' own pages have their name elsewhere. The app's id cannot
change after the first sale: for Android another id is another app.

## Tested, and not

- Tested on GitHub: the test app and the store build are made there, its Java tests run, and a release
  without a key is stopped.
- Tested on a computer: the news and signature checks (`UpdateNewsTest`, `signUpdate.test.ts`, one
  file signed by the script and read by the app's own code), the rules that stop a release without a
  key, the publishing steps of the test app with a pretended GitHub.
- Not yet: the release workflow (it needs the keys), an update on a real device, a store build on a
  device.
