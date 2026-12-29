<script lang="ts">
	import type { Component } from 'svelte';
	import type { PageLoader } from './pages.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let { loader }: { loader: PageLoader } = $props();

	let component = $state<Component | null>(null);
	let error = $state<unknown>(null);
	let activeLoader: PageLoader | null = null;

	$effect(() => {
		const current = loader;
		if (current === activeLoader) return;
		activeLoader = current;
		let cancelled = false;
		component = null;
		error = null;
		current()
			.then((mod) => {
				if (!cancelled && activeLoader === current) component = mod.default;
			})
			.catch((loadError) => {
				if (!cancelled && activeLoader === current) {
					error = loadError;
					console.error('[PageHost] load page failed:', loadError);
				}
			});
		return () => {
			cancelled = true;
		};
	});

	const Page = $derived(component);
</script>

{#if error}
	<div class="rounded-xl border bg-card p-8 text-center text-sm text-destructive shadow-card">
		{getErrorMsg(error)}
	</div>
{:else if Page}
	<Page />
{:else}
	<div class="py-16 text-center text-sm text-gowind-secondary">
		{t('crud.loading', undefined, { ns: 'common' })}
	</div>
{/if}
