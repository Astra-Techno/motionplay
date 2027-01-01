# How signing in works

Two ways only: a code by e-mail, and Google. No passwords, so there is none to steal or to forget. Playing needs no account.

Code: `website/server/app/V1/`. What goes over the line: [API_CONTRACTS.md](API_CONTRACTS.md). After the sign-in: [SESSION_SECURITY.md](SESSION_SECURITY.md).

| Class | Does |
| --- | --- |
| `SignIn` | the `/auth/...` endpoints, and what both ways have in common |
| `Codes` | codes by e-mail |
| `Google`, `GoogleKeys`, `Fetch` | checking what Google says |
| `Customers` | whose account it is; pausing, deleting, giving out everything |
| `Sessions`, `Cookies`, `Caller` | staying signed in, and who asks |
| `Account` | what customers see and change themselves |
| `Letters`, `Events` | mails to customers, and the history of an account |
| `Desk\Step` | the team's second step |

## A code by e-mail

```
app                         server                                mailbox
 |-- email/request -------->| makes 6 digits, keeps a one-way code |
 |                          |-- mail, inside the request --------->|
 |<-- challenge ------------|                                      |
 |-- email/verify --------->| counts the try, compares, uses it up
 |<-- session --------------|
```

- The digits come from `random_int`. The database holds `HMAC(secret, challenge, code)`: with a copy of the database alone, a code cannot be tried out.
- The code is in the mail only. It is not in `mails`, in a log, in an answer or in the subject (mail servers write subjects into their logs).
- Five minutes, five tries, once. Counting a try and using up the code are one `UPDATE` each, so 30 requests at once get five tries and one session together. A new code makes the one before worthless. Only the installation that asked can finish.
- The answer is the same for a known and an unknown address. The server does not look: the customer is searched only after the code was right. "Registration is closed" and "paused" are said only then as well.
- When the mail does not go out, the answer is an error and the code is deleted.

**Limits** (`accounts.codes` in `config.php`): per address 6 an hour and 15 a day, per installation 10 an hour, per network 120 an hour, and 30 typed codes a day for one address until a right one comes. Of an address's share one network gets 4 codes an hour, 8 a day and 15 typed codes a day, so that one stranger cannot use all of it up. An installation that the customer has used before is counted apart, so strangers cannot lock the customer out there by asking again and again. On a new device that customer may have to wait, or use Google.

With these limits, somebody who tries all day has about 30 in 1,000,000 chances to guess one address's code.

## Google

**In the app** Android's own sign-in gives an ID token. The server first hands out a nonce (`/auth/google/start`) that Google writes into the token: good once, for ten minutes, for that installation.

**In a browser** the server sends the browser to Google and gets it back (OpenID Connect, authorization code, PKCE S256). No script of Google's runs in our pages, and the content policy stays as it is. The browser keeps a random text in an HttpOnly cookie for ten minutes; nonce and PKCE verifier are made from it, so the database alone is no use, and another browser cannot finish the visit. `return` may only be an address of our own.

**An ID token is good when** it is signed with RS256 by a key that Google publishes now, was issued by Google, is made out to one of our client ids, is not over, was not made in the future, names a person and an address, and carries the right nonce. The way of signing that the token itself asks for does not count (`none`, `HS256`). Keys are kept as long as Google allows, and read again for an unknown key number at most every five minutes. If Google cannot be reached, the last ones are good for another day.

## Whose account is it?

The address in lower case is the key; at Gmail dots and `+words` do not count. Google's own number for a person (`sub`) is their identity, not the address: it may change at Google.

| What came | What happens |
| --- | --- |
| a right code | signs in to the account with that address, or opens one |
| Google, with a number that is linked | signs in |
| Google, and Google runs that mailbox (Gmail, or the Workspace of that very domain) and has checked it | signs in to the account with that address and links Google, or opens one |
| Google, any other address | `409 prove_email`: first a code by e-mail. After it Google is linked |

The last line stops this: somebody makes a Google account with another person's address, or takes over an old address, and would get into that person's account. The answer is the same whether there is an account or not.

A new way to sign in is written into the history and told by mail. Two registrations at the same moment give one account, because the tables allow each address and each Google number once.

## The team

The dashboard keeps its own sign-in with passwords; players' sessions never open it. Pages about customers, games, app settings, announcements and figures need a second step: a code from an authenticator app (TOTP, RFC 6238), once in each session.

- The key is locked with AES-256-GCM and the server's secret. Each code counts once. Six tries in a quarter of an hour, 40 a day.
- Eight spare codes, shown once, kept as one-way codes.
- Whoever has set it up also needs it for the page People and for the settings. Otherwise a stolen password could make a new owner, or change where the links in customers' mails lead.
- An owner resets it for somebody else, and needs their own second step for that. The only owner uses the setup key in `config.php`.

## What to know

- Whoever can read somebody's mailbox can sign in as them. This is true of every sign-in by e-mail.
- Until a person has set up the second step, somebody with their password could set it up instead. So do it on the first day.
- Codes from an authenticator app can be typed into a false page. They do not help against that; look at the address.
- Changing `secret` in `config.php`: players stay signed in, but their devices count as new ones, and the team sets up its second step again.
