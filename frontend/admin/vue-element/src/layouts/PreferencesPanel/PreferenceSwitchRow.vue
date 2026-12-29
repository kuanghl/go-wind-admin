<template>
  <div
    class="gw-pref-row"
    :class="{ 'is-disabled': disabled }"
    role="button"
    :tabindex="disabled ? -1 : 0"
    @click="toggle"
    @keydown.enter.prevent="toggle"
    @keydown.space.prevent="toggle"
  >
    <span class="gw-pref-row-dot" :class="`gw-pref-tone-${tone}`" />
    <span class="gw-pref-row-text">
      <span class="gw-pref-row-label">{{ label }}</span>
      <span v-if="description" class="gw-pref-row-desc">{{ description }}</span>
    </span>
    <span v-if="$slots.extra" class="gw-pref-row-extra">
      <slot name="extra" />
    </span>
    <span
      class="gw-pref-switch"
      :class="{ 'is-on': modelValue, 'is-disabled': disabled }"
      @click.stop="toggle"
    >
      <span class="gw-pref-switch-thumb" />
    </span>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    description?: string;
    disabled?: boolean;
    label: string;
    modelValue: boolean;
    tone?: 'info' | 'primary' | 'success' | 'warning';
  }>(),
  {
    description: '',
    disabled: false,
    tone: 'primary',
  },
);

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();

function toggle() {
  if (!props.disabled) emit('update:modelValue', !props.modelValue);
}
</script>
