<script setup lang="ts">
/** The end of a page: why to write, and the form beside it. `#enquiry` leads here. */
import type { Calculation, Kind } from '../lib/enquiry';
import { settings } from '../settings';
import EnquiryForm from './EnquiryForm.vue';

defineProps<{
  title: string;
  lead: string;
  kind?: Kind;
  category?: string;
  solution?: string;
  setup?: string;
  message?: string;
  calculator?: Calculation;
  calculated?: string;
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
        <EnquiryForm
          :kind="kind"
          :category="category"
          :solution="solution"
          :setup="setup"
          :message="message"
          :calculator="calculator"
          :calculated="calculated"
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
