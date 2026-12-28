<script setup lang="ts">
/** The end of an industry, business or hardware page. One place to change the form of all of them. */
import type { Calculation, Kind } from '../../lib/enquiry';
import QuickEnquiry from '../QuickEnquiry.vue';

defineProps<{
  title: string;
  lead: string;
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
  <QuickEnquiry
    :title="title"
    :lead="lead"
    :kind="kind"
    :category="category"
    :solution="solution"
    :setup="setup"
    :message="message"
    :calculator="calculator"
  />
</template>
