<template>
  <section class="gw-pref-card">
    <div class="gw-pref-card-head">
      <span v-if="icon" class="gw-pref-icon-tile" :class="`gw-pref-tone-${tone}`">
        <ElIcon :size="15"><component :is="icon" /></ElIcon>
      </span>
      <div class="gw-pref-card-heading">
        <h3 class="gw-pref-card-title">{{ title }}</h3>
        <p v-if="hint" class="gw-pref-card-hint">{{ hint }}</p>
      </div>
    </div>
    <div class="gw-pref-card-body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Component } from 'vue';
import { ElIcon } from 'element-plus';

withDefaults(
  defineProps<{
    hint?: string;
    icon?: Component;
    title: string;
    tone?: 'info' | 'primary' | 'success' | 'warning';
  }>(),
  {
    hint: '',
    icon: undefined,
    tone: 'primary',
  },
);
</script>
