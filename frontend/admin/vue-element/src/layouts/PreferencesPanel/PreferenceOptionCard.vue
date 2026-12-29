<template>
  <button
    type="button"
    class="gw-pref-option-card"
    :class="{ 'is-active': active }"
    @click="emit('click')"
  >
    <slot />
    <span v-if="active" class="gw-pref-check-badge">✓</span>
  </button>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ active?: boolean }>(), { active: false });
const emit = defineEmits<{ click: [] }>();
</script>
