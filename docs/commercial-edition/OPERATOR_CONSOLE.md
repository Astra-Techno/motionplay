## On a phone

The operator can run a TV from a phone in the same Wi-Fi: see who plays and how long, start a session,
pause, give more time, change the game, look after the queue, and stop everything. The phone needs no
app, only its browser. It is **off until the owner switches it on at the desk**, and off again after the
app was restarted.

### Use it

1. At the desk, open **Operator's phone** and press **Switch on**. A code appears.
2. Scan it with the phone's camera, open the page, give the phone a name and press **Pair this phone**.
   A code is good for one phone and ten minutes; then the TV shows a new one. Six phones at most.
3. Type your PIN, the same as at the desk.

A paired phone may look, and may **stop everything** without a PIN. All else needs a PIN. The phone is
signed out after 30 minutes without a command; the pairing ends after 12 hours, when the owner presses
**End** beside the phone's name, or when the app is restarted.

Refunds, payments that are put right, the day's money, licences and settings are not on the phone.
They need the desk.

**Two TVs in one list.** Pair the phone with both. On the page of the second TV open **This phone →
Show it in another TV's page** and type the first TV's number (it is on that TV's page, under **This
phone**). The red button then says which TV it stops.

**When the Wi-Fi is bad** the phone sends a command again until the TV answers, and the TV does it only
once. If the phone says that the TV did not hear the stop, stop the game at the TV.

### What it protects, and what it does not

The TV serves the page over plain `http`, because a TV in a home network can have no certificate that
browsers trust. Every message is therefore sealed by the page and the TV themselves (HMAC-SHA-256 with
keys that come from the code on the screen; the code's secret is never sent).

| Somebody in the same Wi-Fi | |
| --- | --- |
| reads along | sees that a phone talks to a TV, but not names, commands or the PIN |
| sends commands without having scanned the code | refused |
| records a command and sends it again, or changes it | refused |
| opens the TV's page | sees only "not paired" |
| lures the phone's browser to the TV from a page in the internet | refused (wrong host or origin) |
| **can change that Wi-Fi's traffic while the phone loads the page** | **not protected.** They can give the phone another page, which then knows the code and the PIN |
| takes the unlocked phone while somebody is signed in | can do what that person may. Sign out, or end the phone at the desk |

So: **use a Wi-Fi of your own with a password, never the guests' one.** If you can't be sure of the
Wi-Fi, leave it off and use the desk. An owner's PIN is better not typed on a phone; give operators
their own.

### For whoever changes the code

- `ConsoleServer.java`: port 47823 (or a free one), private addresses only, the exact `Host`, four fixed
  files and `POST /m`, 3 s for a request, 16 kB, 8 visitors at a time and 4 from one address. Apart from
  the phone camera's page on purpose.
- `ConsolePhones.java` and `android/app/src/console/assets/console/crypto.js`: the same protocol twice,
  held together by `console-vectors.jsonl`. Pairing proves the secret on both sides, then HKDF makes
  four keys (to prove and to hide, for each direction). A message has its session, a number that only
  goes up, the time (60 s either way; the phone takes the TV's time), a nonce, the hidden text and the
  proof. An answer names the number of its question.
- `ConsoleQuestions.java` hands a question to the page: `{"t":"console","id","phone","name","ask"}`, and
  `venue/consoleBridge.ts` answers it there from the desk. Who is signed in on which phone is kept only
  in the page's memory.
- Another TV's page may read an answer (`Access-Control-Allow-Origin`) only when its message proved who
  it is.
- `app.ts` joins it to the desk while studio mode is on (`venue/deskLinks.ts`), whatever page is open.
  `<OperatorPhone />` (`venue/OperatorPhone.vue`) is the owner's part of it, for the desk's settings.
- A later `targetSdk` may need Android's permission for the local network, here and for the phone
  camera.

Tested on a computer: the server with two phones, replays, changed messages, slow and greedy visitors
and wrong hosts; the real page in a browser at 360 pixels against a stand-in TV, and once against the
real Java server. **Not tested on a real TV or phone.**
