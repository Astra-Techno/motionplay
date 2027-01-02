<script setup lang="ts">
/**
 * The licence of this device: its code to read out, a place to paste or scan a licence, and what it
 * allows. For the owner, so in plain English like the settings.
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { vFitScreen } from '../composables/fitScreen';
import { useQrDataUrl } from '../composables/useQrDataUrl';
import { useRemoteRows } from '../composables/useRemoteRows';
import { useAppInfo } from '../game/registry';
import { allows, enterLicence, FEATURES, licence } from '../venue/licence';
import {
  dayWords,
  describeLicence,
  FEATURE_WORDS,
  KIND_WORDS,
  PROBLEM_WORDS,
} from '../venue/licenceWords';
import MenuBackdrop from './MenuBackdrop.vue';

const { games } = useAppInfo();
const l = licence();
const now = ref(Date.now());
const clock = setInterval(() => (now.value = Date.now()), 60_000);
const words = computed(() => describeLicence(l, now.value));
const codeQr = useQrDataUrl(() => l.code);
/** On a narrow screen it breaks in the middle, and nowhere else. */
const codeHalves = computed(() => (l.code ?? 'No code').match(/^.{10}|.+$/g) ?? []);
const allowed = computed(() => FEATURES.map((f) => ({ id: f, on: allows(l, f) })));
const gameNames = computed(() => {
  const { games: only } = l;
  return only === 'all'
    ? null
    : games
        .filter((g) => only.includes(g.id))
        .map((g) => g.title)
        .join(', ');
});

const text = ref('');
const note = ref<{ readonly bad: boolean; readonly words: string } | null>(null);
const busy = ref(false);
async function enter(): Promise<void> {
  if (busy.value || !text.value.trim()) return;
  busy.value = true;
  const problem = await enterLicence(text.value);
  busy.value = false;
  note.value = problem
    ? { bad: true, words: PROBLEM_WORDS[problem] ?? PROBLEM_WORDS.not_licence }
    : { bad: false, words: 'Taken. Thank you.' };
  if (!problem) text.value = '';
}
async function fromFile(e: Event): Promise<void> {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  text.value = file.size < 40_000 ? await file.text() : '';
  input.value = '';
  await enter();
}

/** Only some browsers can read a QR code; elsewhere the button is not there. */
interface Detector {
  detect(from: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type DetectorClass = new (options: { formats: string[] }) => Detector;
const Reader = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
const canScan = Boolean(Reader && navigator.mediaDevices?.getUserMedia);
const video = ref<HTMLVideoElement | null>(null);
const scanning = ref(false);
let stream: MediaStream | null = null;
function stopScan(): void {
  scanning.value = false;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}
async function scan(): Promise<void> {
  if (scanning.value) return stopScan();
  note.value = null;
  scanning.value = true;
  try {
    const detector = new Reader!({ formats: ['qr_code'] });
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1920 } },
    });
    if (!scanning.value) return stopScan(); // pressed again meanwhile
    video.value!.srcObject = stream;
    await video.value!.play();
    while (scanning.value) {
      const [found] = await detector.detect(video.value!);
      if (found) {
        stopScan();
        text.value = found.rawValue;
        return void enter();
      }
      await new Promise((r) => setTimeout(r, 250));
    }
  } catch {
    stopScan();
    note.value = { bad: true, words: 'The camera could not read a code. Paste the text instead.' };
  }
}

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, { active: () => true, enterPresses: () => true });
onMounted(() => remote.focusPrimary());
onBeforeUnmount(() => {
  clearInterval(clock);
  stopScan();
});
</script>

<template>
  <main ref="root" v-fit-screen class="settings-page licence menu-page" data-testid="licence">
    <MenuBackdrop />
    <header data-row>
      <h1>Licence</h1>
      <RouterLink class="done" to="/settings" data-primary>Back</RouterLink>
    </header>
    <div class="parts">
      <section class="state" :data-state="l.state" aria-live="polite">
        <h2 data-testid="licence-title">{{ words.title }}</h2>
        <p data-testid="licence-text">{{ words.text }}</p>
        <p v-if="l.clockBack" class="bad">
          The clock of this device is wrong: it stands before a day it has already seen. Set it
          right.
        </p>
        <p v-if="l.holder">
          {{ l.kind ? KIND_WORDS[l.kind] : '' }}: {{ l.holder }}, {{ l.number
          }}{{ l.stations > 1 ? `, ${l.stations} screens` : '' }}
        </p>
        <p v-if="l.next">{{ l.next.number }} takes over on {{ dayWords(l.next.from) }}.</p>
        <ul aria-label="What it allows">
          <li v-for="f in allowed" :key="f.id" :class="{ no: !f.on }">
            <span aria-hidden="true">{{ f.on ? '✓' : '–' }}</span> {{ FEATURE_WORDS[f.id]
            }}<span v-if="!f.on" class="hidden">: not in this licence</span>
          </li>
        </ul>
        <p v-if="gameNames">Paid sessions with: {{ gameNames }}</p>
      </section>
      <section class="code">
        <h2>This device</h2>
        <img v-if="codeQr" :src="codeQr" alt="The device code as a QR code" />
        <p class="letters" data-testid="device-code">
          <span v-for="half in codeHalves" :key="half">{{ half }}</span>
        </p>
        <p class="small">
          Send this code when you ask for a licence.
          {{
            l.checkedBy === 'page'
              ? 'In a browser it changes when the browser’s data is cleared.'
              : 'It stays the same until the app is taken off this device.'
          }}
        </p>
      </section>
      <section class="enter">
        <h2>Enter a licence</h2>
        <div data-row>
          <input
            v-model="text"
            type="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            aria-label="Licence text"
            placeholder="MPLIC1…"
            data-testid="licence-input"
            @keydown.enter.stop.prevent="enter"
          />
        </div>
        <div class="buttons" data-row>
          <button type="button" data-testid="licence-enter" :aria-disabled="busy" @click="enter">
            {{ busy ? 'Checking…' : 'Use it' }}
          </button>
          <label>
            From a file
            <input
              type="file"
              accept=".txt,text/plain"
              data-testid="licence-file"
              @change="fromFile"
            />
          </label>
          <button v-if="canScan" type="button" @click="scan">
            {{ scanning ? 'Stop' : 'Scan a code' }}
          </button>
        </div>
        <video v-show="scanning" ref="video" muted playsinline aria-label="Camera"></video>
        <p v-if="note" role="alert" :class="{ bad: note.bad }" data-testid="licence-note">
          {{ note.words }}
        </p>
        <p v-else class="small">
          Paste the whole text, also with a phone that works as this TV’s remote. Nothing is sent
          anywhere.
        </p>
      </section>
    </div>
  </main>
</template>

<style scoped src="./settings.css"></style>
<style scoped>
.licence {
  grid-template-rows: auto 1fr;
}
.parts {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  grid-template-rows: auto auto;
  align-content: center;
  gap: clamp(1rem, 3vh, 2.4rem) clamp(1.5rem, 5vw, 6rem);
  max-width: 78rem;
}
section {
  display: grid;
  align-content: start;
  gap: 0.6em;
}
.parts section {
  padding: 1.1em 1.3em;
  background: rgb(14 6 38 / 0.72);
  border-radius: 1.2rem;
}
.state {
  grid-row: span 2;
}
.letters span {
  display: inline-block;
}
h2 {
  margin: 0;
  font: 800 1.3em / 1.1 var(--display);
}
.state h2 {
  font-size: 1.9em;
}
[data-state='grace'] h2,
[data-state='ended'] h2,
.bad {
  color: #ffd23f;
}
p {
  max-width: 34em;
  margin: 0;
}
.small {
  font-size: max(0.82em, 2.6vmin);
  opacity: 0.85;
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(13em, 1fr));
  gap: 0.25em 1em;
  margin: 0.4em 0;
  padding: 0;
  list-style: none;
}
.no {
  opacity: 0.72;
}
.hidden {
  position: absolute;
  clip-path: inset(50%);
}
.code {
  grid-template-columns: auto 1fr;
  column-gap: 1.2em;
}
.code h2,
.code .small {
  grid-column: 1 / -1;
}
.code img {
  width: clamp(5.5rem, 15vh, 11rem);
  border-radius: 0.5rem;
}
.letters {
  align-self: center;
  font:
    800 clamp(1.25rem, 2.1vw, 2.6rem) / 1.3 ui-monospace,
    'Roboto Mono',
    monospace;
  letter-spacing: 0.04em;
  user-select: all;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}
button,
label,
input[type='text'] {
  padding: 0.4em 1.1em 0.35em;
  font: inherit;
  color: var(--ink);
  cursor: pointer;
  background: rgb(255 255 255 / 0.14);
  border: 0;
  border-radius: 999px;
  outline: 3px solid transparent;
  outline-offset: 3px;
}
input[type='text'] {
  width: 100%;
  max-width: 26em;
  cursor: text;
}
input::placeholder {
  color: inherit;
  opacity: 0.7;
}
label {
  position: relative;
}
label input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
button:focus-visible,
label:focus-within,
input[type='text']:focus-visible {
  outline-color: #fff;
}
video {
  width: min(100%, 22rem);
  border-radius: 0.8rem;
}
@media (orientation: portrait) {
  .parts {
    grid-template-columns: 1fr;
    align-content: start;
  }
}
</style>
