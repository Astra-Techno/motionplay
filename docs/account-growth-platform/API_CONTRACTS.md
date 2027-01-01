# API contracts

The account server is the PHP server in `website/server`. Its part for players answers under `/api/v1/...` on the website's own address, and under `/v1/...` on an address of its own (`https://api.movenwow.com/v1`). Code: `website/server/app/V1/`. The apps know it from `api` in `config/accounts.json`, which is the address with its `/v1`. The older endpoints (`/api/enquiries`, `/api/settings`, `/api/top10`, `/api/app`) are unchanged.

Everything answers `503 {"ok":false,"error":"accounts_off"}` until `accounts.on` is set in the private `config.php`.

## How every request looks

| Header | Who | What |
| --- | --- | --- |
| `X-Client` | all | `web` (a browser page) or `app` (the native part of the Android app). Needed for every change. |
| `X-Install` | all | A random UUID that the installation made for itself. Needed to sign in and to sync. The server keeps a one-way code of it. |
| `X-App-Version` | app | `1.4`. Left out by test builds: they count as new enough. |
| `X-Device` | all | One of `website/contracts/devices.json`. |
| `X-Lang` | all | `en` or `ta` |
| `Authorization: Bearer <access>` | app | The short access token |
| cookies `__Host-player-a`, `__Host-player-r` | web | The same two tokens, HttpOnly; no script reads them |
| `X-HTTP-Method-Override: PATCH` or `DELETE` | all | Our clients send these two as `POST` with this header, because shared hostings often refuse them. |

Bodies are JSON (`Content-Type: application/json`). Times are UTC, `2027-01-01T10:00:00Z`. Ids are UUIDs.

Answers: `{"ok":true, ...}`, or `{"ok":false,"error":"<code>","fields":{"name":"required|invalid|too_long"},"retryAfter":60, ...}`. Codes that any endpoint can give: `401 sign_in`, `403 suspended`, `403 other_site`, `403 https_only`, `400 install_missing`, `400 not_json`, `413 too_large`, `415 json_only`, `422 invalid` (with `fields`), `429 rate_limited` (with `retryAfter`), `404 not_found`, `405 method`, `503 unavailable`, `503 accounts_off`.

Lists: `?page=1&per=50` gives `{"items":[...],"page":1,"per":50,"total":120}`.

**Tokens.** A browser never sees a token in an answer. The app's native part gets `"tokens":{"access","accessEndsIn","refresh","refreshEndsIn"}` and takes them out before the page inside the app sees the answer. How they rotate: [SESSION_SECURITY.md](SESSION_SECURITY.md).

## Signing in

| | |
| --- | --- |
| `POST /auth/email/request` `{email, lang, link?}` | `{challenge, email, expiresIn, resendIn, digits:6}`. The same answer whether the address has an account or not. `503 mail_failed`, `503 mail_off`, `503 maintenance`. A second one within a minute: `429 rate_limited` with `retryAfter`. |
| `POST /auth/email/verify` `{challenge, code, device?, campaign?}` | the **session answer**. `422 code_wrong` `{left}` (0: this was the last try, only a new code helps), `410 code_expired`, `410 code_used`, `429 too_many_tries`, `403 suspended`, `403 registration_closed`. Only the installation that asked can finish: for another one the code is `code_expired`. |
| `POST /auth/google/start` `{}` (app) | `{nonce, expiresIn}`: once, for this installation. `503 google_off`, `503 maintenance`. |
| `POST /auth/google` `{idToken, device?, campaign?}` (app) | the session answer. `401 google_refused`. `409 prove_email` `{email, link}`: this address has to be proved with a code first; send `link` along with `/auth/email/request`. |
| `GET /auth/google/web?return=<address>&install=<uuid>&lang=&campaign=` | sends the browser to Google (state, nonce, PKCE). `return` has to be an address of our own, a path or a whole one; anything else is `422 invalid`. Google not set up, or maintenance: back at once with `#signin=refused`. |
| `GET /auth/google/callback` | Google comes back here; then to `return` with `#signin=ok`, `#signin=refused`, `#signin=cancelled`, `#signin=closed`, `#signin=suspended` or `#signin=prove_email&email=..&link=..` |
| `POST /auth/refresh` `{refresh?}` | app: `{tokens}`; web: new cookies. `401 signed_out` `{why}`: `gone` (also after the account was deleted: nothing of it is left to say more), `old`, `out`, `all`, `device`, `reused`, `suspended`, `again` |
| `POST /auth/logout` `{refresh?}` | this device |
| `POST /auth/logout-all` `{keepThis?}` | every device |

Session answer: `{isNew, customer, tokens?}`. `customer` as in `GET /account`.

`device` is `{name, os}`, for example `{"name":"Sony BRAVIA","os":"Android 12"}`.

## Account

| | |
| --- | --- |
| `GET /account` | `{customer:{id,email,name,picture,lang,country,marketing,analytics,createdAt,lastLoginAt,status,providers:["email","google"],plan:{code,name},badges:["Founding Member"]}, device:{id}}`. `marketing` and `analytics` are `null` until asked, `picture` is `null` without one. |
| `PATCH /account` `{name?,lang?,country?,marketing?,analytics?,picture?:null}` | as GET. `country`: two capital letters or empty. |
| `GET /account/devices` | `items:[{id,name,kind,os,version,firstSeenAt,lastSeenAt,current,signedIn}]` |
| `PATCH /account/devices/{id}` `{name}` | `{device}` |
| `DELETE /account/devices/{id}` | signs that device out and takes it off the list |
| `GET /account/history` | the last 50 security events `items:[{what,words,at}]`. `what`: `registered`, `signed_in`, `linked_email`, `linked_google`, `device_removed`, `signed_out_all`, `token_reused`, `suspended`, `restored`, `exported`; `words` are English |
| `GET /account/export` | `{export:{...}}`: everything kept about this customer |
| `POST /account/delete/request` `{lang?, email?}` | sends a code to the account's address: as `/auth/email/request`. For somebody who is not signed in and no longer has the app, `email` says which address; the answer is the same whether it has an account or not. Without a session and without `email`: `401 sign_in`. |
| `DELETE /account` `{challenge, code}` | `{deleted:true}`. Gone at once: see [PRIVACY_AND_SECURITY.md](PRIVACY_AND_SECURITY.md). A code that was asked for with `email` is the proof by itself, without a session: `404 not_found` when the address has no account (only who can read that mailbox learns it), `403 suspended`. |

## Players of the family

| | |
| --- | --- |
| `GET /profiles` | `items:[player]`, `most` (0: no limit), `avatars` |
| `POST /profiles` `{id?,name,avatar,ageGroup?,lang?,difficulty?,access?}` | `201 {player}`. The same `id` twice is the same player. `409 too_many_players` `{most}`: what the plan allows, never more than 50. |
| `PATCH /profiles/{id}` | `{player}` |
| `DELETE /profiles/{id}` | `{deleted:true}`: with its progress; rounds stay in the account's history without the player |

`player`: `{id,name,avatar,ageGroup,lang,difficulty,access:{seated,lessFlash,lessMotion,bigText},createdAt}`. `ageGroup`: `under8`, `8to12`, `13to17`, `adult` or `null`. `difficulty`: `easy`, `normal`, `hard` or `null`. Avatars: `fox`, `tiger`, `elephant`, `peacock`, `robot`, `rocket`, `star`, `kite`, `lotus`, `owl`, `turtle`, `dragon`.

## Games and access

| | |
| --- | --- |
| `GET /config` (open) | `{version, settings:{...}, signIn:{email:bool, googleWeb:bool, googleApp:bool}, offlineDays, serverTime}`. `settings` as in `website/contracts/app-settings.json`. |
| `GET /games` (open) | `{version, items:[{id,name,names:{en,ta},slug,about:{en,ta},category,enabled,access,early,promoUntil,minVersion,order,devices,status,createdAt,updatedAt}]}` |
| `GET /plans` (open) | the active plans: `items:[{code,name,kind,price:0,billingRequired:false}]` |
| `GET /entitlements` (open; more when signed in) | `{version, plan, games:{<id>:decision}, features:{<name>:decision}, document}` |

`decision`: `{allowed, code, detail, text, until?}`; codes, details and texts are in `website/contracts/access.json`. `document` is the signed offline document ([OFFLINE_ACCESS.md](OFFLINE_ACCESS.md)) or `null`.

`version` of config, games, plans and entitlements is a short text that changes whenever something in it changes. `/config`, `/games` and `/plans` also send it as `ETag`, answer `304` to `If-None-Match`, and may be kept by a browser for 60 seconds (so `serverTime` can be that old).

Without a session `/entitlements` answers for a guest: `plan` and `document` are `null`. The `document` comes only with the `X-Install` that the session belongs to. How a decision is made: [ENTITLEMENT_ENGINE.md](ENTITLEMENT_ENGINE.md); `website/contracts/access-cases.json` holds the cases that every copy of it has to answer alike.

## Progress

| | |
| --- | --- |
| `GET /progress?profile=<id>` | `{items:[{game,version,data,updatedAt}], achievements:[{game,code,at}]}` |
| `POST /progress/sync` `{profile, items:[{game,data}], achievements:[{game,code,at}]}` | the same shape, joined. Joining rules and shared cases: `website/contracts/progress.json`, more in [PROGRESS_SYNC.md](PROGRESS_SYNC.md). Sending the same thing again changes nothing. What could not be kept is named, the rest is kept: `refused:[{game,why}]` (left out when empty), `why`: `unknown_game`, `invalid`, `too_long`. A count of this device stands under its own `X-Install` value, in both directions. |
| `POST /game-sessions` `{items:[{id,game,profile?,startedAt,endedAt,seconds,score?,result,difficulty?}]}` | `{kept, twice, refused:[{id,why}]}`. At most 50. `why`: `id`, `unknown_game`, `profile`, `time`, `too_old` (90 days), `seconds`, `score`, `result`, `difficulty`, `field`. What is refused will be refused again: drop it. |
| `GET /game-sessions` | the customer's own history, a page |

## Usage and announcements

| | |
| --- | --- |
| `POST /analytics/batch` `{consent:true, items:[{id,type,at,game?,data?,child?}]}` (open) | `{kept, twice, refused:[{id,why}]}`. Allowed types and fields: `website/contracts/usage.json`. With `child:true` nothing that points to an account or a device is kept. `403 analytics_off`, `403 no_consent` (also when a signed-in customer's own `analytics` is not `true`). `why`: `id`, `type`, `time`, `too_old`, `too_many`, `game`, `data`, `child`, `field`: drop those. `401 sign_in` when somebody is signed in but the short token is over: refresh, then send again. |
| `GET /announcements` (open) | `items:[{id,kind,title,words,critical,startsAt,endsAt}]` in the caller's language, already chosen for it, at most 5, critical ones first. `kind`: `game`, `update`, `maintenance`, `promotion`, `subscription`, `security` |

## Administration

For the team: the dashboard's own session (cookie), the role, the second step, and for every change the form token of that session in `X-Form-Token` (each form of the dashboard has it as `t`). `X-Client` is not needed. Players' sessions never open these. The dashboard's pages and these endpoints use the same functions.

They answer only on the dashboard's own address: the cookie is for that host alone, and a page of any other address is refused, also one that is listed in `accounts.origins`, also for reading. Exporting and deleting a customer are in the dashboard only.

Refused, in this order: `403 other_site`, `401 team_sign_in`, `403 form_token`, `403 role`, `403 second_step`. Then, beside the usual codes: `422 invalid` and `404 not_found` may carry `words`, a sentence for the person; `409 changed` (somebody else was faster; the present state comes along); `409 confirm` (the change takes something away: show what, then send the same again with `sure`). A field that is not known is refused, not left out.

| | Right | |
| --- | --- | --- |
| `GET /admin/customers` | `customers` | a page (`per` at most 100) of `{id,email,name,status,createdAt,lastLoginAt,lastSeenAt,providers,plan,badges,onTv}`. `?find=` (part of an e-mail, a name or a customer number), `status=active\|suspended`, `provider=google\|email`, `plan=<code>` (the one that holds now; without any it is `free`), `cohort=<code>`, `tv=1` (signed in on a TV now), `from=`, `to=` (days of registration in the owner's time zone), `sort=new\|old\|seen\|name\|email`. A filter that cannot be read: `422`. |
| `GET /admin/customers/{id}` | `customers` | `{customer, providers:[{provider,email,linkedAt,lastUsedAt}], devices:[{id,name,kind,os,version,firstSeenAt,lastSeenAt,removedAt,signedIn}], plan, access:{on,games,features}, grants:[{id,type,resource,words,kind,state,group,note,by,startsAt,endsAt,revokedAt}], groups, badges, players, play, team:[{at,who,what,group,words}], events:[{what,words,at}]}`. `players` is a number, never names or ages. `access.on` is the device that the decisions were made for (the last one used), or `null`. `play`: `{agreed:"yes",rounds,completed,seconds,lastAt,games}`, or only `{agreed:"no\|never\|off"}`. `state`: `now`, `later`, `over`, `back`. |
| `PATCH /admin/customers/{id}` | `customers-change` | `{why, ...}` and exactly one of `status:"suspended"\|"active"`, `endSessions:true`, `removeDevice:"<device id>"`, `give:{type,resource?,kind,startsAt?,endsAt}`, `takeBack:<grant id>`. `why` is always needed: 200 letters, no e-mail address. `kind`: `complimentary`, `promotional` or `early_access`; `endsAt` is needed. Answer: as GET. |
| `GET /admin/games` | `games` | `items`: every game as it can be changed (`name, nameTa, aboutEn, aboutTa, enabled, access, early, promoUntil, minVersion, devices, status, order`), with its `stamp` |
| `PATCH /admin/games/{id}` | `games` | `{stamp, sure?, ...fields}`: `{changed, game}`. Takes the game away from somebody: `409 confirm` `{effect:{loses,customers,of,kinds,older,code}}`; send it again with `sure` set to that `code`. |
| `GET /admin/plans` | `games` | `{items:[{code,name,kind,active,billingRequired,allGames,games,limits,customers}], withoutPlan}` |
| `GET /admin/analytics?from=&to=` | `figures` | `{collecting, figures}`, as on the page Figures; without days the last seven. `null` means no data yet. |
| `GET /admin/settings` | `app-settings` | `{version, settings, locked, signIn, history}` |
| `PATCH /admin/settings` | `app-settings` | `{version, settings:{...}, note?, sure?}`, as GET. Takes something away: `409 confirm` `{taken:["..."]}`; send it again with `sure:true`. |
| `GET /admin/audit-logs` | `audit` | a page of `{id,at,who,what,about,words}`, the newest first, without network addresses |
