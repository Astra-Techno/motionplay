<script setup lang="ts">
/**
 * The end of a page: why to write, and the short form beside it, with a way to the detailed one.
 * `#enquiry` leads here. What the page is about goes along by itself.
 */
import type { Calculation, Kind } from '../lib/enquiry';
import { settings } from '../settings';
import QuickForm from './QuickForm.vue';

defineProps<{
  title: string;
  lead: string;
  /** What the button that led here said; without it the enquiry is a general one. */
  kind?: Kind;
  category?: string;
  solution?: string;
  /** station, arena or mega */
  setup?: string;
  message?: string;
  calculator?: Calculation;
}>();
</script>

<template>
  <section id="enquiry" class="sec on-white">
    <div class="wrap cols">
      <div class="c4 stack">
        <h2>{{ title }}</h2>
        <p class="quiet">{{ lead }}</p>
        <p v-if="settings.contact.email">
          <a class="link" :href="`mailto:${settings.contact.email}`">{{
            settings.contact.email
          }}</a>
        </p>
        <slot />
      </div>
      <div class="end7">
        <QuickForm
          :kind="kind"
          :category="category"
          :solution="solution"
          :setup="setup"
          :message="message"
          :calculator="calculator"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
h2 {
  font-size: clamp(30px, 3.3vw, 52px);
}
:lang(ta) h2 {
  font-size: clamp(25px, 2.3vw, 36px);
}
</style>
