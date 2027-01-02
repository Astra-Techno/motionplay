# Moti's voice

All five games speak through one part of the kit, `packages/game-kit/src/voice/`. A game brings its lines and its recordings; the kit decides what is heard, when, and in which language.

## A line

```ts
export const lines = {
  dance: { en: "Let's dance!", ta: 'வாங்க ஆடலாம்!', mood: 'excited' },
} as const satisfies Record<string, VoiceLine>;
```

- The key is also the file name of the recording: `apps/web/src/games/<game>/art/voice/<en|ta>/<key>.mp3` (`.ogg`, `.wav` and `.m4a` work too). Adding a file is all it takes.
- `enSaid` and `taSaid`: what is said, where it differs from what is shown. `only: 'en'`: English words that stay English in Tamil too ("A for apple!").
- `mood`: how it should sound, for whoever records it.
- [`MOTI_VOICE_ASSET_MANIFEST.md`](MOTI_VOICE_ASSET_MANIFEST.md) and `moti-voice-manifest.csv` list every line with its file name. After changing a line run `npm run voice:manifest`; a test fails until then.

## What speaks

1. A recording, if there is one.
2. The device's own voice for the language: Android's text to speech in the app, the browser's elsewhere. It works offline when the voice is installed on the device.
3. Nothing: the words are only shown. Wall Volley says its line in English instead, as before; Brain Jump never does, because a child would hear one thing and read another.

There are no recordings yet, and many TVs have no Tamil voice.

## Recording Moti

One person speaks all lines of a language. Nothing has to be cut or named by hand.

1. **Record** one set of [`moti-voice-sets.md`](moti-voice-sets.md) with any phone's recorder, one recording per set. Wait a second, say the first line, count to three silently, say the next. Don't read the numbers. After a slip, start the set again.
2. **Import** it, with [ffmpeg](https://ffmpeg.org) on the computer: `npm run voice:import -- 1=memo.m4a 2=other.ogg`. It finds the lines at the pauses, takes some of the room noise away, makes all lines equally loud and saves each under its name. M4A, WhatsApp's OGG, MP3 and WAV work. The title and place a phone writes into a recording are left out.
3. **Listen**: `--hear folder` also writes one MP3 per set, as the games will play it.
4. `npm run voice:manifest`, the tests, the build.

The importer writes a set completely or not at all. It says so when it hears too many or too few lines, when pauses are too short, or when another set fits the recording better. `--skip 1:3` leaves out the third thing heard in set 1 (a cough); `--check` only looks.

**Other words:** a speaker who says a line in a better way is right. `npm run voice:import -- --say "4=என்ன நண்பா, கொசு அடிக்கிறியா?"` puts the words of line 4 into the game's text, so the screen shows what is heard. Brain Jump's words are changed by hand in `words.ts`, because its pictures and questions belong to them.

**Wall Volley:** record all 48 lines of a language before a build. Without a Tamil voice on the TV the game speaks English; once a single Tamil recording is there it keeps to Tamil, and lines without a recording are silent.

This repository is public, so anybody can download a recording that is pushed here. Ask the speaker first, and a parent for a child. Recordings straight from the phone never belong in it. No computer-made voice goes into these folders.

## Who may interrupt whom

`announcer.ts` holds the rules, without sound, so they can be tested. A line has a level: `praise`, `call` or `must`. A higher level cuts a lower one off. At most two lines wait, and one that has waited too long is dropped, because "Left!" is wrong a second later. The same line is not said again within its gap, and never twice in the queue.

## Around it

- Music and sounds get quieter while Moti speaks, and come back afterwards.
- Subtitles stand under the game while a line is said (Settings: **Show Moti's words**). A game that already shows its words large turns them off for that line (`subtitles(key)`).
- The mouth moves: with a recording by its loudness, with the device's voice by the syllables of the words, because a device gives no sound to measure.
- Settings, on the device: Loud / Soft / Off and the subtitles. The sound switch (M) silences Moti too.
- **Language** in the settings is one choice for Moti and for the messages on the screen, in all five games. The language buttons of Brain Jump and Wall Volley change the same setting; Wall Volley's can also switch its voice off. What was chosen in one game before is taken over when it is clear.
- A pause, the organiser's stop and a hidden page end everything that is being said and what waits behind it (`hushAll`).

- **Around the games** Moti is a companion of the kit: see [MOTI_COMPANION.md](commercial-edition/MOTI_COMPANION.md). He fills silences, and a game's own line ends his.

## In a game

```ts
const moti = createMoti({ lines, clips: voiceClips, muted: () => game.muted });
moti.say('dance', { level: 'call' });
```

See `apps/web/src/games/dance-twin/{lines,voice}.ts` for the smallest example.
