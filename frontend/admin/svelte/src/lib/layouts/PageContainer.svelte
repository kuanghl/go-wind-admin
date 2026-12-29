<script lang="ts">
	import type { Snippet } from 'svelte';

	let { title, children }: { title?: string; children: Snippet } = $props();
</script>

<div class="flex flex-1 flex-col gap-4">
	{#if title}
		<h1 class="text-lg font-semibold text-foreground">{title}</h1>
	{/if}
	{@render children()}
</div>
