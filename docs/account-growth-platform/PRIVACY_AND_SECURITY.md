# Privacy and security of accounts

What the platform keeps about people, why, for how long, and what protects it. The pages for customers say the same in plain words: `website/src/content/legal/privacy.ts` and `terms.ts` (both languages) and `/account/delete/`. Whoever changes a time or a field here changes it there, in `website/server/app/Retention.php` and in the tables as well.

None of this has been read by a lawyer. What one has to decide is at the end.

## In short

- Everybody can play without an account. Then nothing about them reaches the server, except usage figures if they agreed.
- Accounts are off until `accounts.on` is set in the server's private `config.php`. Until then the website shows no way to sign in and asks `/api/v1` for nothing.
- Never kept: pictures, sound, body points, places, birthdays, phone numbers, passwords, payment details.
- No advertising, no data sold, no outside analytics.

## What is kept

| What | Where | Why | How long |
| --- | --- | --- | --- |
| Email address, when it was proved | `customers`, `customer_identities` | to recognise the customer, to send codes and notes about sign-ins | until the account is deleted |
| Google's number for the person, name, address of the profile picture (only with Google) | `customer_identities`, `customers` | to sign in with Google; the name fills an empty field | until the account is deleted |
| Name, language, country | `customers` | mails in the right language, help; name and country are optional | until changed or deleted |
| Yes or no to usage figures and news, and when | `customers` | proof of the decision | until the account is deleted |
| Version of the terms, campaign word, groups, plan, grants | `customers`, `cohort_members`, `customer_plans`, `grants` | which rules applied; promises to early customers | until the account is deleted |
| Devices: one-way code of a random number, name, kind, system, app version, first and last use | `customer_devices` | the list on the account page; signing out a lost device | until the account is deleted |
| Sign-ins, one-way codes of tokens | `customer_sessions`, `customer_tokens` | staying signed in, noticing a copied token | a sign-in ends after 30 days without use (browser) or 90 (app), after 365 at the latest; rests 90 days more |
| Codes by email, visits to Google | `customer_challenges` | to prove an address | good for minutes, deleted a day after they end |
| Security events | `customer_events` | the customer sees what happened | 24 months |
| Players: nickname, character, age group | `players` | to play under a name of one's own; the age group is optional. The table and the contract also have a language, a difficulty and aids; no page asks for them, because no game reads them yet | until deleted |
| Progress, achievements | `player_progress`, `player_achievements` | the same scores on every device | until the player is deleted |
| Rounds: game, time, length, score, level (only in games that have one), result | `play_sessions` | the customer's own history | until the account is deleted; a deleted player's name goes off them |
| Mails to customers (never one with a code) | `mails` | sending again, answering questions | 90 days |
| Counters against misuse, with a one-way code of the network address | `limits` | limits for codes and sign-ins | at most a day |
| Usage figures, only after a yes | `usage_events` | repairing what fails, seeing what is played | 60 days |
| Which one-way code was active on which day | `usage_active` | counting active and returning people | 400 days |
| Sums for each day | `usage_days` | the same, over years | kept; nobody can be found in them |

In the browser of somebody who opens the account page: two cookies that no script can read (signed in, 30 days at most), a third for ten minutes during a visit to Google, and in the browser's storage the random number of the browser, the time of the last renewal and a note that somebody signed in here. Opening any other page stores nothing of this.

## Rights, and how somebody uses them

| Right | How |
| --- | --- |
| See, take along | `/account/`: everything on the page, and one file with all of it (`GET /account/export`) |
| Correct | `/account/`: name, language, country, players, names of devices. The email address cannot be changed there yet |
| Withdraw consent | one tick on `/account/`, as easy as giving it. The code of the customer is then taken off the figures that are there |
| Delete | `/account/delete/`, in the app, or by writing to us |
| Complain, name somebody for the case of death or incapacity | by writing to us; the privacy page says so |

## Deletion

A code to the account's address proves who asks. The deletion page also works for somebody who no longer has the app and is not signed in: app stores ask for such an address, and searches find the page. Everything that hangs on the customer's row goes in one step. What stays:

| What stays | Why | How long |
| --- | --- | --- |
| The account's random number, the day it was opened, when and by whom it was deleted (`customer_deletions`) | to show that it was done, and to do it again after a backup was put back | no end set yet: see below |
| Our copy of the last mail, with the address | sending it again when the mail server was down | 7 days |
| Usage figures without the one-way code | counts | 60 days, then sums |
| The team's log, if the team did something with the account, under the random number (`audit`) | who in the team did what | 24 months |
| Backups of the hosting | repairing a fault | as the hosting does it; not ours to shorten |
| Enquiries to the company from the same person | kept apart from accounts on purpose | 24 months after the last contact |
| Scores on the customer's own devices | they belong to the app there | until the app's data is deleted |

After a backup was put back, accounts that were deleted since are there again. They have to be deleted once more: `customer_deletions` of the newer state says which.

## Consent

- **Usage figures:** never asked means no. The app asks once, on its menu, after the first round that was played to its end: never in a round, never in a hall, never while a player under 18 is chosen. Both answers look alike. The choice stays under Privacy in the app and on the account page. A "no" empties what waits on the device at once, also without internet; an account's "no" is told to the server as soon as it can be reached. What may be sent is a closed list (`website/contracts/usage.json`); the server refuses anything else. The owner can switch all of it off at once (`analytics_enabled`).
- **News by email:** off until somebody ticks it. Mails that the account needs (codes, new sign-in, deletion) are not news and hold no advertising.
- **Opening an account:** the sign-in form links to the terms and the privacy policy. There is no tick for them. Whether that is enough is for the lawyer.

## Children

- An account is for adults, and the sign-in form says so. We do not ask for an age, so a child can open one all the same.
- Children are players in an adult's account: a nickname and a character. The age group is optional, in four steps, never a date. Names that look like a phone number or an address are refused.
- Figures of a player in an age group under 18 are kept without any code for account or device and with the day only. This works only when the age group was set.
- No advertising, no messages between players, no public profile. The one public list, the weekly challenge on the website, has nothing to do with accounts.

## What protects it

Read in the code of this branch and of the branches for sign-in and figures on January 1, 2027. To be read again after they are joined.

- **No passwords.** Codes of six digits: good for 5 minutes, 5 tries, one use, only for the installation that asked; the next one after a minute. Limits for each address, installation and network. Only a one-way code made with the server's secret is kept, and the code stands in no log, no table and no answer.
- **Google:** server to server with state, nonce and PKCE. No script, button or picture of Google's on our pages. An address that Google does not run itself has to be proved with a code before it opens an account that is there already.
- **Tokens:** a short one (15 minutes) and a long one that changes with each use. An old one that comes back later ends the sign-in, and the customer gets a mail. Only one-way codes are kept. In the browser they are `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` cookies.
- **Requests from strangers' pages:** every change needs our own origin and the `X-Client` header, which no other site can send without our leave.
- **No telling whether an address has an account:** the answer to a request for a code is the same either way.
- **Access:** each look-up names the customer, so somebody else's player or device is simply not there. The team needs a second step at sign-in for the customers' pages, and what it does there is written down.
- **The website:** the content policy allows scripts from our own address only and none inside a page. The proof that comes back from Google behind the `#` is taken out of the address at once.
- **Transport:** https only, with HSTS.
- **Errors** are logged without what people typed.

## For the lawyer to decide

These are questions, not legal advice. What is said about the law has to be checked against its present text.

1. **Age of consent.** India's Digital Personal Data Protection Act, 2023 counts everybody under 18 as a child and asks for verifiable consent of a parent. Is an adult's account, proved by email, with the child as a nickname inside it enough? Does the sign-in form need a statement "I am 18 or older"? What has to happen when we learn that a child opened an account?
2. **Figures about children.** The Act forbids tracking and watching the behaviour of children. Ours keep no code for players under 18, but only if the age group was set. Should figures be off for every player without an age group?
3. **Grievance contact.** The law asks for a named contact and a time for the answer. The pages name the founder and "within one month". Who is it, with which address, and is the time right?
4. **Company name.** `company.name` is empty, so the brand stands where the legal name belongs: in the terms, the privacy policy and the notice. Who runs the accounts, and with which registered address?
5. **The notice.** Does the privacy page serve as the notice that the Act asks for, in the languages it asks for, or does the sign-in form need one of its own with a tick?
6. **Keeping and deleting.** Are 90 days for mails, 24 months for security events and the team's log, and 400 days for `usage_active` right? How long may `customer_deletions` stay? Does any rule ask us to keep logs of accounts for a minimum time, which would stand against deleting at once?
7. **A leak of data.** Who tells the authority and the customers, how fast, and with which words? There is no plan for it yet.
8. **Providers.** Contracts with the hosting and the mail provider, where their servers stand, and whether Google needs an entry of its own.
9. **Other countries.** Whether accounts are opened outside India at all; the European rules ask for more (legal basis for each purpose, a representative, records).

## Open points for the owner

- Email, phone and company name are not set in `website/site.config.ts` or the dashboard. Without them the legal pages can only point to the contact form.
- `legalReviewed` in `site.config.ts` stays `false`, and each legal page says so, until a lawyer has read all four.
- The Tamil texts need a native reader.
- `terms_version` is written with a new account only if `accounts.terms` is set in `config.php`. Set it to the date of the reviewed terms before accounts are opened, and change it with them.
- Google's console has to have the same name, privacy address and deletion address as the website.
