# Staying signed in

Code: `website/server/app/V1/Sessions.php`, `Cookies.php`, `Caller.php`. Tests: `website/server/tests/parts/6-c-sessions.php`.

## Two tokens

| | Access token | Refresh token |
| --- | --- | --- |
| For | every request | getting the next pair |
| How long | 15 minutes | 90 days without a visit in the app, 30 in a browser; a year at the longest |
| Android app | header, kept by the native part only | body of `/auth/refresh`, kept by the native part only |
| Browser | cookie `__Host-player-a` | cookie `__Host-player-r` |

Both are 256 random bits. The database holds SHA-256 of them, never the tokens. The cookies are HttpOnly, Secure, SameSite=Lax and for this host only. A browser's page never sees a token, not even in an answer; a page that says it is the app is refused, because pages send an `Origin` and the app's native part does not.

Both are looked up in the database at each request. So signing out, taking off a device or pausing an account works at once, not after 15 minutes.

## Each pair counts until the next one is used

A session is a family of pairs. Exchanging a refresh token makes a new pair. As soon as the device **uses** the new pair, all others of the family are dead.

| What happens | What the server does |
| --- | --- |
| The answer with the new pair gets lost | Nobody has used the new pair, so the old refresh token is still alive and gives another pair, also days later. Nobody is signed out. |
| Two windows of one browser refresh at the same moment | Both get a pair. What died less than 20 seconds ago (`graceSeconds`) is still taken. The browser keeps the last one. |
| Somebody copied a refresh token, and both use it | As soon as one has used a new pair, the other's is dead. When a dead one comes back, the session ends for both, the customer gets a mail, and it is in the history. |
| A refresh token from a session that is over | `signed_out`, with the reason |

A session can be exchanged 120 times an hour; then `429 rate_limited`, which signs nobody out. Exchanges of one session wait for each other (a lock on its row), and the state is read after the wait.

**What the 20 seconds cost.** A thief who uses a copied token within 20 seconds after the customer did gets a pair. But using it kills the customer's own pair, so the customer's next request shows the theft and ends both. Without the 20 seconds, people with two windows open would be signed out now and then for nothing.

**What it cannot see.** If a thief copies a token and the customer never comes back, nobody notices until the session ends by itself: after 30 or 90 days without use, or a year. The list of devices and "sign out everywhere" are for that.

## How a session ends

`out` signed out here, `all` signed out everywhere, `device` taken off the list, `again` the same installation signed in again, `reused` a token was used twice, `suspended` paused by the team, `old` too long without use or older than a year. A deleted account leaves no session behind: `gone`.

## Pages of other websites

Every change goes through `Caller::body()`:

- `Origin` has to be this site or one of `accounts.origins`; `Sec-Fetch-Site` must not say that it came from elsewhere.
- The header `X-Client` has to be there. No page can send it to another site unless that site allows it, and we allow only our own.
- The body has to be JSON with the right type, so a plain form does nothing.

Only the addresses in `accounts.origins` may read answers (CORS), each by its full name, never `*`.

## What was wrong in the first version

- The old refresh token was refused as "used twice" as soon as the new pair had been used. Two windows that refreshed at the same moment signed the customer out. Now there are the 20 seconds, and `dead` became `dead_at`.
- After waiting for another exchange, the token was read as it had been before the wait, so a second one did not see what the first had done.
- Pairs of older exchanges that nobody had used stayed good for ever. Now the use of one pair ends all others.
- The browser and the app were told the full 30 or 90 days even when the year ended earlier.
- Two sign-ins for different devices at the same moment could block each other in the database, and one got an error.
