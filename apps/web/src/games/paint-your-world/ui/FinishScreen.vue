<script setup lang="ts">
/** The picture has the screen to itself first; then a slim bar asks what shall become of it. */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { act, settings, view } from '../state';
import { t } from '../words';
import { event } from '../exhibition/event';
import PwAsk from './PwAsk.vue';
import PwIcon from './PwIcon.vue';
import SaveChoices from './SaveChoices.vue';

const emit = defineEmits<{ ready: [] }>();
const shown = ref(settings.calmMotion);
let timer: ReturnType<typeof setTimeout> | undefined;
onMounted(() => {
  if (shown.value) return emit('ready');
  timer = setTimeout(() => {
    shown.value = true;
    emit('ready');
  }, 3300);
});
onBeforeUnmount(() => clearTimeout(timer));

const open = ref<'save' | 'film' | null>(null);
const asks = ref<'again' | 'modes' | null>(null);
const toggle = (what: 'save' | 'film'): void => {
  open.value = open.value === what ? null : what;
};
const go = (what: 'again' | 'modes'): void => {
  if (view.unsaved) asks.value = what;
  else goNow(what);
};
const goNow = (what: 'again' | 'modes' | null): void => {
  asks.value = null;
  if (what === 'again') act.again();
  else act.go('modes');
};
/** The organiser may keep saving to the event alone. */
const maySave = computed(() => !event.on || event.saving);
const lengths = [15, 30, 60, 'all'] as const;
const making = computed(() => view.film.state === 'making');
</script>

<template>
  <section class="pw-screen finish" data-testid="pw-finished">
    <Transition name="pw-fade">
      <div v-if="making" class="pw-glass making" role="status" data-testid="pw-film-making">
        <PwIcon name="film" />
        <span>{{ t('filmMaking') }}</span>
        <i class="track"><i :style="{ transform: `scaleX(${view.film.progress})` }"></i></i>
      </div>
      <div v-else-if="shown" class="foot">
        <Transition name="pw-panel" mode="out-in">
          <div v-if="open === 'save'" class="pw-glass sheet"><SaveChoices /></div>
          <div v-else-if="open === 'film'" class="pw-glass sheet film" data-testid="pw-film">
            <p v-if="view.film.state === 'unsupported'">{{ t('filmUnsupported') }}</p>
            <template v-else-if="view.film.state === 'ready'">
              <p>{{ t('filmReady') }} · {{ t('seconds', { n: view.film.seconds }) }}</p>
              <video
                v-if="view.film.url"
                :src="view.film.url"
                autoplay
                muted
                loop
                playsinline
              ></video>
              <div class="pw-row" data-row>
                <button
                  type="button"
                  class="pw-btn gold"
                  data-hand
                  data-testid="pw-film-save"
                  :disabled="view.saving"
                  @click="act.saveFilm()"
                >
                  <PwIcon name="save" />{{ t('saveFilm') }}
                </button>
              </div>
              <p v-if="view.saved" class="news" role="status">{{ t('saved') }}</p>
            </template>
            <template v-else>
              <p>{{ t(view.film.state === 'failed' ? 'filmFailed' : 'filmLine') }}</p>
              <div class="pw-row" data-row>
                <button
                  v-for="n in lengths"
                  :key="n"
                  type="button"
                  class="pw-btn"
                  data-hand
                  :data-testid="`pw-film-${n}`"
                  @click="act.makeFilm(n)"
                >
                  {{ n === 'all' ? t('whole') : t('seconds', { n }) }}
                </button>
              </div>
            </template>
          </div>
        </Transition>
        <div class="pw-glass bar" data-row>
          <button
            v-if="maySave"
            type="button"
            class="pw-btn gold"
            data-hand
            data-primary
            data-testid="pw-finish-save"
            :aria-expanded="open === 'save'"
            @click="toggle('save')"
          >
            <PwIcon name="save" />{{ t('save') }}
          </button>
          <button
            v-if="maySave"
            type="button"
            class="pw-btn quiet"
            data-hand
            data-testid="pw-finish-film"
            :aria-expanded="open === 'film'"
            @click="toggle('film')"
          >
            <PwIcon name="film" />{{ t('makeFilm') }}
          </button>
          <button
            v-if="!view.show.over"
            type="button"
            class="pw-btn quiet"
            data-hand
            data-testid="pw-continue"
            @click="act.go('create')"
          >
            <PwIcon name="brush" />{{ t('continuePainting') }}
          </button>
          <button
            v-if="view.show.on"
            type="button"
            class="pw-btn"
            data-hand
            :data-primary="!maySave || undefined"
            data-testid="pw-done"
            @click="act.next()"
          >
            <PwIcon name="finish" />{{ t('doneNext') }}
          </button>
          <button
            v-if="!view.show.on"
            type="button"
            class="pw-btn quiet"
            data-hand
            data-testid="pw-again"
            @click="go('again')"
          >
            <PwIcon name="again" />{{ t('again') }}
          </button>
          <button
            v-if="!view.show.on"
            type="button"
            class="pw-btn quiet"
            data-hand
            data-testid="pw-other"
            @click="go('modes')"
          >
            <PwIcon name="modes" />{{ t('otherMode') }}
          </button>
        </div>
      </div>
    </Transition>
    <PwAsk
      v-if="asks"
      :title="asks === 'again' ? 'againTitle' : 'exitTitle'"
      line="exitLine"
      :answers="[
        { id: 'stay', label: 'stay', safe: true, run: () => (asks = null) },
        {
          id: 'go',
          label: asks === 'again' ? 'startNew' : 'leaveIt',
          run: () => goNow(asks),
        },
      ]"
    />
  </section>
</template>

<style scoped>
.foot {
  position: absolute;
  right: var(--edge);
  bottom: var(--edge);
  left: var(--edge);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(var(--u) * 0.6);
}
.bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: calc(var(--u) * 0.15);
  max-width: 100%;
  padding: calc(var(--u) * 0.45);
  border-radius: calc(var(--u) * 2);
}
.pw .bar .pw-btn {
  min-height: calc(var(--u) * 3.1);
  padding: 0.4em 0.85em;
  gap: 0.4em;
  white-space: nowrap;
}
.sheet {
  display: grid;
  gap: calc(var(--u) * 0.7);
  max-width: 100%;
  padding: calc(var(--u) * 1.1) calc(var(--u) * 1.3);
}
.sheet video {
  width: min(calc(var(--u) * 26), 70vw);
  border-radius: calc(var(--u) * 0.7);
}
.news {
  color: var(--gold);
}
.making {
  position: absolute;
  bottom: var(--edge);
  left: 50%;
  display: flex;
  align-items: center;
  gap: 0.9em;
  padding: 0.7em 1.5em;
  transform: translateX(-50%);
}
.track {
  width: calc(var(--u) * 10);
  height: 0.3em;
  overflow: hidden;
  background: var(--faint);
  border-radius: 1em;
}
.track i {
  display: block;
  height: 100%;
  background: var(--gold);
  transform-origin: 0 0;
}
@media (orientation: portrait) {
  .bar {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 100%;
  }
  .pw .bar .pw-btn:first-child {
    grid-column: 1 / -1;
  }
}
</style>
