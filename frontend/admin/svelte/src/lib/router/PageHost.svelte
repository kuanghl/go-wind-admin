<script lang="ts">
	import type { Component } from 'svelte';
	import type { PageLoader } from './pages.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let { loader }: { loader: PageLoader } = $props();

	let component = $state<Component | null>(null);
	let error = $state<unknown>(null);
	let attempt = $state(0);

	$effect(() => {
		const current = loader;
		attempt;
		let cancelled = false;
		component = null;
		error = null;
		current()
			.then((mod) => {
				if (!cancelled) component = mod.default;
			})
			.catch((loadError) => {
				if (!cancelled) {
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
	<div class="flex flex-col items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-card px-4 py-14 text-center shadow-card" role="alert">
		<AppIcon name="triangle-alert" size={24} class="text-[color:var(--gowind-danger-text)]" />
		<p class="text-sm font-medium text-gowind-primary">
			{t('crud.errorTitle', undefined, { ns: 'common' })}
		</p>
		<p class="max-w-md text-xs leading-relaxed text-gowind-secondary">{getErrorMsg(error)}</p>
		<Button variant="outline" size="sm" class="mt-1" onclick={() => (attempt += 1)}>
			<AppIcon name="refresh-cw" size={13} />
			{t('crud.retry', undefined, { ns: 'common' })}
		</Button>
	</div>
{:else if Page}
	<Page />
{:else}
	<div class="flex flex-col items-center justify-center gap-2 py-16 text-center" role="status" aria-live="polite">
		<AppIcon name="loader-circle" size={22} class="animate-spin text-primary motion-reduce:animate-none" />
		<p class="text-sm font-medium text-gowind-primary">
			{t('crud.loadingTitle', undefined, { ns: 'common' })}
		</p>
		<p class="text-xs text-gowind-secondary">
			{t('crud.loadingDesc', undefined, { ns: 'common' })}
		</p>
	</div>
{/if}
