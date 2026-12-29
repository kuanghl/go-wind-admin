<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { Toaster } from '#lib/components/ui/sonner/index.js';
	import { bootstrap } from '#lib/core/bootstrap.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		void bootstrap();
	});
</script>

<Toaster position="top-center" richColors />

<svelte:boundary
	onerror={(error, reset) => {
		console.error('[SvelteBoundary] render error:', error);
		void reset;
	}}
>
	{@render children()}

	{#snippet failed(error)}
		<div class="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
			<div class="text-4xl font-bold text-gowind-secondary">
				{t('http.500.title', undefined, { ns: 'static' })}
			</div>
			<p class="max-w-md text-sm text-gowind-secondary">
				{t('http.500.description', undefined, { ns: 'static' })}
			</p>
			<pre class="max-w-full overflow-auto rounded-md bg-muted p-3 text-xs">{String(error)}</pre>
		</div>
	{/snippet}
</svelte:boundary>
