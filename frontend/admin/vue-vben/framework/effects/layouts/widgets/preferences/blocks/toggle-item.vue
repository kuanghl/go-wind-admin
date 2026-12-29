<script setup lang="ts">
import type { SelectOption } from '@vben/types';

import { ToggleGroup, ToggleGroupItem } from '@vben-core/shadcn-ui';

defineOptions({
  name: 'PreferenceToggleItem',
});

withDefaults(defineProps<{ disabled?: boolean; items: SelectOption[] }>(), {
  disabled: false,
  items: () => [],
});

const modelValue = defineModel<string>();
</script>

<template>
  <div
    :class="{
      'pointer-events-none opacity-50': disabled,
    }"
    class="border-border/60 bg-background/60 my-1.5 flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2"
  >
    <span class="flex min-w-0 items-center gap-2 text-sm">
      <span class="bg-primary/10 flex size-6 shrink-0 items-center justify-center rounded-md">
        <span class="bg-primary size-2 rounded-full"></span>
      </span>
      <span class="truncate">
        <slot></slot>
      </span>
    </span>
    <ToggleGroup
      v-model="modelValue"
      class="gap-1.5"
      size="sm"
      type="single"
      variant="outline"
    >
      <template v-for="item in items" :key="item.value">
        <ToggleGroupItem
          :value="item.value"
          class="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground h-7 rounded-md"
        >
          {{ item.label }}
        </ToggleGroupItem>
      </template>
    </ToggleGroup>
  </div>
</template>
