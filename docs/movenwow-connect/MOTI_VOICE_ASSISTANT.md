# Moti listens

Off until somebody switches it on: Settings, Moti, Voice control. Next to the switch stands what it means and where the sound goes.

| Step | What is seen |
| --- | --- |
| "Talk to Moti" in the menu or in a round's menu, V, or crossed arms in a round | the card, a coral dot, "I am listening…" |
| one sentence, at most six seconds | the dot goes out: the microphone is closed |
| understood | what was heard, and it happens |
| two things fit | "Which one do you mean?" with buttons |
| it would end a round | "That ends this round. Shall I?" Say it or press it. Silence is a no |
| not understood, silence, no permission, no internet, language missing | one sentence that says which. It does **not** listen again by itself |

- While Moti speaks he does not listen, and while he listens the games' sound goes down and he is quiet.
- In the background, when switched off, or with Escape, the microphone closes at once and what was heard by then does nothing.
- Everything that is asked can be pressed too, with a remote, a finger or a key.
- What he says aloud can be switched off; then it is only shown. Calm effects stop the breathing ring.
- Never in a hall or a studio. The team can switch it off for everybody (`voice_navigation_enabled`), and nobody can switch it on from afar.

Kept: which command and what came of it, and only with a yes to figures. Never words or sound.

States in `assistant.ts`: off, listening, thinking, choosing, confirming, answering. The names in the brief that are missing (initializing, ready, awaiting activation) would only matter for a microphone that is always open.

Pictures: [listening](screenshots/listening-tv-en.jpg), [which one](screenshots/which-tv-ta.jpg), [asking first](screenshots/confirm-tv-en.jpg), [settings](screenshots/settings-voice-tv-en.jpg).

Not built: Moti's own animated figure while he listens (a simple face stands in the card), a level meter, a threshold for how sure the recogniser is. Android and browsers give that number unreliably, so the matcher is strict instead.
