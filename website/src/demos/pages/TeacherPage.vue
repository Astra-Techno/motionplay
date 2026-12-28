<script setup lang="ts">
/** Five questions typed here become a Brain Jump round; the link carries them to the class. */
import { computed, defineAsyncComponent, reactive, ref } from 'vue';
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
import { demoPath } from '../../nav';
import EndCall from '../../parts/EndCall.vue';
import PageHero from '../../parts/PageHero.vue';
import CameraNote from '../parts/CameraNote.vue';
import DemoNotes from '../parts/DemoNotes.vue';
import LinkBox from '../parts/LinkBox.vue';
import { secret, useSite } from '../site';
const ClassGame = defineAsyncComponent(() => import('../parts/ClassGame.vue'));

const { t, lang } = useSite();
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
  return p ? t.value.class.problem[p] : '';
};
/** The question that is being written, as the class will see it; the example until then. */
const at = ref(0);
const seen = computed(() => {
  const q = form.questions[at.value]!;
  const example = sampleQuiz[lang.value].questions[at.value]!;
  const from = q.ask || q.answers.some(Boolean) ? q : example;
  // The right answer never stands on the same board twice in a row.
  const right = [1, 2, 0, 1, 0][at.value]!;
  const others = from.answers.slice(1);
  return {
    ask: from.ask,
    boards: [0, 1, 2].map((i) => (i === right ? from.answers[0] : others.shift())),
  };
});
const playing = ref<{ quiz: Quiz; moves: boolean } | null>(null);
const play = (quiz: Quiz | null, moves: boolean) => quiz && (playing.value = { quiz, moves });
</script>

<template>
  <div>
    <template v-if="given">
      <PageHero :title="given.title || t.class.title" :lead="t.class.given">
        <button class="btn" type="button" data-testid="given-moves" @click="play(given, true)">
          {{ t.class.play }}
        </button>
        <button class="btn line" type="button" data-testid="given-taps" @click="play(given, false)">
          {{ t.class.taps }}
        </button>
      </PageHero>
      <section class="sec on-deep">
        <div class="wrap"><CameraNote :mb="25" /></div>
      </section>
    </template>
    <template v-else>
      <PageHero :title="t.class.title" :lead="t.class.lead">
        <p v-if="broken" class="note" role="alert" data-testid="broken">{{ t.shared.broken }}</p>
        <a class="btn" href="#questions">{{ t.class.start }}</a>
      </PageHero>
      <section id="questions" class="sec on-light">
        <form class="wrap cols" @submit.prevent>
          <div class="c7 stack big">
            <div class="top">
              <h2>{{ t.class.form }}</h2>
              <div class="row">
                <button
                  class="link"
                  type="button"
                  data-testid="sample"
                  @click="fill(sampleQuiz[lang])"
                >
                  {{ t.class.sample }}
                </button>
                <button class="link" type="button" @click="fill(null)">{{ t.class.clear }}</button>
              </div>
            </div>
            <label class="full"
              >{{ t.class.name }}<input v-model="form.title" maxlength="40" autocomplete="off"
            /></label>
            <fieldset v-for="(q, i) in form.questions" :key="i" @focusin="at = i">
              <legend>{{ t.class.question(i + 1) }}</legend>
              <label class="all"
                >{{ t.class.ask
                }}<input
                  v-model="q.ask"
                  maxlength="90"
                  autocomplete="off"
                  :aria-describedby="lacks(i) ? `lacks-${i}` : undefined"
              /></label>
              <label v-for="(_, a) in q.answers" :key="a" :class="{ right: a === 0 }"
                >{{ a === 0 ? t.class.right : t.class.wrong
                }}<input v-model="q.answers[a]" :maxlength="longestAnswer" autocomplete="off"
              /></label>
              <p v-if="lacks(i)" :id="`lacks-${i}`" class="all small">{{ lacks(i) }}</p>
            </fieldset>
          </div>
          <div class="end4 aside stack big">
            <div class="full">
              <p class="small">{{ t.class.view }}: {{ t.class.question(at + 1) }}</p>
              <div class="screen" aria-hidden="true">
                <p>{{ seen.ask }}</p>
                <ul>
                  <li v-for="(b, i) in seen.boards" :key="i">{{ b }}</li>
                </ul>
              </div>
            </div>
            <p v-if="!mine">{{ t.class.few }}</p>
            <div class="stack full">
              <button
                class="btn full"
                type="button"
                :disabled="!mine"
                data-testid="play-moves"
                @click="play(mine, true)"
              >
                {{ t.class.play }}
              </button>
              <button
                class="btn line full"
                type="button"
                :disabled="!mine"
                data-testid="play-taps"
                @click="play(mine, false)"
              >
                {{ t.class.taps }}
              </button>
              <p class="small">{{ t.camera.picture }} {{ t.camera.size(25) }}</p>
            </div>
            <div v-if="mine" class="stack">
              <h3>{{ t.class.share }}</h3>
              <LinkBox :path="demoPath('class')" :packed="packQuiz(mine)" :label="t.class.copy" />
              <p class="small">{{ t.class.warn }}</p>
            </div>
          </div>
        </form>
      </section>
    </template>
    <DemoNotes :around="t.class" camera />
    <EndCall :title="t.class.end.title" :lead="t.class.end.lead" solution="schools" />
    <ClassGame v-if="playing" :quiz="playing.quiz" :moves="playing.moves" @leave="playing = null" />
  </div>
</template>

<style scoped>
.full {
  width: 100%;
}
.top {
  display: flex;
  flex-wrap: wrap;
  gap: 14px 32px;
  align-items: end;
  justify-content: space-between;
  width: 100%;
}
fieldset {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  width: 100%;
  padding-top: 22px;
  border-top: 1px solid var(--line);
}
legend {
  float: left;
  grid-column: 1 / -1;
  padding: 0;
  font: 600 21px/1.3 var(--head);
}
.all {
  grid-column: 1 / -1;
}
/* Told apart by its words; the line only helps to find it. */
.right input {
  border-color: var(--blue);
  border-left-width: 5px;
}
.screen {
  display: grid;
  grid-template-rows: 1fr 1fr;
  aspect-ratio: 16 / 10;
  margin-top: 12px;
  padding: 7%;
  background: var(--ink);
  color: #fff;
  font: 600 clamp(19px, 1.7vw, 27px) / 1.2 var(--head);
}
.screen p {
  overflow: hidden;
}
.screen ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4%;
}
.screen li {
  display: grid;
  place-items: center;
  overflow: hidden;
  padding: 4px;
  background: #fff;
  color: var(--ink);
  font-size: clamp(14px, 1.15vw, 19px);
  text-align: center;
  overflow-wrap: anywhere;
}
@media (min-width: 900px) {
  .aside {
    position: sticky;
    top: calc(var(--bar) + 28px);
    align-self: start;
  }
}
@media (max-width: 620px) {
  fieldset {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
