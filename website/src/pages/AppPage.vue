<script setup lang="ts">
/**
 * movenwow.com/app for every device that is not Android: the server gives Android the app file
 * at once (server/public/.htaccess), and LG, Samsung, iPhone and computer visitors land here for
 * the one install path that fits their device. The full page stays at /download/.
 */
import { RouterLink } from 'vue-router';
import { download } from '../content/download';
import { useDevice } from '../lib/useDevice';
import SmartGet from '../parts/SmartGet.vue';
import { useSite } from '../site';

const { to, words } = useSite();
const t = words(download);
const kind = useDevice();
</script>

<template>
  <div>
    <section class="sec first">
      <div class="wrap cols">
        <div class="c8 stack">
          <h1>{{ t.hero.title }}</h1>
          <p class="lead">{{ t.hero.lead }}</p>
          <SmartGet :kind="kind" />
          <p>
            <RouterLink class="link" :to="to('/download/')">{{ t.install.title }}</RouterLink>
          </p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
h1 {
  font-size: clamp(40px, 5.2vw, 86px);
}
:lang(ta) h1 {
  font-size: clamp(31px, 3.7vw, 60px);
}
</style>
