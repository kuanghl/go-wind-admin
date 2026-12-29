<template>
  <div class="gw-pref-theme-preview" :class="`gw-pref-theme-${mode}`">
    <div class="gw-pref-theme-side">
      <span class="gw-pref-theme-logo" />
      <span class="gw-pref-theme-line" />
      <span class="gw-pref-theme-line short" />
    </div>
    <div class="gw-pref-theme-main">
      <span class="gw-pref-theme-top" />
      <div class="gw-pref-theme-grid">
        <span />
        <span />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ mode: 'auto' | 'dark' | 'light' }>();
</script>
