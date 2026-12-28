<script setup lang="ts">
/** Shows the picture of a result and hands it to the phone's own share sheet. */
import { onBeforeUnmount, ref } from 'vue';
import { posterOf, type ExperienceId } from '../../experiences';
import { givePicture } from '../../lib/save';
import { drawScore } from '../../lib/scorePicture';
import { address, settings } from '../../settings';
import { useSite } from '../site';

const { t } = useSite();
const box = ref<HTMLDialogElement | null>(null);
const url = ref('');
const failed = ref(false);
const stuck = ref(false);
let picture: Blob | null = null;
const words = ref('');
let turn = 0;

async function open(o: {
  cover: ExperienceId;
  title: string;
  points: string;
  line: string;
  under?: string;
  name?: string;
}) {
  const mine = ++turn;
  failed.value = stuck.value = false;
  forget();
  box.value?.showModal();
  words.value = `${o.title}: ${o.points} ${o.line}. ${address()}`.trim();
  try {
    const drawn = await drawScore(
      {
        title: o.title,
        points: o.points,
        line: o.line,
        name: o.name ?? '',
        under: o.under ?? '',
        brand: settings.brand.name,
        address: settings.brand.domain,
      },
      posterOf(o.cover).src,
      settings.brand.colours.accent,
    );
    if (mine !== turn) return;
    picture = drawn;
    url.value = URL.createObjectURL(drawn);
  } catch (err) {
    console.warn('[picture]', err);
    if (mine === turn) failed.value = true;
  }
}
function forget() {
  if (url.value) URL.revokeObjectURL(url.value);
  url.value = '';
  picture = null;
}
async function send() {
  if (picture) stuck.value = !(await givePicture(picture, 'result.jpg', words.value));
}
onBeforeUnmount(() => {
  turn++;
  forget();
});
defineExpose({ open });
</script>

<template>
  <dialog ref="box" aria-labelledby="share-title" @click.self="box?.close()">
    <div class="sheet">
      <h3 id="share-title">{{ t.picture.title }}</h3>
      <p v-if="failed" class="note" role="alert">{{ t.picture.failed }}</p>
      <img
        v-else-if="url"
        :src="url"
        :alt="words"
        width="1080"
        height="1350"
        data-testid="picture"
      />
      <div v-else class="blank"></div>
      <p v-if="stuck" class="small" role="status">{{ t.picture.long }}</p>
      <div class="row">
        <button v-if="url" class="btn" type="button" @click="send">{{ t.picture.send }}</button>
        <button class="btn line" type="button" @click="box?.close()">{{ t.close }}</button>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(440px, calc(100% - 24px));
  max-height: 96dvh;
  padding: 0;
  border: 1px solid var(--line);
  border-radius: var(--round);
  background: var(--deep);
  color: var(--white);
}
dialog::backdrop {
  background: rgb(5 8 15 / 84%);
}
.sheet {
  display: grid;
  gap: 18px;
  padding: 24px;
}
:is(img, .blank) {
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: 56dvh;
  margin-inline: auto;
  aspect-ratio: 4 / 5;
  -webkit-touch-callout: default;
}
.blank {
  width: 100%;
  background: var(--ink);
}
</style>
