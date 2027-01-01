<script setup lang="ts">
/** While painting: almost nothing but the picture. */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { brushOf } from '../brushes';
import { paletteOf } from '../core/palettes';
import { modeOf } from '../modes';
import { act, settings, tools, view } from '../state';
import { nameOf, t, type WordKey } from '../words';
import { flow } from './flow';
import { strip } from './pictures';
import PwIcon from './PwIcon.vue';

/** What is in the hand, said once whenever it changes. */
const sign = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
const now = computed(() => {
  if (tools.erase) return t('eraser');
  const mode = modeOf(tools.mode);
  const element = mode.elements?.find((e) => e.id === tools.element);
  return nameOf((element ?? brushOf(tools.brush)).name);
});
function tell(): void {
  if (view.panel || view.screen !== 'create') return;
  sign.value = now.value;
  clearTimeout(timer);
  timer = setTimeout(() => (sign.value = ''), 2000);
}
watch([now, () => view.panel, () => view.screen], tell, { immediate: true });
onBeforeUnmount(() => clearTimeout(timer));

const lost = computed(() => view.lost && !view.panel && !(view.show.on && !view.empty));
/** The brush is up on purpose: how to set it down. */
const pen = computed<WordKey | null>(() => {
  if (!flow.camera || view.panel || view.lost || view.penOn) return null;
  if (settings.activation === 'continuous') return null;
  if (settings.single) return 'penSingle';
  return settings.activation === 'gesture' ? 'penGesture' : 'penHelper';
});
const colours = computed(() => strip(paletteOf(tools.palette), '135deg'));
</script>

<template>
  <section class="pw-screen studio" data-testid="pw-create">
    <div data-row>
      <button
        type="button"
        class="orb"
        :class="{ open: view.panel }"
        :data-hand="view.panel ? '' : 'slow'"
        data-testid="pw-menu"
        :aria-label="t(view.panel ? 'paintOn' : 'openTools')"
        :aria-expanded="view.panel !== null"
        @click="view.panel ? act.closeMenu() : act.openMenu()"
      >
        <span class="colours" :style="{ background: colours }"></span>
        <PwIcon :name="view.panel ? 'close' : 'palette'" />
      </button>
    </div>
    <Transition name="pw-fade">
      <p v-if="lost" class="pw-glass lost" role="status" data-testid="pw-lost">
        <PwIcon name="hand" />
        <span>
          <strong>{{ t('stepBack') }}</strong>
          <small v-if="!view.empty" class="pw-small">{{ t('stepBackLine') }}</small>
        </span>
      </p>
      <p v-else-if="view.note" class="pw-glass note" role="status" data-testid="pw-note">
        {{ view.note }}
      </p>
      <p v-else-if="pen" class="pw-glass note" role="status" data-testid="pw-pen">{{ t(pen) }}</p>
      <p v-else-if="sign && !view.panel" class="sign" data-testid="pw-sign">
        <i :style="{ background: colours }"></i>{{ sign }}
      </p>
    </Transition>
  </section>
</template>

<style scoped>
.pw .orb {
  position: absolute;
  z-index: 4;
  top: var(--edge);
  right: var(--edge);
  display: grid;
  place-items: center;
  width: calc(var(--u) * 3.6);
  height: calc(var(--u) * 3.6);
  border-radius: 50%;
}
.orb::before {
  content: '';
  position: absolute;
  inset: 3px;
  background: rgb(12 13 18 / 0.82);
  border-radius: 50%;
  z-index: 1;
}
.colours {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  opacity: 0.8;
  transition: opacity 0.3s;
}
.orb .pw-icon {
  position: relative;
  z-index: 2;
}
.orb[data-hand]::after {
  z-index: 3;
  inset: calc(var(--u) * -0.35);
}
.lost,
.note,
.sign {
  position: absolute;
  bottom: calc(var(--edge) * 1.3);
  left: 50%;
  width: max-content;
  max-width: 82%;
  text-align: center;
  transform: translateX(-50%);
}
.lost {
  display: flex;
  align-items: center;
  gap: 1em;
  padding: 0.8em 1.6em 0.8em 1.3em;
  text-align: left;
}
.lost .pw-icon {
  width: 2em;
  height: 2em;
  color: var(--gold);
}
.lost strong {
  display: block;
  font-weight: 600;
}
.lost small {
  display: block;
}
.note {
  padding: 0.65em 1.4em;
}
.sign {
  display: flex;
  align-items: center;
  gap: 0.7em;
  text-shadow: 0 1px 12px rgb(0 0 0 / 0.8);
}
.sign i {
  width: 1.9em;
  height: 0.34em;
  border-radius: 1em;
}
</style>
