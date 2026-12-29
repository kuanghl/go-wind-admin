<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="flex min-h-screen w-full items-center justify-center bg-background p-4">
	{@render children()}
</div>
