<script setup lang="ts">
/** Five questions typed here become a Brain Jump game; the link carries them to the class. */
import { computed, defineAsyncComponent, reactive, ref } from 'vue';
import { useCamera } from '../../body/useCamera';
import { games } from '../../games';
import {
  checkQuiz,
  longestAnswer,
  packQuiz,
  problemOf,
  questionsInQuiz,
  sampleQuiz,
  unpackQuiz,
  type Quiz,
} from '../../lib/quiz';
import LinkBox from '../parts/LinkBox.vue';
import { secret, useSite } from '../site';
const ClassGame = defineAsyncComponent(() => import('../parts/ClassGame.vue'));

const { t } = useSite();
const camera = useCamera();
const given = computed(() => (secret.value ? unpackQuiz(secret.value) : null));
const broken = computed(() => secret.value.length > 20 && !given.value);

const empty = () => ({ ask: '', answers: ['', '', ''] });
const form = reactive({ title: '', questions: Array.from({ length: questionsInQuiz }, empty) });
function fill(q: Quiz | null) {
  form.title = q?.title ?? '';
  form.questions = Array.from({ length: questionsInQuiz }, (_, i) => {
    const from = q?.questions[i];
    return from ? { ask: from.ask, answers: [...from.answers] } : empty();
  });
}
const mine = computed(() => checkQuiz(form));
/** Only a question that was begun is told what it lacks. */
const lacks = (i: number) => {
  const q = form.questions[i]!;
  const begun = Boolean(q.ask || q.answers.some(Boolean));
  const p = begun ? problemOf(q) : null;
  return p ? t.value.teacher.problem[p] : '';
};
const playing = ref<{ quiz: Quiz; moves: boolean } | null>(null);
function play(quiz: Quiz | null, moves: boolean) {
  if (!quiz) return;
  if (moves) void camera.start();
  playing.value = { quiz, moves };
}
function leave() {
  playing.value = null;
  camera.stop();
}
</script>

<template>
  <div>
    <div class="top">
      <img :src="games['brain-jump'].cover" alt="" width="1280" height="720" />
      <div class="wrap page-top stack">
        <h1>{{ given ? given.title || t.teacher.title : t.teacher.title }}</h1>
        <p class="lead">{{ given ? t.teacher.walk : t.teacher.lead }}</p>
        <p v-if="broken" class="note">{{ t.party.broken }}</p>
        <div v-if="given" class="row">
          <button class="button" type="button" @click="play(given, true)">
            {{ t.teacher.moves }}
          </button>
          <button class="button quiet" type="button" @click="play(given, false)">
            {{ t.teacher.taps }}
          </button>
        </div>
      </div>
    </div>
    <form v-if="!given" class="on-light" @submit.prevent>
      <div class="wrap work">
        <div class="row tools">
          <button class="button quiet" type="button" data-testid="sample" @click="fill(sampleQuiz)">
            {{ t.teacher.sample }}
          </button>
          <button class="link" type="button" @click="fill(null)">{{ t.teacher.clear }}</button>
        </div>
        <label class="title"
          >{{ t.teacher.name }}<input v-model="form.title" maxlength="40"
        /></label>
        <fieldset v-for="(q, i) in form.questions" :key="i">
          <legend>{{ t.teacher.question(i + 1) }}</legend>
          <input
            v-model="q.ask"
            maxlength="90"
            :aria-label="t.teacher.ask"
            :placeholder="t.teacher.ask"
          />
          <div class="answers">
            <label class="right"
              >{{ t.teacher.right }}<input v-model="q.answers[0]" :maxlength="longestAnswer"
            /></label>
            <label
              >{{ t.teacher.wrong }}<input v-model="q.answers[1]" :maxlength="longestAnswer"
            /></label>
            <label
              >{{ t.teacher.wrong }}<input v-model="q.answers[2]" :maxlength="longestAnswer"
            /></label>
          </div>
          <p v-if="lacks(i)" class="lacks">{{ lacks(i) }}</p>
        </fieldset>
        <div class="stack">
          <div class="row">
            <button class="button" type="button" :disabled="!mine" @click="play(mine, true)">
              {{ t.teacher.moves }}
            </button>
            <button
              class="button quiet"
              type="button"
              :disabled="!mine"
              data-testid="play-taps"
              @click="play(mine, false)"
            >
              {{ t.teacher.taps }}
            </button>
          </div>
          <p v-if="!mine">{{ t.teacher.few }}</p>
          <LinkBox v-else path="/teachers" :packed="packQuiz(mine)" :label="t.teacher.copy" />
          <p class="small">{{ t.teacher.private }} {{ t.try.private }}</p>
        </div>
      </div>
    </form>
    <Teleport v-if="playing" to="body">
      <ClassGame :quiz="playing.quiz" :moves="playing.moves" :camera="camera" @leave="leave" />
    </Teleport>
  </div>
</template>

<style scoped>
.top {
  position: relative;
  isolation: isolate;
  background: #1e6a45;
}
.top img {
  position: absolute;
  inset: 0 0 0 auto;
  z-index: -1;
  width: 62%;
  height: 100%;
  object-fit: cover;
  mask: linear-gradient(90deg, transparent, #000 60%);
}
.top h1,
.top .lead {
  max-width: 17ch;
}
.top .lead {
  max-width: 36ch;
  color: #fff;
}
.work {
  display: grid;
  gap: clamp(26px, 3vw, 40px);
  max-width: 940px;
  padding-block: clamp(36px, 5vw, 64px) clamp(56px, 8vw, 110px);
}
fieldset {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-bottom: 10px;
  padding: 0;
  font: 700 22px/1.2 var(--head);
}
.answers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.right input {
  background: #cdeed3;
}
.lacks {
  color: #a02020;
  font-weight: 600;
}
@media (max-width: 700px) {
  .top img {
    width: 100%;
    opacity: 0.35;
    mask: none;
  }
  .answers {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
