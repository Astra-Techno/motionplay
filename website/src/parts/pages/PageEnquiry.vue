<script setup lang="ts">
/** The end of an industry, business or hardware page. One place to change the form of all of them. */
import type { Calculation, Kind } from '../../lib/enquiry';
import EnquirySection from '../EnquirySection.vue';

defineProps<{
  title: string;
  lead: string;
  kind?: Kind;
  category?: string;
  solution?: string;
  message?: string;
  calculator?: Calculation;
}>();
</script>

<template>
  <EnquirySection
    :title="title"
    :lead="lead"
    :kind="kind"
    :category="category"
    :solution="solution"
    :message="message"
    :calculator="calculator"
  />
</template>
