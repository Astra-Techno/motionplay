<script setup lang="ts">
/** The tools: they stand around the picture like a console, and a panel opens in the middle. */
import { computed, onMounted } from 'vue';
import { brushOf } from '../brushes';
import { event } from '../exhibition/event';
import { paletteOf } from '../core/palettes';
import { modeOf } from '../modes';
import { act, tools, view, type Panel } from '../state';
import { t } from '../words';
import { visit } from './flow';
import type { IconName } from './icons';
import { widthsOf } from './widths';
import { cellPictures, scenePicture, strip, strokeMask, wantCells } from './pictures';
import PwAsk from './PwAsk.vue';
import PwIcon from './PwIcon.vue';
import SymmetryIcon from './SymmetryIcon.vue';
import BrushPanel from './BrushPanel.vue';
import ColourPanel from './ColourPanel.vue';
import WidthPanel from './WidthPanel.vue';
import EffectsPanel from './EffectsPanel.vue';
import ScenePanel from './ScenePanel.vue';
import SymmetryPanel from './SymmetryPanel.vue';
import SavePanel from './SavePanel.vue';

const emit = defineEmits<{ leave: [] }>();
const touring = computed(() => view.screen === 'tutorial');
const element = computed(() => modeOf(tools.mode).elements?.find((e) => e.id === tools.element));
onMounted(() => wantCells((modeOf(tools.mode).elements ?? []).map((e) => e.cell)));

const colours = computed(() => strip(paletteOf(tools.palette)));
const mask = strokeMask();
const dot = computed(() => {
  const list = widthsOf(brushOf(tools.brush));
  const at = list.findIndex((w) => w >= tools.width - 0.01);
  return 0.34 + (at < 0 ? list.length - 1 : at) * 0.16;
});
const show = (panel: Panel): void => {
  view.panel = view.panel === panel ? 'tools' : panel;
};
interface Side {
  id: string;
  name: 'undo' | 'redo' | 'eraser' | 'clear' | 'save' | 'settings' | 'finish' | 'exit';
  off?: boolean;
  on?: boolean;
  run: () => void;
}
const erase = (): void => {
  tools.erase = !tools.erase;
  if (tools.erase) act.closeMenu();
};
const lefts = computed<Side[]>(() => [
  { id: 'undo', name: 'undo', off: !view.canUndo, run: act.undo },
  { id: 'redo', name: 'redo', off: !view.canRedo, run: act.redo },
  { id: 'eraser', name: 'eraser', on: tools.erase, run: erase },
  { id: 'clear', name: 'clear', off: view.empty, run: () => show('clear') },
]);
const rights = computed<Side[]>(() => [
  {
    id: 'save',
    name: 'save',
    off: event.on && !event.saving,
    on: view.panel === 'save',
    run: () => show('save'),
  },
  {
    id: 'settings',
    name: 'settings',
    off: touring.value || view.show.on,
    run: () => visit('settings'),
  },
  { id: 'finish', name: 'finish', off: touring.value || view.empty, run: act.finish },
  event.on
    ? { id: 'exit', name: 'exit', off: false, run: act.next }
    : { id: 'exit', name: 'exit', off: touring.value, run: () => show('exit') },
]);
const rows = computed(() => lefts.value.map((l, i) => [l, rights.value[i]!] as const));
const docks = ['brush', 'colour', 'width', 'effects', 'background', 'symmetry'] as const;
const testIds: Partial<Record<Panel, string>> = {};
const idOf = (d: Panel): string => testIds[d] ?? `pw-tool-${d}`;
const sideTest = (s: Side): string => (s.id === 'finish' ? 'pw-finish' : `pw-tool-${s.id}`);
const iconOf = (s: Side): IconName => s.name;
</script>

<template>
  <section class="pw-screen menu" data-testid="pw-tools">
    <div class="shade"></div>
    <div v-for="(row, i) in rows" :key="i" class="pair" data-row>
      <button
        v-for="(s, k) in row"
        :key="s.id"
        type="button"
        class="pw-glass tile side"
        :class="[k ? 'right' : 'left', { gold: s.id === 'finish' }]"
        :style="{ '--row': i }"
        data-hand
        :disabled="s.off"
        :aria-pressed="s.on"
        :data-testid="sideTest(s)"
        @click="s.run"
      >
        <PwIcon :name="iconOf(s)" />
        <span class="label">{{ t(s.name) }}</span>
      </button>
    </div>

    <Transition name="pw-panel" mode="out-in">
      <BrushPanel v-if="view.panel === 'brush'" />
      <ColourPanel v-else-if="view.panel === 'colour'" />
      <WidthPanel v-else-if="view.panel === 'width'" />
      <EffectsPanel v-else-if="view.panel === 'effects'" />
      <ScenePanel v-else-if="view.panel === 'background'" />
      <SymmetryPanel v-else-if="view.panel === 'symmetry'" />
      <SavePanel v-else-if="view.panel === 'save'" />
    </Transition>

    <div class="dock" data-row>
      <button
        v-for="d in docks"
        :key="d"
        type="button"
        class="pw-glass tile"
        data-hand
        :data-primary="d === 'brush' || undefined"
        :aria-pressed="view.panel === d"
        :data-testid="idOf(d)"
        @click="show(d)"
      >
        <span class="live" :class="d">
          <template v-if="d === 'brush'">
            <img
              v-if="element && cellPictures[element.cell]"
              class="thing"
              :src="cellPictures[element.cell]"
              alt=""
            />
            <img v-else-if="view.previews[tools.brush]" :src="view.previews[tools.brush]" alt="" />
            <PwIcon v-else name="brush" />
          </template>
          <i
            v-else-if="d === 'colour'"
            class="paint"
            :style="{ background: colours, '--mask': `url(${mask})` }"
          ></i>
          <i v-else-if="d === 'width'" class="dot" :style="{ '--dot': dot }"></i>
          <PwIcon v-else-if="d === 'effects'" name="sparkle" :class="{ off: !tools.effects }" />
          <img v-else-if="d === 'background'" :src="scenePicture(tools.background)" alt="" />
          <SymmetryIcon v-else :kind="tools.symmetry" />
        </span>
        <span class="label">{{ t(d) }}</span>
      </button>
    </div>

    <PwAsk
      v-if="view.panel === 'clear'"
      title="clearTitle"
      line="clearLine"
      :answers="[
        { id: 'stay', label: 'keepPainting', safe: true, run: act.closeMenu },
        { id: 'clear-now', label: 'clearNow', run: act.clear },
      ]"
    />
    <PwAsk
      v-if="view.panel === 'exit'"
      title="exitTitle"
      :line="view.unsaved ? 'exitLine' : 'exitSaved'"
      :answers="[
        { id: 'stay', label: 'keepPainting', safe: true, run: act.closeMenu },
        ...(view.unsaved
          ? [{ id: 'save-first', label: 'save' as const, run: () => show('save') }]
          : []),
        { id: 'other', label: 'otherMode', run: () => act.go('modes') },
        { id: 'leave', label: 'leaveGame', run: () => emit('leave') },
      ]"
    />
  </section>
</template>

<style scoped>
.shade {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 42%, rgb(4 5 10 / 0.12) 30%, rgb(4 5 10 / 0.62));
}
.pair {
  display: contents;
}
.pw .tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: calc(var(--u) * 0.3);
  min-width: 0;
  border-radius: var(--round);
}
.tile .label {
  max-width: 100%;
  padding: 0 0.1em;
  overflow: hidden;
  letter-spacing: -0.02em;
  font-size: max(13px, calc(var(--u) * 0.82));
  font-weight: 500;
  line-height: 1.3;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tile .label:lang(ta) {
  /* Longer words in the same places: smaller, and never cut off. */
  max-width: none;
  overflow: visible;
  font-size: max(11px, calc(var(--u) * 0.78));
  letter-spacing: -0.03em;
}
.pw .tile[aria-pressed='true'] {
  color: var(--gold);
  border-color: var(--gold);
}
.pw .tile.gold {
  color: #17130a;
  background: var(--gold);
  border-color: transparent;
}
.pw .tile.gold::after {
  border-color: #fff;
}
.side {
  --gap: calc(var(--u) * 0.5);
  position: absolute;
  top: calc(var(--edge) + var(--from, 0px) + var(--row) * (var(--tile) + var(--gap)));
  width: var(--tile);
  height: var(--tile);
}
.side .pw-icon {
  width: calc(var(--u) * 1.7);
  height: calc(var(--u) * 1.7);
}
.side.left {
  left: var(--edge);
}
.side.right {
  --from: calc(var(--u) * 4.3);
  right: var(--edge);
}
.dock {
  position: absolute;
  bottom: var(--edge);
  left: 50%;
  display: flex;
  gap: calc(var(--u) * 0.5);
  transform: translateX(-50%);
}
.dock .tile {
  width: calc(var(--u) * 6.3);
  height: calc(var(--tile) + var(--u) * 0.5);
}
.live {
  display: grid;
  place-items: center;
  width: calc(var(--u) * 4.9);
  height: calc(var(--u) * 2.5);
}
.live img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: calc(var(--u) * 0.6);
}
.live img.thing {
  width: calc(var(--u) * 2.9);
  height: calc(var(--u) * 2.9);
  object-fit: contain;
}
.paint {
  width: 100%;
  height: 78%;
  -webkit-mask: var(--mask) center / 100% 100% no-repeat;
  mask: var(--mask) center / 100% 100% no-repeat;
}
.dot {
  width: calc(var(--u) * 2.4 * var(--dot));
  height: calc(var(--u) * 2.4 * var(--dot));
  background: var(--ink);
  border-radius: 50%;
  box-shadow: 0 0 calc(var(--u) * 0.8) rgb(255 255 255 / 0.4);
}
.live .pw-icon,
.live .symmetry {
  width: calc(var(--u) * 2.3);
  height: calc(var(--u) * 2.3);
}
.live .off {
  opacity: 0.4;
}
@media (orientation: portrait) {
  /* The tools stand under the picture: six with pictures, eight small ones below. */
  .side.left,
  .side.right {
    --gap: calc(var(--u) * 0.35);
    --wide: calc((100% - var(--edge) * 2 - var(--gap) * 3) / 4);
    top: auto;
    bottom: calc(var(--edge) + (3.9 * var(--u) + var(--gap)) * var(--line-up));
    left: calc(var(--edge) + var(--row) * (var(--wide) + var(--gap)));
    right: auto;
    width: var(--wide);
    height: calc(var(--u) * 3.9);
  }
  .side.left {
    --line-up: 1;
  }
  .side.right {
    --line-up: 0;
  }
  .dock {
    right: var(--edge);
    bottom: calc(var(--edge) + var(--u) * 8.6);
    left: var(--edge);
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: calc(var(--u) * 0.35);
    transform: none;
  }
  .dock .tile {
    width: auto;
    height: calc(var(--u) * 4.4);
  }
  .live {
    height: calc(var(--u) * 2.2);
  }
  .side .pw-icon {
    width: calc(var(--u) * 1.4);
    height: calc(var(--u) * 1.4);
  }
}
</style>
<style>
/* Where every panel stands: between the sides, above the dock. */
.pw .panel {
  position: absolute;
  top: var(--edge);
  right: calc(var(--edge) * 1.7 + var(--tile));
  bottom: calc(var(--edge) * 1.6 + var(--tile) + var(--u) * 0.5);
  left: calc(var(--edge) * 1.7 + var(--tile));
  display: flex;
  align-items: flex-end;
  justify-content: center;
  pointer-events: none;
}
.pw .panel > .pw-glass {
  max-width: 100%;
  max-height: 100%;
  padding: calc(var(--u) * 1.1) calc(var(--u) * 1.2) calc(var(--u) * 1.2);
  pointer-events: auto;
}
.pw .panel header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: calc(var(--u) * 0.5) calc(var(--u) * 1.4);
  min-height: calc(var(--u) * 2.2);
  margin-bottom: calc(var(--u) * 0.8);
}
.pw .panel h2 {
  font-size: calc(var(--u) * 1.4);
}
.pw .panel .grid {
  display: grid;
  gap: calc(var(--u) * 0.55);
}
.pw .tabs {
  display: flex;
  gap: calc(var(--u) * 0.3);
  padding: calc(var(--u) * 0.22);
  background: rgb(0 0 0 / 0.3);
  border-radius: 99em;
}
.pw .tabs button {
  min-height: calc(var(--u) * 2.3);
  padding: 0 1.1em;
  color: var(--dim);
  border-radius: 99em;
}
.pw .tabs button[aria-selected='true'] {
  color: var(--ink);
  background: rgb(255 255 255 / 0.14);
}
.pw.contrast .tabs button[aria-selected='true'] {
  color: #000;
  background: #fff;
}
/* A picture to choose, with its name on it. */
.pw .pick {
  position: relative;
  overflow: hidden;
  width: calc(var(--u) * 7.6);
  height: min(calc(var(--u) * 5.5), 18.4vh);
  background: #0a0b11;
  border: 1px solid var(--line);
}
.pw .pick img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.pw .pick .name {
  position: absolute;
  inset: auto 0 0;
  padding: 1.1em 0.7em 0.35em;
  font-size: max(13px, calc(var(--u) * 0.82));
  font-weight: 550;
  line-height: 1.25;
  text-shadow: 0 1px 6px rgb(0 0 0 / 0.8);
  background: linear-gradient(0deg, rgb(4 5 10 / 0.78), transparent);
}
.pw .pick[aria-checked='true'] {
  border-color: var(--gold);
  box-shadow: 0 0 0 calc(var(--u) * 0.1) var(--gold);
}
.pw .pick[data-hand]::after {
  inset: 0;
}
.pw-panel-enter-active,
.pw-panel-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.28s var(--ease);
}
.pw-panel-enter-from,
.pw-panel-leave-to {
  opacity: 0;
  transform: translateY(calc(var(--u) * 0.7));
}
@media (orientation: portrait) {
  .pw .panel {
    right: var(--edge);
    bottom: calc(var(--edge) * 1.5 + var(--u) * 17.8);
    left: var(--edge);
  }
  .pw .panel > .pw-glass {
    width: 100%;
    padding: calc(var(--u) * 0.9);
  }
  .pw .panel .grid {
    grid-template-columns: repeat(3, 1fr) !important;
  }
  .pw .pick {
    width: auto;
    height: calc(var(--u) * 4.6);
  }
}
@media (max-height: 480px) {
  .pw .panel header {
    margin-bottom: calc(var(--u) * 0.4);
  }
  .pw .panel > .pw-glass {
    padding: calc(var(--u) * 0.6) calc(var(--u) * 0.8) calc(var(--u) * 0.8);
  }
}
</style>
