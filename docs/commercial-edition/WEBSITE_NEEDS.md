# What the website needs

A list for the team that looks after the website (part 35 of the plan). Nothing in `website/` was changed for it. Read on 2 January 2027 in `website/src`, `website/server` and `website/contracts` of this branch; the live site may be further.

**One sentence decides everything here:** the Commercial Edition is built and tested on a computer, **nobody has tried it on a real TV, and it is not for sale yet.** The website may offer a talk and a demonstration. It may not offer a product to buy, until [`COMMERCIAL_RELEASE_CHECKLIST.md`](COMMERCIAL_RELEASE_CHECKLIST.md) is done.

All Tamil below is a **draft that no Tamil reader has read**.

## Point by point

| # | Asked for | On the website now | Missing |
| --- | --- | --- | --- |
| 1 | Experience Studio information | Nothing by that name. The page for operators (`/business/operator/`) is the nearest | [Item A](#a-the-experience-studio) |
| 2 | Book a demonstration | Form with the kind "demo", a reference number, a dashboard with date, place and result | A place to show it. [Item B](#b-book-a-demonstration) |
| 3 | Birthday packages | A section "A birthday package, planned to the minute" on the page for play areas; birthdays on the events page | [Item C](#c-birthdays) |
| 4 | School solutions | `/solutions/schools/`, a demo for classes, learning activity described | [Item D](#d-schools) |
| 5 | Event organisers | `/solutions/events/` and `/business/event-partner/` | [Item E](#e-event-organisers) |
| 6 | Gaming centre licensing | `/business/operator/`; says "in preparation, no fixed price" | [Item F](#f-licences-for-gaming-centres) |
| 7 | TV showroom partnerships | Only the word "showrooms" in a list for installers | [Item G](#g-tv-showrooms) |
| 8 | Compatible hardware | `/hardware/` with three set-ups, and what was and was not tried | [Item H](#h-hardware) |
| 9 | Commercial Studio Mode | Only the older exhibition mode | [Item A](#a-the-experience-studio) |
| 10 | Contact and WhatsApp | Contact page, WhatsApp button, mail and phone from `site.config.ts` | Nothing |
| 11 | Tamil and English | Every page in both | A Tamil reader |
| 12 | Genuine gameplay | Films and pictures recorded in the games, marked so | Two games have none. [Item I](#i-real-pictures-of-the-games) |
| 13 | Licence enquiry | The general form | [Item F](#f-licences-for-gaming-centres) |
| 14 | Prices set by the administrator | The dashboard can change texts for the three set-ups (`settings.packages`) and the calculator's examples | [Item J](#j-prices) |
| 15 | Nothing invented, concept pictures marked | The rule stands in `website/BUSINESS_REQUIREMENTS.md`; the caption "Concept picture, not a real installation" is there | Keep it. [What must not be said](#what-must-not-be-said) |

## Facts that are true today

Use these, and nothing beyond them. Each has its source.

| Fact | Source |
| --- | --- |
| Eight games: Skybound, Wall Volley, Six Ball Challenge, Brain Jump, Dance Twin, Paint Your World, Motion Warriors, Ring Rivals | `website/contracts/games.json` |
| One player at a time. Others watch from behind a line | [Player locking](PLAYER_LOCKING_DESIGN.md) |
| Studio mode: sessions by minutes that run only during play, a queue, pause, more time, best scores under made-up names | [Studio guide](STUDIO_MODE_GUIDE.md) |
| A desk with PINs for owner and staff, prices in rupees set by the owner, numbers of the day | [Desk guide](OPERATOR_DASHBOARD_GUIDE.md) |
| Money: cash, UPI, card and other are **written down**. The software takes no payment and its receipt is not a tax invoice | [Billing guide](BILLING_GUIDE.md) |
| Runs without the internet. Nothing of the studio is sent anywhere | [Privacy](PRIVACY_AND_SAFETY.md) |
| No picture is kept in a studio; no game films there | [Privacy](PRIVACY_AND_SAFETY.md#the-camera) |
| Easier ways to play: no jumping, no squatting, sitting, slower, calm effects; six of the eight games can do all of them | [Safety](PRIVACY_AND_SAFETY.md#playing-safely) |
| An operator can run the TV from a phone in the same Wi-Fi, without an app | [Desk guide](OPERATOR_DASHBOARD_GUIDE.md#on-a-phone) |
| Licences without the internet are prepared, and switched off | [Licensing guide](LICENSING_GUIDE.md) |
| Android 8 or newer, ARM, Android System WebView 92 or newer | [Limits](KNOWN_LIMITATIONS.md#the-app) |

## Items, ready to do

### A. The Experience Studio

A page, for example `/solutions/studio/`, and one line in the menu. Ask the owner first: is there a studio with an address yet? Until there is, it describes **the product**, not a place.

> **A motion gaming studio that one person can run**
> Your visitors choose a game, stand in front of the screen and play with their whole body. At the desk you start the session, see the time that is left and write down the payment.
>
> - Time runs only while somebody really plays.
> - The next visitor is called by the screen.
> - Your name, your logo and your prices.
> - Works without the internet. No picture of anybody is kept.
>
> *In testing. We show it to you on request; it is not for sale yet.*

> **ஒருவரே நடத்தக்கூடிய அசைவு விளையாட்டு ஸ்டுடியோ**
> வருபவர்கள் ஒரு விளையாட்டைத் தேர்ந்தெடுத்து, திரையின் முன் நின்று முழு உடலாலும் விளையாடுகிறார்கள். நீங்கள் மேசையில் நேரத்தைத் தொடங்கி, மீதமுள்ள நேரத்தைப் பார்த்து, கட்டணத்தைக் குறித்துக்கொள்கிறீர்கள்.
>
> - உண்மையில் விளையாடும்போது மட்டுமே நேரம் ஓடும்.
> - அடுத்தவரைத் திரையே அழைக்கும்.
> - உங்கள் பெயர், உங்கள் லோகோ, உங்கள் விலைகள்.
> - இணையம் இல்லாமல் இயங்கும். யாருடைய படமும் சேமிக்கப்படாது.
>
> *சோதனையில் உள்ளது. கேட்டால் காட்டுகிறோம்; இன்னும் விற்பனைக்கு இல்லை.*

Pictures: the screens of `VISUAL_REVIEW.md` in this folder, once it is there. They are real screens with made-up names.

**Also change:** two answers are no longer exact. `partners.ts`, "How do visitors pay?" and `business.ts`, "Sell rounds at your own counter. The software does not take payments": still true, but add "In the studio edition, now in testing, the desk writes down what was paid." And `business.ts` calls licence activation and accounts "planned, without a date": both are built, switched off, and not tried. "Prepared, not available yet" is the exact word.

### B. Book a demonstration

The form is there. Missing is an honest line about where: at your place, in a video call, or at ours once there is a room.

> **See it before you decide.** Tell us your town and how large your room is. We answer with a day and with what we would bring. A demonstration commits you to nothing.

> **முடிவெடுக்கும் முன் நேரில் பாருங்கள்.** உங்கள் ஊரையும் அறையின் அளவையும் சொல்லுங்கள். ஒரு நாளையும், என்ன கொண்டு வருவோம் என்பதையும் பதிலாகச் சொல்வோம். பார்ப்பதால் எந்தக் கட்டாயமும் இல்லை.

To do: tick boxes for "at my place", "video call". No promise of an answer within hours unless somebody keeps it.

### C. Birthdays

The running order on the play areas' page is good. Add what the app does now: the operator writes a greeting for the screen ("Happy birthday, Anu!"), several children share one session with "Change player", Paint Your World has looks for a birthday.

> **A birthday in front of the screen.** The screen greets the birthday child by a made-up name or a nickname, the children take turns, and an adult looks after the floor. One child plays at a time.

> **திரையின் முன் ஒரு பிறந்தநாள்.** திரை பிறந்தநாள் குழந்தையைச் செல்லப்பெயரால் வாழ்த்தும்; குழந்தைகள் மாறி மாறி விளையாடுவார்கள்; ஒரு பெரியவர் இடத்தைப் பார்த்துக்கொள்வார். ஒரு நேரத்தில் ஒரு குழந்தை மட்டும்.

Must stand there too: the rules for children ([Safety](PRIVACY_AND_SAFETY.md#a-guardians-yes)), and no price unless the owner has set one.

### D. Schools

- Brain Jump has more now: puzzles, memory questions, questions that follow the child, five or ten a round, and a **class page** with counts only, without names. The number of questions on the site has to be counted again from the app.
- Say: "Teachers see which topics often needed help. No names, no marks." (ஆசிரியர்கள் எந்தத் தலைப்புகளுக்கு அடிக்கடி உதவி தேவைப்பட்டது எனப் பார்க்கலாம். பெயர்களோ மதிப்பெண்களோ இல்லை.)
- Do not say that children learn better, faster or anything measured. Nobody has measured it, and no teacher has read the questions yet.

### E. Event organisers

Add: exhibition mode brings its show back after a power cut, asks for the next group when the time is over, and has a pause for everything. Paint Your World can carry an event's name, colours and logo. A real bat stays off until the organiser allows it.

### F. Licences for gaming centres

A short form, or the general one with a kind "licence". For it `website/contracts/enquiry.json` needs `licence` in `kinds`, and the server and the dashboard have to know it.

Ask for: kind (studio, gaming centre, school, event), number of screens, town, what they have already, and when. **Not** for the device code: that comes later, by a way of its own.

> **Licence for your centre.** Each licence belongs to your devices and works without the internet. Prices depend on the number of screens and on how long; we make you an offer. The licence is in preparation: today we are looking for the first studios to test with us.

> **உங்கள் மையத்திற்கான உரிமம்.** ஒவ்வொரு உரிமமும் உங்கள் சாதனங்களுக்கே உரியது; இணையம் இல்லாமலும் இயங்கும். விலை திரைகளின் எண்ணிக்கையையும் காலத்தையும் பொறுத்தது; உங்களுக்கு ஒரு விலைப்புள்ளி தருகிறோம். உரிமம் தயாராகி வருகிறது: எங்களோடு சோதித்துப் பார்க்க முதல் ஸ்டுடியோக்களைத் தேடுகிறோம்.

Do not list features by kind of licence as if they were different products: the app does not separate them yet ([why](LICENSING_GUIDE.md#what-a-licence-does)).

### G. TV showrooms

New: a page for partners, `/business/showroom/`, beside the five that exist (`partnerIds` in `website/src/nav.ts`, `website/src/content/partners.ts`).

> **People stop where somebody is playing.** One TV from your floor, a phone on a stand and our exhibition mode: visitors raise a hand and play. The screen shows your shop's name and goes on by itself when they leave.
> What you need: a TV or box with Android 8 or newer, about 3 by 3 metres of free floor, somebody who keeps an eye on it.

> **யாராவது விளையாடினால் மக்கள் நின்று பார்ப்பார்கள்.** உங்கள் கடையிலுள்ள ஒரு டிவி, தாங்கியில் ஒரு ஃபோன், எங்கள் கண்காட்சி முறை: வருபவர்கள் கையை உயர்த்தி விளையாடலாம். திரையில் உங்கள் கடையின் பெயர் வரும்; அவர்கள் சென்றதும் அது தானாகத் தொடரும்.
> தேவையானவை: Android 8 அல்லது புதிய டிவி அல்லது பெட்டி, சுமார் 3 x 3 மீட்டர் காலி இடம், பார்த்துக்கொள்ள ஒருவர்.

No brand of TV is named as a partner. "Works with" a model only after the [device checklist](DEVICE_TESTING_CHECKLIST.md) has a result for it.

### H. Hardware

- The page says what was tried and what was not. Keep that. Add a table **with results only**: model, Android version, date, tried by us or by a customer. It is empty today except for what the owner has confirmed for the free app.
- Add the limits that buyers meet first: WebView 92 or newer; ARM; Fire TV, Samsung and LG have no app; a webcam in a TV's socket works only on some TVs; the same app on TV and phone; a Wi-Fi of one's own.
- A charger for the phone is not optional in a studio.

### I. Real pictures of the games

Skybound, Wall Volley, Six Ball Challenge, Brain Jump, Dance Twin and Paint Your World have films and pictures. **Motion Warriors and Ring Rivals have none**, and the site still counts six experiences. To do: record both in the software, decide with the owner whether they stand beside the six, then change the number everywhere ("six" stands in `home.ts`, `business.ts`, `about.ts`, `technology.ts`). Paint Your World is called "in testing, not released" there; it has been in the app since 1 January 2027.

Real people only with their written yes, a parent's for a child. Names of games may still change: two have not been checked for rights.

### J. Prices

There are none, and nobody invents one. Needed: a field for each product in the dashboard (price, "from", currency, with or without tax, "on request"), shown only when the owner has filled it in, and hidden otherwise. Today `settings.packages` only replaces texts of the three set-ups. Until then the pages say "We make you an offer" (உங்களுக்கு ஒரு விலைப்புள்ளி தருகிறோம்).

## What must not be said

- No customers, studios, reviews, numbers of players, revenue or partners. There are none to name.
- Not "for sale", "certified", "safe for everybody", "patented", "AI that knows who you are".
- Not "two players at the same time".
- Not "accepts UPI payments". It shows your UPI code, and a person checks that the money came.
- Not "GST invoice", "billing software" or "accounting".
- Not "no delay", "60 frames", "works on every TV": nothing has been measured on a device.
- Not better than, or an alternative to, a named competitor. Nothing was compared ([why](COMPETITIVE_ANALYSIS.md)).
- Nothing about health, weight, therapy or learning results.
- A drawn room, hall or studio always has the caption that it is a concept picture.
- The Tamil is not called checked before a reader has checked it.
