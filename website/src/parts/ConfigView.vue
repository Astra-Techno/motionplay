<script setup lang="ts">
/** A configuration: its concept picture, or its floor plan to scale while there is none. */
import { hardware, plans, type ConfigId } from '../content/hardware';
import { hasPicture } from '../media';
import { useSite } from '../site';
import FloorPlan from './FloorPlan.vue';
import PicView from './PicView.vue';

/** `unmarked`: the page says once, beside the row, that these are concept pictures. */
defineProps<{ id: ConfigId; alt: string; sizes?: string; shape?: string; unmarked?: boolean }>();
const { words } = useSite();
const t = words(hardware);
</script>

<template>
  <PicView
    v-if="hasPicture(`config-${id}`)"
    :name="`config-${id}`"
    :alt="alt"
    :wide="1600"
    :concept="!unmarked"
    :sizes="sizes"
    :shape="shape ?? '4 / 3'"
  />
  <figure v-else class="drawn">
    <FloorPlan :plan="plans[id]" :metre="t.plan.metre" :label="`${t.plan.title}: ${alt}`" plain />
    <figcaption class="small">{{ t.plan.plain }}</figcaption>
  </figure>
</template>

<style scoped>
.drawn {
  display: grid;
  gap: 16px;
  place-items: center;
  padding: clamp(16px, 2vw, 32px);
  background: var(--deep);
}
.drawn :deep(svg) {
  width: auto;
  max-height: 420px;
}
</style>
