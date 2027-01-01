# The server with many people in it

Measured on January 1, 2027, with invented data. It says which questions are slow and that no list is read from end to end without need. It does **not** say how fast the real hosting is: shared hosting is slower and shared with others, and nothing was measured there.

- **Computer:** 4 virtual cores (Intel Xeon, 2.1 GHz), 15 GB; PHP 8.3.6, MariaDB 10.11 with 128 MB of memory for its data (the tables take about 1.3 GB). Other programs ran beside it, so a number can be off by a third from one run to the next.
- **How:** `php website/server/bin/dev-speed.php fill`, a minute of rest, then `time http://127.0.0.1:8377/api/v1`. Each thing five times; here is the middle one. The dashboard's numbers are its questions to the database without drawing the page. The apps' numbers are whole requests over http to PHP's own server, one after the other.

| Rows | |
| --- | --- |
| customers / devices / sign-ins / pairs of tokens | 20,000 / 39,933 / 39,933 / 159,732 |
| players / progress documents / rounds | 49,729 / 149,187 / 209,811 |
| events / lines of who was active when / sums of days | 500,000 / 595,467 / 20,852 |
| lines of account histories / mails | 100,157 / 40,000 |

## What was slow, and what was done

| | Before | After | Why it was slow |
| --- | --- | --- | --- |
| Figures, 7 days | 551 ms | 298 ms | as below |
| Figures, 30 days | 1,580 ms | 485 ms | "How many different ones" was asked up to three times for the same days, and the database read every day of all 400 for it. Now once for each time, over those days only. Versions and kinds of devices come from one question instead of two |
| Figures, 400 days | 3,943 ms | 2,855 ms | all of `usage_active` has to be read; 1.2 s of it is "the last version of each". An owner waits for this now and then, nobody else does |
| Tidying up, when there is nothing to delete | 4,234 ms | 683 ms | old mails were looked for by reading all mails, with their designed versions (2.5 s), and dead tokens and ended sign-ins by reading all of them, which also locks them for everybody meanwhile |

The very first tidying up after the filling, with much to delete, took 9.2 s before and 5.3 s after. It runs by the cron job or after an answer has gone out, so nobody waits for it.

**Indexes** (nothing is deployed, so they are in the steps themselves and in `back/`):

| Step | Table | Index | For |
| --- | --- | --- | --- |
| 004 | `customer_tokens` | `dead_at`, in place of `created_at`, which nothing asked for | deleting dead tokens (`EXPLAIN` before: all 90,355 rows estimated; after: a range) |
| 004 | `customer_sessions` | `ended_at` | deleting ended sign-ins, now in two steps, each with its own index |
| 004 | `mails` | `created_at`; `(kind, created_at)` | deleting old mails. The table is an older one: step 004 adds them, going back takes them away |
| 007 | `usage_days` | `(metric, day)` | finding the days whose sums are open, each time the page is opened (`EXPLAIN` before: all 23,422 rows; after: 1), and adding up one figure over some days (232 rows for a month) |

Not added: an index `(who_kind, day, who, first_day)` on `usage_active`. It halves one question of 50 ms, but would take 80 to 100 MB at this size (the two that are there take 77 and 96) and makes every line that is written slower. Telling the database to use the primary key for short times does most of the same for nothing (`Figures::seen`).

## The rest of the dashboard

| | ms | | ms |
| --- | --- | --- | --- |
| Customers, the newest first | 11 | One customer | 7 |
| Customers, the last page | 21 | Plans | 42 |
| Customers, last seen first | 119 | Groups; a group | 1; 4 |
| Customers, by name; by e-mail | 16; 15 | Overview | 5 |
| Customers, a part of an e-mail | 110 | Activity; E-mails | 1; 8 |
| Customers, with the free plan | 102 | Everything about one customer (the file) | 5 |
| Customers, on a TV now | 99 | One account deleted, with all in it | 9 |
| Customers, with Google; a group | 24; 69 | "No" to figures: one customer's code taken off | 1 |

Searching a part of an address and "last seen first" look at every customer; no index helps there. They grow with the number of customers: about half a second at 100,000, if it goes on in a straight line.

## The apps

| Request | ms | Request | ms |
| --- | --- | --- | --- |
| `GET /config` (guest) | 2 | `GET /progress` | 3 |
| `GET /games` (guest) | 2 | `POST /progress/sync`, 4 games | 7 |
| `GET /entitlements` (guest) | 2 | `POST /game-sessions`, 50 rounds | 15 |
| `GET /account` | 3 | `POST /analytics/batch`, 50 events | 12 |
| `GET /profiles` | 4 | `GET /game-sessions` | 3 |
| `GET /entitlements` | 7 | `GET /account/devices` | 2 |
| `GET /announcements` | 4 | `GET /account/history` | 3 |

The changes above made no difference here that is larger than the noise: these were quick before.

## Not measured

Many requests at the same moment; signing in (its mail decides how long it takes); the times on MySQL and PHP 8.2, where only the tests ran; real shared hosting. The activity log is searched without an index on the page of one customer: 2,014 lines took under 1 ms, but it is kept for 24 months.
