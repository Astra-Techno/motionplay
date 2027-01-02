<script setup lang="ts">
/**
 * The one screen that helps the camera find a player, in every game: the figure that fills, four
 * marks and one large instruction. It lies beside the game and waits for nothing: whoever is found
 * plays on. `plain`: a start screen has its own words, and only wants the figure and the marks.
 */
import { computed } from 'vue';
import { inWords } from '../i18n';
import CalibrationOutline from './CalibrationOutline.vue';
import { marksOf } from './guide';
import { useCalibration } from './useCalibration';
import { adviceWords, markWords, seatedWords, warmUpWords } from './words';

withDefaults(defineProps<{ plain?: boolean }>(), { plain: false });
const view = useCalibration();
const marks = computed(() => (view.value ? marksOf(view.value.report) : []));
const words = computed(() => {
  const v = view.value;
  if (!v) return '';
  if (v.warmUp?.step) return inWords(warmUpWords[v.warmUp.step]);
  return inWords((v.report.seated && seatedWords[v.advice]) || adviceWords[v.advice]);
});
const SIGN = { ok: 'M5 13l5 5 9-11', warn: 'M12 5v9M12 18.5v.5', bad: 'M6 6l12 12M18 6L6 18' };
</script>

<template>
  <section
    v-if="view"
    class="calibration"
    :class="{ plain, seated: view.report.seated }"
    data-testid="calibration"
    :data-advice="view.advice"
    :data-ready="view.report.ready"
  >
    <div class="figure"><CalibrationOutline :report="view.report" /></div>
    <div class="beside">
      <p v-if="!plain" class="advice" data-testid="calibration-advice" role="status">{{ words }}</p>
      <span v-if="view.warmUp" class="warm" aria-hidden="true">
        <i :style="{ transform: `scaleX(${view.warmUp.progress.toFixed(2)})` }"></i>
      </span>
      <ul v-else class="marks">
        <li v-for="m in marks" :key="m.name" :class="m.level" :data-mark="m.name">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="SIGN[m.level]" /></svg>
          <span>{{ inWords(markWords[m.name]) }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped src="./calibration.css"></style>
