<script setup lang="ts">
/** Shows the score picture and hands it to the phone's own share sheet. */
import { onBeforeUnmount, ref } from 'vue';
import { address, settings } from '../../settings';
import type { ActNow } from '../../body/acts';
import { games, type GameId } from '../../games';
import { givePicture } from '../../lib/save';
import { drawScore } from '../../lib/scorePicture';
import { useSite } from '../site';

const { t } = useSite();
const box = ref<HTMLDialogElement | null>(null);
const url = ref('');
const failed = ref(false);
const stuck = ref(false);
let picture: Blob | null = null;
let words = '';

const host = address().replace(/^https?:\/\//, '');
async function open(o: {
  game: GameId;
  /** What was played, when it is not the game itself. */
  title?: string;
  points: string;
  line: string;
  name?: string;
  act: ActNow;
}) {
  failed.value = stuck.value = false;
  picture = null;
  forget();
  box.value?.showModal();
  words = [`${o.points} ${o.line}.`, t.value.week.dare, address()].filter(Boolean).join(' ');
  try {
    picture = await drawScore(
      {
        line: o.line,
        points: o.points,
        name: o.name ?? '',
        game: o.title ?? t.value.game[o.game].name,
        dare: t.value.week.dare,
        brand: settings.brand.name,
        address: host,
      },
      games[o.game].cover,
      o.act,
    );
    url.value = URL.createObjectURL(picture);
  } catch (err) {
    console.warn('[picture]', err);
    failed.value = true;
  }
}
function forget() {
  if (url.value) URL.revokeObjectURL(url.value);
  url.value = '';
}
async function send() {
  if (picture) stuck.value = !(await givePicture(picture, 'score.jpg', words));
}
onBeforeUnmount(forget);
defineExpose({ open });
</script>

<template>
  <dialog ref="box" aria-labelledby="share-title" @click.self="box?.close()">
    <div class="sheet">
      <h3 id="share-title">{{ t.share.title }}</h3>
      <p v-if="failed" class="note">{{ t.share.failed }}</p>
      <img
        v-else-if="url"
        :src="url"
        :alt="words"
        width="1080"
        height="1350"
        data-testid="picture"
      />
      <div v-else class="wait"></div>
      <p v-if="!address()" class="small">{{ t.share.noAddress }}</p>
      <p v-if="stuck" class="small">{{ t.share.long }}</p>
      <div class="row">
        <button v-if="url" class="button" type="button" @click="send">{{ t.share.send }}</button>
        <button class="button quiet" type="button" @click="box?.close()">
          {{ t.share.close }}
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(420px, calc(100% - 24px));
  max-height: 96dvh;
  padding: 0;
  border: 0;
  border-radius: 22px;
  background: var(--night);
  color: var(--white);
}
dialog::backdrop {
  background: rgb(5 7 15 / 82%);
}
.sheet {
  display: grid;
  gap: 14px;
  padding: 20px;
}
img,
.wait {
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: 58dvh;
  margin-inline: auto;
  aspect-ratio: 4 / 5;
  border-radius: 10px;
  -webkit-touch-callout: default;
}
.wait {
  width: 100%;
  background: var(--night-2);
}
</style>
