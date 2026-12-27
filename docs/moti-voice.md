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

## Who may interrupt whom

`announcer.ts` holds the rules, without sound, so they can be tested. A line has a level: `praise`, `call` or `must`. A higher level cuts a lower one off. At most two lines wait, and one that has waited too long is dropped, because "Left!" is wrong a second later. The same line is not said again within its gap, and never twice in the queue.

## Around it

- Music and sounds get quieter while Moti speaks, and come back afterwards.
- Subtitles stand under the game while a line is said (Settings: **Show Moti's words**). A game that already shows its words large turns them off for that line (`subtitles(key)`).
- The mouth moves: with a recording by its loudness, with the device's voice by the syllables of the words, because a device gives no sound to measure.
- Settings, on the device: language, Loud / Soft / Off, and the subtitles. The sound switch (M) silences Moti too.

## In a game

```ts
const moti = createMoti({ lines, clips: voiceClips, muted: () => game.muted });
moti.say('dance', { level: 'call' });
```

See `apps/web/src/games/dance-twin/{lines,voice}.ts` for the smallest example.
