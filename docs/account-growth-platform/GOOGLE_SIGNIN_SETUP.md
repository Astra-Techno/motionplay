# Setting up "Sign in with Google"

About half an hour. It costs nothing. You need a Google account that will stay yours, and the website has to be online with https first. Names in Google's console change now and then; the order stays.

**Never send the client secret in a chat, a mail or a picture. It goes from the console into `config.php` only.** Client ids are not secret.

## 1. A project

1. Open <https://console.cloud.google.com>, sign in, accept the terms.
2. At the top: project list, "New project", name `MoveNWow`, "Create". Then choose it at the top.

You need no billing account and no extra API.

## 2. What people see when they sign in

Menu, "Google Auth Platform" (before: "APIs & Services", "OAuth consent screen").

1. "Get started". App name `MoveNWow`, your support address, audience **External**, your contact address.
2. "Branding": home page `https://movenwow.com/`, privacy page `https://movenwow.com/privacy/`, terms `https://movenwow.com/terms/`, authorised domain `movenwow.com`. Leave the logo empty for now: with a logo Google wants to check the app first.
3. "Data access": add only these three: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`. They need no check by Google. Add no others.
4. "Audience": while it says **Testing**, only people on the list of test users can sign in. Add yourself and try everything. Later press **Publish app**.

## 3. The client for the website (the app uses it too)

"Clients", "Create client".

1. Type **Web application**, name `Website`.
2. Authorised JavaScript origins: `https://movenwow.com`. (Our pages do not need it; it does no harm.)
3. Authorised redirect URIs, exactly so, letter by letter:

   ```
   https://movenwow.com/api/v1/auth/google/callback
   ```

   If the website also answers as `www.movenwow.com`, add that one as well. With an address of its own for the server: `https://api.movenwow.com/v1/auth/google/callback`.
4. "Create". Copy the **client ID** and the **client secret** at once into `site-private/config.php`. The secret may not be shown again.

   ```php
   'accounts' => [
       // ...
       'google' => [
           'web_id' => '1234567890-abc.apps.googleusercontent.com',
           'web_secret' => '...',
           'app_ids' => [],
           'callback' => '',
       ],
   ],
   ```

   Or `SITE_GOOGLE_WEB_ID` and `SITE_GOOGLE_WEB_SECRET` in `site-private/.env`.

## 4. The client for the Android app

Google gives the app a sign-in only if it knows the app's name and key. "Clients", "Create client", type **Android**, name `Android app`:

| Field | Value for the app as it is built now |
| --- | --- |
| Package name | `com.astratechno.motionplay.debug` |
| SHA-1 certificate fingerprint | `FE:97:CC:57:D3:A0:46:B1:BD:11:DB:A0:AA:E1:DD:9E:F3:A6:76:CE` |

If a page asks for SHA-256: `3F:0B:25:76:8F:6E:0E:E0:DF:E9:E2:1D:CD:74:7F:ED:57:EA:F6:43:CE:85:AC:7C:3E:A6:85:1E:E9:6B:EE:14`

Both are read from `android/app/debug.keystore` in this repository. To read them yourself:

```
keytool -list -v -keystore android/app/debug.keystore -storepass android -alias androiddebugkey
```

Nothing of this client goes into `config.php`. The app asks for a token made out to the **web** client, so the web client ID (only the ID) goes into `config/accounts.json` as `googleWebClientId`.

**Before a release in the Play Store** the app gets another key and another package name. Then make a second Android client with those; the Play Console shows the fingerprint under "App signing". The key of today lies open in the repository, so anybody can build an app that Google takes for ours. The server's checks still hold, but do not publish with it.

## 5. Try it

1. On the website: "Sign in with Google", choose the account, and you are back and signed in.
2. In the app, on a phone with a Google account.
3. With an address that is not Gmail: a code by e-mail has to be asked for first. This is right, and why is in [AUTHENTICATION_ARCHITECTURE.md](AUTHENTICATION_ARCHITECTURE.md).

Some Android TVs and boxes have no Google Play services. There people use the code by e-mail.

## If something does not work

| You see | Look at |
| --- | --- |
| Google: `redirect_uri_mismatch` | the address in step 3 differs in a letter, `www` or a slash at the end |
| Google: "access blocked" or "app is being tested" | step 2.4: you are not on the list, or the app is not published |
| back on the page with "did not work" | the hosting's error log: a line "Google sign-in refused: ..." says why. "made out to another app": `web_id` is wrong. "the code was not exchanged": `web_secret` is wrong |
| "Google's keys could not be read" | the hosting blocks connections to `www.googleapis.com`; ask them |
| nothing happens in the app | package name or SHA-1 in step 4; changes there can take some minutes |

If the secret ever got out: in the console open the client, "Add secret", put the new one into `config.php`, then delete the old one.
