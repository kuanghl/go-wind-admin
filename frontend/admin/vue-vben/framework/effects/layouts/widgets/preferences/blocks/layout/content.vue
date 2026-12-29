<script setup lang="ts">
import { computed } from 'vue';

import { $t } from '@vben/locales';

defineOptions({
  name: 'PreferenceLayoutContent',
});

const modelValue = defineModel<string>({ default: 'wide' });

const PRESET = computed(() => [
  { name: $t('preferences.wide'), type: 'wide' },
  { name: $t('preferences.compact'), type: 'compact' },
]);
</script>

<template>
  <div class="grid w-full grid-cols-2 gap-3">
    <template v-for="theme in PRESET" :key="theme.type">
      <div class="flex cursor-pointer flex-col items-center" @click="modelValue = theme.type">
        <div
          :class="
            theme.type === modelValue
              ? 'border-primary bg-primary/5 ring-primary/20 ring-2'
              : 'border-border hover:border-primary/40 hover:bg-muted/30'
          "
          class="relative flex w-full items-center justify-center rounded-xl border p-2 transition-all"
        >
          <div class="flex h-12 w-16 items-center justify-center rounded-md border border-border/70 bg-background">
            <div
              :class="theme.type === 'compact' ? 'w-8' : 'w-12'"
              class="flex h-8 flex-col gap-1 rounded-sm border border-primary/30 bg-primary/10 p-1 transition-all"
            >
              <span class="bg-primary/60 h-1.5 w-full rounded-sm"></span>
              <span class="bg-muted-foreground/25 h-1 w-2/3 rounded-sm"></span>
            </div>
          </div>
          <span
            v-if="theme.type === modelValue"
            class="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full text-[10px] font-bold shadow"
          >
            ✓
          </span>
        </div>
        <div class="text-muted-foreground mt-2 text-center text-xs">
          {{ theme.name }}
        </div>
      </div>
    </template>
  </div>
</template>
