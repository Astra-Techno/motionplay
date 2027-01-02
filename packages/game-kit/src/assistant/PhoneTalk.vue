<script setup lang="ts">
/**
 * "Talk to Moti" on the phone that is the camera: nearer to the player than the television, so it
 * hears better. This phone understands the words itself and sends only which command it was. The
 * microphone opens for one press and one sentence; what would end a round is asked on the screen.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useAppInfo } from '../game/registry';
import { getVoice } from '../input/voice';
import type { CommandId } from '../commands';
import type { Words } from '../commands';
import type { PhoneSession } from '../transport/session';
import { localeOf, type Language } from '../voice/lines';
import { createMatcher } from './matcher';
import { assistantWords as say, commandNames } from './words';

const props = defineProps<{ session: PhoneSession; lang: Language }>();
const { games } = useAppInfo();
const matcher = createMatcher(
  games.map((g) => ({ id: g.id, names: [g.title, ...(g.calledAlso ?? [])] })),
);
const voice = getVoice();
const LISTEN_MS = 7000;
/** So long after a command "yes" and "no" are an answer to the question on the screen. */
const ANSWER_MS = 15_000;

const ears = ref(false);
const line = shallowRef<Words | null>(null);
const answers = ref(false);
let run = 0;
let answerTimer: ReturnType<typeof setTimeout> | null = null;
const words = (w: Words): string => w[props.lang];

function mayAnswer(on: boolean): void {
  if (answerTimer) clearTimeout(answerTimer);
  answerTimer = null;
  answers.value = on;
  if (on) answerTimer = setTimeout(() => (answers.value = false), ANSWER_MS);
}
const notSent: Words = {
  en: 'The game screen is not there right now.',
  ta: 'விளையாட்டுத் திரை இப்போது இல்லை.',
};
function send(command: CommandId, game?: string, level?: string): void {
  const out = props.session.sendCommand({
    command,
    ...(game ? { game } : {}),
    ...(level ? { level } : {}),
  });
  const what = game ? games.find((g) => g.id === game)?.title : undefined;
  line.value = !out
    ? notSent
    : what
      ? { en: `${commandNames[command].en}: ${what}`, ta: `${what}: ${commandNames[command].ta}` }
      : commandNames[command];
  mayAnswer(out);
}
function answer(yes: boolean): void {
  mayAnswer(false);
  const out = props.session.sendCommand({ command: yes ? 'YES' : 'NO' });
  line.value = out ? (yes ? say.yes : say.no) : notSent;
}
function stop(): void {
  run++;
  ears.value = false;
  voice.cancel();
}
async function talk(): Promise<void> {
  if (ears.value) return stop();
  const mine = ++run;
  line.value = null;
  ears.value = true;
  const heard = await voice.listen({ lang: localeOf[props.lang], ms: LISTEN_MS });
  if (mine !== run) return;
  ears.value = false;
  if (heard.length === 0) {
    const trouble = voice.trouble?.() ?? null;
    line.value = trouble ? say[trouble] : say.silence;
    return;
  }
  const yes = answers.value ? matcher.yesOrNo(heard) : null;
  if (yes !== null) return answer(yes);
  const found = matcher.match(heard);
  if (found.kind === 'command')
    send(found.meaning.command, found.meaning.context.game, found.meaning.context.level);
  else line.value = say.unknown;
}
const hidden = (): void => void (document.hidden && ears.value && stop());
const label = computed(() => words(ears.value ? say.listening : say.talk));
const note: Words = {
  en: 'Press and speak. This phone’s browser may send the sound to its maker to understand it; the game only gets the command.',
  ta: 'அழுத்திப் பேசுங்கள். புரிந்துகொள்ள இந்த போனின் உலாவி ஒலியை அதன் நிறுவனத்துக்கு அனுப்பலாம்; விளையாட்டுக்குக் கட்டளை மட்டுமே போகும்.',
};
onMounted(() => document.addEventListener('visibilitychange', hidden));
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', hidden);
  mayAnswer(false);
  if (ears.value) stop();
});
</script>

<template>
  <section class="phone-talk" :lang="lang" data-testid="phone-talk">
    <button
      type="button"
      class="talk"
      :class="{ ears }"
      :aria-pressed="ears"
      data-testid="phone-talk-button"
      @click="talk"
    >
      <i aria-hidden="true"></i>{{ label }}
    </button>
    <p v-if="line" class="line" role="status" data-testid="phone-talk-line">{{ words(line) }}</p>
    <p v-if="answers" class="answers">
      <button type="button" data-testid="phone-yes" @click="answer(true)">
        {{ words(say.yes) }}
      </button>
      <button type="button" data-testid="phone-no" @click="answer(false)">
        {{ words(say.no) }}
      </button>
    </p>
    <p v-else-if="!line" class="note">{{ words(note) }}</p>
  </section>
</template>

<style scoped>
.phone-talk {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  align-items: center;
  width: 100%;
  text-align: center;
}
button {
  min-height: 48px;
  font: 700 1.15rem / 1.3 var(--text);
  color: #fafaf7;
  cursor: pointer;
  background: #33415f;
  border: 0;
  border-radius: 999px;
}
.talk {
  display: flex;
  gap: 0.6em;
  align-items: center;
  justify-content: center;
  width: min(100%, 22rem);
  min-height: 64px;
  padding: 0.6rem 1.4rem;
  background: #172033;
}
.talk i {
  width: 0.8em;
  height: 0.8em;
  background: #5b7cfa;
  border-radius: 50%;
}
.talk.ears i {
  background: #e94b4b;
}
.talk.ears {
  outline: 4px solid #e94b4b;
}
p {
  margin: 0;
}
.line {
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--ink);
}
.note {
  max-width: 34rem;
  font-size: 0.95rem;
}
.answers {
  display: flex;
  gap: 0.8rem;
}
.answers button {
  min-width: 6rem;
  padding: 0.5rem 1.2rem;
}
</style>
