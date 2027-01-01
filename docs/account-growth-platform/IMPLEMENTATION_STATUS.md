# Where the plan stands

The second audit of "MoveNWow Account & Subscription-Ready Platform 1.0", 2 January 2027, by somebody who did not write the code. Every requirement of the owner's 48 parts is one row, 916 in all: the 911 of the first audit and five that it lacked (1.1, 1.2, 43.23, 48.1, 48.2).

| Status | Rows |
| --- | --- |
| Implemented and verified | 832 (of these, 92 by reading: a document, or a "do not" that no test can show) |
| Implemented, physical verification pending | 35 |
| Partially implemented | 40 |
| Not implemented | 3 |
| Blocked | 6 |

**In short.** Accounts, players, progress, free access, offline access, the team's pages, figures and their checks are built and tested on a computer. Nothing has been tried on a real phone or TV, with real Google, with a real mailbox or on the real hosting. Accounts are off in the app until somebody sets a server address. It is not ready to go online.

**How it was checked.** The 177 rows that the first audit had not called verified were checked again, in the code, the tests, GitHub's runs and the documents, and so were the 80 it had only read. Of the verified rows 92 were drawn at random and their tests opened: for five the test named was the wrong one or did not show the requirement. Two of these had no test at all (12.16 cookies over https, 16.24 a ninth game); both have one now. The other verified rows are taken over from the first audit.

## What is open

Nothing here stops guests from playing as before. In order of weight:

1. **The newest finished GitHub runs are red** (`68f3506`). The faults are known, and the visual review (`2931efa`, branch `acc/client`) says it mends the ones of looks, but no run has shown it yet.
   - With a remote, "Sign out", "Sign out on every device" and "Delete the account" can't be reached on the privacy page. Somebody with only a TV could not delete the account (35.6).
   - In Tamil a line on phones and the website's menu are too wide, and the walk over the TV stops at the paused account.
   - An opened customer runs off the side of a phone on the dashboard.
   - `tests/accounts/whole/app.spec.ts` expects "0 tries"; the app rightly says the code can't be tried again. The test is wrong.
2. **Real devices, Google, mail and hosting.** The list is in ANDROID_AND_TV.md and DEPLOYMENT_GUIDE.md. Until then nobody knows whether the sign-in works for a customer.
3. **The Commercial Edition touches the same nine files** (`build.gradle.kts`, `AndroidManifest.xml`, `MainActivity.java`, `app.ts`, `game/runtime.ts`, `nativeApp.ts`, `GamePage.vue`, `HomePage.vue`, `SettingsPage.vue`). Whichever is joined second needs a careful day; licences from there then become a fact in the access decision.
4. **`ws` 8.23.0 has a known high fault**, mended in 8.23.4. Changing a package needs the owner's yes.
5. **Speed with accounts on was never measured**, nor speed on a real TV. With accounts off there is no difference that matters (39.11).
6. **Seeing and hearing.** No second look at the pictures after the first review, no check of contrast, none with a screen reader.
7. **The name.** The app's menu, its name on the phone and the browser's title say MotionPlay, mails and account pages MoveNWow. Players will wonder whether it is the same thing. The owner decides.
8. **Looking at a customer is not written down.** Each change is. With more people in the team, who looked at whom begins to matter.
9. **The program makes no copies of the database.** The hosting has to, and putting one back must be tried there once.
10. **The APK** is a debug one with accounts off and a test key everybody can read. A shop needs a key of our own, and then another fingerprint at Google.
11. **Built on the server, not used yet:** a player's language, difficulty and aids (15.11 to 15.13), the number of devices per plan (13.24), prices and periods of plans (18.10, 25.14), fewer events than all (27.25), and a sentence that says why somebody has access (37.8). None is needed while every game is free.

**Only the owner can do:** the Google project, the mailbox and DNS of `movenwow.com`, the address and hosting, a lawyer for privacy, terms and children (15.19, 33.18), a Tamil reader, real devices, and the yes to join and to go online.

## What was run

| What | Where | Result |
| --- | --- | --- |
| Server suite, with the tests of this audit | this computer, PHP 8.3.6, MariaDB 10.11 | 2094 checks passed |
| Server suite on `68f3506` | GitHub: MySQL 5.7 and 8.0, MariaDB 10.3; PHP 8.2 with MySQL 5.7 and 8.0 | 2022 checks passed in each of the five |
| Types, lint, unit tests on `68f3506` | GitHub | 2314 tests passed |
| Games and app in a browser on `68f3506` | GitHub, three parts | 185 passed, 1 failed (the remote) |
| Website in a browser on `68f3506` | GitHub, three parts | 167 passed, 6 skipped |
| Whole path on `68f3506`, app and website with the real server | GitHub | 18 passed, 1 failed (the test's fault) |
| Whole path on `68f3506`, team | GitHub | 6 passed |
| Pictures on `68f3506` | GitHub | 1 of 5 parts without a fault; 298 pictures and sheets saved |
| Debug APK on `68f3506` | GitHub | built; its Java tests passed, 38 of them about accounts |
| Database out and back in | this computer | 42 tables, same content |

The 72 server checks of this audit (`9-t-team.php`, `9-u-audit.php`) have not run on GitHub's databases or on PHP 8.2 yet.

**Real devices: none was tried.**

**Settings for going online** (DEPLOYMENT_GUIDE.md has the steps): `accounts.on`, the secret, the key for offline access, mail, the Google ids, the allowed origins and the daily job on the server; the server's address in the app, which is empty now and held empty by `tests/unit/accountOff.test.ts`.

## By part of the plan

| Part of the plan | Verified | Device pending | Partial | Not there | Blocked | All |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Objective | 1 | - | 1 | - | - | 2 |
| 2 Mandatory development rules | 14 | - | 1 | - | - | 15 |
| 3 Technology architecture | 14 | 2 | - | - | 4 | 20 |
| 4 Authentication methods | 12 | - | - | - | - | 12 |
| 5 Login screen design | 19 | 5 | 1 | - | - | 25 |
| 6 Login policy | 13 | - | - | - | - | 13 |
| 7 Google Sign-In | 22 | 5 | - | - | - | 27 |
| 8 Email OTP | 30 | - | - | - | 1 | 31 |
| 9 Email templates | 12 | - | - | - | 1 | 13 |
| 10 Identity and duplicates | 11 | - | - | - | - | 11 |
| 11 Account information | 19 | - | - | - | - | 19 |
| 12 Sessions | 16 | 1 | - | - | - | 17 |
| 13 Devices | 18 | 5 | 1 | - | - | 24 |
| 14 Offline | 21 | - | - | - | - | 21 |
| 15 Player profiles | 15 | - | 4 | - | - | 19 |
| 16 Game catalogue | 24 | - | - | - | - | 24 |
| 17 Free Plan | 10 | - | - | - | - | 10 |
| 18 Future subscriptions | 19 | - | 3 | - | - | 22 |
| 19 Entitlement engine | 19 | - | - | - | - | 19 |
| 20 Evaluation rules | 17 | - | - | - | - | 17 |
| 21 Remote configuration | 22 | - | - | - | - | 22 |
| 22 Dashboard | 17 | - | 1 | - | - | 18 |
| 23 Customer management | 18 | - | - | - | - | 18 |
| 24 Game access page | 16 | - | - | - | - | 16 |
| 25 Founding members | 13 | - | 1 | - | - | 14 |
| 26 Progress | 13 | - | 1 | - | - | 14 |
| 27 Usage analytics | 26 | - | 1 | - | - | 27 |
| 28 Figures page | 30 | - | - | - | - | 30 |
| 29 Offline queue | 11 | - | - | - | - | 11 |
| 30 Announcements | 15 | - | - | - | - | 15 |
| 31 Database | 29 | - | - | - | - | 29 |
| 32 API contracts | 36 | - | - | - | - | 36 |
| 33 Deletion and privacy | 18 | - | - | - | - | 18 |
| 34 Security | 28 | - | 1 | - | - | 29 |
| 35 Android and TV | 3 | 14 | 1 | - | - | 18 |
| 36 Future migration | 15 | - | - | - | - | 15 |
| 37 When access changes | 7 | - | 1 | - | - | 8 |
| 38 Website | 13 | - | - | - | - | 13 |
| 39 Performance | 10 | - | 2 | - | - | 12 |
| 40 Testing | 50 | - | 1 | - | - | 51 |
| 41 Visual checks | 18 | 1 | 7 | - | - | 26 |
| 42 Phases | 29 | 2 | 4 | - | - | 35 |
| 43 Documents | 20 | - | - | 3 | - | 23 |
| 44 Deployment preparation | 18 | - | 1 | - | - | 19 |
| 45 Definition of done | 6 | - | 4 | - | - | 10 |
| 46 Final audit | 9 | - | - | - | - | 9 |
| 47 Deliverables | 15 | - | 2 | - | - | 17 |
| 48 Execution | 1 | - | 1 | - | - | 2 |
| **All** | **832** | **35** | **40** | **3** | **6** | **916** |

## Every requirement

Tests: **S** server (`website/server/tests/parts`), **U** unit (`tests/unit`), **J** Java, **B** browser (`tests/e2e`, `website/tests`), **W** whole path (`tests/accounts`), **P** pictures. "By reading" means that no test shows it.


### 1 Objective

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 1.1 | No payment collection, no paid subscriptions | Implemented and verified | `AppSettings.php` locks both switches; nothing writes to `subscriptions` | S:7-access "Changing the settings"; U:accountWords "sell nothing" | - |
| 1.2 | Brand MoveNWow and its tagline | Partially implemented | account pages, mails and website say MoveNWow with the tagline | P | the app's menu, its name on the phone and the browser's title still say MotionPlay |

### 2 Mandatory development rules

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 2.1 | Fetch the latest repository state | Implemented and verified | git history: branch starts at 465a852, the newest main | by reading | - |
| 2.2 | Identify the latest integrated version with all games | Implemented and verified | git history: branch starts at 465a852, the newest main | by reading | - |
| 2.3 | Create the branch feature/account-growth-platform-v1 | Implemented and verified | git history: branch starts at 465a852, the newest main | by reading | - |
| 2.4 | Coordinate with existing integration branches | Partially implemented | `feature/commercial-edition-v1-fp7utw` starts at the same commit | `git merge-tree`, run in this audit | clashes in nine files, one more than in the first audit |
| 2.5 | Inspect main, active branches and open pull requests | Implemented and verified | REPOSITORY_AUDIT.md | by reading | - |
| 2.6 | Understand existing login, database, website, server and app | Implemented and verified | REPOSITORY_AUDIT.md | by reading | - |
| 2.7 | Reuse existing components, tables and services | Implemented and verified | dashboard, Auth, Audit, Limit, Mails, Settings, Migrations, Retention, Db all reused | by reading | - |
| 2.8 | No duplicate authentication system | Implemented and verified | team sign-in (`users`) and customer sign-in (`customers`) are two kinds of people, kept apart on purpose | by reading | - |
| 2.9 | Do not overwrite Commercial Edition | Implemented and verified | nothing on that branch was changed; licences are the fact "none" until it is merged | by reading | see 2.4 |
| 2.10 | Preserve camera pairing, motion tracking and gameplay | Implemented and verified | tracking is unchanged; `apps/server` only adds the account address to its content policy; `app.ts`, `GamePage.vue`, `HomePage.vue`, `nativeApp.ts` got account hooks | B: 185 of 186 browser tests passed on `68f3506`; the one that failed is the remote on the account page (40.47) | - |
| 2.11 | No merge without the owner's approval | Implemented and verified | draft PR #51, not merged | by reading | - |
| 2.12 | Work on without routine questions | Implemented and verified | draft PR #51, not merged | by reading | - |
| 2.13 | Ask for paid services, credentials, destructive changes, production | Implemented and verified | draft PR #51, not merged | by reading | - |
| 2.14 | Keep a persistent checklist | Implemented and verified | this file | by reading | - |
| 2.15 | Never claim unfinished things | Implemented and verified | this audit | by reading | - |

### 3 Technology architecture

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 3.1 | Vue 3 | Implemented and verified | `packages/game-kit/src/account`, `src/pages/account` | U:accountOff, accountWords; GitHub "Lint, types and unit tests" passed | - |
| 3.2 | TypeScript | Implemented and verified | `packages/game-kit/src/account`, `src/pages/account` | U:accountOff, accountWords; GitHub "Lint, types and unit tests" passed | - |
| 3.3 | Existing application components | Implemented and verified | `packages/game-kit/src/account`, `src/pages/account` | U:accountOff, accountWords; GitHub "Lint, types and unit tests" passed | - |
| 3.4 | Existing launcher and Game Kit | Implemented and verified | `packages/game-kit/src/account`, `src/pages/account` | U:accountOff, accountWords; GitHub "Lint, types and unit tests" passed | - |
| 3.5 | Android app and WebView | Implemented, physical verification pending | `android/app/src/main/java/com/astratechno/motionplay/Account*.java` | J:AccountSessionTest, AccountHttpTest, AccountPartsTest; U:nativeApp | nothing tried on a phone or TV |
| 3.6 | Android TV support | Implemented, physical verification pending | `android/app/src/main/java/com/astratechno/motionplay/Account*.java` | J:AccountSessionTest, AccountHttpTest, AccountPartsTest; U:nativeApp | nothing tried on a phone or TV |
| 3.7 | PHP 8.2 | Implemented and verified | `website/server` | S on GitHub with PHP 8.2.37 | - |
| 3.8 | MySQL | Implemented and verified | `website/server` | S on GitHub with MySQL 5.7.44 and 8.0.46, MariaDB 10.3.39 | - |
| 3.9 | REST API | Implemented and verified | `app/V1/Router.php`, migrations 004 to 007 | S:4-team (steps back and forth), 6 to 8 | - |
| 3.10 | Existing server architecture | Implemented and verified | `app/V1/Router.php`, migrations 004 to 007 | S:4-team (steps back and forth), 6 to 8 | - |
| 3.11 | Database migrations | Implemented and verified | `app/V1/Router.php`, migrations 004 to 007 | S:4-team (steps back and forth), 6 to 8 | - |
| 3.12 | Existing admin dashboard | Implemented and verified | `app/V1/Router.php`, migrations 004 to 007 | S:4-team (steps back and forth), 6 to 8 | - |
| 3.13 | Shared hosting where compatible | Blocked | `website/server/README.md`, `bin/package.mjs` | by reading | owner: never uploaded to the real hosting |
| 3.14 | HTTPS | Implemented and verified | `Router.php`, `.htaccess`, `Cookies.php` | S:6-a "Only over https", 9-u "Cookies over https" | - |
| 3.15 | SMTP e-mail delivery | Blocked | `Mailer.php` (smtp) | S:6-a against a pretend mail server | owner: mailbox. The encrypted line to a real mail server was never tried |
| 3.16 | Google OAuth and OpenID Connect | Blocked | `V1/Google.php`, `GoogleSignIn.java` | S:6-b (pretend Google) | owner: Google project, then one real try |
| 3.17 | Keep the real-time camera connection | Implemented and verified | accounts are another server and never touch the rooms of camera and screen | U:security, account "never asks while a game is on the screen" | - |
| 3.18 | Keep the login API apart from tracking and gameplay | Implemented and verified | accounts are another server and never touch the rooms of camera and screen | U:security, account "never asks while a game is on the screen" | - |
| 3.19 | No Firebase, Supabase or paid login service | Implemented and verified | no such package in any package.json or build.gradle | by reading | - |
| 3.20 | Proposed address api.movenwow.com/v1 | Blocked | answers under `/api/v1` and, with a subdomain, under `/v1` | by reading | owner: choose the address and set it up |

### 4 Authentication methods

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 4.1 | Google Sign-In | Implemented and verified | `V1/SignIn.php`, `Codes.php`, `Google.php` | S:6-a, 6-b; U:accountSignIn | - |
| 4.2 | Email OTP Sign-In | Implemented and verified | `V1/SignIn.php`, `Codes.php`, `Google.php` | S:6-a, 6-b; U:accountSignIn | - |
| 4.3 | No mobile number OTP | Implemented and verified | read: no route, button or table for it | by reading | - |
| 4.4 | No Facebook | Implemented and verified | read: no route, button or table for it | by reading | - |
| 4.5 | No Apple | Implemented and verified | read: no route, button or table for it | by reading | - |
| 4.6 | No password | Implemented and verified | read: no route, button or table for it | by reading | - |
| 4.7 | No QR login | Implemented and verified | read: no route, button or table for it | by reading | - |
| 4.8 | No other provider | Implemented and verified | read: no route, button or table for it | by reading | - |
| 4.9 | Further providers can be added later | Implemented and verified | `customer_identities.provider`; `Customers::enter` takes a proof from any provider | S:6-b "Whose account is it?" | - |
| 4.10 | New users are registered by themselves | Implemented and verified | `Customers::enter` | S:6-a "A code by e-mail", 6-b "Google in the app" | - |
| 4.11 | Existing users get their account | Implemented and verified | `Customers::enter` | S:6-a "A code by e-mail", 6-b "Google in the app" | - |
| 4.12 | No separate registration and login forms | Implemented and verified | one page `SignInPage.vue`; website `SignIn.vue` | B:"with a code, a first player, and back to the games" | - |

### 5 Login screen design

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 5.1 | Logo | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.2 | Tagline | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.3 | Friendly welcome | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.4 | Continue with Google | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.5 | E-mail field | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.6 | Continue with e-mail | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.7 | All games are free | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.8 | Terms | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.9 | Privacy policy | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.10 | Language choice | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.11 | "Ready for some fun?" | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.12 | "One account. Endless entertainment." | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.13 | "All games are free to play." | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.14 | "No subscription. No credit card required." | Implemented and verified | `SignInPage.vue`, `account/words.ts`; website `SignIn.vue` | B:e2e account, website account; U:accountWords | - |
| 5.15 | Android phones | Implemented, physical verification pending | the same pages at every size in `tests/e2e` PHONES | B:sizes in both languages; P | real devices |
| 5.16 | Tablets | Implemented, physical verification pending | the same pages at every size in `tests/e2e` PHONES | B:sizes in both languages; P | real devices |
| 5.17 | Android TV | Implemented, physical verification pending | the same pages at every size in `tests/e2e` PHONES | B:sizes in both languages; P | real devices |
| 5.18 | TV remote | Implemented, physical verification pending | the same pages at every size in `tests/e2e` PHONES | B:"on a TV with nothing but a remote"; W:"only a remote is needed" | real remote |
| 5.19 | Touch | Implemented, physical verification pending | the same pages at every size in `tests/e2e` PHONES | B:sizes in both languages; P | real devices |
| 5.20 | Desktop browsers | Implemented and verified | - | B:website "everything works with the keyboard alone", "the account fits every width" | - |
| 5.21 | Landscape and portrait | Implemented and verified | - | B:website "everything works with the keyboard alone", "the account fits every width" | - |
| 5.22 | Keyboard and mouse | Implemented and verified | - | B:website "everything works with the keyboard alone", "the account fits every width" | - |
| 5.23 | English and Tamil | Partially implemented | `words.ts` for both | U:accountWords (same gaps in both) | Tamil was not read by a native speaker |
| 5.24 | Large controls, readable text | Implemented and verified | no hand pointer on the account pages | B:e2e account | - |
| 5.25 | No gestures needed before sign-in | Implemented and verified | no hand pointer on the account pages | B:"on a TV with nothing but a remote", website "everything works with the keyboard alone" | - |

### 6 Login policy

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 6.1 | Optional login | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.2 | Mandatory login | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.3 | Guest play on | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.4 | Guest play off | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.5 | Not hard-coded | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.6 | Start: registration on | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.7 | Start: login optional | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.8 | Start: guest play on | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.9 | Start: all enabled games free | Implemented and verified | `AppSettings.php`, `Decide.php`, `decide.ts`, `app-settings.json` | S:7-access; U:accountDecide (shared cases) | - |
| 6.10 | The super administrator can change it | Implemented and verified | dashboard, App settings | S:7-access "Changing the settings" | - |
| 6.11 | Keep guest play as it was | Implemented and verified | `gate.ts`, `HomeAccount.vue` | U:account "without a server everything opens"; B:"plays as before, with one small button more" | - |
| 6.12 | Mandatory login never interrupts a game | Implemented and verified | decisions are made on the menu only | U:account "never asks while a game is on the screen" | - |
| 6.13 | Clear words before sign-in is asked for | Implemented and verified | `SignInPage.vue` | B:"everybody has to sign in: then that page is the first one" | - |

### 7 Google Sign-In

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 7.1 | Native Android flow | Implemented, physical verification pending | `GoogleSignIn.java`, Credential Manager 1.6.0, googleid 1.2.1 | U:accountTransport; the class itself has no test | never run against Google or on a device |
| 7.2 | Credential Manager | Implemented, physical verification pending | `GoogleSignIn.java`, Credential Manager 1.6.0, googleid 1.2.1 | U:accountTransport; the class itself has no test | never run against Google or on a device |
| 7.3 | Not inside a WebView | Implemented, physical verification pending | `GoogleSignIn.java`, Credential Manager 1.6.0, googleid 1.2.1 | U:accountTransport; the class itself has no test | never run against Google or on a device |
| 7.4 | Safe native-to-web messages | Implemented, physical verification pending | `GoogleSignIn.java`, Credential Manager 1.6.0, googleid 1.2.1 | U:accountTransport; the class itself has no test | never run against Google or on a device |
| 7.5 | Check Android TV separately | Implemented, physical verification pending | `GoogleSignIn.java` asks for Android 14 and new Play services on TVs | none | never run against Google or on a device |
| 7.6 | OAuth flow for browsers | Implemented and verified | `Google.php`, redirect flow | S:6-b "Google in a browser" | - |
| 7.7 | State, nonce and PKCE | Implemented and verified | `Google.php`, redirect flow | S:6-b "Google in a browser" | - |
| 7.8 | Verify tokens on the server | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.9 | Signature | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.10 | Issuer | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.11 | Audience | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.12 | Expiry | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.13 | Nonce | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.14 | E-mail verified | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.15 | Use Google's `sub` | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.16 | Never trust the client's profile | Implemented and verified | `Google.php`, `GoogleKeys.php` | S:6-b "Tokens that are not good", "Google's keys" | - |
| 7.17 | Keep subject | Implemented and verified | `customers`, `customer_identities` | S:6-b | - |
| 7.18 | Keep verified address | Implemented and verified | `customers`, `customer_identities` | S:6-b | - |
| 7.19 | Keep name | Implemented and verified | `customers`, `customer_identities` | S:6-b | - |
| 7.20 | Keep picture (optional) | Implemented and verified | `customers`, `customer_identities` | S:6-b | - |
| 7.21 | Keep provider | Implemented and verified | `customers`, `customer_identities` | S:6-b | - |
| 7.22 | Keep last use | Implemented and verified | `customers`, `customer_identities` | S:6-b | - |
| 7.23 | No unnecessary permissions | Implemented and verified | scope is `openid email profile` | S:6-b | - |
| 7.24 | Basic identity only | Implemented and verified | scope is `openid email profile` | S:6-b | - |
| 7.25 | E-mail code when Google is missing on a TV | Implemented and verified | e-mail is always there; no Google button without support | U:accountTransport; B:"plays as before" (no Google button unless the server offers it); J:AccountPartsTest | - |
| 7.26 | Write down console, clients, origins, redirects, fingerprints | Implemented and verified | GOOGLE_SIGNIN_SETUP.md | by reading | the owner has to do it |
| 7.27 | No OAuth secrets in the repository | Implemented and verified | `config/accounts.json` holds public values only | U:accountOff "no secret beside it"; S:6-f | - |

### 8 Email OTP

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 8.1 | 1 Enter address | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.2 | 2 Server checks it | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.3 | 3 Secure random code | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.4 | 4 Protected form kept | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.5 | 6 Code screen | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.6 | 7 Enter code | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.7 | 8 Server checks the code | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.8 | 9 Create or find the account | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.9 | 10 Make a session | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.10 | 11 On to the games | Implemented and verified | `Codes.php`, `SignIn.php` | S:6-a; U:accountSignIn | - |
| 8.11 | 5 Send by SMTP | Blocked | `Mailer.php` | S:6-a with a pretend mail server | owner: mailbox. The encrypted line to a real mail server was never tried |
| 8.12 | Ends after 5 minutes | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.13 | Again after 60 seconds | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.14 | 5 tries | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.15 | Limits for address, device and network | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.16 | Used once | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.17 | Keyed one-way code | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.18 | No plain code kept | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.19 | A new code ends the old one | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.20 | Atomic, no replay | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.21 | No account enumeration | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.22 | Never in a log | Implemented and verified | `accounts.codes` in `config.sample.php` | S:6-a "Limits for codes", "wrong, late, many at once" | - |
| 8.23 | Paste | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.24 | Fields go on by themselves | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.25 | Countdown | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.26 | Change address | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.27 | Wrong code | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.28 | Ended code | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.29 | No network | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.30 | Mail failed | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |
| 8.31 | Too many requests | Implemented and verified | `SignInPage.vue`, `signIn.ts` | U:accountSignIn; B:"a code can be pasted", "says in plain words what went wrong" | - |

### 9 Email templates

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 9.1 | Sign-in code | Implemented and verified | `Letters.php`, samples in `docs/.../letters/` | S:6-d "Mails to customers" (every kind, both languages) | - |
| 9.2 | Welcome | Implemented and verified | `Letters.php`, samples in `docs/.../letters/` | S:6-d "Mails to customers" (every kind, both languages) | - |
| 9.3 | New device | Implemented and verified | `Letters.php`, samples in `docs/.../letters/` | S:6-d "Mails to customers" (every kind, both languages) | - |
| 9.4 | Security notice | Implemented and verified | `Letters.php`, samples in `docs/.../letters/` | S:6-d "Mails to customers" (every kind, both languages) | - |
| 9.5 | Account deletion | Implemented and verified | `Letters.php`, samples in `docs/.../letters/` | S:6-d "Mails to customers" (every kind, both languages) | - |
| 9.6 | Professional and responsive | Implemented and verified | `Letters.php`, samples in `docs/.../letters/` | S:6-d "Mails to customers" (every kind, both languages) | - |
| 9.7 | Suggested sender hello@movenwow.com | Implemented and verified | EMAIL_OTP_SETUP.md, `mail.from` | by reading; S:6-f | - |
| 9.8 | SMTP through environment variables | Implemented and verified | `.env.example`, `Config.php` | S:6-f | - |
| 9.9 | SPF, DKIM, DMARC | Blocked | EMAIL_OTP_SETUP.md step 3 | - | owner: DNS |
| 9.10 | Write down the set-up | Implemented and verified | EMAIL_OTP_SETUP.md | by reading | - |
| 9.11 | Do not assume credentials exist | Implemented and verified | EMAIL_OTP_SETUP.md | by reading | - |
| 9.12 | Development-only test transport | Implemented and verified | `mail.how = file` only with `allow_http` | S:6-a | - |
| 9.13 | No fixed test code in production | Implemented and verified | there is no fixed code anywhere | S:6-a | - |

### 10 Identity and duplicates

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 10.1 | One account for code and Google | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.2 | Normalise addresses | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.3 | Unique identities | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.4 | Several identities for one user | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.5 | Prove ownership before linking | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.6 | Never link an unverified address | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.7 | No takeover by linking | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.8 | Registrations at the same moment | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.9 | Keep a trail of linking | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.10 | Ask for proof by a trusted way when unsure | Implemented and verified | `Customers.php` | S:6-a "The same mailbox", "many at once"; 6-b "Whose account is it?" | - |
| 10.11 | Keep progress and entitlements | Implemented and verified | one account row stays, so players and grants stay with it | S:6-b | - |

### 11 Account information

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 11.1 | User id | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.2 | Verified address | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.3 | Status | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.4 | Registration date | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.5 | Last sign-in | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.6 | Name (optional) | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.7 | Picture (optional, from Google, can be removed) | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.8 | Language | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.9 | Country | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.10 | News preference | Implemented and verified | `customers`, `Account.php` | S:6-d "The account" | - |
| 11.11 | No mobile number | Implemented and verified | no such column | S:6-d export holds only what is listed | - |
| 11.12 | No home address | Implemented and verified | no such column | S:6-d export holds only what is listed | - |
| 11.13 | No exact birth date | Implemented and verified | no such column | S:6-d export holds only what is listed | - |
| 11.14 | No gender | Implemented and verified | no such column | S:6-d export holds only what is listed | - |
| 11.15 | No government id | Implemented and verified | no such column | S:6-d export holds only what is listed | - |
| 11.16 | No precise place | Implemented and verified | no such column | S:6-d export holds only what is listed | - |
| 11.17 | No camera pictures | Implemented and verified | no such column | S:6-d export holds only what is listed | - |
| 11.18 | For adults and guardians | Implemented and verified | `SignInPage.vue`, website `SignIn.vue` | U:accountPages "signing in says for whom an account is"; B:"plays as before" | - |
| 11.19 | Children need no account | Implemented and verified | players need no address | S:8-1 | - |

### 12 Sessions

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 12.1 | Short access token | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.2 | Changing refresh token | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.3 | Safe expiry | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.4 | Revocation | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.5 | Sign out here | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.6 | Sign out everywhere | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.7 | Recovery after a lost answer | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.8 | Session per device | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.9 | Reuse detection | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.10 | Suspension | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.11 | Only hashes on the server | Implemented and verified | `Sessions.php`, `Cookies.php` | S:6-c | - |
| 12.12 | Account deletion ends sessions | Implemented and verified | `Customers::delete` | S:6-d "Deleting the account" | - |
| 12.13 | Android Keystore | Implemented, physical verification pending | `TokenVault.java` | J:AccountSessionTest tests the keeping around it, not the Keystore | Keystore on real phones and boxes |
| 12.14 | No tokens in WebView storage | Implemented and verified | tokens are taken out before the page sees an answer | J:AccountSessionTest; U:accountTransport "never sees a token" | - |
| 12.15 | No credentials for game scripts | Implemented and verified | tokens are taken out before the page sees an answer | J:AccountSessionTest; U:accountTransport "never sees a token" | - |
| 12.16 | Secure HttpOnly SameSite cookies | Implemented and verified | `Cookies.php`, `Caller.php` | S:9-u "Cookies over https" (new: until now no test looked at `Secure` and `__Host-`), 6-a, 6-c | - |
| 12.17 | CSRF protection | Implemented and verified | `Cookies.php`, `Caller.php` | S:6-a, 6-c "Pages of other websites" | - |

### 13 Devices

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 13.1 | Random installation number | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.2 | Id | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.3 | Name | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.4 | Category | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.5 | System | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.6 | App version | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.7 | First sign-in | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.8 | Last active | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.9 | Session status | Implemented and verified | `customer_devices`, `Customers.php` | S:6-d "Devices"; J:AccountPartsTest | - |
| 13.10 | Android phone | Implemented, physical verification pending | `DeviceKind.java`, `devices.json` | J:AccountPartsTest | whether real devices are named rightly |
| 13.11 | Android tablet | Implemented, physical verification pending | `DeviceKind.java`, `devices.json` | J:AccountPartsTest | whether real devices are named rightly |
| 13.12 | Android TV | Implemented, physical verification pending | `DeviceKind.java`, `devices.json` | J:AccountPartsTest | whether real devices are named rightly |
| 13.13 | Android TV box | Implemented, physical verification pending | `DeviceKind.java`, `devices.json` | J:AccountPartsTest | whether real devices are named rightly |
| 13.14 | Desktop browser | Implemented and verified | `DeviceKind.java`, `devices.json` | S:6-b "Google in a browser"; U:accountWords; W; J:AccountPartsTest | - |
| 13.15 | Mobile browser | Implemented, physical verification pending | `DeviceKind.java`, `devices.json` | U:accountWords; P (phone sizes in Chromium) | a real phone browser |
| 13.16 | Others | Implemented and verified | `DeviceKind.java`, `devices.json` | S:6-b "Google in a browser"; U:accountWords; W; J:AccountPartsTest | - |
| 13.17 | No fingerprinting | Implemented and verified | read: a random number only | by reading | - |
| 13.18 | No IMEI, MAC or serial number | Implemented and verified | read: a random number only | by reading | - |
| 13.19 | See devices | Implemented and verified | `DevicesPage.vue`, website devices part | S:6-d; B:"a device is renamed, and another one signed out" | - |
| 13.20 | Rename | Implemented and verified | `DevicesPage.vue`, website devices part | S:6-d; B:"a device is renamed, and another one signed out" | - |
| 13.21 | Revoke one | Implemented and verified | `DevicesPage.vue`, website devices part | S:6-d; B:"a device is renamed, and another one signed out" | - |
| 13.22 | Sign out from afar | Implemented and verified | `DevicesPage.vue`, website devices part | S:6-d; B:"a device is renamed, and another one signed out" | - |
| 13.23 | No device limit during the free launch | Implemented and verified | nothing limits devices | S:6-c "twelve windows refresh at once" | - |
| 13.24 | Limits configurable by plan | Partially implemented | `Plans::limit`, plan `config` | S:7-access | the server keeps a number, nothing counts it, and the dashboard does not offer it. Nothing is missing for the free launch |

### 14 Offline

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 14.1 | Internet only for the first sign-in | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.2 | Signed-in people play offline | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.3 | Guests play offline | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.4 | Progress kept on the device | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.5 | Queue | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.6 | Sends later | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.7 | No duplicate rounds | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.8 | A failed refresh never stops a game | Implemented and verified | `account.ts`, `gate.ts`, `queue.ts`, `progress/` | U:account, accountQueue, accountRounds, accountProgress; B:"without internet every game still opens" | - |
| 14.9 | Duplicate achievements | Implemented and verified | `progress/sync.ts`, `Progress.php` | U:account "sent once with their day", accountLocker; S:8-2 | - |
| 14.10 | Tell server and camera connection apart | Implemented and verified | `words.ts` | U:accountWords "the account server and the phone camera are not mixed up" | - |
| 14.11 | Signed document | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.12 | User id | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.13 | Device id | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.14 | Version | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.15 | Games and features | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.16 | Issued | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.17 | Ends | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.18 | Signature | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.19 | Days configurable | Implemented and verified | `OfflinePaper.php`, `paper.ts` | S:7-access "The signed document"; U:accountPaper | - |
| 14.20 | No private key in the app | Implemented and verified | only the public half in the app | S:7-access; U:accountOff | - |
| 14.21 | Write down that revoking waits for internet | Implemented and verified | OFFLINE_ACCESS.md "What it cannot do" | by reading | - |

### 15 Player profiles

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 15.1 | Nickname | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.2 | Preset avatar | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.3 | Age group | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.4 | No address needed | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.5 | No birth date | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.6 | Add | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.7 | Edit | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.8 | Switch | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.9 | Delete | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.10 | Guest | Implemented and verified | `Players.php`, `PlayersPage.vue`, website `PlayerForm.vue` | S:8-1; B:"each player has records of their own"; U:accountWords | - |
| 15.11 | Preferred language | Partially implemented | `players` table and contract | S:8-1 | no page asks and no game reads them |
| 15.12 | Difficulty | Partially implemented | `players` table and contract | S:8-1 | no page asks and no game reads them |
| 15.13 | Accessibility settings | Partially implemented | `players` table and contract | S:8-1 | no page asks and no game reads them |
| 15.14 | High scores | Implemented and verified | `progress/adapters.ts`, `player_progress` | S:8-2; U:accountLocker, accountAdapters | - |
| 15.15 | Game progress | Implemented and verified | `progress/adapters.ts`, `player_progress` | S:8-2; U:accountLocker, accountAdapters | - |
| 15.16 | Achievements | Implemented and verified | `progress/achievements.ts`, `player_achievements` | U:account, accountLocker, accountPages; B:"a career’s achievements stand with the player"; S:8-2 | Motion Warriors and Ring Rivals only |
| 15.17 | Limits configurable | Implemented and verified | plan limit, 50 as shipped | S:8-1 "So many players" | - |
| 15.18 | No unnecessary limits now | Implemented and verified | plan limit, 50 as shipped | S:8-1 "So many players" | - |
| 15.19 | Children's information handled by the law | Partially implemented | no code for account or device with a child’s figures; never asked about figures | S:8-3 "Customers and children"; U:account "never asks a child" | owner: a lawyer has to look at the rules for children |

### 16 Game catalogue

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 16.1 | Skybound | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.2 | Wall Volley | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.3 | Six Ball Challenge | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.4 | Brain Jump | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.5 | Dance Twin | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.6 | Paint Your World | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.7 | Motion Warriors | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.8 | Ring Rivals | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.9 | Real ids from the repository | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.10 | No duplicate ids | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.11 | Id | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.12 | Name | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.13 | Slug | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.14 | Description | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.15 | Category | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.16 | Enabled | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.17 | Access class | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.18 | Minimum version | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.19 | Order | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.20 | Devices | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.21 | Release status | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.22 | Created and updated | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.23 | App and server agree | Implemented and verified | `games` in migration 005, `website/contracts/games.json` | U:gameCatalogue; S:7-access | - |
| 16.24 | New games without a new database design | Implemented and verified | a row in `games`, no change of tables | S:9-u "A ninth game" (new: no test had added one) | - |

### 17 Free Plan

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 17.1 | Code free | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.2 | Name Free | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.3 | Price zero (no price exists anywhere) | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.4 | No billing | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.5 | No end | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.6 | No subscription | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.7 | All enabled games | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.8 | Given to every new customer | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.9 | Old accounts moved safely | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |
| 17.10 | No payment needed | Implemented and verified | `plans`, `customer_plans`, `Customers.php` | S:7-access "Who may play" | - |

### 18 Future subscriptions

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 18.1 | Free | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.2 | Individual | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.3 | Family | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.4 | School | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.5 | Studio | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.6 | Event | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.7 | Commercial | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.8 | Enterprise | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.9 | None of the paid ones active | Implemented and verified | `Plans::KINDS` | S:7-access "plans, groups, settings" | - |
| 18.10 | Monthly | Partially implemented | column `subscriptions.period` | S:7-access simulates a subscription | nothing writes it, on purpose |
| 18.11 | Annual | Partially implemented | column `subscriptions.period` | S:7-access simulates a subscription | nothing writes it, on purpose |
| 18.12 | Lifetime | Implemented and verified | `grants` with and without an end | S:7-access "Groups and what is given" | - |
| 18.13 | Trial (a grant with an end) | Implemented and verified | `grants` with and without an end | S:7-access "Groups and what is given" | - |
| 18.14 | Promotional | Implemented and verified | `grants` with and without an end | S:7-access "Groups and what is given" | - |
| 18.15 | Complimentary | Implemented and verified | `grants` with and without an end | S:7-access "Groups and what is given" | - |
| 18.16 | Single games | Implemented and verified | `grants` with and without an end | S:7-access "Groups and what is given" | - |
| 18.17 | Single features | Implemented and verified | `grants` with and without an end | S:7-access "Groups and what is given" | - |
| 18.18 | Device limits | Partially implemented | `Plans::limit`, plan `config` | S:7-access | the server keeps a number, nothing counts it, and the dashboard does not offer it. Nothing is missing for the free launch |
| 18.19 | Player limits | Implemented and verified | plan `config` | S:8-1 | - |
| 18.20 | Commercial rights | Implemented and verified | feature `commercial_use` | S:7-access; U:accountDecide "gives no right to earn money" | - |
| 18.21 | Billing apart from access | Implemented and verified | `Decide.php` never reads payments | S:7-access | - |
| 18.22 | No payment needed for free or given access | Implemented and verified | `Decide.php` never reads payments | S:7-access | - |

### 19 Entitlement engine

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 19.1 | One mechanism for all games and features | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.2 | canAccessGame | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.3 | canAccessFeature | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.4 | getEffectiveEntitlements | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.5 | refreshEntitlements | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.6 | getAccessDecision | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.7 | Allowed | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.8 | Denied | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.9 | Disabled | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.10 | Update required | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.11 | Sign-in required | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.12 | Subscription required | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.13 | Licence expired | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.14 | Device unsupported | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.15 | Reasons in words and as codes | Implemented and verified | `Decide.php` with `Access.php`; `decide.ts` with `gate.ts` | S:7-access; U:accountDecide, 116 shared cases, the same file for both | - |
| 19.16 | No checks inside games | Implemented and verified | no check in `apps/web/src/games` | U:gameCatalogue; read | - |
| 19.17 | Not only in the app | Implemented and verified | server checks players, progress, grants | S:7-access, 8-1, 8-2 | - |
| 19.18 | Server protects its own resources | Implemented and verified | server checks players, progress, grants | S:7-access, 8-1, 8-2 | - |
| 19.19 | Write down the limits of protection on the device | Implemented and verified | ENTITLEMENT_ENGINE.md, OFFLINE_ACCESS.md | by reading | - |

### 20 Evaluation rules

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 20.1 | 1 App version | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.2 | 2 Account and device | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.3 | 3 Game enabled | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.4 | 4 Device fits | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.5 | 5 Sign-in policy | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.6 | 6 Subscriptions on or off | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.7 | 7 Grants, plans, licences | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.8 | 8 The decision | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.9 | Off: every enabled game is free | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.10 | Off: premium does not block | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.11 | Off: no subscription needed | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.12 | On: free games stay | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.13 | On: premium needs a right | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.14 | On: promotional and grandfathered access holds | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.15 | On: commercial use is judged apart | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.16 | A disabled game stays closed with any plan | Implemented and verified | `Decide.php`, `decide.ts` | S:7-access shared cases; U:accountDecide "asks in the right order" | - |
| 20.17 | Off: no checkout | Implemented and verified | no such page or word | U:accountWords "sell nothing" | - |

### 21 Remote configuration

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 21.1 | registration_enabled | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.2 | login_required | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.3 | guest_play_enabled | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.4 | subscription_enabled | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.5 | payment_enabled | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.6 | all_games_free | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.7 | maintenance_mode | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.8 | commercial_license_required | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.9 | minimum_app_version | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.10 | analytics_enabled | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.11 | The licence setting is no lasting right | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.12 | Fetched at start | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.13 | Last good one kept | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.14 | Refreshed now and then | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.15 | Offline fallback | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.16 | Schema checked | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.17 | Versions | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.18 | Changes recorded | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.19 | Rollback | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.20 | Contradictions refused | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |
| 21.21 | Never interrupts a game | Implemented and verified | `account.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "signed out from elsewhere in the middle of a game" | - |
| 21.22 | No simple switch to paid plans | Implemented and verified | `app-settings.json`, `AppSettings.php`, `settings.ts` | S:7-access; U:accountDecide "remote settings" | - |

### 22 Dashboard

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 22.1 | Game catalogue | Implemented and verified | `Desk/Games.php`, `Desk/News.php`, `Desk/Figures.php` | S:7-access, 8-4, 8-5 | - |
| 22.2 | Game access | Implemented and verified | `Desk/Games.php`, `Desk/News.php`, `Desk/Figures.php` | S:7-access, 8-4, 8-5 | - |
| 22.3 | Plans | Implemented and verified | `Desk/Games.php`, `Desk/News.php`, `Desk/Figures.php` | S:7-access, 8-4, 8-5 | - |
| 22.4 | Usage analytics | Implemented and verified | `Desk/Games.php`, `Desk/News.php`, `Desk/Figures.php` | S:7-access, 8-4, 8-5 | - |
| 22.5 | Announcements | Implemented and verified | `Desk/Games.php`, `Desk/News.php`, `Desk/Figures.php` | S:7-access, 8-4, 8-5 | - |
| 22.6 | Remote configuration | Implemented and verified | `Desk/Games.php`, `Desk/News.php`, `Desk/Figures.php` | S:7-access, 8-4, 8-5 | - |
| 22.7 | Overview | Implemented and verified | the dashboard that was there before | S:4-team | - |
| 22.8 | Audit logs | Implemented and verified | the dashboard that was there before | S:4-team | - |
| 22.9 | Use the existing dashboard | Implemented and verified | the dashboard that was there before | S:4-team | - |
| 22.10 | Use existing roles | Implemented and verified | the dashboard that was there before | S:4-team | - |
| 22.11 | Customers | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1, 9-t; W team; P | - |
| 22.12 | Player profiles | Partially implemented | number of players on the page of a customer and in Figures | S:9-1 "never a player’s name" | no page with the players themselves, on purpose: names and ages belong to the family |
| 22.13 | Devices | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1, 9-t; W team; P | - |
| 22.14 | Entitlements of a customer | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1, 9-t; W team; P | - |
| 22.15 | Application versions | Implemented and verified | two lines on the overview lead to the pages | S:9-u "Where to look", 8-4, 6-e | - |
| 22.16 | Security | Implemented and verified | two lines on the overview lead to the pages | S:9-u "Where to look", 8-4, 6-e | - |
| 22.17 | Strong administrator sign-in | Implemented and verified | `Desk/Step.php`, `Totp` | S:6-e | - |
| 22.18 | Customers never reach the dashboard | Implemented and verified | other cookies and other tables than the team's | S:4-team (no page without a team session), 7-access roles | - |

### 23 Customer management

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 23.1 | Search | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.2 | Filter by date | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.3 | Filter by status | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.4 | Filter by provider | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.5 | See devices | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.6 | See gameplay figures | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.7 | See plan | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.8 | See access | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.9 | Suspend | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.10 | Restore | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.11 | Revoke sessions | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.12 | Give promotional access | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.13 | Give complimentary access | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.14 | Export reports | Implemented and verified | `CustomerBook::export` | S:9-1 "export and deletion" | one customer at a time, as JSON. There is no list of all customers to take away |
| 23.15 | Handle deletion | Implemented and verified | `Desk/Players.php`, `CustomerBook.php` | S:9-1 (each filter, each button, each role), 9-t; W team "paused and opened again" | - |
| 23.16 | No tokens shown | Implemented and verified | tokens and codes exist only as one-way codes | S:6-a, 6-c | - |
| 23.17 | No codes to be had | Implemented and verified | tokens and codes exist only as one-way codes | S:6-a, 6-c | - |
| 23.18 | Audit log of sensitive actions | Implemented and verified | `audit`, page "Activity" | S:9-1, 9-2, 9-t (also many at once) | - |

### 24 Game access page

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 24.1 | Name | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.2 | Enabled | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.3 | Free or premium | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.4 | Devices | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.5 | Minimum version | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.6 | Order | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.7 | Effective availability | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.8 | Last change | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.9 | Set free | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.10 | Set premium | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.11 | Switch off | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.12 | Temporary promotion | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.13 | Early access | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.14 | Preview of the effect | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.15 | Confirm before taking access away | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |
| 24.16 | Says that premium stays free now | Implemented and verified | `Desk/Games.php` | S:7-access "The dashboard: games" | - |

### 25 Founding members

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 25.1 | Grandfathered access | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.2 | Longer free access | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.3 | Promotional access | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.4 | Badge | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.5 | Lifetime access to chosen games | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.6 | No promise by itself | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.7 | Group by date | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.8 | Group by campaign | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.9 | Group by beta (a group like any other) | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.10 | Group by hand | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.11 | Apart from subscriptions | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.12 | End dates and rules | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.13 | Kept when plans change | Implemented and verified | `Cohorts.php`, `Grants.php` | S:7-access "Groups and what is given" | - |
| 25.14 | Introductory pricing | Partially implemented | plan `config` only | - | no place for a price, as there are no prices |

### 26 Progress

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 26.1 | Best scores | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.2 | History of rounds | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.3 | Device and cloud | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.4 | Works with each game's own saves | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.5 | Local progress not replaced | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.6 | Offers to take over a guest's progress | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.7 | Never overwrites cloud progress silently | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.8 | Fixed rules for conflicts | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.9 | Unique event ids | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.10 | Never deleted when a game becomes premium | Implemented and verified | `Join.php`, `Progress.php`, `progress/*.ts` | S:8-2; U:accountProgress, accountLocker, accountAdapters; shared `progress.json` | - |
| 26.11 | Achievements | Implemented and verified | `progress/achievements.ts`, `player_achievements` | U:account, accountLocker, accountPages; B:"a career’s achievements stand with the player"; S:8-2 | Motion Warriors and Ring Rivals only |
| 26.12 | Unlocked cosmetic items | Partially implemented | follow from the saved numbers in Motion Warriors and Ring Rivals | U:accountAdapters | no list of their own; other games have none |
| 26.13 | Game preferences | Implemented and verified | `adapters.ts` WAYS | U:accountAdapters, accountLocker | - |
| 26.14 | Difficulty settings (Motion Warriors) | Implemented and verified | `adapters.ts` WAYS | U:accountAdapters, accountLocker | - |

### 27 Usage analytics

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 27.1 | Started | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.2 | Completed | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.3 | Exited | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.4 | Duration | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.5 | Game id | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.6 | App version | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.7 | Device category | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.8 | Anonymous or allowed code | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.9 | Camera success or failure | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.10 | Tracking interruptions | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.11 | Loading time | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.12 | Performance summary | Implemented and verified | `usage.ts`, `rounds.ts`, `hooks.ts` | U:accountRounds, accountQueue, account; S:8-3 | - |
| 27.13 | Difficulty | Implemented and verified | `game.setLevel`, `rounds.ts` | U:account "a level goes along only where the game has one", accountRounds; S:8-3 | Skybound and Motion Warriors say one |
| 27.14 | Application errors | Implemented and verified | `errors.ts`, `main.ts`, `GamePage.vue` | U:account "errors go out as a short word", accountRounds; S:8-3 | - |
| 27.15 | No camera frames | Implemented and verified | closed list `usage.json` | S:8-3 "What is taken"; U:accountQueue "lets through what the contract lists" | - |
| 27.16 | No faces | Implemented and verified | closed list `usage.json` | S:8-3 "What is taken"; U:accountQueue "lets through what the contract lists" | - |
| 27.17 | No sound | Implemented and verified | closed list `usage.json` | S:8-3 "What is taken"; U:accountQueue "lets through what the contract lists" | - |
| 27.18 | No body points | Implemented and verified | closed list `usage.json` | S:8-3 "What is taken"; U:accountQueue "lets through what the contract lists" | - |
| 27.19 | No videos | Implemented and verified | closed list `usage.json` | S:8-3 "What is taken"; U:accountQueue "lets through what the contract lists" | - |
| 27.20 | No place | Implemented and verified | closed list `usage.json` | S:8-3 "What is taken"; U:accountQueue "lets through what the contract lists" | - |
| 27.21 | Nothing unnecessary | Implemented and verified | closed list `usage.json` | S:8-3 "What is taken"; U:accountQueue "lets through what the contract lists" | - |
| 27.22 | Not on each frame | Implemented and verified | once for each round | U:accountRounds, accountQueue | - |
| 27.23 | Added up on the device | Implemented and verified | once for each round | U:accountRounds, accountQueue | - |
| 27.24 | Sent in batches | Implemented and verified | once for each round | U:accountRounds, accountQueue | - |
| 27.25 | Configurable sampling and retention | Partially implemented | `accounts.figuresDays` in `config.php` | S:8-3 (the days) | the days can be set; nothing is sampled. About four events a round, so this can wait |
| 27.26 | Consent | Implemented and verified | `HomeAccount.vue`, `PrivacyPage.vue`, `Usage.php` | B:"is asked once about usage figures"; U:account (four tests); S:8-3, 9-security | - |
| 27.27 | Stricter for children | Implemented and verified | `Usage.php` | S:8-3 "Customers and children" | - |

### 28 Figures page

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 28.1 | Registered customers | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.2 | New today | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.3 | By day | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.4 | By month | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.5 | Daily active | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.6 | Weekly active | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.7 | Monthly active | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.8 | Active devices | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.9 | Sessions | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.10 | Average duration | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.11 | Most played | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.12 | Completion | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.13 | Returning | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.14 | Day 1 | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.15 | Day 7 | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.16 | Day 30 | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.17 | Versions | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.18 | Device kinds | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.19 | Camera failures | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.20 | Today | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.21 | Yesterday | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.22 | 7 days | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.23 | 30 days | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.24 | Own range | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.25 | Definitions | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.26 | Accounts, players, devices and guests apart | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.27 | Not called people | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.28 | No invented figures | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.29 | Labelled test data only in development | Implemented and verified | `Figures.php`, `Desk/Figures.php` | S:8-4 (each figure against rows counted by hand) | - |
| 28.30 | Crash and error trends | Implemented and verified | `Figures::errors` | S:8-4; U:account | - |

### 29 Offline queue

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 29.1 | Kept on the device | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.2 | Unique ids | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.3 | Exponential wait | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.4 | Batches | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.5 | No double counting | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.6 | Limited space | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.7 | Old ones dropped | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.8 | Consent changes | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.9 | No harm to gameplay | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.10 | Start never waits | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |
| 29.11 | No endless retry of refused ones | Implemented and verified | `queue.ts` | U:accountQueue; S:8-3 | - |

### 30 Announcements

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 30.1 | New games | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.2 | App updates | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.3 | Maintenance | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.4 | Promotions | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.5 | Future subscriptions (held back while off) | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.6 | Security messages | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.7 | To all | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.8 | By version | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.9 | By device | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.10 | By language | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.11 | By group | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.12 | By plan | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.13 | Start and end | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.14 | Not during a game | Implemented and verified | `News.php`, `Desk/News.php`, `news.ts` | S:8-5; U:accountWords; B:"one announcement, closed for good" | - |
| 30.15 | Marketing mail needs consent | Implemented and verified | nothing sends marketing mail | by reading; S:6-d keeps the choice | - |

### 31 Database

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 31.1 | users (customers) | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.2 | user_identities | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.3 | auth_challenges | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.4 | user_sessions and tokens | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.5 | user_devices | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.6 | player_profiles (players) | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.7 | games | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.8 | plans | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.9 | user_plan_assignments | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.10 | plan_games | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.11 | plan_features | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.12 | user_entitlements (grants) | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.13 | game_sessions (play_sessions) | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.14 | player_game_progress | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.15 | player_achievements | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.16 | analytics_events (usage_events) | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.17 | app_settings (app_config) | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.18 | announcements | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.19 | audit_logs (audit) | Implemented and verified | migrations 004 to 007, names as in this repository | S:6-a to 8-5 use every table | - |
| 31.20 | Future-compatible | Implemented and verified | `subscriptions`, empty | S:7-access "and nothing about a payment" | - |
| 31.21 | No made-up subscriptions | Implemented and verified | `subscriptions`, empty | S:7-access "and nothing about a payment" | - |
| 31.22 | Foreign keys | Implemented and verified | - | S:4-team, 2-quick take every step back and forth; parallel tests in 6 to 8 | - |
| 31.23 | Unique keys | Implemented and verified | - | S:4-team, 2-quick take every step back and forth; parallel tests in 6 to 8 | - |
| 31.24 | Transactions | Implemented and verified | - | S:4-team, 2-quick take every step back and forth; parallel tests in 6 to 8 | - |
| 31.25 | UTC | Implemented and verified | - | S:4-team, 2-quick take every step back and forth; parallel tests in 6 to 8 | - |
| 31.26 | Safe migrations | Implemented and verified | - | S:4-team, 2-quick take every step back and forth; parallel tests in 6 to 8 | - |
| 31.27 | Indexes | Implemented and verified | migrations 004 to 007 | S:8-4 "Quick with many people"; SERVER_SPEED.md: 20,000 customers, 500,000 events | - |
| 31.28 | Way back written down | Implemented and verified | `migrations/back/`, DEPLOYMENT_GUIDE.md | S:4-team "Steps back"; tried in this audit: the server of `main` on the new tables | - |
| 31.29 | No unnecessary duplication | Implemented and verified | DATABASE_SCHEMA.md | by reading | - |

### 32 API contracts

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 32.1 | POST auth/email/request | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.2 | POST auth/email/verify | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.3 | POST auth/google | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.4 | POST auth/refresh | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.5 | POST auth/logout | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.6 | POST auth/logout-all | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.7 | GET account | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.8 | PATCH account | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.9 | DELETE account | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.10 | GET account/devices | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.11 | DELETE account/devices/{id} | Implemented and verified | `V1/SignIn.php`, `Account.php` | S:6-a to 6-d | - |
| 32.12 | GET profiles | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.13 | POST profiles | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.14 | PATCH profiles/{id} | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.15 | DELETE profiles/{id} | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.16 | GET games | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.17 | GET entitlements | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.18 | GET config | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.19 | GET plans | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.20 | GET progress | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.21 | POST progress/sync | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.22 | POST game-sessions | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.23 | POST analytics/batch | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.24 | GET announcements | Implemented and verified | `V1/Players.php`, `Access.php`, `Progress.php`, `Usage.php`, `News.php` | S:7-access, 8-1 to 8-5 | - |
| 32.25 | GET admin/customers | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.26 | GET admin/customers/{id} | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.27 | PATCH admin/customers/{id} | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.28 | GET admin/games | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.29 | PATCH admin/games/{id} | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.30 | GET admin/plans | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.31 | GET admin/analytics | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.32 | GET admin/settings | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.33 | PATCH admin/settings | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.34 | GET admin/audit-logs | Implemented and verified | `V1/AdminApi.php` | S:9-2 (each address with each role), 9-t | - |
| 32.35 | Consistent answers, checks, paging, error codes | Implemented and verified | `Router.php`, `Refused.php` | S:6 to 8 | - |
| 32.36 | Documented | Implemented and verified | API_CONTRACTS.md, in the repository's own style, not OpenAPI | by reading | - |

### 33 Deletion and privacy

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 33.1 | Inside the app | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.2 | On the website | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.3 | Proof before deletion | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.4 | Clear confirmation | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.5 | Sessions ended | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.6 | Identities gone | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.7 | Players gone | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.8 | Rounds gone or without a name | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.9 | Personal data gone | Implemented and verified | `Customers::delete`, `DeletePage.vue`, website `DeleteAccountPage.vue` | S:6-d; B:"the account is deleted with a code", website deletion | - |
| 33.10 | Exceptions written down | Implemented and verified | PRIVACY_AND_SECURITY.md | by reading | how long `customer_deletions` stays is for the lawyer |
| 33.11 | Analytics choice | Implemented and verified | `PrivacyPage.vue`, website | S:6-d; B:"name, country, privacy" | - |
| 33.12 | News choice | Implemented and verified | `PrivacyPage.vue`, website | S:6-d; B:"name, country, privacy" | - |
| 33.13 | Profile | Implemented and verified | `PrivacyPage.vue`, website | S:6-d; B:"name, country, privacy" | - |
| 33.14 | Devices | Implemented and verified | `PrivacyPage.vue`, website | S:6-d; B:"name, country, privacy" | - |
| 33.15 | Local recordings | Implemented and verified | `PrivacyPage.vue`: what there is, where it is, and a way there | U:accountPages "privacy says where pictures are"; B | deleting is done in the gallery or the game |
| 33.16 | Artwork stays | Implemented and verified | nothing local is deleted | B:deletion; U:account "the account deleted" | - |
| 33.17 | Policy and terms say what is true | Implemented and verified | `legal/privacy.ts`, `legal/terms.ts` | by reading: question, levels and errors now do what the policy says; U:website | owner: lawyer |
| 33.18 | Marked for legal review | Implemented and verified | `legalReviewed: false` shows a notice | by reading | owner: lawyer |

### 34 Security

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 34.1 | HTTPS only | Implemented and verified | `Router.php`, `.htaccess`, `Cookies.php` | S:6-a "Only over https", 9-u "Cookies over https" | - |
| 34.2 | Input checks | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.3 | Prepared SQL | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.4 | Code limits | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.5 | Brute force | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.6 | Token rotation | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.7 | Replay | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.8 | Revocation | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.9 | CSRF | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.10 | CORS list | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.11 | Authorisation | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.12 | Object access | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.13 | Roles | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.14 | Secrets | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.15 | Audit | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.16 | Size limits | Implemented and verified | see each | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1 to 8-5 | - |
| 34.17 | Security headers | Implemented and verified | `.htaccess`, `Router.php`, `apps/server` | U:security; S:4-team | the headers of `/v1` itself are not asserted |
| 34.18 | Dependency review | Partially implemented | `npm audit`, in the first audit | - | `ws` 8.23.0 has a known high fault, mended in 8.23.4. Changing it needs the owner’s yes |
| 34.19 | No SQL injection | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.20 | No XSS | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.21 | No account enumeration | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.22 | No takeover | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.23 | No session fixation | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.24 | No token leak | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.25 | No foreign profiles | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.26 | No foreign devices | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.27 | No faked rights | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.28 | No higher role | Implemented and verified | - | S:6-a, 6-b, 6-c, 6-d, 7-access, 8-1, 8-5 | - |
| 34.29 | Content policy not weakened | Implemented and verified | no script of Google's; the server's address is added to `connect-src` only | U:security | - |

### 35 Android and TV

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 35.1 | Android phones | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.2 | Android tablets | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.3 | Android TV | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.4 | Google TV | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.5 | TV boxes | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.6 | Remote focus | Partially implemented | pages for a remote | B:"on a TV with nothing but a remote" passes, the account page does not | the remote does not reach "Sign out", "Sign out on every device" and "Delete the account" on `/account/privacy` |
| 35.7 | On-screen keyboard | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.8 | Code input | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.9 | Staying signed in | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.10 | After a restart | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.11 | Background and back | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.12 | Network breaks | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.13 | Safe native answers | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.14 | Signing out and changing account | Implemented, physical verification pending | `android/`, pages for remote | J:32 tests; B:"on a TV with nothing but a remote"; U:nativeApp | the list in ANDROID_AND_TV.md, on real devices |
| 35.15 | The game in a browser | Implemented and verified | `apps/web` | B:account.spec.ts; W: 18 of 19 | - |
| 35.16 | Package ids kept | Implemented and verified | `com.astratechno.motionplay` and `.debug` unchanged in `build.gradle.kts` | by reading | - |
| 35.17 | Sideload updates keep working | Implemented, physical verification pending | same test key as before | GitHub built the APK | an update over the old app was not tried |
| 35.18 | No QR login | Implemented and verified | none built | by reading | - |

### 36 Future migration

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 36.1 | 1 Paid plans | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.2 | 2 Prices and periods | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.3 | 3 Billing provider | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.4 | 4 Premium games | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.5 | 5 Groups | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.6 | 6 Founding members | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.7 | 7 Tell customers | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.8 | 8 Try in staging | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.9 | 9 Check progress | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.10 | 10 Careful release | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.11 | Way back | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.12 | Never charge by itself | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.13 | Never turn Free into paid silently | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.14 | Store rules | Implemented and verified | SUBSCRIPTION_MIGRATION_PLAN.md | by reading; S:7-access simulates plans | - |
| 36.15 | Progress never lost | Implemented and verified | `Join.php`; plans never touch progress | S:8-2 "and its progress is kept" | - |

### 37 When access changes

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 37.1 | A running game ends safely | Implemented and verified | `ClosedPage.vue`, `decide.ts` | U:accountDecide, account; B:"a game that rests: a calm page, a way back, and nothing to buy" | - |
| 37.2 | Progress kept | Implemented and verified | `ClosedPage.vue`, `decide.ts` | U:accountDecide, account; B:"a game that rests: a calm page, a way back, and nothing to buy" | - |
| 37.3 | Says why | Implemented and verified | `ClosedPage.vue`, `decide.ts` | U:accountDecide, account; B:"a game that rests: a calm page, a way back, and nothing to buy" | - |
| 37.4 | Way to free games | Implemented and verified | `ClosedPage.vue`, `decide.ts` | U:accountDecide, account; B:"a game that rests: a calm page, a way back, and nothing to buy" | - |
| 37.5 | No misleading offers | Implemented and verified | `ClosedPage.vue`, `decide.ts` | U:accountDecide, account; B:"a game that rests: a calm page, a way back, and nothing to buy" | - |
| 37.6 | No dead buy button | Implemented and verified | `ClosedPage.vue`, `decide.ts` | U:accountDecide, account; B:"a game that rests: a calm page, a way back, and nothing to buy" | - |
| 37.7 | Now: no locks, checkout or ads | Implemented and verified | `ClosedPage.vue`, `decide.ts` | U:accountDecide, account; B:"a game that rests: a calm page, a way back, and nothing to buy" | - |
| 37.8 | Shows promotional or grandfathered access | Partially implemented | `via` in the decision; the badge on the account page | S:7-access; P | no sentence "you have this because you are a founding member". Not needed while all is free |

### 38 Website

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 38.1 | Sign in | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.2 | Account | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.3 | Privacy settings | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.4 | Devices | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.5 | Deletion | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.6 | Free gaming | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.7 | Terms | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.8 | Privacy policy | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.9 | Support | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.10 | Same account as the app | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.11 | No second registration | Implemented and verified | `AccountPage.vue`, `DeleteAccountPage.vue`, `website/src/account` | B:website account; U:websiteAccount | - |
| 38.12 | CRM stays as it is | Implemented and verified | enquiries untouched | S:2-enquiries, 4-team | - |
| 38.13 | Dashboard not shown to customers | Implemented and verified | no link to `/admin` in the account pages | S:4-team | - |

### 39 Performance

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 39.1 | No login request in the render loop | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.2 | No sending during a game | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.3 | No needless polling | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.4 | No access question per frame | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.5 | Decisions kept | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.6 | Refresh in the background | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.7 | Batches | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.8 | Bounded queues | Implemented and verified | `account.ts`, `queue.ts`, `gate.ts` | U:account "never asks while a game is on the screen", "at most every quarter of an hour"; accountQueue; accountTransport | - |
| 39.9 | Listeners taken away | Implemented and verified | `CodeEntry.vue`, all account pages | U:accountListeners (new) | - |
| 39.10 | No admin code in the game app | Implemented and verified | the dashboard is PHP; account code loads only when on | U:accountOff "load only the small check" | - |
| 39.11 | Measure start and gameplay before and after | Partially implemented | `scripts/perf-accounts.mjs` | GitHub "Speed": menu ready 562 and 565 ms, game ready 1525 and 1544 ms, frame time 50 ms in both | measured with accounts off in both builds. With accounts on nobody has measured it; nor on a real TV |
| 39.12 | Report real figures | Partially implemented | numbers in 39.11 and SERVER_SPEED.md | - | PERFORMANCE_REPORT.md is being written by the lead |

### 40 Testing

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 40.1 | New Google user | Implemented and verified | - | S:6-a, 6-b | - |
| 40.2 | Existing Google user | Implemented and verified | - | S:6-a, 6-b | - |
| 40.3 | New e-mail user | Implemented and verified | - | S:6-a, 6-b | - |
| 40.4 | Existing e-mail user | Implemented and verified | - | S:6-a, 6-b | - |
| 40.5 | Wrong code | Implemented and verified | - | S:6-a, 6-b | - |
| 40.6 | Ended code | Implemented and verified | - | S:6-a, 6-b | - |
| 40.7 | Used code | Implemented and verified | - | S:6-a, 6-b | - |
| 40.8 | Limits | Implemented and verified | - | S:6-a, 6-b | - |
| 40.9 | No duplicates | Implemented and verified | - | S:6-a, 6-b | - |
| 40.10 | Linking | Implemented and verified | - | S:6-a, 6-b | - |
| 40.11 | Bad Google token | Implemented and verified | - | S:6-a, 6-b | - |
| 40.12 | Ended Google token | Implemented and verified | - | S:6-a, 6-b | - |
| 40.13 | Wrong audience | Implemented and verified | - | S:6-a, 6-b | - |
| 40.14 | Staying signed in | Implemented and verified | - | S:6-c, 6-d | - |
| 40.15 | Refresh | Implemented and verified | - | S:6-c, 6-d | - |
| 40.16 | Rotation | Implemented and verified | - | S:6-c, 6-d | - |
| 40.17 | Reuse | Implemented and verified | - | S:6-c, 6-d | - |
| 40.18 | Sign out | Implemented and verified | - | S:6-c, 6-d | - |
| 40.19 | Sign out everywhere | Implemented and verified | - | S:6-c, 6-d | - |
| 40.20 | Device revoked | Implemented and verified | - | S:6-c, 6-d | - |
| 40.21 | Suspended | Implemented and verified | - | S:6-c, 6-d | - |
| 40.22 | Free Plan given | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.23 | All free while off | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.24 | Disabled game closed | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.25 | Premium simulation | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.26 | Grant | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.27 | Ended promotion | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.28 | Offline document | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.29 | Rollback | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.30 | Progress kept | Implemented and verified | - | S:7-access; U:accountDecide, accountPaper | - |
| 40.31 | Taking events | Implemented and verified | - | S:8-3, 8-4; U:accountQueue | - |
| 40.32 | No duplicates | Implemented and verified | - | S:8-3, 8-4; U:accountQueue | - |
| 40.33 | Offline queue | Implemented and verified | - | S:8-3, 8-4; U:accountQueue | - |
| 40.34 | Retry | Implemented and verified | - | S:8-3, 8-4; U:accountQueue | - |
| 40.35 | Consent | Implemented and verified | - | S:8-3, 8-4; U:accountQueue | - |
| 40.36 | Right sums | Implemented and verified | - | S:8-3, 8-4; U:accountQueue | - |
| 40.37 | No access without sign-in | Implemented and verified | - | S:6-a to 8-5 | - |
| 40.38 | No foreign profiles | Implemented and verified | - | S:6-a to 8-5 | - |
| 40.39 | No higher role | Implemented and verified | - | S:6-a to 8-5 | - |
| 40.40 | SQL injection | Implemented and verified | - | S:6-a to 8-5 | - |
| 40.41 | Brute force | Implemented and verified | - | S:6-a to 8-5 | - |
| 40.42 | Replay | Implemented and verified | - | S:6-a to 8-5 | - |
| 40.43 | Enumeration | Implemented and verified | - | S:6-a to 8-5 | - |
| 40.44 | Every game starts | Implemented and verified | browser tests | B: all-games, pairing, motion-warriors, exhibition, studio, account: all passed on `68f3506` | - |
| 40.45 | Pairing | Implemented and verified | browser tests | B: all-games, pairing, motion-warriors, exhibition, studio, account: all passed on `68f3506` | - |
| 40.46 | Tracking | Implemented and verified | browser tests | B: all-games, pairing, motion-warriors, exhibition, studio, account: all passed on `68f3506` | - |
| 40.47 | Remote | Partially implemented | browser tests | B: all but one | see 35.6 |
| 40.48 | Progress intact | Implemented and verified | browser tests | B: all-games, pairing, motion-warriors, exhibition, studio, account: all passed on `68f3506` | - |
| 40.49 | Exhibition and studio | Implemented and verified | browser tests | B: all-games, pairing, motion-warriors, exhibition, studio, account: all passed on `68f3506` | - |
| 40.50 | Offline | Implemented and verified | browser tests | B: all-games, pairing, motion-warriors, exhibition, studio, account: all passed on `68f3506` | - |
| 40.51 | Sign-in never interrupts | Implemented and verified | browser tests | B: all-games, pairing, motion-warriors, exhibition, studio, account: all passed on `68f3506` | - |

### 41 Visual checks

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 41.1 | Login | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.2 | Google start | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.3 | E-mail entry | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.4 | Code entry | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.5 | Errors | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.6 | Players | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.7 | Account | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.8 | Devices | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.9 | Privacy | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.10 | Dashboard | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.11 | Customers | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.12 | Game access | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.13 | Figures | Implemented and verified | branch `claude/project-thread-8juxow`, 298 sheets and pictures | P, of `68f3506`; looked at in this audit | have to be taken again after the visual review |
| 41.14 | Two review passes | Partially implemented | first pass: `2931efa` on `acc/client`, not joined | - | joining it, a run, and a second pass |
| 41.15 | Loading states | Partially implemented | buttons say that they wait | U:accountSignIn (`waiting`) | no picture of a page while it loads, except waiting for Google |
| 41.16 | Error states | Implemented and verified | wrong, old, too many, offline, paused, stopped | P; B:"says in plain words what went wrong" | - |
| 41.17 | Phone | Partially implemented | - | P | in Tamil one line is 7 px wider than its box; on the dashboard an opened customer’s table runs off a phone. Real devices |
| 41.18 | Tablet | Implemented, physical verification pending | - | P: all tablet walks passed | real tablet |
| 41.19 | TV | Partially implemented | - | P | the Tamil walk on a TV stopped at the paused account, so its later pages have no pictures; the website’s menu is up to 16 px too wide in Tamil. Real TV |
| 41.20 | Desktop | Implemented and verified | - | P: desktop and English walks of app and website passed | - |
| 41.21 | English | Implemented and verified | - | P: desktop and English walks of app and website passed | - |
| 41.22 | Tamil | Partially implemented | - | P | see 41.17 and 41.19; native reader |
| 41.23 | Keyboard | Implemented and verified | - | B: website "everything works with the keyboard alone"; e2e account | - |
| 41.24 | Remote focus | Partially implemented | - | B | see 35.6 |
| 41.25 | Accessibility | Partially implemented | labels, focus, sizes, a ring of 3 px | B: website account, `helpers/tv.ts` | no check with a screen reader, none of contrast |
| 41.26 | No mock pictures as proof | Implemented and verified | none used | by reading | - |

### 42 Phases

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 42.1 | A Migrations | Implemented and verified | see sections 7 to 12 and 17 | S:6, 7 | - |
| 42.2 | A Login API | Implemented and verified | see sections 7 to 12 and 17 | S:6, 7 | - |
| 42.3 | A E-mail code | Implemented and verified | see sections 7 to 12 and 17 | S:6, 7 | - |
| 42.4 | A Google | Implemented and verified | see sections 7 to 12 and 17 | S:6, 7 | - |
| 42.5 | A Sessions | Implemented and verified | see sections 7 to 12 and 17 | S:6, 7 | - |
| 42.6 | A Free Plan | Implemented and verified | see sections 7 to 12 and 17 | S:6, 7 | - |
| 42.7 | A Repository audit | Implemented and verified | REPOSITORY_AUDIT.md | by reading | - |
| 42.8 | A Schema review | Implemented and verified | REPOSITORY_AUDIT.md | by reading | - |
| 42.9 | B Login pages | Implemented and verified | see sections 5, 6, 11, 13, 33 | B:e2e account | - |
| 42.10 | B Staying signed in | Implemented and verified | see sections 5, 6, 11, 13, 33 | B:e2e account | - |
| 42.11 | B Guest policy | Implemented and verified | see sections 5, 6, 11, 13, 33 | B:e2e account | - |
| 42.12 | B Devices | Implemented and verified | see sections 5, 6, 11, 13, 33 | B:e2e account | - |
| 42.13 | B Account settings | Implemented and verified | see sections 5, 6, 11, 13, 33 | B:e2e account | - |
| 42.14 | B Deletion | Implemented and verified | see sections 5, 6, 11, 13, 33 | B:e2e account | - |
| 42.15 | B Native Android | Implemented, physical verification pending | see section 35 | J, U | real devices |
| 42.16 | B TV | Implemented, physical verification pending | see section 35 | J, U | real devices |
| 42.17 | C Catalogue | Implemented and verified | see sections 16 to 24 | S:7-access | - |
| 42.18 | C Entitlement engine | Implemented and verified | see sections 16 to 24 | S:7-access | - |
| 42.19 | C Remote settings | Implemented and verified | see sections 16 to 24 | S:7-access | - |
| 42.20 | C Offline documents | Implemented and verified | see sections 16 to 24 | S:7-access | - |
| 42.21 | C Game access page | Implemented and verified | see sections 16 to 24 | S:7-access | - |
| 42.22 | C Subscription architecture | Implemented and verified | see sections 16 to 24 | S:7-access | - |
| 42.23 | D Players | Implemented and verified | see sections 15, 25 to 30 | S:8-1 to 8-5, 7-access | - |
| 42.24 | D Progress | Implemented and verified | see sections 15, 25 to 30 | S:8-1 to 8-5, 7-access | - |
| 42.25 | D Figures page | Implemented and verified | see sections 15, 25 to 30 | S:8-1 to 8-5, 7-access | - |
| 42.26 | D Announcements | Implemented and verified | see sections 15, 25 to 30 | S:8-1 to 8-5, 7-access | - |
| 42.27 | D Founding members | Implemented and verified | see sections 15, 25 to 30 | S:8-1 to 8-5, 7-access | - |
| 42.28 | D Usage analytics | Implemented and verified | see section 27 | S:8-3, 8-4; U | - |
| 42.29 | E Security testing | Implemented and verified | SECURITY_REVIEW.md, two parts | S:9-security, 9-t | - |
| 42.30 | E Regression | Partially implemented | - | B: 185 of 186; W: 24 of 25 | see 35.6 and "What was run" |
| 42.31 | E Visual refinement | Partially implemented | - | P | see 41.14 |
| 42.32 | E Performance | Partially implemented | - | - | see 39.11 |
| 42.33 | E Android build | Implemented and verified | GitHub built and tested 02bb3aa | GitHub "Debug APK" passed | - |
| 42.34 | E Deployment guide | Implemented and verified | DEPLOYMENT_GUIDE.md | by reading | - |
| 42.35 | E Release candidate | Partially implemented | debug APK, accounts off | GitHub "Debug APK" passed | needs a server address, and a key of its own for a shop |

### 43 Documents

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 43.1 | AUTHENTICATION_ARCHITECTURE | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.2 | GOOGLE_SIGNIN_SETUP | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.3 | EMAIL_OTP_SETUP | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.4 | API_CONTRACTS | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.5 | SESSION_SECURITY | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.6 | DEVICE_MANAGEMENT | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.7 | ENTITLEMENT_ENGINE | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.8 | OFFLINE_ACCESS | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.9 | REMOTE_CONFIGURATION | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.10 | ANALYTICS_ARCHITECTURE | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.11 | SUBSCRIPTION_MIGRATION_PLAN | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.12 | PRIVACY_AND_SECURITY | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.13 | IMPLEMENTATION_PLAN | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.14 | REPOSITORY_AUDIT | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.15 | DEPLOYMENT_GUIDE | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.16 | KNOWN_LIMITATIONS | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.17 | IMPLEMENTATION_STATUS | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.18 | DATABASE_SCHEMA | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.19 | ADMIN_GUIDE | Implemented and verified | `docs/account-growth-platform/` | by reading | - |
| 43.20 | TEST_REPORT | Not implemented | - | - | being written by the lead |
| 43.21 | PERFORMANCE_REPORT | Not implemented | - | - | being written by the lead |
| 43.22 | FINAL_COMPLETION_REPORT | Not implemented | - | - | being written by the lead |
| 43.23 | Documents describe what is there | Implemented and verified | this audit; corrected sentences in 11 documents | by reading | - |

### 44 Deployment preparation

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 44.1 | Database | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.2 | SMTP | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.3 | Google | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.4 | Origins | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.5 | Session secret | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.6 | Offline key | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.7 | CORS | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.8 | Placeholders only | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.9 | No secrets committed | Implemented and verified | `.env.example`, `config.sample.php` | S:6-f | - |
| 44.10 | API domain | Implemented and verified | API_CONTRACTS, GOOGLE_SIGNIN_SETUP, DEPLOYMENT_GUIDE | by reading | - |
| 44.11 | Android fingerprints | Implemented and verified | API_CONTRACTS, GOOGLE_SIGNIN_SETUP, DEPLOYMENT_GUIDE | by reading | - |
| 44.12 | HTTPS | Implemented and verified | API_CONTRACTS, GOOGLE_SIGNIN_SETUP, DEPLOYMENT_GUIDE | by reading | - |
| 44.13 | No deployment without approval | Implemented and verified | API_CONTRACTS, GOOGLE_SIGNIN_SETUP, DEPLOYMENT_GUIDE | by reading | - |
| 44.14 | Shared hosting and its limits | Implemented and verified | API_CONTRACTS, GOOGLE_SIGNIN_SETUP, DEPLOYMENT_GUIDE | by reading | - |
| 44.15 | Migrations | Implemented and verified | `Migrations.php`, `bin/tables.php`, `bin/tidy.php`, `Retention.php` | S:4-team, 6-c, 8-3, 8-4 | - |
| 44.16 | Clean-up job | Implemented and verified | `Migrations.php`, `bin/tables.php`, `bin/tidy.php`, `Retention.php` | S:4-team, 6-c, 8-3, 8-4 | - |
| 44.17 | Job that adds up figures | Implemented and verified | `Migrations.php`, `bin/tables.php`, `bin/tidy.php`, `Retention.php` | S:4-team, 6-c, 8-3, 8-4 | - |
| 44.18 | Database backups | Partially implemented | DEPLOYMENT_GUIDE.md, steps 2 and "The way back" | tried in this audit: 42 tables exported, dropped and put back, same content | owner: the hosting’s daily backup, and one try there. Our program makes none |
| 44.19 | Error monitoring | Implemented and verified | `Log.php`, `Retention.php`, first page of the dashboard | S:9-u "The owners hear of errors" (new) | not when the database itself is away |

### 45 Definition of done

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 45.1 | Works | Partially implemented | guest, sign-in, players, progress and access on a stand-in Google and mail | S, U, J, B, W | Google and a real mailbox were never tried: see 3.16 and 8.11 |
| 45.2 | In the app | Implemented and verified | the account pages of the app and the website | B, W, P | - |
| 45.3 | Migrations | Implemented and verified | migrations 004 to 007 and their steps back | S:0 to 3, 4-team; on GitHub with three databases | - |
| 45.4 | Checks and errors | Implemented and verified | every address checks what comes in; errors in plain words in two languages | S:9-security, 9-t; U:accountWords | - |
| 45.5 | Security | Implemented and verified | used as the measure in this audit | SECURITY_REVIEW.md | - |
| 45.6 | Tests pass | Partially implemented | - | see "What was run" | on `68f3506` six jobs of GitHub were red |
| 45.7 | Nothing old broken | Implemented and verified | used as the measure in this audit | B, see 2.10 | - |
| 45.8 | Documents | Partially implemented | all but three documents are there | by reading | see 43.20 to 43.22 |
| 45.9 | Seen | Partially implemented | used as the measure in this audit | P | see 41.14 |
| 45.10 | Devices stated | Implemented and verified | ANDROID_AND_TV.md, this file: no real device was tried | by reading | - |

### 46 Final audit

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 46.1 | Independent audit | Implemented and verified | this file | by reading | - |
| 46.2 | Requirement id | Implemented and verified | this file | by reading | - |
| 46.3 | Status | Implemented and verified | this file | by reading | - |
| 46.4 | Files | Implemented and verified | this file | by reading | - |
| 46.5 | Tests | Implemented and verified | this file | by reading | - |
| 46.6 | Real results | Implemented and verified | this file | by reading | - |
| 46.7 | Devices | Implemented and verified | this file | by reading | - |
| 46.8 | Limits | Implemented and verified | this file | by reading | - |
| 46.9 | Settings needed | Implemented and verified | this file | by reading | - |

### 47 Deliverables

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 47.1 | 1 Source code | Implemented and verified | see its own part above | S, U | - |
| 47.2 | 2 Migrations | Implemented and verified | see its own part above | S, U | - |
| 47.3 | 3 Login API | Implemented and verified | see its own part above | S, U | - |
| 47.4 | 4 Google and e-mail | Implemented and verified | see its own part above | S, U | - |
| 47.5 | 5 Sessions | Implemented and verified | see its own part above | S, U | - |
| 47.6 | 6 Free Plan | Implemented and verified | see its own part above | S, U | - |
| 47.7 | 7 Entitlement engine | Implemented and verified | see its own part above | S, U | - |
| 47.8 | 9 Game access | Implemented and verified | see its own part above | S, U | - |
| 47.9 | 10 Figures page | Implemented and verified | see its own part above | S, U | - |
| 47.10 | 11 Offline | Implemented and verified | see its own part above | S, U | - |
| 47.11 | 12 Future plans | Implemented and verified | see its own part above | S, U | - |
| 47.12 | 8 Customer management | Implemented and verified | - | S:9-1, 9-2, 9-t; W team | - |
| 47.13 | 13 Test reports | Partially implemented | GitHub, "What was run" | - | TEST_REPORT.md is being written by the lead |
| 47.14 | 14 Real pictures | Implemented and verified | see 41.1 | P | - |
| 47.15 | 15 Release candidate APK | Partially implemented | debug APK, accounts off | GitHub "Debug APK" passed | needs a server address, and a key of its own for a shop |
| 47.16 | 16 Deployment guide | Implemented and verified | DEPLOYMENT_GUIDE.md | by reading | never tried on a real hosting |
| 47.17 | 17 Pull request | Implemented and verified | #51, draft, right title, not merged | by reading | - |

### 48 Execution

| ID | Requirement | Status | Where | Test | What is left |
| --- | --- | --- | --- | --- | --- |
| 48.1 | Blockers written down with the next steps | Implemented and verified | DEPLOYMENT_GUIDE.md, ANDROID_AND_TV.md, "What is open" above | by reading | - |
| 48.2 | Tests after each step, faults mended | Partially implemented | GitHub runs each push | see "What was run" | the newest finished run has faults that are not mended on this branch |
