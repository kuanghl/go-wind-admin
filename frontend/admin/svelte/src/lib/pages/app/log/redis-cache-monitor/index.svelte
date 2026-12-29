<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let info = $state<{ dbSize?: string; sections?: unknown; slowlog?: unknown } | null>(null);
	let loading = $state(true);
	let error = $state<unknown>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			info = (await apiClient.redisCacheMonitorService.Get({} as never)) as never;
		} catch (loadError) {
			error = loadError;
			console.error('[RedisCacheMonitor] load failed:', loadError);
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
		<div class="text-sm font-semibold text-gowind-primary">{t('routes.log.redisCacheMonitor')}</div>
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
			<div class="text-xs text-gowind-secondary">DBSIZE</div>
			<div class="mt-1 text-2xl font-semibold tabular-nums text-gowind-primary">
				{info.dbSize ?? '-'}
			</div>
		</div>
		<div class="rounded-xl border bg-card p-5 shadow-card">
			<div class="mb-2 text-sm font-semibold text-gowind-primary">INFO / SLOWLOG</div>
			<pre class="max-h-[480px] overflow-auto text-xs whitespace-pre-wrap text-gowind-regular">{JSON.stringify(
					{ sections: info.sections, slowlog: info.slowlog },
					null,
					2,
				)}</pre>
		</div>
	{/if}
</div>
