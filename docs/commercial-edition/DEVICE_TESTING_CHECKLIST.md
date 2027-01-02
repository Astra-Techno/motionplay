# Device testing checklist

What only real devices, real rooms and real people can show (part 34 of the plan).

**State: nothing here has been done.** Every result below is *pending*. Write a result only after you have seen it yourself: the date, the device, the app's version and one word or number. A test that nobody did stays pending, also when the computer tests are green.

| Page | For | Time |
| --- | --- | --- |
| [A. The 30-minute round](#a-the-30-minute-round) | The first evening. Finds the worst faults | 30 minutes |
| [B. Before people come](#b-before-people-come) | Every tester, and everybody who stands in front of the camera | 5 minutes each |
| [C. The full round](#c-the-full-round) | After A has passed | 2 to 3 days, in parts |
| [D. The eight-hour day](#d-the-eight-hour-day) | After C has passed, before the first paying visitor | 1 day |
| [E. After a problem](#e-after-a-problem) | Whenever something goes wrong | 5 minutes |

## A. The 30-minute round

One TV, one phone, two grown-ups. Stop at the first line that fails badly (crash, wrong player, no picture), do [E](#e-after-a-problem), and tell whoever looks after the app. The rest can wait.

| # | Minute | Do | It should | Result |
| --- | --- | --- | --- | --- |
| A1 | 0 | Install the commercial test app on **both** the TV and the phone: open the page `android-commercial-test` of the repository's releases, take `motionplay-commercial.apk`, allow "install unknown apps" when Android asks | Both show **MoveNWow Commercial (test)** beside the free app, which stays as it was | pending |
| A2 | 5 | Close the free MoveNWow on both. Put both on the same Wi-Fi, not a guests' network | The TV's menu opens, and the remote's arrows move the ring | pending |
| A3 | 6 | TV: open **Wall Volley**. Scan the code with the phone's own camera, tap **Open**, then stand the phone sideways at chest height near the TV | The phone says **CAMERA ON**, green. The TV goes on by itself | pending |
| A4 | 8 | Player A stands 2 to 3 m away, whole body in the picture | The figure in the corner fills, "Ready to play!" comes within a few seconds | pending |
| A5 | 9 | A raises one hand, plays a round to the end, raises a hand again | The round starts, counts, ends with a result, and starts again | pending |
| A6 | 12 | In the next round B walks slowly behind A, then in front of A | The game stays with A, or waits. It **never** follows B | pending |
| A7 | 14 | A leaves the picture for 5 seconds and comes back to the same spot | The round stands still and goes on. The score is kept | pending |
| A8 | 15 | A plays one minute each of Skybound, Six Ball Challenge and Motion Warriors | Each opens within about 5 seconds and moves without long stops | pending |
| A9 | 19 | Settings, **Players**, **Tracking test numbers** On. Play Wall Volley, read the panel after 30 seconds | Write down: Tracking, Drawing, Move to picture. Under 10 readings or under 24 fps is red: see [E](#e-after-a-problem) | pending |
| A10 | 21 | Settings, General, **Studio desk**. Choose a PIN, write a test price for one package, switch **Studio mode** on | The desk opens. "Free demonstration" can be started without a price | pending |
| A11 | 24 | Start a paid session, "Cash". Open the game, play half a minute, then press **Pause** at the desk or in the menu | Welcome with the rules, choice of games, the time in the strip runs only while A plays | pending |
| A12 | 26 | In a round: menu, **Emergency stop** | Picture and sound stop at once. Only a PIN goes on | pending |
| A13 | 27 | In a round pull the TV's (or the box's) plug. Plug it in again and open the app | The same session, at most 2 seconds of time lost. The money is still written down | pending |
| A14 | 29 | End the session. Desk, **Checks**, **Check the record** | The record is whole | pending |

**Passed** when A1 to A7 and A11 to A14 did what they should. A9 may be yellow.

## B. Before people come

Everybody who is filmed by the camera knows it first. Nothing is stored, and still each person, and a parent for a child, says yes before.

**Say this to everybody**, in their language:

> We are trying out a new game. You move, and the camera follows your body. No picture of you is kept. You can stop at any moment, without a reason. Does anything hurt today, or is there something you should not do, such as jumping? We write down what the game did, not who you are.

- **Write no names.** "Child, about 6, 115 cm" is enough. Do not film a child, not even their hands, without a parent's written yes for that film. A slow-motion film for the delay is made with grown-ups.
- **Children:** a parent or guardian has said yes, and **one grown-up watches only the child**, not the screen. One child at a time. Under 6: the grown-up stands beside the play area, within reach. Rounds of 2 minutes, 10 minutes together, then a break with water. The child's own "I don't want to" ends it at once.
- **Older adults:** with somebody beside them, a firm chair behind them, closed shoes, no steps, rugs or cables near. Begin with the switches **No jumping**, **No squatting** and **Slower**, then with **Sitting down**. Nobody is asked to jump. Nobody tests who was told by a doctor not to exert themselves, was recently operated on, or feels dizzy today.
- **Pregnant women, people with a bad heart, knee or back, or who have had a seizure** do not test. For a first test there are enough others.
- **The room:** 2 m free on every side of the player, nothing hanging low, no fan within reach of a raised arm, dry floor, a line for those who watch.
- **Stop** the test, not only the round, when somebody is hurt, dizzy or frightened. Write down what happened. It goes before every other fault.

## C. The full round

Use a fresh copy of the tables in this file for each run. Note the app's version (Settings, at the bottom) at the top.

| Run | Date | App's version | TV, its picture mode | Camera | Room, light | Who tested |
| --- | --- | --- | --- | --- | --- | --- |
| | | | | | | |

### C1. Every device

Do on each device what its row says. "The short play" is: open each of the eight games, play one round, go back; read the panel's numbers in Wall Volley after 30 seconds.

| Device | How it gets its camera | Do | Look at | Result |
| --- | --- | --- | --- | --- |
| **Lumio Vision 9, 55 inch, Google TV** | Phone by code | The short play. Once with the TV's normal picture mode, once with its game mode | Every line readable from 3 m. Pictures a second. Delay in both picture modes | pending |
| The same TV | USB webcam in its USB socket | Open a game. In the app a USB camera comes before all others | The camera opens without a code. Not every TV passes a webcam on to apps: write down if this one does not | pending |
| **Android phone as the camera** | Its front camera, then **Switch camera** | 30 minutes of play on a charger. Write down model and Android version | Readings a second at the start and at the end. Hot? Does the sign change to red? | pending |
| The same phone alone | Front camera | The short play in the hand-held sizes: sideways and upright | Everything fits, no key of a computer is named | pending |
| **Moto Pad 60 Pro** | Its own camera, on a stand | The short play. A telephone call or a notification during a round | The pause, the sound afterwards, the sizes of the words | pending |
| The same tablet as the desk | none | The phone page of the desk (C7) in its browser | All buttons can be reached | pending |
| **USB webcam** | on the Windows PC | Put it below, then above the TV. Pull its plug in a round, plug it in again | The round waits and goes on without a reload | pending |
| **Windows PC** | Webcam | The browser version, started as in the [README](../../README.md), in Chrome and in Edge. Zoom 100 % and 150 % | The camera's question comes once. The panel's **Picture** says `webgpu` or `webgl2` | pending |
| The same PC, TV as second screen | Webcam | The game on the TV, `/desk` in a second window of the same browser | The desk's orders reach the game without leaving it | pending |
| **Android TV box** | Phone by code | The short play. Standby overnight, then play without the remote's Home key | It comes back. Write down the WebView's version | pending |
| **A low-end Android phone** (2 to 3 GB of memory, 5 years old) | as the TV's camera, then alone | The short play. Camera tracking: Automatic, then Light | Under 10 readings a second nothing fast is fair: write down which games still work | pending |

What the numbers should be stands in [`PERFORMANCE_REPORT.md`](PERFORMANCE_REPORT.md#the-plans-targets).

### C2. Installing, updating, finding each other

| # | Do | It should | Result |
| --- | --- | --- | --- |
| I1 | Install a newer commercial test app over the older one, on both | Prices, PIN and sessions of the test are still there | pending |
| I2 | Scan the TV's code with a phone that has **no** app | The TV's small page offers the download of the right app | pending |
| I3 | Try the **free** app on the phone with the commercial app on the TV | It does not connect. The TV goes on showing its code | pending |
| I4 | Scan with a second phone while the first one is connected | The second one is told that another phone is the camera | pending |
| I5 | Settings, **Use another phone**, let the first one go, scan with the second | The second is the camera | pending |
| I6 | Close the phone's app and open it again, without scanning | It finds its TV by itself | pending |
| I7 | Lock the phone's screen during a round, unlock it | The TV says what is wrong, and the round goes on | pending |
| I8 | Router off for a minute, then on | The round waits with its score. Phone and TV find each other | pending |
| I9 | Switch off only the internet, leave the Wi-Fi on | Nothing changes | pending |
| I10 | TV: Home key, one minute, open again. Then standby and back | Picture, sound and camera come back | pending |
| I11 | Free app only, not the commercial one: **Settings, App, Update** | It takes the new version from movenwow.com, and Android asks before it installs | pending |

The commercial test app has no update button that finds anything: it has no update key. New versions are installed by hand.

### C3. Every game

Once in English, once in Tamil. Two rounds each, one of them by a person who has never seen it and gets no help.

| Game | Besides a whole round | Result |
| --- | --- | --- |
| Skybound | Jump, duck, step to both sides. Count 20 jumps: how many were seen? | pending |
| Wall Volley | Left and right arm. 20 hits. Does the glove stand where the hand is? | pending |
| Six Ball Challenge | Empty hands, then a light stick in a room without others. Left-handed player | pending |
| Brain Jump | Raise left, right and both. Nobody sees an answer chosen that they did not mean | pending |
| Dance Twin | One short dance. Save a clip: 15 seconds, our song, and find it in the gallery | pending |
| Motion Warriors | 20 punches, guard, lean, duck. No punch counted that was none | pending |
| Ring Rivals | The same, and low sweeps | pending |
| Paint Your World | Its own list: [`PHYSICAL_TEST_CHECKLIST.md`](../paint-your-world/PHYSICAL_TEST_CHECKLIST.md) | pending |

Then: change through all eight games twice. Is the last one as smooth as the first?

### C4. Every kind of player

Rules of [B](#b-before-people-come) for everybody. Skybound (or Brain Jump for the small ones), Wall Volley, and the way to another game by hand.

| Player | Look at | Result |
| --- | --- | --- |
| Child 3 to 5, grown-up beside them | Found at all? Brain Jump's raised hand? Enough time? | pending |
| Child 6 to 10 | Squat and jump counted? Text understood? | pending |
| Teenager 11 to 17 | Quick moves: nothing missed, nothing doubled | pending |
| Grown-up, about 1.50 m | Nothing to stretch for | pending |
| Grown-up, over 1.85 m | The head stays in the picture at 2 m | pending |
| Older adult, with the easier switches | Nothing asks for a jump or a squat. Readable without glasses? | pending |
| Somebody on a chair, and somebody in a wheelchair | Found as seated, or chosen in Settings, Players, **Seated** | pending |
| Somebody who uses one arm only | Which games work? | pending |
| Clothes: saree, dupatta, long kurta or skirt | Legs hidden: does "Hold still" end? | pending |
| Clothes: loose black, then white before a white wall | Lost? How often? | pending |
| Glasses, headscarf, cap | The same | pending |
| Two in the same school uniform | After both left and one came back: who is followed? See [`PLAYER_LOCKING_DESIGN.md`](PLAYER_LOCKING_DESIGN.md#limits), this is a known limit | pending |

### C5. Every kind of room

| Room | Do | It should | Result |
| --- | --- | --- | --- |
| Bright daylight | A window in front of the player, then behind them | Before: fine. Behind: a hint about the light | pending |
| Evening, one lamp | One round of Wall Volley | The hint about light helps. Readings a second written down | pending |
| Coloured party light | The same | No change of player because of the colour of the light | pending |
| Short distance: 1.5 m | Every game | "Move a little backward" instead of a game that never begins | pending |
| 2 m, 3 m, 4 m | Wall Volley, and choosing by hand | Write down where it stops being fair | pending |
| Phone low (50 cm), at chest height, high and tilted down | Skybound | Which height is best? Standing people are not taken for seated | pending |
| Five people behind the player, talking and waving | A whole round | The player stays the player | pending |
| Spectators come nearer than the line | In a session | The screen asks them to step back | pending |
| Two people crossing 50 times, different shirts | Wall Volley | Count wrong changes of player. The target is none | pending |
| A full hall: music, other people's Wi-Fi | 30 minutes | Readings a second, lost phones, can Moti be heard? | pending |

### C6. Without touching anything

| # | Do | It should | Result |
| --- | --- | --- | --- |
| H1 | In a browser play one game, then menu, **Use my hands here**. In the app the same | The cursor follows, a ring fills, the button is pressed | pending |
| H2 | All eight points at the end of [`GESTURE_NAVIGATION.md`](GESTURE_NAVIGATION.md#to-try-on-a-real-tv-all-pending) | As written there | pending |
| H3 | Switch it off, and do everything with the remote alone | No place without a way out | pending |
| H4 | Studio mode on | No cursor in the menu and in the settings | pending |

### C7. Studio, desk and money

The test app keeps its own record, so nothing of this reaches the sold app. Use made-up names only, and prices of your own. To try UPI without moving money, show the code, let a phone scan it, check name and amount, and **cancel in the UPI app**; then "It will never come".

| # | Do | It should | Result |
| --- | --- | --- | --- |
| S1 | Set up the desk with the remote alone, from [`OPERATOR_DASHBOARD_GUIDE.md`](OPERATOR_DASHBOARD_GUIDE.md) | PIN, prices, station, one operator | pending |
| S2 | Ten sessions in a row: cash, UPI, card, a discount, one for nothing, one free demonstration | Numbers on paper and under **Money** are the same. Receipts have no gaps | pending |
| S3 | The code for UPI, scanned from 1 m with two different UPI apps | The right name and amount in the phone | pending |
| S4 | Give money back: part of it, then more than is left | The second is refused | pending |
| S5 | More time in the last round, and on the thank-you screen | Play goes on at once, on the desk's order | pending |
| S6 | Two children share ten minutes: **Change player** | The time goes on where it was | pending |
| S7 | Queue of four, one leaves, one moves up | The screen names the next one | pending |
| S8 | A visitor tries to get to Home, Settings and the desk: remote, Back key, finger | Every way ends at the PIN | pending |
| S9 | Six wrong PINs | A wait of 30 seconds, also after a restart | pending |
| S10 | **Operator's phone**: switch it on, pair, start a session from the phone, then stop everything without a PIN | The TV does what the phone says. Going on needs a PIN | pending |
| S11 | The same with the phone at the edge of the Wi-Fi | No command counts twice | pending |
| S12 | Save a receipt, the payments table and a copy of the day. Find the files in Download/MotionPlay | The table opens in Excel, amounts are right, no name in the copy | pending |
| S13 | Delete all names | They are gone from the score lists too | pending |
| S14 | Emergency stop from the menu, the desk and the operator's phone | The same each time, also after a restart | pending |

### C8. Power cut and bad moments

| # | Do | It should | Result |
| --- | --- | --- | --- |
| P1 | Pull the plug: in a round, in the menu between two games, while a payment is being confirmed, while a file is being saved | The same session, no payment twice and none lost | pending |
| P2 | The same five times in a row | The record is whole each time (**Check the record**) | pending |
| P3 | Long power cut: an hour, then on | The session is still there, no time used | pending |
| P4 | Set the device's clock a day back, then right again | No time and no money is lost. Write down on which day each sale stands: the desk goes by the device's clock and does not warn | pending |
| P5 | Fill the device's storage until Android warns, then sell a session | **NOT SAVED** is shown, or it works. Never silence | pending |

### C9. Licence

Only with an app that was built with licence keys (see [`LICENSING_GUIDE.md`](LICENSING_GUIDE.md)). The app that is there today has none and says nothing about licences.

| # | Do | It should | Result |
| --- | --- | --- | --- |
| L1 | First start | "Demo", 14 days, everything works | pending |
| L2 | Note the device code. Restart, update the app, pull the plug | The code stays the same | pending |
| L3 | Enter a licence with the phone's keyboard, and another time from a file | It is taken. The page says until when | pending |
| L4 | The licence of another device | It is refused, with the reason | pending |
| L5 | A licence of one day with a grace of one day. Look on the third day | A paid session can't begin. Free play and old records stay open | pending |

### C10. Exhibition without a desk

| # | Do | It should | Result |
| --- | --- | --- | --- |
| E1 | Event name, logo, chosen games, **Start the show** | The games take turns while nobody is there | pending |
| E2 | A stranger begins without help, and walks away in the middle | It asks for them, then goes back to the start | pending |
| E3 | Time for each group: 3 minutes | No round is cut. The own score can be read before the next group is asked in | pending |
| E4 | Switch the TV off and on | The show comes back without the remote | pending |
| E5 | An hour with people who do not know it | Write down what they ask | pending |

### C11. The delay, filmed

With grown-ups. The steps are in [`PERFORMANCE_REPORT.md`](PERFORMANCE_REPORT.md#how-to-measure-from-the-camera-to-the-screen): a second phone films hand and TV at 240 pictures a second, ten quick moves, count the pictures between, take the middle value.

| TV and picture mode | Camera | Profile | Readings a second | Middle of ten, ms | Result |
| --- | --- | --- | --- | --- | --- |
| Lumio, normal | Phone | Automatic | | | pending |
| Lumio, game mode | Phone | Automatic | | | pending |
| Lumio, game mode | Phone | Low delay | | | pending |
| PC and monitor | Webcam | Automatic | | | pending |

### C12. Sound and words

| # | Do | Result |
| --- | --- | --- |
| W1 | Does this TV have a Tamil voice? Moti is either heard or only shown. Write down which | pending |
| W2 | Moti, music and hits: loud enough in the hall, not too loud beside the TV | pending |
| W3 | A Tamil reader goes through every screen and writes down what is odd | pending |
| W4 | Read everything from 3 m: menu, strip, welcome, choice, results | pending |

## D. The eight-hour day

Only after A and C. Step by step, with the table for each hour and how to read it: [`PERFORMANCE_REPORT.md`, "Eight hours on the real TV"](PERFORMANCE_REPORT.md#eight-hours-on-the-real-tv). Result: **pending**.

Passed: no crash, never under 30 pictures a second for longer than a moment, the last hour within 10 % of the first, minutes and money right, and the power cut in hour 4 cost at most two seconds.

## E. After a problem

1. **If somebody is hurt or unwell, stop here.** Look after them. The rest has time.
2. Photograph the screen, with the test numbers on if they are on.
3. **Save the numbers before you open another game or restart:** desk, **Checks**, **Save the game's numbers**. It writes `diagnostics.json` with the lowest, average and highest value of the game that was open last. On an Android device it lies in **Download/MotionPlay**. They are numbers only: no picture, no player.
4. Studio mode: **Check the record**, then **Save a copy** of the day.
5. Write down:

| Date, time | Device, camera, app's version | Game | What did you do? | What happened? | What should have happened? | Every time? | Files, photo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | |

6. Files go to whoever looks after the app, by a way of your own (USB stick, mail). The app sends nothing by itself. Tables of sessions, payments and rounds can hold made-up names: don't put them into a public place.

Sort it: **stop** (hurt, wrong money, crash, wrong player, a name or picture where none should be), **fix before selling** (players notice it), **later**.

## What came from the older list

[`docs/DEVICE_TESTING_CHECKLIST.md`](../DEVICE_TESTING_CHECKLIST.md) was written for the free app before the event of January 2027, which was cancelled. What is still true is in here. It stays as the list for the **free** app: the Dance Twin studio (its part 5) and the Update button (its part 8) are described there more closely.
