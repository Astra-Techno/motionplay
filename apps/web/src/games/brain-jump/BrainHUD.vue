<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { CameraHelp, nothingFocused, useRemoteRows, vFitScreen } from '@mp/game-kit';
import QuestionPicture from './QuestionPicture.vue';
import Thing from './ThingPicture.vue';
import { byTopic, classPage, clearClassPage, neededHelp, switchClassPage } from './class';
import { remembers, topics, type Answer, type Question } from './content';
import {
  change,
  changeLevel,
  hud,
  levelNow,
  settings,
  toggleTopic,
  wishes,
  type Settings,
} from './hud';
import { screen, shown } from './words';

const props = defineProps<{
  phase: string;
  source: string;
  hint?: string;
  remaining?: number;
}>();
const emit = defineEmits<{ start: [] }>();

/** Webcam or phone: the child steps, and answers with a raised hand. */
const body = computed(() => props.source === 'webcam' || props.source === 'phone');
const t = (key: keyof typeof screen) => screen[key][settings.language];
const over = computed(() => props.phase === 'finished' && !hud.rested);
const title = computed(() => props.phase === 'ready' || (props.phase === 'finished' && hud.rested));
const playing = computed(() => props.phase === 'playing');
/** With the keyboard the kit shows its own pause card. */
const waiting = computed(() => body.value && props.phase === 'paused');
const where = computed(() => {
  const h = props.hint ?? 'no_body';
  return h === 'ok' ? '' : t((h in screen ? h : 'no_body') as keyof typeof screen);
});

const line = computed(() => shown(hud.line, settings.language));
/** Long lines are written smaller, so the sign never hangs over the slates. */
const length = computed(() => {
  const n = line.value.length;
  return n <= 10 ? 'short' : n <= 17 ? '' : n <= 30 ? 'long' : 'longest';
});
const solved = computed(() => hud.step === 'right');
const asking = computed(
  () => hud.question !== null && hud.step !== 'practice' && hud.step !== 'ready',
);

interface Row {
  what: Exclude<keyof Settings, 'without'>;
  label: string;
  name: string;
}
const rows = computed(
  () =>
    [
      {
        what: 'language',
        label: t('language'),
        name: settings.language === 'ta' ? 'தமிழ்' : 'English',
      },
      { what: 'pick', label: t('topic'), name: t(settings.pick) },
      { what: 'age', label: t('age'), name: t(settings.age) },
    ] satisfies Row[],
);
/** The grown-up's own page: how the child plays, and what a mixed round is made of. */
const setup = ref(false);
/** The teacher's page, inside the grown-up's. */
const classOpen = ref(false);
const sums = computed(() => byTopic(classPage));
const helped = computed(() => neededHelp(classPage));
/** A question in few words: what Moti asks or shows first; many share a line, so their topic. */
const short = (q: Question) => {
  if ('tell' in q.say) return shown(`tell_${q.id}`, settings.language);
  return 'ask' in q.say ? q.say.ask[settings.language] : t(q.topic);
};
const level = computed(() => {
  const now = levelNow();
  return t(now === 'normal' ? 'any' : now);
});
const setups = computed(() => {
  const list: Row[] = [
    { what: 'sit', label: t('how'), name: t(settings.sit ? 'sit' : 'stand') },
    { what: 'hold', label: t('hold'), name: t(settings.hold) },
    { what: 'length', label: t('length'), name: String(settings.length) },
  ];
  if (!settings.sit)
    list.push(
      {
        what: 'reach',
        label: t('reach'),
        name: t(settings.reach === 'big' ? 'wide' : settings.reach),
      },
      { what: 'jump', label: t('answer'), name: t(settings.jump ? 'jump' : 'hand') },
    );
  return list;
});
const sitting = computed(() => body.value && hud.sit);
/** The slates of a memory question are turned over while the child thinks. */
const boardNames = computed(() =>
  hud.question && remembers(hud.question) && !solved.value ? hud.boards.map(() => '?') : hud.boards,
);
async function openSetup(on: boolean): Promise<void> {
  setup.value = on;
  classOpen.value = false;
  await nextTick();
  remote.focusPrimary();
}
async function openClass(on: boolean): Promise<void> {
  classOpen.value = on;
  await nextTick();
  remote.focusPrimary();
}
/** A word or a letter stands beside the thing it belongs to. */
const besideWord = ({ picture: p }: Question) =>
  p.kind === 'word' || p.kind === 'abc' || p.kind === 'thing' ? p.thing : undefined;
/** The right answer of a question to look at again. */
const rightOf = (q: Question): Answer => q.answers[q.right];

const root = ref<HTMLElement | null>(null);
const remote = useRemoteRows(root, {
  active: () => title.value || over.value,
  enterPresses: () => body.value,
});
watch(
  [title, over],
  ([a, b]) => {
    setup.value = classOpen.value = false;
    if (a || b) remote.focusPrimary();
  },
  { immediate: true, flush: 'post' },
);

/** While playing: OK answers for the keys, or repeats the question; Right goes on with a camera. */
function onKey(e: KeyboardEvent): void {
  if (!playing.value || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (!nothingFocused()) return;
  if (e.key === 'Enter' || e.key === 'Select') {
    if (body.value) wishes.repeat();
    else wishes.answer();
  } else if (body.value && e.key === 'ArrowRight') wishes.skip();
  else {
    if (!body.value && e.code === 'KeyR') wishes.repeat();
    else if (!body.value && e.code === 'KeyN') wishes.skip();
    return;
  }
  e.preventDefault(); // taken: any other key goes to the page (with a camera, to the game's menu)
}
onMounted(() => window.addEventListener('keydown', onKey, true));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true));
</script>

<template>
  <div
    ref="root"
    class="bj"
    :class="{ menu: title || over }"
    :data-state="phase"
    :data-step="hud.step"
    :data-question="hud.question?.id"
    :lang="settings.language"
  >
    <div v-if="title || over" v-fit-screen class="bj-fit">
      <section v-if="classOpen" class="sheet setup" data-testid="bj-class">
        <h1 class="small">{{ t('class') }}</h1>
        <p class="note">{{ t('classLead') }}</p>
        <p v-if="!sums.length" class="tip">{{ t('classEmpty') }}</p>
        <template v-else>
          <p class="tip">{{ classPage.rounds }} {{ t('classRounds') }} · {{ t('classFirst') }}</p>
          <ul class="sums">
            <li v-for="s in sums" :key="s.topic">
              <span>{{ t(s.topic) }}</span>
              <i><b :style="{ width: `${(100 * s.first) / s.asked}%` }" /></i>
              <strong>{{ s.first }} / {{ s.asked }}</strong>
            </li>
          </ul>
          <div v-if="helped.length" class="again" data-testid="bj-class-help">
            <p>{{ t('classHelp') }}</p>
            <ul class="few">
              <li v-for="h in helped" :key="h.question.id">{{ short(h.question) }}</li>
            </ul>
          </div>
        </template>
        <div class="go" data-row>
          <button
            type="button"
            class="play"
            data-primary
            data-testid="bj-class-done"
            @click="openClass(false)"
          >
            {{ t('done') }}
          </button>
          <button
            type="button"
            class="pick side"
            data-testid="bj-class-on"
            :aria-pressed="classPage.on"
            @click="switchClassPage(!classPage.on)"
          >
            <small>{{ t('classOn') }}</small>
            <span>{{ t(classPage.on ? 'on' : 'off') }}</span>
          </button>
          <button
            v-if="sums.length"
            type="button"
            class="pick side"
            data-hands="off"
            data-testid="bj-class-clear"
            @click="clearClassPage()"
          >
            <span>{{ t('clear') }}</span>
          </button>
        </div>
      </section>
      <section v-else-if="setup" class="sheet setup" data-testid="bj-setup">
        <h1 class="small">{{ t('grownups') }}</h1>
        <div class="looks" data-row role="group">
          <button
            v-for="r in setups"
            :key="r.what"
            type="button"
            class="pick"
            :data-testid="'bj-' + r.what"
            @click="change(r.what)"
          >
            <small>{{ r.label }}</small>
            <span>{{ r.name }}</span>
          </button>
          <button type="button" class="pick" data-testid="bj-level" @click="changeLevel()">
            <small>{{ t('level') }}</small>
            <span>{{ level }}</span>
          </button>
        </div>
        <p class="tip">{{ t('mixes') }}</p>
        <div v-for="part in 2" :key="part" class="looks topics" data-row role="group">
          <button
            v-for="topic in topics.slice(part * 5 - 5, part * 5)"
            :key="topic"
            type="button"
            class="pick"
            :aria-pressed="!settings.without.includes(topic)"
            :data-testid="'bj-mix-' + topic"
            @click="toggleTopic(topic)"
          >
            <span>{{ settings.without.includes(topic) ? '✕' : '✓' }} {{ t(topic) }}</span>
          </button>
        </div>
        <p v-if="body" class="note">{{ t('help') }}</p>
        <div class="go" data-row>
          <button
            type="button"
            class="play"
            data-primary
            data-testid="bj-setup-done"
            @click="openSetup(false)"
          >
            {{ t('done') }}
          </button>
          <button
            type="button"
            class="pick side"
            data-testid="bj-class-open"
            @click="openClass(true)"
          >
            <small>{{ t('class') }}</small>
            <span>{{ t(classPage.on ? 'on' : 'off') }}</span>
          </button>
        </div>
      </section>
      <section v-else class="sheet" :data-testid="title ? 'bj-title' : 'bj-results'">
        <template v-if="title">
          <h1 lang="en">BRAIN <span>JUMP</span></h1>
          <p class="lead">{{ t(sitting ? 'lead_sit' : 'lead') }}</p>
        </template>
        <template v-else>
          <div class="marks large">
            <svg v-for="i in hud.of" :key="i" viewBox="0 0 24 24" :class="hud.marks[i - 1]">
              <path
                d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
              />
            </svg>
          </div>
          <h1 class="small">{{ t('great') }}</h1>
          <p v-if="hud.firstTry" class="lead" data-testid="bj-first">
            <b>{{ hud.firstTry }} / {{ hud.of }}</b> {{ t('first') }}
          </p>
          <div v-if="hud.again.length" class="again" data-testid="bj-again-list">
            <p>{{ t('practise') }}</p>
            <ul>
              <li v-for="q in hud.again" :key="q.id">
                <Thing v-if="!('text' in rightOf(q))" v-bind="rightOf(q)" />
                <template v-else>
                  <Thing v-if="besideWord(q)" :thing="besideWord(q)" />
                  <small v-else-if="q.picture.kind === 'count' && q.picture.groups.length > 1">
                    {{ q.picture.groups.join(' + ') }} =
                  </small>
                  <Thing v-else-if="q.picture.kind === 'count'" :thing="q.picture.thing" />
                  <small v-else-if="'steps take'.includes(q.picture.kind)">
                    {{ shown('ask_' + q.id, settings.language).replace('?', '') }}
                  </small>
                  <strong>{{ (q.answers[q.right] as { text: string }).text }}</strong>
                </template>
              </li>
            </ul>
          </div>
        </template>
        <div class="go" data-row>
          <button
            type="button"
            class="play"
            data-primary
            :data-testid="title ? 'bj-start' : 'bj-again'"
            @click="emit('start')"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
            {{ t(title ? 'play' : 'again') }}
            <small v-if="!body" lang="en">Enter ↵</small>
          </button>
          <p v-if="body" class="tip" :class="{ ok: hint === 'ok' }" data-testid="bj-camera">
            {{ hint === 'ok' ? t(title ? 'raise' : 'raiseAgain') : where }}
            <CameraHelp />
          </p>
          <p v-else class="tip">{{ t('keys') }}</p>
        </div>
        <div class="looks" data-row role="group">
          <button
            v-for="r in rows"
            :key="r.what"
            type="button"
            class="pick"
            :data-testid="'bj-' + r.what"
            @click="change(r.what)"
          >
            <small>{{ r.label }}</small>
            <span>{{ r.name }}</span>
          </button>
          <button type="button" class="pick" data-testid="bj-grownups" @click="openSetup(true)">
            <small>{{ t('grownups') }}</small>
            <span>{{ t('open') }}</span>
          </button>
        </div>
        <p v-if="title && !hud.voice && settings.language === 'ta'" class="note">
          {{ t('noVoice') }}
        </p>
      </section>
    </div>

    <template v-if="playing">
      <section class="sign" :class="{ solved }" data-testid="bj-question" role="status">
        <QuestionPicture
          v-if="asking && hud.question"
          :key="hud.question.id"
          :question="hud.question"
          :hinted="hud.hinted"
          :solved="solved"
          :telling="hud.step === 'tell'"
        />
        <div class="words">
          <p class="line" :class="length" data-testid="bj-line">{{ line }}</p>
          <p v-if="hud.step === 'choose' && !hud.hinted && sitting" class="how">
            <span class="now">{{ t('sitRaise') }}</span>
          </p>
          <p v-else-if="hud.step === 'choose' && !hud.hinted" class="how">
            <span :class="{ now: hud.hold === 0 }">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 6L2 12l6 6M16 6l6 6-6 6M3 12h18" />
              </svg>
              {{ t('stepRaise') }}
            </span>
            <span v-if="body" :class="{ now: hud.hold > 0 }">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11 4.5a1.5 1.5 0 0 1 3 0V11 5.5a1.5 1.5 0 0 1 3 0V13 9.5a1.5 1.5 0 0 1 3 0V15c0 4-2.5 7-6.5 7-3.5 0-5-1.5-6.5-4L3 14.5c-1-1.7 1.2-3 2.4-1.5L7 15z"
                />
              </svg>
              {{ t('handUp') }}
            </span>
          </p>
        </div>
      </section>
      <!-- The slates are a picture; this is what stands on them. -->
      <ol v-if="asking && hud.step !== 'tell'" class="boards" data-testid="bj-boards">
        <li v-for="(b, i) in boardNames" :key="i">{{ b }}</li>
      </ol>
      <div class="marks" data-testid="bj-marks" :aria-label="`${hud.at + 1} / ${hud.of}`">
        <svg
          v-for="i in hud.of"
          :key="i"
          viewBox="0 0 24 24"
          :class="[hud.marks[i - 1], { now: asking && i === hud.at + 1 && !hud.marks[i - 1] }]"
        >
          <path
            d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
          />
        </svg>
      </div>
      <p v-if="body && where" class="lost" role="status">{{ where }}</p>
    </template>

    <div v-if="waiting" class="away" data-testid="bj-paused" role="status">
      <h1 class="small">{{ t(hint === 'ok' ? 'go' : 'back') }}</h1>
      <p v-if="where">{{ where }}</p>
      <CameraHelp />
    </div>
  </div>
</template>

<style>
/* The kit's own timer and score are replaced by this overlay. */
[data-game='brain-jump'] .round-time {
  display: none;
}
[data-game='brain-jump'] .hud-toggle {
  background: #6b3a1ee0;
  border: 2px solid #ffd98a;
  box-shadow: none;
  color: #fff3d6;
}
[data-game='brain-jump'] .hud-toggle + .hud:not(.collapsed) {
  background: #3b2415f2;
}
</style>

<style scoped>
.bj {
  --u: min(1vw, 1.78vh);
  --display: 'BJ Lilita', 'BJ Anek', 'Lilita One', 'Arial Black', sans-serif;
  --ink: #3b2415;
  --paper: #fff6e2;
  --brick: #b9432b;
  --gold: #ffc93c;
  --leaf: #1f7a4a;
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
  color: var(--ink);
  font-family: 'BJ Anek', 'Noto Sans Tamil', system-ui, sans-serif;
  font-weight: 700;
  line-height: 1.2;
}
.bj-fit {
  position: absolute;
  inset: 0;
}
h1,
p,
ul {
  margin: 0;
  padding: 0;
}
.sheet {
  position: absolute;
  left: 4.5%;
  top: 50%;
  translate: 0 -50%;
  width: min(91%, calc(50 * var(--u)));
  box-sizing: border-box;
  padding: calc(3.4 * var(--u)) calc(3.6 * var(--u));
  display: flex;
  flex-direction: column;
  gap: calc(2.1 * var(--u));
  border: calc(0.7 * var(--u)) solid #b97440;
  border-radius: calc(3 * var(--u));
  background: var(--paper);
  box-shadow: 0 calc(1 * var(--u)) calc(3 * var(--u)) rgba(70, 35, 12, 0.35);
  pointer-events: auto;
}
h1 {
  font-family: var(--display);
  font-weight: 400;
  font-size: calc(7.1 * var(--u));
  line-height: 0.95;
  white-space: nowrap;
  color: var(--brick);
}
h1 span {
  color: #1d7f7b;
}
h1.small {
  font-size: calc(6 * var(--u));
  line-height: 1.1;
}
.lead {
  font-size: calc(2.6 * var(--u));
}
.lead b {
  color: var(--leaf);
  font-size: 1.25em;
}
.go {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(1.4 * var(--u)) calc(2 * var(--u));
}
.play {
  display: inline-flex;
  align-items: center;
  gap: calc(1 * var(--u));
  min-height: 44px;
  padding: calc(1 * var(--u)) calc(3.2 * var(--u));
  border: 0;
  border-radius: 999px;
  background: var(--brick);
  box-shadow: 0 calc(0.6 * var(--u)) 0 #7a2716;
  color: #fff;
  font-family: var(--display);
  font-size: calc(3.2 * var(--u));
  line-height: 1.2;
  cursor: pointer;
}
.play svg {
  width: 0.85em;
  height: 0.85em;
  fill: #fff;
}
.play small {
  font-family: 'BJ Anek', sans-serif;
  font-size: 0.42em;
}
.tip {
  font-size: calc(2.2 * var(--u));
  color: #8a4a1f;
}
.tip.ok {
  color: var(--leaf);
}
.tip :deep(.camera-help-bar) {
  background: rgba(59, 36, 21, 0.2);
}
.looks {
  display: flex;
  flex-wrap: wrap;
  gap: calc(1 * var(--u));
}
.pick {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-height: 44px;
  padding: calc(0.8 * var(--u)) calc(1.5 * var(--u));
  border: 2px solid #d9a066;
  border-radius: calc(1.4 * var(--u));
  background: #ffe9bf;
  color: var(--ink);
  font: inherit;
  font-size: calc(2.2 * var(--u));
  text-align: left;
  cursor: pointer;
}
.pick small {
  font-size: max(0.76em, var(--tiny));
  color: #7a4a24;
}
.play:focus-visible,
.pick:focus-visible {
  outline: max(4px, calc(0.5 * var(--u))) solid #1d7f7b;
  outline-offset: 3px;
}
.setup {
  gap: calc(1.4 * var(--u));
  width: min(91%, calc(76 * var(--u)));
}
.setup h1 {
  font-size: calc(4.4 * var(--u));
}
.setup .looks .pick {
  font-size: calc(2 * var(--u));
  padding-inline: calc(1.2 * var(--u));
}
.side {
  flex: none;
}
.sums {
  display: grid;
  gap: calc(0.5 * var(--u));
  list-style: none;
  font-size: calc(2 * var(--u));
}
.sums li {
  display: grid;
  grid-template-columns: 26% 1fr auto;
  align-items: center;
  gap: calc(1.2 * var(--u));
}
.sums i {
  height: calc(1.3 * var(--u));
  overflow: hidden;
  border-radius: 999px;
  background: #ead4ac;
}
.sums b {
  display: block;
  height: 100%;
  background: var(--leaf);
}
.again .few li {
  font-size: calc(1.9 * var(--u));
}
.topics .pick {
  justify-content: center;
  padding-block: calc(0.6 * var(--u));
}
.topics .pick[aria-pressed='false'] {
  color: #8b7355;
  background: #f3e6cb;
  border-style: dashed;
}
.note {
  font-size: calc(1.8 * var(--u));
  color: #7a4a24;
}
.again {
  font-size: calc(2.2 * var(--u));
}
.again ul {
  display: flex;
  flex-wrap: wrap;
  gap: calc(0.9 * var(--u));
  margin-top: calc(0.8 * var(--u));
  list-style: none;
}
.again li {
  display: flex;
  align-items: center;
  gap: 0.35em;
  padding: 0.25em 0.6em;
  border-radius: 0.6em;
  background: #2a4a45;
  color: #fffdf2;
}
.again .thing {
  width: 2em;
  height: 2em;
}
.again strong {
  font-size: 1.5em;
}
.again small {
  font-size: 1.1em;
}

/* ---- The question, like a sign over the slates. */
.sign {
  position: absolute;
  inset-inline: 0;
  top: calc(1.2 * var(--u));
  margin-inline: auto;
  box-sizing: border-box;
  width: fit-content;
  max-width: 70vw;
  min-width: calc(44 * var(--u));
  min-height: calc(12.4 * var(--u));
  padding: calc(0.8 * var(--u)) calc(2.6 * var(--u)) calc(1 * var(--u));
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(2.4 * var(--u));
  border: calc(0.6 * var(--u)) solid #b97440;
  border-radius: calc(2.4 * var(--u));
  background: var(--paper);
  box-shadow: 0 calc(0.6 * var(--u)) calc(1.6 * var(--u)) rgba(70, 35, 12, 0.3);
}
.sign.solved {
  border-color: #3fae5a;
  background: #efffe6;
}
.words {
  display: grid;
  gap: calc(0.5 * var(--u));
}
.line {
  font-size: calc(4.2 * var(--u));
  line-height: 1.15;
  text-wrap: balance;
}
.line.short {
  font-size: calc(5.4 * var(--u));
}
.line.long {
  font-size: calc(3.3 * var(--u));
}
.line.longest {
  font-size: calc(3 * var(--u));
}
.solved .line {
  color: var(--leaf);
}
.how {
  display: flex;
  flex-wrap: wrap;
  gap: 0 calc(1.6 * var(--u));
  font-size: calc(2 * var(--u));
  color: #a5764c;
}
/* What to do now: go somewhere, then the hand. */
.how span {
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
}
.how .now {
  color: var(--brick);
}
.how svg {
  width: 1.25em;
  height: 1.25em;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.boards {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
}
.marks {
  position: absolute;
  left: calc(0.9 * var(--u));
  top: calc(1.6 * var(--u));
  display: grid;
  grid-template-columns: repeat(5, auto);
  gap: calc(0.15 * var(--u));
  padding: calc(0.5 * var(--u)) calc(0.7 * var(--u));
  border-radius: calc(1.7 * var(--u));
  background: rgba(107, 58, 30, 0.82);
}
.marks svg {
  width: calc(2.3 * var(--u));
  height: calc(2.3 * var(--u));
  fill: rgba(255, 246, 226, 0.22);
  stroke: rgba(255, 246, 226, 0.6);
  stroke-width: 1.4;
}
.marks svg.now {
  stroke: #fff;
  stroke-width: 2.4;
}
.marks svg.first {
  fill: var(--gold);
  stroke: #7a4300;
}
.marks svg.helped {
  fill: #7fd6a0;
  stroke: #0f5a32;
}
.marks.large {
  position: static;
  align-self: flex-start;
}
.marks.large svg {
  width: calc(5.4 * var(--u));
  height: calc(5.4 * var(--u));
}
.lost,
.away {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: calc(1.6 * var(--u));
  background: rgba(59, 36, 21, 0.86);
  color: #fff3d6;
  font-size: calc(3 * var(--u));
  text-align: center;
}
.away h1 {
  color: var(--gold);
}
.away :deep(.camera-help) {
  margin-inline: auto;
}
/* Upright phones: the picture above the words. */
@media (max-aspect-ratio: 1/1) {
  .bj {
    --u: min(1.5vw, 1vh);
  }
  .sign {
    top: 9vh;
    max-width: 94vw;
    min-width: 80vw;
    flex-direction: column;
    gap: calc(1.4 * var(--u));
  }
  .sheet {
    left: 50%;
    translate: -50% -50%;
    width: 92vw;
  }
}
</style>
