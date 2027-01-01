# The dashboard's pages about players and games

For the owner, in plain words. The dashboard is at `https://YOUR-SITE/admin/`. This guide is about the pages for the people who play: Customers, Games, App settings, Announcements and Figures. Enquiries and quotations are as before (`website/server/README.md`).

Three words that are easy to mix up:

- A **customer** is an account: one e-mail address.
- A **player** is a name inside an account. A family is one customer with several players.
- A **guest** plays without an account. Nobody knows who they are, so no page lists them.

## On the first day

Before you tell anybody about accounts:

1. **Set up your second step** (below). Until you have, somebody who gets hold of your password could do it in your place.
2. **Look at People.** Does everybody there still need to be there? Only an owner sees customers. Have two owners, each with their own sign-in, so that one can help the other when a phone is lost.
3. **Try the sign-in yourself** on a real TV and a phone, by e-mail and with Google. Accounts have to be on for that (`accounts.on` in `config.php`). You are then the first customer on the page Customers.
4. **Look at App settings.** At the start: guests may play, all games are free, subscriptions and payments are off. That is right for the beginning. Change nothing that you do not need.
5. **Look at Games.** All eight should be on, for all devices.
6. **Make the group for founding members,** if you want one, before the first people come: with a first and a last day it fills itself. A badge promises nothing, and it should not.
7. **Delete your own test account** at the end, with Customers, "Delete for good". Then you have seen it work, and the numbers start clean.

Then, each week: a look at Figures (camera and errors first), and the activity log for anything you do not recognise.

When the server itself notes an error, the owners get a mail, at most one a day, and the first page says how many there were. What it was stands in the hosting's error log, in lines that begin with `[site]`.

## Who can do what

| | Owner | Manager | Team member |
| --- | --- | --- | --- |
| Figures | yes | yes | no |
| Customers: look, change, export, delete | yes | no | no |
| Games, plans, groups | yes | no | no |
| App settings | yes | no | no |
| Announcements | yes | no | no |
| Activity log | yes | no | no |

All of these pages need the second step. The activity log needs it as soon as you have set it up. Somebody without the role does not see the line in the menu, and is refused when they type the address.

Every change is in the activity log: who, when, what, and the reason. It keeps customer numbers, not names.

## The second step

A code of six digits from an app on your phone, asked once after each sign-in, when you open one of these pages.

**Setting it up:** Your account, Second step. Install an authenticator app (Google Authenticator, Microsoft Authenticator or Aegis), type the key that the page shows, then the code and your password. You get **eight spare codes, shown once**. Write them on paper. Each works once.

| If | Then |
| --- | --- |
| The phone is not at hand | type a spare code |
| The phone is gone for good | another owner resets it under People; or use a spare code, take the step away on the same page, and set it up again |
| The only owner has neither | the setup key in `config.php`, as for a lost password (`website/server/README.md`, 5) |
| "That code is not right" all the time | the phone's clock must set itself |

## Customers

**The list** has everybody with an account, the newest first. Search by a part of the e-mail, the name or the customer number. Filters: active or paused, signs in with Google or with a code, plan, group, signed in on a TV right now, and the days when the account was opened. The numbers at the top are counted at that moment. Deleted accounts are in no list; only how many there were is kept.

**One customer** shows their account, ways to sign in, devices, plan, groups, what they were given, and what they can play with the reason that they read themselves.

- **Players:** only how many. Names and ages are the family's own.
- **How they play:** only if they agreed to usage figures. If they said no, or were never asked, the page says that and shows nothing. Rounds of players marked as under 18 are never in it.
- **What the team did:** everything from the activity log about this account, with the reasons.

**What you can do.** Each needs a reason in a few words. It stays in the log for 24 months, also when the account is gone, so **write no names and no addresses in it**; one with an e-mail address is refused.

| | What happens |
| --- | --- |
| Pause the account | Signed out on every device at once; signing in is refused. Nothing is deleted. They get a mail without your reason. They can still play as a guest |
| Open it again | They can sign in again, and get a mail |
| Sign out everywhere | For somebody who lost a device. They can sign in again at once |
| Remove one device | Signs that one out and takes it off the list. It can come back with a new sign-in: this is no ban |
| Give something | One game, all games or commercial use, as a present, a promotion or early access, always with a last day. While every game is free, only early access makes a difference |
| Take back | Counts at once. It stays in the list as history. What came by a group is taken back on the group's page |
| Export their data | One file with everything about them, also the players' names. It is for the customer: **send it only to the address of that account**, and delete your copy |
| Delete for good | Type their e-mail address to confirm. Everything goes at once and cannot be brought back. They get a last mail |

**When somebody writes "delete my account" or "send me my data":** ask them to do it themselves on `/account/delete/` or `/account/`; there a code to their mailbox proves who they are. Do it for them only when the mail comes **from the address of the account**, and answer to that address. Anybody can write under any name.

## Games

Each game can be on or off, for some devices only, from a version on, or open to early testers only. You can change names, texts and the place in the menu.

- **Off** means off for everybody, whatever they were given.
- **Premium** is only a note for later. No player sees it, and the game stays free.
- **Early access** closes the game for everybody except customers who were given early access.
- **Retired** takes the game out of the app.

If a change takes the game away from somebody, the page first shows from how many customers and on which devices. It is saved only after you tick that you read it. "Show what it does first" looks without saving.

### Plans

There is one: Free. Everybody has it, it costs nothing and does not end. You can limit the number of players or devices; 0 means no limit, and nobody loses what they have. The other kinds are only named. Nothing here can charge anybody. Before you think about paid plans: [SUBSCRIPTION_MIGRATION_PLAN.md](SUBSCRIPTION_MIGRATION_PLAN.md).

### Groups of customers

For example founding members, a school fair, testers. Two things to keep apart:

- **The group gives a badge**, which the customer reads in their account. Nothing else.
- **What its members may play** you give on the group's page, with a first and a last day.

People come in by themselves when they open an account and fit the rule (days, or a campaign: a link such as `https://YOUR-SITE/account/?utm_campaign=school-fair`, on which they then sign in). Those who were there before come in when you press "Put them in". You can add and take out single ones by hand. Do not promise anything "for life": the page refuses such words in a name or badge.

## App settings

**The most powerful page: each change counts for every installed app,** also on people's televisions. What each setting does stands beside it; more in [REMOTE_CONFIGURATION.md](REMOTE_CONFIGURATION.md).

- Write a short note why. In half a year you will want to know.
- If a change takes something away, the page says what and asks for a tick.
- **Subscriptions and payments cannot be switched on.** They are not built.
- "Everybody has to sign in" also shuts out children who play without an account today. Look at the number of guests in Figures first.
- **A mistake?** The history below has every version. "Back to this one" brings it back.
- A browser can take a minute, an app takes it at its next start, and one without the internet keeps the old settings.

## Announcements

Short messages inside the app and on the account page, in English and Tamil. No e-mail goes out. At most five show at once, critical ones first.

Choose for whom: devices, versions, language, groups. Nothing ticked means everybody. "Look at it first" shows it in both languages before anything is kept. It shows from its first day on when it is **switched on**; the switch in the list stops it at once.

A promotion goes to nobody who said no to offers. "Critical" is for what people must know, such as a fault. If everything is critical, nothing is.

## Figures

How much is played, which games, which devices, and what goes wrong. Choose the days at the top. Under each part "What is counted" says exactly what a number means.

Read them with care:

- **Most are only of people who agreed to usage figures.** They show whether something goes up or down, and compare games. They are not everything that is played.
- **Accounts, players, devices and guests are four different things.** Never add them up, and never call any of them "people".
- **"No data yet" is not zero.** Nothing was sent, so nobody knows.
- A share of very few says little: look at the "3 of 5" beside the "60%".

"Camera did not work" and "Errors" are the most useful ones at the beginning: when they jump after an update, something broke.

Before you show a figure to somebody outside, such as an investor, copy its sentence from "What is counted" too.

## When something seems wrong

| What you see | Most likely |
| --- | --- |
| "This form is too old" | The page was open too long. Load it again |
| "Somebody changed ... in the meantime" | Somebody else in the team was faster. Look again, then make your change once more |
| A customer "cannot sign in" | Look at their page: paused? If not, ask whether the code arrived (spam folder), and look whether maintenance is on in App settings |
| A customer "cannot play a game" | Their page, "What they can play": it says why, for the device that they used last |
| A change does not show on a TV | The app was not restarted, or has no internet |
| Something in the activity log that nobody did | Change your password, which signs out your other devices. Lock the person out under People |

If everything about accounts has to stop at once: `accounts.on` to `false` in `config.php`. The app then works as it did without accounts, and nothing is deleted.
