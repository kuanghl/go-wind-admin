<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let info = $state<Record<string, unknown> | null>(null);
	let loading = $state(true);
	let error = $state<unknown>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			info = (await apiClient.serverMonitorService.Get({} as never)) as never;
		} catch (loadError) {
			error = loadError;
			console.error('[ServerMonitor] load failed:', loadError);
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between">
		<div class="text-sm font-semibold text-gowind-primary">{t('routes.system.serverMonitor')}</div>
		<Button variant="outline" size="sm" onclick={load} disabled={loading}>
			{t('actions.refresh', undefined, { ns: 'common' })}
		</Button>
	</div>

	{#if loading}
		<div class="rounded-xl border bg-card p-8 text-center text-sm text-gowind-secondary shadow-card">
			{t('crud.loading', undefined, { ns: 'common' })}
		</div>
	{:else if error}
		<div class="rounded-xl border bg-card p-8 text-center text-sm text-destructive shadow-card">
			{getErrorMsg(error)}
		</div>
	{:else if info}
		<div class="rounded-xl border bg-card p-5 shadow-card">
			<div class="mb-2 text-sm font-semibold text-gowind-primary">HOST / GO / DATABASE</div>
			<pre class="max-h-[520px] overflow-auto text-xs whitespace-pre-wrap text-gowind-regular">{JSON.stringify(
					info,
					null,
					2,
				)}</pre>
		</div>
	{/if}
</div>
