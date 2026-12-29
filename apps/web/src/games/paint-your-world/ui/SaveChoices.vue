<script setup lang="ts">
/** Taking the picture along: as a file, or into the gallery of this device. */
import { computed } from 'vue';
import { exhibition } from '@mp/game-kit';
import { gallery } from '../gallery/gallery';
import { view } from '../state';
import { t } from '../words';
import PwIcon from './PwIcon.vue';
import { keepPicture, savePicture, saver } from './saver';

const news = computed(() => {
  if (saver.picture === 'busy' || saver.kept === 'busy') return t('saving');
  if (saver.picture === 'failed') return t('notSaved');
  if (saver.kept === 'failed')
    return t(gallery.problem === 'full' ? 'galleryFull' : 'galleryBlocked');
  if (saver.picture === 'done')
    return view.saved === 'gallery' ? t('saved') : t('savedTo', { where: view.saved });
  return '';
});
</script>

<template>
  <div class="choices">
    <div class="pw-row" data-row>
      <button
        type="button"
        class="pw-btn gold"
        data-hand
        data-row-here
        data-testid="pw-save-png"
        :disabled="view.saving || view.empty"
        @click="savePicture('png')"
      >
        <PwIcon name="save" />
        <span
          >{{ t('savePicture') }}<small>PNG · {{ t('asPng') }}</small></span
        >
      </button>
      <button
        type="button"
        class="pw-btn"
        data-hand
        data-testid="pw-save-jpeg"
        :disabled="view.saving || view.empty"
        @click="savePicture('jpeg')"
      >
        <span
          >JPEG<small>{{ t('asJpeg') }}</small></span
        >
      </button>
      <button
        v-if="!exhibition.on"
        type="button"
        class="pw-btn"
        data-hand
        data-testid="pw-keep"
        :aria-pressed="saver.kept === 'done'"
        :disabled="view.saving || view.empty || gallery.problem === 'blocked'"
        @click="keepPicture"
      >
        <PwIcon name="gallery" />
        <span>{{ t(saver.kept === 'done' ? 'kept' : 'keep') }}</span>
      </button>
    </div>
    <div class="pw-row" data-row>
      <button
        type="button"
        class="pw-switch"
        role="switch"
        data-hand
        :aria-checked="saver.signed"
        data-testid="pw-signed"
        @click="saver.signed = !saver.signed"
      >
        <i></i>{{ t('withName') }}
      </button>
      <button
        type="button"
        class="pw-switch"
        role="switch"
        data-hand
        :aria-checked="saver.large"
        data-testid="pw-large"
        @click="saver.large = !saver.large"
      >
        <i></i>{{ t('large') }}
      </button>
    </div>
    <p v-if="news" class="news" role="status" data-testid="pw-saved">{{ news }}</p>
  </div>
</template>

<style scoped>
.choices {
  display: grid;
  gap: calc(var(--u) * 0.6);
}
.choices span {
  line-height: 1.2;
}
.choices small {
  display: block;
  font-size: max(13px, 0.78em);
  font-weight: 450;
  opacity: 0.75;
}
.news {
  color: var(--gold);
}
</style>
