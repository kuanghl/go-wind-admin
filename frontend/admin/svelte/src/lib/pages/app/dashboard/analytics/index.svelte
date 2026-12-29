<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { apiClient } from '#api/client.js';
	import { auth } from '#lib/core/auth.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	interface Overview {
		userCount?: number;
		roleCount?: number;
		todayLoginCount?: number;
		todayOperationCount?: number;
	}
	interface TrendPoint {
		date?: string;
		count?: number;
	}

	let overview = $state<Overview | null>(null);
	let trend = $state<TrendPoint[]>([]);
	let loading = $state(true);
	let error = $state<unknown>(null);

	const displayName = $derived(
		auth.userInfo?.nickname || auth.userInfo?.realname || auth.userInfo?.username || '',
	);

	const stats = $derived([
		{ key: 'userCount', value: overview?.userCount, icon: 'users' },
		{ key: 'roleCount', value: overview?.roleCount, icon: 'shield-user' },
		{ key: 'todayLoginCount', value: overview?.todayLoginCount, icon: 'user-lock' },
		{ key: 'todayOperationCount', value: overview?.todayOperationCount, icon: 'logs' },
	]);

	const chart = $derived.by(() => {
		const counts = trend.map((point) => Number(point.count ?? 0));
		const width = 600;
		const height = 160;
		const pad = 10;
		if (counts.length === 0) return { line: '', area: '', max: 0 };
		const max = Math.max(1, ...counts);
		const step = counts.length > 1 ? (width - pad * 2) / (counts.length - 1) : 0;
		const coords = counts.map(
			(count, index) =>
				[pad + index * step, height - pad - (count / max) * (height - pad * 2)] as const,
		);
		const line = coords
			.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
			.join(' ');
		const lastX = pad + (counts.length - 1) * step;
		const area = `${line} L${lastX.toFixed(1)},${height - pad} L${pad},${height - pad} Z`;
		return { line, area, max };
	});

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			const [overviewResp, trendResp] = await Promise.all([
				apiClient.dashboardService.GetOverview({} as never),
				apiClient.dashboardService.GetLoginTrend({ days: 7 } as never),
			]);
			overview = overviewResp as Overview;
			trend = (trendResp.points ?? []) as TrendPoint[];
		} catch (loadError) {
			error = loadError;
			console.error('[Dashboard] load failed:', loadError);
			toast.error(getErrorMsg(loadError));
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between gap-2 rounded-xl border bg-card p-5 shadow-card">
		<div>
			<div class="text-base font-semibold text-gowind-primary">
				{t('pages.dashboard.title')}
				{#if displayName}
					<span class="text-gowind-regular">· {displayName}</span>
				{/if}
			</div>
			<p class="mt-1 text-sm text-gowind-secondary">{t('routes.dashboard.analytics')}</p>
		</div>
		<Button variant="outline" size="sm" onclick={load} disabled={loading}>
			{t('actions.refresh', undefined, { ns: 'common' })}
		</Button>
	</div>

	{#if error}
		<div class="rounded-xl border bg-card p-6 text-sm text-destructive shadow-card">
			{getErrorMsg(error)}
		</div>
	{/if}

	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		{#each stats as item (item.key)}
			<div class="rounded-xl border bg-card p-5 shadow-card">
				<div class="flex items-center justify-between">
					<span class="text-sm text-gowind-secondary">{t(`pages.dashboard.${item.key}`)}</span>
					<span class="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
						<AppIcon name={item.icon} size={16} />
					</span>
				</div>
				<div class="mt-3 text-2xl font-semibold tabular-nums text-gowind-primary">
					{loading ? '…' : (item.value ?? '—')}
				</div>
			</div>
		{/each}
	</div>

	<div class="rounded-xl border bg-card p-5 shadow-card">
		<div class="mb-2 flex items-center justify-between">
			<span class="text-sm font-semibold text-gowind-primary">
				{t('pages.dashboard.loginTrend')}
			</span>
			{#if chart.max > 0}
				<span class="text-xs text-gowind-secondary">max {chart.max}</span>
			{/if}
		</div>
		{#if loading}
			<div class="py-10 text-center text-sm text-gowind-secondary">
				{t('crud.loading', undefined, { ns: 'common' })}
			</div>
		{:else if trend.length === 0}
			<div class="py-10 text-center text-sm text-gowind-secondary">
				{t('crud.noData', undefined, { ns: 'common' })}
			</div>
		{:else}
			<svg viewBox="0 0 600 160" preserveAspectRatio="none" class="h-40 w-full">
				<path d={chart.area} fill="hsl(var(--primary) / 0.12)" />
				<path
					d={chart.line}
					fill="none"
					stroke="hsl(var(--primary))"
					stroke-width="2"
					stroke-linejoin="round"
					stroke-linecap="round"
				/>
			</svg>
			<div class="mt-1 flex justify-between text-[11px] text-gowind-secondary">
				<span>{trend[0]?.date ?? ''}</span>
				<span>{trend[trend.length - 1]?.date ?? ''}</span>
			</div>
		{/if}
	</div>
</div>
