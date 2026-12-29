<script setup lang="ts">
interface Props {
  title?: string;
}

defineOptions({
  name: 'PreferenceBlock',
});

withDefaults(defineProps<Props>(), {
  title: '',
});
</script>

<template>
  <section class="card-box mb-3 rounded-xl p-3 shadow-sm">
    <div class="mb-3 flex items-center gap-2">
      <span class="bg-primary h-4 w-1 shrink-0 rounded-full"></span>
      <h3 class="text-sm font-semibold leading-none tracking-tight">
        {{ title }}
      </h3>
    </div>
    <div class="flex flex-col">
      <slot></slot>
    </div>
  </section>
</template>
