<script setup lang="ts">
import { t } from '../words';
import SaveChoices from './SaveChoices.vue';
</script>
<template>
  <div class="panel" data-testid="pw-panel-save">
    <div class="pw-glass">
      <header>
        <h2>{{ t('save') }}</h2>
      </header>
      <SaveChoices />
    </div>
  </div>
</template>
