<script setup lang="ts">
/** Beneath a tool: what to look for, line by line. */
defineProps<{
  title: string;
  list: readonly { readonly name: string; readonly text: string }[];
}>();
</script>

<template>
  <section class="sec on-white">
    <div class="wrap cols">
      <h2 v-reveal class="c5">{{ title }}</h2>
      <dl class="end6 rules">
        <div v-for="s in list" :key="s.name">
          <dt>{{ s.name }}</dt>
          <dd class="quiet">{{ s.text }}</dd>
        </div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
dt {
  margin-bottom: 4px;
  font: 600 20px/1.3 var(--head);
}
</style>
