<script setup lang="ts">
import { $t } from '@vben/locales';

import SwitchItem from '../switch-item.vue';

defineOptions({
  name: 'PreferenceAnimation',
});

const transitionProgress = defineModel<boolean>('transitionProgress', {
  // 默认值
  default: false,
});
const transitionName = defineModel<string>('transitionName');
const transitionEnable = defineModel<boolean>('transitionEnable');
const transitionLoading = defineModel<boolean>('transitionLoading');

const transitionPreset = ['fade', 'fade-slide', 'fade-up', 'fade-down'];

function handleClick(value: string) {
  transitionName.value = value;
}
</script>

<template>
  <SwitchItem v-model="transitionProgress">
    {{ $t('preferences.animation.progress') }}
  </SwitchItem>
  <SwitchItem v-model="transitionLoading">
    {{ $t('preferences.animation.loading') }}
  </SwitchItem>
  <SwitchItem v-model="transitionEnable">
    {{ $t('preferences.animation.transition') }}
  </SwitchItem>
  <div
    v-if="transitionEnable"
    class="mt-3 mb-2 grid grid-cols-4 gap-2"
  >
    <button
      v-for="item in transitionPreset"
      :key="item"
      type="button"
      :class="
        transitionName === item
          ? 'border-primary bg-primary/5 ring-primary/20 ring-2'
          : 'border-border hover:border-primary/40'
      "
      class="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 transition-all"
      @click="handleClick(item)"
    >
      <div
        :class="`${item}-slow`"
        class="flex h-9 w-full items-center justify-center gap-1 rounded-md border border-primary/20 bg-primary/10"
      >
        <span class="bg-primary h-4 w-2.5 rounded-sm"></span>
        <span class="bg-primary/50 h-3 w-2 rounded-sm"></span>
      </div>
      <span class="text-muted-foreground text-[10px]">{{ item }}</span>
    </button>
  </div>
</template>
