<script setup lang="ts">
/** The picture beside a question. With `telling` and after a wrong answer it helps more: it counts, or shows the letter. */
import { computed } from 'vue';
import type { Answer, Question } from './content';
import Thing from './ThingPicture.vue';

const props = defineProps<{
  question: Question;
  hinted: boolean;
  solved: boolean;
  telling?: boolean;
}>();
const p = computed(() => props.question.picture);
const right = computed(() => {
  const a = props.question.answers[props.question.right];
  return 'text' in a ? a.text : '';
});
const rightColour = computed(() => {
  const a = props.question.answers[props.question.right];
  return 'colour' in a ? a.colour : undefined;
});
/** Numbers for the groups go on: 1 2 3 4, 5 6 7. */
const groups = computed(() => {
  if (p.value.kind !== 'count') return [];
  let from = 0;
  return p.value.groups.map((size) => {
    const list = Array.from({ length: size }, (_, i) => from + i + 1);
    from += size;
    return list;
  });
});
/** Moti's line has the word already while the answer is told, and when it is found. */
const told = computed(() => 'tell' in props.question.say);
const help = computed(() => props.hinted || props.solved || props.telling);
const rightOne = computed<Answer>(() => props.question.answers[props.question.right]);
/** Many things stand in rows of five, which are easy to count. */
const rows = computed(() => groups.value.length === 1 && groups.value[0]!.length > 5);
const pace = computed(() => Math.min(0.45, 2.5 / groups.value.flat().length));
const visible = computed(
  () =>
    // What to remember is asked for only after the slates are turned over.
    (p.value.kind === 'seen' && !props.telling) ||
    (p.value.kind !== 'seen' && help.value) ||
    !(
      p.value.kind === 'seen' ||
      p.value.kind === 'shape' ||
      p.value.kind === 'steps' ||
      ('onlyHint' in p.value && p.value.onlyHint === true)
    ),
);
</script>

<template>
  <div v-if="visible" class="picture" data-testid="bj-picture">
    <div v-if="p.kind === 'count'" class="count" :class="{ many: groups.flat().length > 5, rows }">
      <template v-for="(group, g) in groups" :key="g">
        <b v-if="g" class="sign">+</b>
        <span v-for="i in group" :key="i" class="one">
          <Thing :thing="p.thing" />
          <i v-if="help" class="tick" :style="{ animationDelay: `${i * pace}s` }">{{ i }}</i>
        </span>
      </template>
    </div>
    <div
      v-else-if="p.kind === 'take'"
      class="count"
      :class="{ many: p.from > 5, rows: p.from > 5 }"
    >
      <span v-for="i in p.from" :key="i" class="one" :class="{ gone: i > p.from - p.away }">
        <Thing :thing="p.thing" />
        <i v-if="help && i <= p.from - p.away" class="tick">{{ i }}</i>
      </span>
    </div>
    <div v-else-if="p.kind === 'steps'" class="steps">
      <span v-for="step in p.steps" :key="step">{{
        solved ? step.replace('?', right) : step
      }}</span>
    </div>
    <div v-else-if="p.kind === 'colour'" class="word">
      <Thing :colour="p.colour" />
      <Thing :thing="p.thing" />
    </div>
    <div v-else-if="p.kind === 'mix'" class="word">
      <Thing :colour="p.colours[0]" />
      <b class="sign">+</b>
      <Thing :colour="p.colours[1]" />
      <template v-if="help">
        <b class="sign">=</b>
        <Thing :colour="rightColour" />
      </template>
    </div>
    <Thing v-else-if="p.kind === 'thing'" :thing="p.thing" class="alone" />
    <div v-else-if="p.kind === 'line'" class="line">
      <template v-for="(v, i) in p.row" :key="i">
        <span v-if="v !== null">{{ v }}</span>
        <span v-else class="gap" :class="{ solved }">{{ solved ? right : '?' }}</span>
      </template>
    </div>
    <div v-else-if="p.kind === 'row'" class="row">
      <template v-for="(a, i) in p.row" :key="i">
        <Thing v-if="!('text' in a)" v-bind="a" />
        <b v-else>{{ a.text }}</b>
      </template>
      <Thing v-if="solved && !('text' in rightOne)" v-bind="rightOne" class="found" />
      <b v-else class="gap" :class="{ solved }">{{ solved ? right : '?' }}</b>
    </div>
    <template v-else-if="p.kind === 'seen'">
      <Thing v-if="!('text' in p.what)" v-bind="p.what" class="alone" />
      <b v-else class="what">{{ p.what.text }}</b>
    </template>
    <div v-else-if="p.kind === 'word'" class="word">
      <Thing :thing="p.thing" />
      <!-- One piece, so that the letters join as they should. -->
      <span
        v-if="!(told && (telling || solved))"
        :lang="p.lang ?? 'ta'"
        class="tamil"
        :class="{ help }"
      >
        <template v-if="help"
          >{{ p.before }}<em>{{ right }}</em
          >{{ p.rest }}</template
        >
        <template v-else>{{ p.before }}<i class="gap">?</i>{{ p.rest }}</template>
      </span>
    </div>
    <div v-else-if="p.kind === 'abc'" class="word">
      <Thing :thing="p.thing" />
      <!-- Told and solved, the line beside it has the word already. -->
      <span v-if="hinted && !solved" lang="en" class="english"
        ><em>{{ right === p.word ? p.word : p.word[0] }}</em
        >{{ right === p.word ? '' : p.word.slice(1) }}</span
      >
    </div>
    <Thing v-else :shape="p.shape" class="alone" />
  </div>
</template>

<style scoped>
.picture {
  flex: none;
  display: flex;
  align-items: center;
  color: #3b2415;
}
.count,
.line,
.row,
.word {
  display: flex;
  align-items: center;
  gap: calc(0.7 * var(--u));
}
.one {
  position: relative;
  display: grid;
}
.thing {
  width: calc(6.6 * var(--u));
  height: calc(6.6 * var(--u));
}
.many .thing {
  width: calc(4.7 * var(--u));
  height: calc(4.7 * var(--u));
}
.many {
  gap: calc(0.35 * var(--u));
}
.rows {
  display: grid;
  grid-template-columns: repeat(5, auto);
  gap: calc(0.5 * var(--u)) calc(0.7 * var(--u));
}
.rows .tick {
  font-size: calc(1.9 * var(--u));
}
.tick {
  position: absolute;
  left: 50%;
  bottom: calc(-0.7 * var(--u));
  translate: -50% 0;
  min-width: 1.35em;
  padding: 0 0.2em;
  border-radius: 1em;
  background: #1f7a4a;
  color: #fff;
  font-style: normal;
  font-size: calc(2.2 * var(--u));
  line-height: 1.3;
  text-align: center;
  animation: pop 0.3s both;
}
@keyframes pop {
  from {
    opacity: 0;
    scale: 0.3;
  }
}
.gone .thing {
  opacity: 0.28;
  filter: grayscale(1);
}
.gone::after {
  content: '';
  position: absolute;
  inset: 46% -4%;
  border-radius: 1em;
  background: #b9432b;
  rotate: -38deg;
}
.row {
  gap: calc(0.5 * var(--u));
  font-size: calc(4.1 * var(--u));
}
.row .thing {
  width: calc(4.9 * var(--u));
  height: calc(4.9 * var(--u));
}
.row .found {
  border-radius: 20%;
  outline: calc(0.3 * var(--u)) solid #1f7a4a;
}
.what {
  font-size: calc(7 * var(--u));
  line-height: 1.1;
}
.steps {
  display: grid;
  gap: calc(0.3 * var(--u));
  font-size: calc(3.3 * var(--u));
  white-space: nowrap;
}
.sign {
  font-size: calc(4.4 * var(--u));
}
.line {
  font-size: calc(4.1 * var(--u));
}
.line span {
  min-width: 1.05em;
  text-align: center;
}
.gap {
  display: inline-block;
  min-width: 1.15em;
  border: 0.07em dashed #b9593b;
  border-radius: 0.25em;
  color: #b9593b;
  font-style: normal;
  line-height: 1.15;
  text-align: center;
}
.gap.solved {
  border-style: solid;
  border-color: #1f7a4a;
  color: #1f7a4a;
}
.word {
  gap: calc(1.6 * var(--u));
}
.word .thing,
.alone {
  width: calc(9.6 * var(--u));
  height: calc(9.6 * var(--u));
}
.tamil {
  font-size: calc(5 * var(--u));
  line-height: 1.3;
  white-space: nowrap;
}
.english {
  font-size: calc(5 * var(--u));
  white-space: nowrap;
}
.english em {
  color: #1f7a4a;
  font-style: normal;
}
.tamil .gap {
  margin-right: 0.12em;
}
.tamil em {
  color: #1f7a4a;
  font-style: normal;
}
@media (prefers-reduced-motion: reduce) {
  .tick {
    animation: none;
  }
}
</style>
