<script setup lang="ts">
defineOptions({
  name: 'PreferenceRadius',
});

const modelValue = defineModel<string | undefined>({
  default: '0.5',
});

const items = [
  { label: '0', value: '0' },
  { label: '0.25', value: '0.25' },
  { label: '0.5', value: '0.5' },
  { label: '0.75', value: '0.75' },
  { label: '1', value: '1' },
];
</script>

<template>
  <div class="grid w-full grid-cols-5 gap-2">
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      :class="
        item.value === modelValue
          ? 'border-primary bg-primary/5 ring-primary/20 ring-2'
          : 'border-border hover:border-primary/40 hover:bg-muted/30'
      "
      class="relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 transition-all"
      @click="modelValue = item.value"
    >
      <span
        :style="{ borderRadius: `${item.value}rem` }"
        class="border-primary/50 bg-primary/10 h-6 w-full border"
      ></span>
      <span class="text-muted-foreground text-[10px]">{{ item.value }}rem</span>
      <span
        v-if="item.value === modelValue"
        class="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full text-[10px] font-bold shadow"
      >
        ✓
      </span>
    </button>
  </div>
</template>
