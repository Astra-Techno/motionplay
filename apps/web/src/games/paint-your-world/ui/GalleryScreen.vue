<script setup lang="ts">
/** The pictures of this device, on a dark wall. Pages instead of scrolling: hands can't scroll. */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  gallery,
  openGallery,
  pictureOf,
  removeItem,
  renameItem,
  type GalleryItem,
} from '../gallery/gallery';
import { act, settings, view } from '../state';
import { t } from '../words';
import { leave } from './flow';
import PwAsk from './PwAsk.vue';
import PwIcon from './PwIcon.vue';

const portrait = matchMedia('(orientation: portrait)');
const upright = ref(portrait.matches);
const turned = (): void => void (upright.value = portrait.matches);
onMounted(() => {
  portrait.addEventListener('change', turned);
  void openGallery();
});
onBeforeUnmount(() => {
  portrait.removeEventListener('change', turned);
  letGo();
  act.stopReplay();
});

const perPage = 6;
const page = ref(0);
const pages = computed(() => Math.max(1, Math.ceil(gallery.items.length / perPage)));
watch(pages, (n) => (page.value = Math.min(page.value, n - 1)));
const shown = computed(() => gallery.items.slice(page.value * perPage, (page.value + 1) * perPage));

const openId = ref<string | null>(null);
const item = computed(() => gallery.items.find((i) => i.id === openId.value) ?? null);
const large = ref('');
const letGo = (): void => {
  if (large.value) URL.revokeObjectURL(large.value);
  large.value = '';
};
async function open(i: GalleryItem): Promise<void> {
  openId.value = i.id;
  letGo();
  const url = await pictureOf(i.id);
  if (openId.value === i.id) large.value = url ?? '';
  else if (url) URL.revokeObjectURL(url);
}
const shut = (): void => {
  openId.value = null;
  letGo();
};

const naming = ref(false);
const name = ref('');
function startNaming(): void {
  name.value = item.value?.title ?? '';
  naming.value = true;
}
async function endNaming(): Promise<void> {
  naming.value = false;
  const title = name.value.trim().slice(0, 40);
  if (item.value && title) await renameItem(item.value.id, title);
}
const removing = ref(false);
async function remove(): Promise<void> {
  removing.value = false;
  const id = openId.value;
  shut();
  if (id) await removeItem(id);
}
const day = (at: number): string =>
  new Date(at).toLocaleDateString(settings.language === 'ta' ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const mb = (n: number): string => `${(n / 1_048_576).toFixed(n < 10_485_760 ? 1 : 0)} MB`;
</script>

<template>
  <section class="pw-screen gallery" data-testid="pw-gallery-screen">
    <div v-if="view.replaying" class="pw-glass replaying" data-row>
      <span>{{ t('replaying') }}</span>
      <button
        type="button"
        class="pw-btn"
        data-hand
        data-primary
        data-testid="pw-replay-stop"
        @click="act.stopReplay()"
      >
        <PwIcon name="stop" />{{ t('stop') }}
      </button>
    </div>
    <template v-else>
      <div class="wall"></div>
      <header data-row>
        <button
          type="button"
          class="pw-round"
          data-hand
          :data-primary="!gallery.items.length || undefined"
          data-testid="pw-back"
          :aria-label="t('back')"
          @click="item ? shut() : leave()"
        >
          <PwIcon name="back" />
        </button>
        <h1 class="pw-title">{{ item?.title ?? t('gallery') }}</h1>
        <span v-if="!item && gallery.items.length" class="pw-small used">
          {{ t('used', { used: mb(gallery.bytes), limit: mb(gallery.limit) }) }}
        </span>
      </header>

      <div v-if="item" class="one" :class="{ upright }">
        <img :src="large || item.thumb" :alt="item.title" />
        <div class="pw-row acts" data-row>
          <button
            type="button"
            class="pw-btn gold"
            data-hand
            data-primary
            data-testid="pw-download"
            :disabled="view.saving"
            @click="act.download(item.id)"
          >
            <PwIcon name="save" />{{ t('download') }}
          </button>
          <button
            v-if="item.canReplay"
            type="button"
            class="pw-btn plain"
            data-hand
            data-testid="pw-replay"
            @click="act.replay(item.id)"
          >
            <PwIcon name="play" />{{ t('replay') }}
          </button>
          <button
            type="button"
            class="pw-btn plain"
            data-hand
            data-testid="pw-rename"
            @click="startNaming"
          >
            <PwIcon name="pencil" />{{ t('rename') }}
          </button>
          <button
            type="button"
            class="pw-btn plain"
            data-hand
            data-testid="pw-remove"
            @click="removing = true"
          >
            <PwIcon name="clear" />{{ t('remove') }}
          </button>
          <span class="pw-small">{{ view.note || day(item.at) }}</span>
        </div>
      </div>

      <template v-else-if="shown.length">
        <div class="grid">
          <div v-for="row in upright ? 3 : 2" :key="row" class="line" data-row>
            <button
              v-for="(i, k) in shown.slice((row - 1) * (upright ? 2 : 3), row * (upright ? 2 : 3))"
              :key="i.id"
              type="button"
              class="frame"
              data-hand
              :data-primary="(row === 1 && k === 0) || undefined"
              :data-testid="`pw-item-${i.id}`"
              @click="open(i)"
            >
              <img :src="i.thumb" :alt="i.title" />
              <span class="plate">
                <strong>{{ i.title }}</strong>
                <small>{{ day(i.at) }}</small>
              </span>
            </button>
          </div>
        </div>
        <div v-if="pages > 1" class="pages" data-row>
          <button
            type="button"
            class="pw-round"
            data-hand
            :aria-label="t('back')"
            :disabled="page === 0"
            @click="page--"
          >
            <PwIcon name="back" />
          </button>
          <span>{{ page + 1 }} / {{ pages }}</span>
          <button
            type="button"
            class="pw-round"
            data-hand
            :aria-label="t('morePages')"
            :disabled="page >= pages - 1"
            @click="page++"
          >
            <PwIcon name="next" />
          </button>
        </div>
      </template>
      <div v-else class="nothing" data-testid="pw-gallery-empty">
        <PwIcon name="gallery" />
        <template v-if="gallery.problem === 'blocked'">
          <p>{{ t('galleryBlocked') }}</p>
        </template>
        <template v-else>
          <h2>{{ t(gallery.ready ? 'galleryEmpty' : 'loading') }}</h2>
          <p v-if="gallery.ready">{{ t('galleryEmptyLine') }}</p>
        </template>
      </div>
      <p v-if="gallery.problem === 'full' && !item" class="pw-glass full" role="status">
        {{ t('galleryFull') }}
      </p>
    </template>

    <PwAsk
      v-if="removing"
      title="removeTitle"
      line="removeLine"
      :answers="[
        { id: 'keep-it', label: 'keepIt', safe: true, run: () => (removing = false) },
        { id: 'remove-now', label: 'removeNow', run: () => void remove() },
      ]"
    />
    <div v-if="naming" class="pw-ask" data-remote-only role="dialog" :aria-label="t('nameTitle')">
      <form class="pw-glass" @submit.prevent="endNaming">
        <h2>{{ t('nameTitle') }}</h2>
        <div data-row>
          <input
            v-model="name"
            type="text"
            maxlength="40"
            autocomplete="off"
            data-testid="pw-name"
            :aria-label="t('nameTitle')"
          />
        </div>
        <div class="pw-row" data-row>
          <button type="submit" class="pw-btn gold" data-hand data-primary data-testid="pw-name-ok">
            {{ t('nameOk') }}
          </button>
          <button type="button" class="pw-btn" data-hand @click="naming = false">
            {{ t('close') }}
          </button>
        </div>
      </form>
    </div>
  </section>
</template>

<style scoped>
.wall {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 90% 60% at 50% 0, rgb(64 58 48 / 0.55), transparent),
    rgb(9 10 14 / 0.94);
  pointer-events: auto;
}
header {
  position: absolute;
  inset: var(--edge) var(--edge) auto;
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1);
}
header h1 {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.used {
  margin-left: auto;
}
.grid {
  position: absolute;
  top: calc(var(--edge) * 2 + var(--u) * 3);
  right: calc(var(--edge) * 2.6);
  bottom: calc(var(--edge) + var(--u) * 3.6);
  left: calc(var(--edge) * 2.6);
  display: flex;
  flex-direction: column;
  gap: calc(var(--u) * 1.1);
}
.line {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(3, 1fr);
  gap: calc(var(--u) * 1.3);
  min-height: 0;
}
.pw .frame {
  overflow: hidden;
  min-height: 0;
  background: #06070a;
  border: 1px solid rgb(255 255 255 / 0.16);
  border-radius: calc(var(--u) * 0.5);
  box-shadow: 0 calc(var(--u) * 0.7) calc(var(--u) * 2) rgb(0 0 0 / 0.6);
}
.frame img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.frame[data-hand]::after {
  inset: 0;
}
.plate {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.8em;
  padding: 1.6em 0.9em 0.55em;
  background: linear-gradient(0deg, rgb(4 5 10 / 0.85), transparent);
}
.plate strong {
  overflow: hidden;
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.plate small {
  flex: none;
  font-size: max(13px, 0.8em);
  color: var(--dim);
}
.pages {
  position: absolute;
  bottom: var(--edge);
  left: 50%;
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1);
  transform: translateX(-50%);
}
.one {
  position: absolute;
  top: calc(var(--edge) * 1.6 + var(--u) * 3);
  right: var(--edge);
  bottom: var(--edge);
  left: var(--edge);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: calc(var(--u) * 0.9);
}
.one img {
  flex: 1;
  min-height: 0;
  max-width: 100%;
  object-fit: contain;
  border-radius: calc(var(--u) * 0.4);
  box-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 3) rgb(0 0 0 / 0.7);
}
.acts {
  align-items: center;
  justify-content: center;
}
.nothing {
  position: absolute;
  inset: 0;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: calc(var(--u) * 0.7);
  padding: 0 12%;
  text-align: center;
}
.nothing .pw-icon {
  width: calc(var(--u) * 4);
  height: calc(var(--u) * 4);
  color: var(--gold);
  stroke-width: 1;
}
.nothing h2 {
  font-size: calc(var(--u) * 1.8);
}
.nothing p {
  color: var(--dim);
}
.full {
  position: absolute;
  bottom: var(--edge);
  left: var(--edge);
  padding: 0.6em 1.2em;
}
.replaying {
  position: absolute;
  bottom: var(--edge);
  left: 50%;
  display: flex;
  align-items: center;
  gap: calc(var(--u) * 1.2);
  padding: calc(var(--u) * 0.45) calc(var(--u) * 0.45) calc(var(--u) * 0.45) calc(var(--u) * 1.5);
  border-radius: 99em;
  transform: translateX(-50%);
}
input {
  width: min(calc(var(--u) * 24), 74vw);
  min-height: calc(var(--u) * 3);
  padding: 0 1em;
  color: var(--ink);
  font: inherit;
  background: rgb(0 0 0 / 0.4);
  border: 1px solid var(--line);
  border-radius: var(--round);
  pointer-events: auto;
  user-select: text;
  -webkit-user-select: text;
}
@media (orientation: portrait) {
  .line {
    grid-template-columns: repeat(2, 1fr);
  }
  .grid {
    right: var(--edge);
    left: var(--edge);
  }
}
</style>
