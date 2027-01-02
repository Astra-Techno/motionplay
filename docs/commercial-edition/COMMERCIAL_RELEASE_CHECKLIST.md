# From today to the first paying customer

What has to happen, in this order. A box is ticked only by the person named, after the check in the same row. **On 2 January 2027 nothing below is ticked.**

"First customer" means the first person who pays in your **own** studio. Selling the app to other studios comes after it, in [part 7](#7-before-another-studio-gets-the-app).

Who: **Owner** · **Operator** (whoever stands at the desk) · **Lawyer** · **Accountant** · **Reader** (reads Tamil as their mother tongue) · **Teacher** · **Claude** (changes the program, never signs, pays or decides).

## 1. See it work

| ✓ | What | Who | How it is checked | Guide |
| --- | --- | --- | --- | --- |
| ☐ | All checks green on the commercial branch | Claude | GitHub: **Checks** and **Commercial test app** | [Test report](TEST_REPORT.md) |
| ☐ | The 30-minute round on your TV and phone | Owner and one helper | Passed, as its page says | [Device checklist, A](DEVICE_TESTING_CHECKLIST.md#a-the-30-minute-round) |
| ☐ | The worst faults of it repaired, and the round done again | Claude, Owner | The same page | |
| ☐ | The full round: devices, rooms, grown-ups, then children and older adults with consent | Owner, helpers, parents | Every line has a result | [Device checklist, B and C](DEVICE_TESTING_CHECKLIST.md#b-before-people-come) |
| ☐ | Decide which games you offer. Leave out what was not fun or not fair | Owner | Desk, Settings, **Games offered** | |
| ☐ | The eight-hour day | Owner | Passed, as written there | [Performance report](PERFORMANCE_REPORT.md#eight-hours-on-the-real-tv) |

Do not go on to part 4 before the full round has passed. Parts 2 and 3 can begin at once.

## 2. Words, law and insurance

| ✓ | What | Who | How it is checked | Guide |
| --- | --- | --- | --- | --- |
| ☐ | A Tamil reader reads every screen, the safety rules and the signs for the wall | Reader | Their list is empty or repaired | [Privacy and safety](PRIVACY_AND_SAFETY.md#for-the-wall) |
| ☐ | A teacher reads the questions of Brain Jump, if children play it | Teacher | The list in the games' document is answered | [Game improvements](GAME_IMPROVEMENTS.md#to-be-checked-by-a-teacher) |
| ☐ | A lawyer reads the privacy notice, the consent for children, the rules of the house, and says what the Digital Personal Data Protection Act asks of you | Lawyer | Written answer | [Privacy and safety](PRIVACY_AND_SAFETY.md) |
| ☐ | The names of the games and of the product are checked for rights, before they are printed | Lawyer | Written answer. Motion Warriors and Ring Rivals were never checked | [Known limitations](KNOWN_LIMITATIONS.md#the-games) |
| ☐ | Insurance that covers people who jump in your room, children too | Owner | The policy names it | |
| ☐ | Permits, entertainment tax and fire rules of the place; the landlord's yes | Owner | Papers in a folder | |
| ☐ | What a receipt of yours has to show, and whether you need GST invoices | Accountant | Written answer, put into the lines of the receipt | [Billing guide](BILLING_GUIDE.md) |
| ☐ | Music: only ours, or a licence for what else is played in the room | Owner | | |

## 3. Keys and the signed app

The test app is signed with a public key. **No customer's visit may depend on it.**

| ✓ | What | Who | How it is checked | Guide |
| --- | --- | --- | --- | --- |
| ☐ | The app key and two update keys made, on your own computer | Owner | The files open with the password | [Deployment guide, 1](DEPLOYMENT_GUIDE.md#1-make-the-two-keys-once-on-your-own-computer) |
| ☐ | Two copies of them on USB sticks in two places | Owner | Each stick was opened once | The same |
| ☐ | The protected environment on GitHub with the secrets, and you as the one who approves | Owner | A release waits for your press | [Deployment guide, 2](DEPLOYMENT_GUIDE.md#2-put-them-on-github) |
| ☐ | Decide where customers' updates come from: GitHub, or your own website (`-PcommercialPages`). If the repository becomes private, it has to be your own | Owner | An address that opens without a sign-in | [Deployment guide](DEPLOYMENT_GUIDE.md#what-a-device-checks-before-it-offers-an-update) |
| ☐ | The commercial branch joined to `main`, after your yes. GitHub shows the release button only for a workflow on the main branch | Owner, Claude | **Actions** shows "Commercial release" | |
| ☐ | The first **beta** built, signed and installed on your TV and phone | Owner | Its name is **MoveNWow Commercial**, without "(test)" | [Deployment guide, 3](DEPLOYMENT_GUIDE.md#3-release) |
| ☐ | A second beta, and the update from the first to the second on the device itself | Owner | Prices, PIN and sessions are still there | The same |
| ☐ | The 30-minute round once more, with the signed app | Owner | Passed | |
| ☐ | The same file given to the **stable** channel | Owner | The studio's devices find it | The same |

The news of an update runs out after 90 days. Write the day into your calendar: run **stable** again before it.

## 4. The room

| ✓ | What | Who | How it is checked | Guide |
| --- | --- | --- | --- | --- |
| ☐ | Screen and camera fixed, cables covered, 2 m free on every side, the line for watchers | Owner | Measured with a tape | [Privacy and safety](PRIVACY_AND_SAFETY.md#playing-safely) |
| ☐ | The TV can't tip over, the phone can't fall, both have air | Owner | Pushed by hand | |
| ☐ | A Wi-Fi of your own with a password, never given to guests | Owner | | [Operator's phone](OPERATOR_DASHBOARD_GUIDE.md#what-it-protects-and-what-it-does-not) |
| ☐ | Charger for the phone, spare phone with the same app, paper and pen | Operator | The spare phone was the camera once | |
| ☐ | First-aid box, emergency numbers, who calls whom | Owner | On the wall | |
| ☐ | The notices printed, in both languages, after Lawyer and Reader | Owner | They hang where people read them **before** they pay | [Privacy and safety](PRIVACY_AND_SAFETY.md#for-the-wall) |

## 5. The desk

Do this in the **signed** app. What the test app wrote down does not come over, and receipt numbers can't be changed after the first one.

| ✓ | What | Who | How it is checked | Guide |
| --- | --- | --- | --- | --- |
| ☐ | The owner's PIN, kept on paper in a safe place | Owner | Signed in once after a restart | [Desk guide](OPERATOR_DASHBOARD_GUIDE.md#the-first-time) |
| ☐ | A PIN for each member of staff; rights for discounts, refunds and totals decided | Owner | Each has signed in once | [Desk guide](OPERATOR_DASHBOARD_GUIDE.md#owner-and-operator) |
| ☐ | Your prices, your packages, the free demonstration | Owner | No package without a price is offered | [Billing guide](BILLING_GUIDE.md#prices) |
| ☐ | Studio's name, lines of the receipt, GST number if you have one, letters of the station | Owner, Accountant | A printed receipt | [Billing guide](BILLING_GUIDE.md#receipts) |
| ☐ | The UPI id: typed in, scanned with two apps, and **one real payment of one rupee** seen in your UPI app | Owner | The right name appears before paying | [Billing guide](BILLING_GUIDE.md#taking-a-payment) |
| ☐ | The days after which names are deleted; visit codes off, or on with the sentence read aloud | Owner | Desk, Settings, **Privacy** | [Privacy and safety](PRIVACY_AND_SAFETY.md) |
| ☐ | **Studio mode** on; a visitor tries to get out with remote, finger and Back | Operator | Every way ends at the PIN | [Studio guide](STUDIO_MODE_GUIDE.md) |
| ☐ | The TV's own settings locked, if it can do that | Owner | | |

## 6. Practice, then open

| ✓ | What | Who | How it is checked | Guide |
| --- | --- | --- | --- | --- |
| ☐ | The operator reads the studio guide and runs ten sessions with friends | Operator | Without asking you | [Studio guide](STUDIO_MODE_GUIDE.md) |
| ☐ | Practised: emergency stop, power cut, lost phone, money back, wrong method | Operator | Each once, without the guide | [Studio guide](STUDIO_MODE_GUIDE.md#when-something-goes-wrong) |
| ☐ | The evening's routine: cash counted, UPI compared, what waits cleared, a copy saved | Operator | Paper and **Money** agree | [Billing guide](BILLING_GUIDE.md#at-the-end-of-the-day) |
| ☐ | The copies lie somewhere else too, one each week and one each month | Owner | One was opened on another computer | [Desk guide](OPERATOR_DASHBOARD_GUIDE.md#copies-and-several-stations) |
| ☐ | A week with invited guests who pay nothing. Their questions written down | Owner, Operator | You would pay for it yourself | |
| ☐ | **The first paying visitor** | | | |

## 7. Before another studio gets the app

None of this is needed for your own studio.

| ✓ | What | Who | How it is checked | Guide |
| --- | --- | --- | --- | --- |
| ☐ | Two licence keys made, and kept apart from the app's keys | Owner | | [Licensing guide, 1](LICENSING_GUIDE.md#1-make-the-key-once) |
| ☐ | **A licence for your own studio's devices, ready before** the first app that knows the keys | Owner | Entered within its 14 demo days | [Licensing guide, 2 and 3](LICENSING_GUIDE.md#2-build-an-app-that-knows-the-keys) |
| ☐ | Decide what each kind of licence holds. Today the app enforces only its end, the games and the operator's phone | Owner, then Claude | | [Known limitations](KNOWN_LIMITATIONS.md#licences) |
| ☐ | Your prices, a contract, who helps when something fails, what happens at the end | Owner, Lawyer | | |
| ☐ | Somebody from outside looks at the security | Owner | Their report | [Known limitations](KNOWN_LIMITATIONS.md#security-in-general-words) |
| ☐ | The website says what is true today, and not more | Website team | | [Website needs](WEBSITE_NEEDS.md) |
| ☐ | The first customer tries it in their own room, on their own devices, before they pay | Owner | The 30-minute round there | [Device checklist](DEVICE_TESTING_CHECKLIST.md) |

## If something goes wrong after the opening

Stop that game or the whole station first, then look. What to save: [Device checklist, E](DEVICE_TESTING_CHECKLIST.md#e-after-a-problem). Going back to an older app needs a new build with a higher number: [Deployment guide](DEPLOYMENT_GUIDE.md#3-release).
