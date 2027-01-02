# Known limitations

What the Commercial Edition can't do, does badly, or has never shown with real people. State: 2 January 2027. Read it before you promise anything to a customer. The list for the free app is [`docs/KNOWN_LIMITATIONS.md`](../KNOWN_LIMITATIONS.md).

## The biggest one

**Nothing here has been tried on a real TV, phone, webcam or with real people.** All tests use made-up players, a pretended Android app and a browser on a computer without a graphics card. Every limit, speed, distance and time in the games is a first guess. What has to be tried, step by step: [`DEVICE_TESTING_CHECKLIST.md`](DEVICE_TESTING_CHECKLIST.md).

## Camera and room

- **One ordinary camera.** Depth is only estimated. A punch or an arm straight at the camera is less exact than one to the side.
- It has to see the whole body: 2 to 3 m away, and about 3 by 3 m of floor. In a narrow room most games can't be played. Nobody has tried where exactly it stops.
- A dark room gives few pictures a second, a window behind the player hides the body, coloured party light changes the colour of a shirt. The game says so, but can't repair it.
- Under about 10 readings a second quick moves are missed. A slow phone does not become fast.
- **The app can't see whether the floor is free.** It knows no furniture, cable or step. Keeping the space free is the staff's job.
- A webcam in a TV's USB socket works only if that TV passes cameras on to apps.
- The delay shown in the panel is an estimate and leaves out the TV's own delay.

## Body tracking

- Fingers and faces are not followed. Wide clothes that hide the legs, black before black, and people who sit deep in a sofa may not be found well.
- A camera that looks steeply down can take somebody who stands for somebody who sits. Settings, Players, **Standing** puts it right.
- Small children are the hardest: the body model was not made for them by us, and no child has tried it.
- The body model is Google's MediaPipe. What it can't see, we can't either.

## Who the player is

- **One player at a time**, in every game. Two bodies are looked for; a third person may hide the player, and then the round waits.
- Two people of one size in the same shirt (a school uniform) can be exchanged when the player walks out and the other one takes the place. No face is looked at, on purpose.
- In simulation two people alike who walk round each other were mixed up in about 7 % of the readings at 7 readings a second, 0.9 % at 15, none at 30. Different shirts: none. Real people: pending. More in [`PLAYER_LOCKING_DESIGN.md`](PLAYER_LOCKING_DESIGN.md#limits).
- **Two players at the same time exist only as a test page.** No game uses it, and nobody may sell it. See [`TWO_PLAYER_ARCHITECTURE.md`](TWO_PLAYER_ARCHITECTURE.md).

## Choosing with a hand

- Small choices that stand close together are quicker with the remote.
- A hand that holds a cup or a phone in front of the chest looks like a pointing hand.
- Switched off where it would be in the way: Paint Your World has hands of its own; crossed arms do not pause Six Ball Challenge and Dance Twin, and no game in a studio or an exhibition.
- Hands never work on the desk, on prices, PINs and deleting. Staff need a remote, a finger or a mouse.

## The games

| Game | Limits to know |
| --- | --- |
| All | No online play. Scores stay on one device. What "easy" and "hard" mean was set by us and tried by nobody |
| Skybound | Most jumping of all. Without jumps and squats it is played by leaning. Skybound's small goals inside a run stand beside the general ones |
| Wall Volley | Two minutes are tiring. Some older words on the screen are English only |
| Six Ball Challenge | Can't be played sitting, so it is not offered to somebody who sits. A real bat is off in a hall until the organiser allows it. Some words are English only |
| Brain Jump | No teacher has looked at the questions, the ages or the order. It shows what was answered, **not** that anybody learned something. Animal sounds are spoken words |
| Dance Twin | No levels that follow the player, and no slower music. How close is close enough was set with drawn poses. With a phone as the camera a clip shows only the twin. Some words are English only. Songs of your own need the right to use them |
| Motion Warriors | One person against the computer. The name has not been checked for rights. Career and experience belong to the device, not to a person |
| Ring Rivals | The same. The name has not been checked either |
| Paint Your World | A very quick jump of the wrist is drawn as a line; undo takes it back. Text in two long Tamil buttons stands a little over the edge |

## Studio and desk

- **Each screen stands alone.** Sessions, queue, prices and scores are not shared between two stations. The owner joins copies by hand.
- On a TV the desk opens **in the place of the game**. Opening it during a round ends that round (the paid time is kept). With the operator's phone, or a second window on a computer, the game goes on.
- The time runs only while somebody really plays. So a ten-minute session takes longer than ten minutes. Plan the queue with that.
- No booking ahead, no memberships, no packages of several visits, no stock, no wages.
- "Came again" knows only people who agreed to a visit code.
- The day of a sale is the day on the device's clock. Nothing warns at the desk when that clock is wrong.
- The desk's pages and the exhibition's pages are in English.
- Clearing the app's or the browser's data deletes everything of the studio. Copies are made by hand.

## Money

- **The app takes no payment.** It writes down what the staff say they have received. It can't see a UPI payment, and can't know whether somebody lied.
- **Receipts are not tax invoices.** There is no GST calculation. An accountant has to say what you need.
- Nothing is sent to accounting software. Tables open in Excel.
- Giving money back is written down here and done by you.

## Licences

- **Switched off today:** the app has no keys and limits nothing.
- **Of a licence, only a part is enforced in the app so far:** its end (no new paid sessions), the list of games in the menu, and the operator's phone. The other features of a licence (billing, queue, leaderboards, branding, several stations, classes, events) are written into it and shown, but nothing is closed when one is missing. Until that is built, kinds of licences differ by agreement, not by the app.
- There is no server that renews licences. Without the internet a licence that was taken back goes on until its own end, or until an update or a pasted line tells the device.
- Taking the app off a device and putting it on again makes a new device code and a new demo of 14 days.
- In a browser the check is weak. Sell the app.
- Somebody with the right knowledge can take any app apart. Licences keep honest people honest.

## The app

- Android 8 or newer, on ARM devices, with an **Android System WebView** of version 92 or newer. Older TV boxes may need an update of it, and some can't get one.
- No app for iPhone, iPad, Fire TV's store, Samsung or LG. On those only the browser version can be tried.
- The TV and the phone need the **same** edition. The commercial one does not talk to the free one.
- What the studio writes may fill 256 MB on Android, about five years of the busiest studio we imagined. From 70 % on the desk says so. A browser decides for itself how much it keeps.
- **The sold app does not exist yet:** it needs the owner's keys. Today's test app is signed with a public test key. Never give it to a customer.
- No update in the test app; the update of the sold one has never run.
- No store has checked it. The store build is only compiled.
- The app's folder for files is still called `MotionPlay`.

## The browser version

- Needs a server that somebody runs (`README.md`), https, and Chrome or Edge. Safari and Firefox were not tried.
- A private window keeps nothing: no desk there.
- A phone has to be paired again after the page was closed.

## Words and voices

- **No Tamil reader has read the Tamil**, neither on the screens nor what Moti says nor in the safety rules.
- **No line of Moti has been recorded.** The device's own voice speaks. Many TVs have no Tamil voice: then he is only read.
- The pages of the desk, the licence, updates, settings and some words in the older games are in English only.

## Safety and the law

- No doctor, teacher, lawyer or insurer has looked at anything here. See [`PRIVACY_AND_SAFETY.md`](PRIVACY_AND_SAFETY.md).
- Flashing was measured only in Paint Your World, by a program. The other games are built without strobing, by rule and by looking, not by measuring.
- The camera can miss somebody who walks in. It is no safety device.

## Security, in general words

- A PIN keeps visitors out. It does not stop somebody who takes the device home or opens it with developer tools.
- The phone's link and the operator's phone are protected against others in the same Wi-Fi, but the first page comes over plain http. Use a Wi-Fi of your own, with a password.
- The record of the desk shows when an entry was changed or is missing. It does not stop somebody with full access to the device from replacing all of it.
- Nobody from outside has looked at the security. Before many customers, somebody should.
- What the audit left open stands at the end of [`AUDIT_REPORT.md`](AUDIT_REPORT.md#where-it-stands-2-january-2027).
