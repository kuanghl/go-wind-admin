<script setup lang="ts">
import { useSlots } from 'vue';

import { CircleHelp } from '@vben/icons';
import { Switch, VbenTooltip } from '@vben-core/shadcn-ui';

defineOptions({
  name: 'PreferenceSwitchItem',
});

withDefaults(defineProps<{ disabled?: boolean }>(), {
  disabled: false,
});

const checked = defineModel<boolean>();

const slots = useSlots();

function handleClick() {
  checked.value = !checked.value;
}
</script>

<template>
  <div
    :class="{
      'pointer-events-none opacity-50': disabled,
    }"
    class="border-border/60 bg-background/60 hover:bg-accent my-1.5 flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors"
    @click="handleClick"
  >
    <span class="flex min-w-0 items-center gap-2 text-sm">
      <span class="bg-primary/10 flex size-6 shrink-0 items-center justify-center rounded-md">
        <span class="bg-primary size-2 rounded-full"></span>
      </span>
      <span class="truncate">
        <slot></slot>
      </span>

      <VbenTooltip v-if="slots.tip" side="bottom">
        <template #trigger>
          <CircleHelp class="ml-1 size-3 cursor-help" />
        </template>
        <slot name="tip"></slot>
      </VbenTooltip>
    </span>
    <span v-if="$slots.shortcut" class="ml-auto mr-2 text-xs whitespace-nowrap opacity-60">
      <slot name="shortcut"></slot>
    </span>
    <Switch v-model:checked="checked" @click.stop />
  </div>
</template>
