<script lang="ts">
	import type { Snippet } from 'svelte';
	import { hasAccess } from '#lib/core/access.svelte.js';

	let {
		authority,
		children,
		fallback,
	}: {
		authority?: string[];
		children?: Snippet;
		fallback?: Snippet;
	} = $props();

	const allowed = $derived(hasAccess(authority));
</script>

{#if allowed}
	{@render children?.()}
{:else}
	{@render fallback?.()}
{/if}
