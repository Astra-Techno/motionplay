<script setup lang="ts">
/** The picture beside a question. After a wrong answer it helps more: it counts, or shows the letter. */
import { computed } from 'vue';
import type { Question } from './content';
import Thing from './ThingPicture.vue';

const props = defineProps<{ question: Question; hinted: boolean; solved: boolean }>();
const p = computed(() => props.question.picture);
const right = computed(() => {
  const a = props.question.answers[props.question.right];
  return 'text' in a ? a.text : '';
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
const help = computed(() => props.hinted || props.solved);
const visible = computed(
  () =>
    help.value ||
    !(p.value.kind === 'shape' || (p.value.kind === 'count' && p.value.onlyHint === true)),
);
</script>

<template>
  <div v-if="visible" class="picture" data-testid="bj-picture">
    <div v-if="p.kind === 'count'" class="count" :class="{ many: groups.flat().length > 5 }">
      <template v-for="(group, g) in groups" :key="g">
        <b v-if="g" class="sign">+</b>
        <span v-for="i in group" :key="i" class="one">
          <Thing :thing="p.thing" />
          <i v-if="help" class="tick" :style="{ animationDelay: `${i * 0.45}s` }">{{ i }}</i>
        </span>
      </template>
    </div>
    <div v-else-if="p.kind === 'line'" class="line">
      <span v-for="i in p.upTo" :key="i">{{ i }}</span>
      <span class="gap" :class="{ solved }">{{ solved ? right : '?' }}</span>
    </div>
    <div v-else-if="p.kind === 'word'" class="word">
      <Thing :thing="p.thing" />
      <!-- One piece, so that the letters join as they should. -->
      <span lang="ta" class="tamil" :class="{ help }">
        <template v-if="help"
          ><em>{{ right }}</em
          >{{ p.rest }}</template
        >
        <template v-else><i class="gap">?</i>{{ p.rest }}</template>
      </span>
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
