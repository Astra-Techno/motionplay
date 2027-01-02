# Which recogniser

Compared from their documents and our needs. **None was measured on a device**, so there is no number for how well it understands.

| | English, Tamil | Offline | Size | Verdict |
| --- | --- | --- | --- | --- |
| Android `SpeechRecognizer` | both, where the device has the language | where the language is on the device | none of ours | **used** in the app. It is asked to stay on the device |
| Web Speech API | both in Chrome | mostly no: sound goes to the browser's maker | none | **used** in a browser, and the settings say where the sound goes |
| [Vosk](https://alphacephei.com/vosk/models) | English and Hindi; we found no Tamil model | yes | small ones about 32 to 60 MB, about 300 MB of memory while it runs | not now: no Tamil |
| Sherpa-ONNX | English. Tamil by models of others: [a streaming one for Hindi, Tamil, Telugu and Urdu](https://huggingface.co/Henil1/indic-lekhan), or [a Whisper one](https://huggingface.co/ippocode/indic-asr-onnx) | yes | 28 MB, or 358 MB | the 28 MB one is what to try first if the first two are too weak on TVs. Its licence, its accuracy and its speed on a TV are unchecked |
| Small keyword spotter | would need our own recordings | yes | small | the way to a wake word |

**Why this way.** It needs no download, costs nothing, changes no licence and adds no dependency. The matcher takes text from any recogniser (`input/voice.ts`), so another one can be put in its place.

**No "Hey Moti" from across the room.** That needs a microphone that is always open. Android's recogniser is not made for it, and in a browser it would send the living room to another company. Instead: a button, the V key, crossed arms in a round, or the phone. "Moti" at the start of a sentence is understood and left away.

Many TVs have no recogniser or no microphone that apps may use. Then the phone listens, or nobody.
