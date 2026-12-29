# What the website is for, and what it may say

From the owner's plan of 28 December 2026 ("Premium commercial website transformation").

**Goal:** a school principal, mall owner, entrepreneur, event planner or investor understands within
a minute what the product is, how it works, where it can be installed, what business it offers and
how to become a customer or partner, and then sends an enquiry. Not a children's page.

**Main action:** Request a demo. **Second:** Download the app. Every page ends in the enquiry form.

## Voice

- A technology company speaking to business people: calm, exact, confident, short sentences.
- Say what it does, then what they get. No slogans in a row, no exclamation marks, no emoji, no
  "revolutionary", "seamless", "unleash", "next-level", "elevate". No dashes as punctuation.
- The name is `{brand}` in all texts (`named()` puts today's name in), the company `{company}`.
- "Players", "visitors", "students", "teams", not "kids" outside the schools and home pages.
- Tamil: written, professional Tamil (எழுத்து நடை) as a good company brochure would use, with the
  English words that Tamil business people really use. The same content, not word for word.

## Facts that may be stated

- Camera-based games and activities played with body movement, on a TV or projector. No controller.
- An ordinary camera: the camera of an Android phone, or a webcam on a computer. No depth sensor, no
  wearable, no markers.
- The body is found by a machine-learning model that runs on the device itself. 33 body points. The
  picture is not sent to a server; with a phone and the Android app as camera, only the points of the
  body go to the TV, over the local network. Pictures are kept only in two cases, on the device:
  Skybound's party mode (small photos for the board, can be switched off) and a Dance Twin Studio
  clip that somebody asked for.
- The Android app holds all games and runs without internet once installed. The TV and the phone need
  the same Wi-Fi network, not the internet. Android 8 or newer, ARM devices. iPhones: browser only.
- One player at a time; others watch from behind a line, outside the marked floor. Only the player
  stands inside it. About 3 by 3 metres of free floor, the camera about 2.5 metres
  from the player at chest height, light from the front.
- Six experiences: **Skybound** (adventure run: jump, squat, step aside; 60-second rounds in party
  mode), **Wall Volley** (volleyball against a wall, two-minute rounds), **Six Ball Challenge**
  (cricket, six balls), **Brain Jump** (learning: 217 questions in Tamil and English on numbers,
  letters, words, shapes; three age groups; the answer is chosen by walking and raising a hand),
  **Dance Twin** (a character copies the dancer, about 40 seconds), **Dance Twin Studio** (free
  dance, own music, a clip saved on the device).
- **Paint Your World** (art without score: five modes, fifteen brushes, English and Tamil) is **in
  testing and not released**. It stands beside the six, never among them, and is only offered as a
  demo. It is recreation: no word on treatment, therapy or health.
- **Exhibition mode:** an unattended loop for halls: event name and logo on the screen, chosen
  games, demonstration play while nobody is there, session length, the day's best scores, a count of
  rounds. No names and no pictures are kept.
- Teachers can write their own five questions (on this website).
- Rendering in 3D on the device (WebGL, WebGPU where available), quality adapts to the device.
- Early stage: the app is a preview build, shown at StartupTN on 8 January 2027.
- Made in Sivakasi, Tamil Nadu, India. Founder: Mathavan. Software architect with more than 15 years
  of experience.

## Proposed, and always marked as proposed

- **Station:** TV of 43 to 65 inches, Android TV device, phone or camera on a stand, 3 x 3 m.
- **Arena:** projection of 100 to 150 inches, portable screen, camera, sound; darkened or shaded
  place; about 5 x 6 m.
- **Mega:** modular LED wall, professional installation, computer; planned for each site.
- Planning values used on the pages, **to be confirmed by the owner**: Station set up by one person in
  under an hour, on one ordinary socket; Arena by two people in a few hours, on two sockets of one
  circuit; Mega from about 6 x 8 m; two to three minutes for each turn, so 20 to 30 turns in an hour
  without gaps; about 3 x 5 m of workshop and about two weeks for a partner's trial. The home page
  calls the setup row "planning value".
- Business models, licences, prices, support: "proposed", "in preparation", "agreed case by case".
- Only the TV with a phone as camera has been tried on real devices by the maker. Projector, LED and
  other cameras are designed for, not yet verified. This stands in full on `/hardware/`,
  `/technology/`, `/business/` and `/business/installation/`; other pages say only "Proposed
  configurations. Projection and LED are confirmed after a site check."
- Screens controlled by gestures and contests under a customer's name: only "on request".

## Never

Customers, partners, testimonials, awards, press, certificates, patents, numbers of users, revenue,
guaranteed or typical earnings, "franchise", learning gains, health benefits, medical or therapy
use, "tested with" devices that were not, dates for features that do not exist. No past company
names. No sentence that a visitor could later hold against the owner.

Future (say "planned", without a date): accounts, licences and device activation, subscriptions,
online payment, remote management, analytics, a distributor portal, more than one player.

## Pages

| Address                                                                                | Page                                 | Content file                                 |
| -------------------------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------- |
| `/`                                                                                    | Home, ten sections                   | `content/home.ts`                            |
| `/solutions/schools/` `play-areas/` `malls/` `events/` `corporate/` `home/`            | Industry pages                       | `content/solutions/*.ts`                     |
| `/experiences/`                                                                        | All six, and the live demonstrations | `content/experiences.ts`                     |
| `/experiences/<skybound, cricket, wall-volley, brain-jump, dance-twin, dance-studio>/` | One experience                       | same                                         |
| `/experiences/paint-your-world/` | Paint Your World, in testing | `content/paint.ts` |
| `/demos/dance/` `gestures/` `challenge/` `room/` `planner/` `class/` `party-page/`     | Live demonstrations and tools        | `demos/words/`                               |
| `/technology/`                                                                         | Technology                           | `content/technology.ts`                      |
| `/business/`                                                                           | Start a business: models compared    | `content/business.ts`                        |
| `/business/event-partner/` `operator/` `distributor/` `installation/` `international/` | Partner pages                        | same                                         |
| `/business/calculator/`                                                                | Revenue calculator                   | `content/calculator.ts`                      |
| `/hardware/`                                                                           | The three configurations in detail   | `content/hardware.ts`                        |
| `/about/` `/contact/` `/download/` `/privacy/` `/camera-privacy/` `/terms/` `/safety/` | Trust                                | `content/about.ts`, `contact.ts`, `legal.ts` |
