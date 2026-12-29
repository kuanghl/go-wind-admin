<script lang="ts">
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import StatsCard from '#lib/components/dashboard/StatsCard.svelte';
	import AiInsightsCard from '#lib/components/dashboard/AiInsightsCard.svelte';
	import RingChart, { type RingItem } from '#lib/components/dashboard/RingChart.svelte';
	import { apiClient } from '#api/client.js';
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
	interface RawDistributionItem {
		label?: string;
		count?: number;
	}

	let overview = $state<Overview | null>(null);
	let trend = $state<TrendPoint[]>([]);
	let actions = $state<RawDistributionItem[]>([]);
	let statuses = $state<RawDistributionItem[]>([]);
	let loading = $state(true);
	let overviewError = $state<unknown>(null);
	let trendError = $state<unknown>(null);
	let actionError = $state<unknown>(null);
	let statusError = $state<unknown>(null);
	let chartWidth = $state(640);

	const statDefinitions = $derived([
		{
			key: 'userCount',
			label: t('pages.dashboard.userCount'),
			value: overview?.userCount,
			icon: 'users',
			tone: 'blue' as const,
		},
		{
			key: 'roleCount',
			label: t('pages.dashboard.roleCount'),
			value: overview?.roleCount,
			icon: 'shield-user',
			tone: 'cyan' as const,
		},
		{
			key: 'todayLoginCount',
			label: t('pages.dashboard.todayLoginCount'),
			value: overview?.todayLoginCount,
			icon: 'user-lock',
			tone: 'violet' as const,
		},
		{
			key: 'todayOperationCount',
			label: t('pages.dashboard.todayOperationCount'),
			value: overview?.todayOperationCount,
			icon: 'logs',
			tone: 'emerald' as const,
		},
	]);

	const chart = $derived.by(() => {
		const width = Math.max(320, chartWidth || 640);
		const height = 300;
		const padLeft = 42;
		const padRight = 24;
		const padTop = 20;
		const padBottom = 32;
		const counts = trend.map((point) => Number(point.count ?? 0));
		if (counts.length === 0) {
			return {
				line: '',
				area: '',
				max: 0,
				ticks: [],
				points: [],
				labels: [],
				width,
				height,
				padLeft,
				padRight,
				padTop,
				padBottom,
			};
		}
		const max = Math.max(1, ...counts);
		const plotWidth = width - padLeft - padRight;
		const plotHeight = height - padTop - padBottom;
		const step = counts.length > 1 ? plotWidth / (counts.length - 1) : 0;
		const coords = counts.map(
			(count, index) =>
				[padLeft + index * step, padTop + plotHeight - (count / max) * plotHeight] as const,
		);
		const line = coords
			.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
			.join(' ');
		const lastX = coords.length > 0 ? coords[coords.length - 1][0] : padLeft;
		const area = `${line} L${lastX.toFixed(1)},${padTop + plotHeight} L${padLeft},${padTop + plotHeight} Z`;
		const tickValues = [max, Math.round(max / 2), 0];
		const ticks = tickValues.map((value, index) => ({
			value,
			y: padTop + (plotHeight / 2) * index,
		}));
		const points = coords.map(([x, y], index) => ({
			x,
			y,
			count: counts[index],
			date: trend[index]?.date ?? '',
		}));
		const labelIndexes = [0, Math.floor((counts.length - 1) / 2), counts.length - 1].filter(
			(value, index, list) => list.indexOf(value) === index,
		);
		const labels = labelIndexes.map((index) => ({
			x: coords[index]?.[0] ?? padLeft,
			text: (trend[index]?.date ?? '').slice(-5),
			anchor: index === 0 ? 'start' : index === counts.length - 1 ? 'end' : 'middle',
		}));
		return { line, area, max, ticks, points, labels, width, height, padLeft, padRight, padTop, padBottom };
	});

	function loginStatusLabel(label?: string): string {
		if (!label) return '-';
		const key = `pages.dashboard.loginStatuses.${label}`;
		const value = t(key);
		return value === key ? label : value;
	}

	function operationActionLabel(label?: string): string {
		if (!label) return '-';
		const key = `pages.dashboard.operationActions.${label}`;
		const value = t(key);
		return value === key ? label : value;
	}

	const ACTION_PALETTE = [
		'hsl(var(--primary))',
		'#22D3EE',
		'#818CF8',
		'hsl(var(--success))',
		'#A78BFA',
		'hsl(var(--warning))',
		'#F472B6',
		'#2DD4BF',
		'#94A3B8',
	];

	const STATUS_COLORS: Record<string, string> = {
		SUCCESS: 'hsl(var(--success))',
		FAILED: 'hsl(var(--destructive))',
		PARTIAL: 'hsl(var(--warning))',
	};

	const actionChartItems = $derived<RingItem[]>(
		actions.map((item, index) => ({
			label: operationActionLabel(item.label),
			value: Number(item.count ?? 0),
			color: ACTION_PALETTE[index % ACTION_PALETTE.length]!,
		})),
	);

	const statusChartItems = $derived<RingItem[]>(
		statuses.map((item) => ({
			label: loginStatusLabel(item.label),
			value: Number(item.count ?? 0),
			color: STATUS_COLORS[item.label ?? ''] ?? '#94A3B8',
		})),
	);

	async function load(): Promise<void> {
		loading = true;
		overviewError = null;
		trendError = null;
		actionError = null;
		statusError = null;
		const results = await Promise.allSettled([
			apiClient.dashboardService.GetOverview({} as never),
			apiClient.dashboardService.GetLoginTrend({ days: 7 } as never),
			apiClient.dashboardService.GetOperationActionDistribution({} as never),
			apiClient.dashboardService.GetLoginStatusDistribution({} as never),
		]);
		const [overviewResult, trendResult, actionResult, statusResult] = results;
		if (overviewResult.status === 'fulfilled') {
			overview = overviewResult.value as Overview;
		} else {
			overviewError = overviewResult.reason;
			console.error('[Dashboard] load overview failed:', overviewResult.reason);
		}
		if (trendResult.status === 'fulfilled') {
			trend = ((trendResult.value as { points?: TrendPoint[] }).points ?? []) as TrendPoint[];
		} else {
			trendError = trendResult.reason;
			console.error('[Dashboard] load login trend failed:', trendResult.reason);
		}
		if (actionResult.status === 'fulfilled') {
			actions = ((actionResult.value as { items?: RawDistributionItem[] }).items ?? []) as RawDistributionItem[];
		} else {
			actionError = actionResult.reason;
			console.error('[Dashboard] load action distribution failed:', actionResult.reason);
		}
		if (statusResult.status === 'fulfilled') {
			statuses = ((statusResult.value as { items?: RawDistributionItem[] }).items ?? []) as RawDistributionItem[];
		} else {
			statusError = statusResult.reason;
			console.error('[Dashboard] load login status distribution failed:', statusResult.reason);
		}
		loading = false;
	}

	onMount(() => {
		void load();
	});
</script>

<div class="flex flex-col gap-4">
	<h1 class="sr-only">{t('routes.dashboard.analytics')}</h1>

	{#if overviewError}
		<div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-card px-4 py-4 text-sm text-[color:var(--gowind-danger-text)] shadow-card" role="alert">
			<span>{getErrorMsg(overviewError)}</span>
			<Button variant="outline" size="sm" onclick={load}>
				{t('crud.retry', undefined, { ns: 'common' })}
			</Button>
		</div>
	{:else}
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
			{#each statDefinitions as stat (stat.key)}
				<StatsCard title={stat.label} value={stat.value} icon={stat.icon} tone={stat.tone} {loading} />
			{/each}
		</div>

		<AiInsightsCard />

		<section class="rounded-xl border border-border bg-card shadow-card" aria-labelledby="login-trend-heading">
			<div class="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 md:px-5 md:pt-5">
				<h2 id="login-trend-heading" class="text-sm font-semibold text-gowind-primary">
					{t('pages.dashboard.loginTrend')}
				</h2>
				{#if loading}
					<span class="inline-flex items-center gap-1.5 text-xs text-gowind-secondary" role="status">
						<AppIcon name="loader-circle" size={13} class="animate-spin motion-reduce:animate-none" />
						{t('crud.loadingTitle', undefined, { ns: 'common' })}
					</span>
				{/if}
			</div>
			<div class="p-4 md:p-5">
				{#if loading}
					<div class="flex h-[300px] items-center justify-center gap-2 text-sm text-gowind-secondary" role="status">
						<AppIcon name="loader-circle" size={18} class="animate-spin motion-reduce:animate-none" />
						{t('crud.loadingTitle', undefined, { ns: 'common' })}
					</div>
				{:else if trendError}
					<div class="flex h-[300px] flex-col items-center justify-center gap-2 text-center" role="alert">
						<AppIcon name="triangle-alert" size={22} class="text-[color:var(--gowind-danger-text)]" />
						<p class="text-xs text-gowind-secondary">{getErrorMsg(trendError)}</p>
						<Button variant="outline" size="sm" onclick={load}>
							{t('crud.retry', undefined, { ns: 'common' })}
						</Button>
					</div>
				{:else if trend.length === 0}
					<div class="flex h-[300px] flex-col items-center justify-center gap-1.5 px-4 text-center">
						<AppIcon name="area-chart" size={22} class="text-gowind-secondary" />
						<p class="text-sm font-medium text-gowind-primary">
							{t('pages.dashboard.loginTrendEmptyTitle')}
						</p>
						<p class="max-w-md text-xs leading-relaxed text-gowind-secondary">
							{t('pages.dashboard.loginTrendEmptyDesc')}
						</p>
					</div>
				{:else}
					<div class="h-[300px] w-full" bind:clientWidth={chartWidth}>
						<svg
							viewBox="0 0 {chart.width} {chart.height}"
							class="h-full w-full"
							role="img"
							aria-label="{t('pages.dashboard.loginTrend')}: {t('pages.dashboard.loginTrendDesc')}"
						>
							<defs>
								<linearGradient id="login-trend-area" x1="0" y1="0" x2="0" y2="1">
									<stop offset="0%" stop-color="hsl(var(--primary))" stop-opacity="0.25" />
									<stop offset="100%" stop-color="hsl(var(--primary))" stop-opacity="0" />
								</linearGradient>
							</defs>
							{#each chart.ticks as tick (tick.value)}
								<line
									x1={chart.padLeft}
									y1={tick.y}
									x2={chart.width - chart.padRight}
									y2={tick.y}
									stroke="hsl(var(--border))"
									stroke-width="1"
									stroke-dasharray={tick.value === 0 ? undefined : '3 4'}
								/>
								<text
									x={chart.padLeft - 8}
									y={tick.y + 4}
									text-anchor="end"
									class="fill-current text-[11px] text-gowind-secondary"
								>
									{tick.value}
								</text>
							{/each}
							<path d={chart.area} fill="url(#login-trend-area)" />
							<path
								d={chart.line}
								fill="none"
								stroke="hsl(var(--primary))"
								stroke-width="2.5"
								stroke-linejoin="round"
								stroke-linecap="round"
							/>
							{#each chart.points as point (point.date)}
								<circle
									cx={point.x}
									cy={point.y}
									r="3"
									fill="hsl(var(--card))"
									stroke="hsl(var(--primary))"
									stroke-width="2"
								>
									<title>{point.date}: {point.count}</title>
								</circle>
							{/each}
							{#each chart.labels as label (label.text)}
								<text
									x={label.x}
									y={chart.height - 8}
									text-anchor={label.anchor}
									class="fill-current text-[11px] text-gowind-secondary"
								>
									{label.text}
								</text>
							{/each}
						</svg>
					</div>
				{/if}
			</div>
		</section>

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
			<section class="flex h-full flex-col rounded-xl border border-border bg-card shadow-card" aria-labelledby="action-dist-heading">
				<div class="px-4 pt-4 md:px-5 md:pt-5">
					<h2 id="action-dist-heading" class="text-sm font-semibold text-gowind-primary">
						{t('pages.dashboard.operationActionDistribution')}
					</h2>
				</div>
				<div class="min-h-[280px] flex-1 p-4 md:p-5">
					{#if loading}
						<div class="flex h-[280px] items-center justify-center gap-2 text-sm text-gowind-secondary" role="status">
							<AppIcon name="loader-circle" size={16} class="animate-spin motion-reduce:animate-none" />
							{t('crud.loadingTitle', undefined, { ns: 'common' })}
						</div>
					{:else if actionError}
						<div class="flex h-[280px] flex-col items-center justify-center gap-2 text-center" role="alert">
							<AppIcon name="triangle-alert" size={22} class="text-[color:var(--gowind-danger-text)]" />
							<p class="text-xs text-gowind-secondary">{getErrorMsg(actionError)}</p>
							<Button variant="outline" size="sm" onclick={load}>
								{t('crud.retry', undefined, { ns: 'common' })}
							</Button>
						</div>
					{:else}
						<div class="h-[280px]">
							<RingChart
								items={actionChartItems}
								innerRadius={56}
								outerRadius={78}
								ariaLabel={t('pages.dashboard.operationActionDistribution')}
								emptyText={t('pages.dashboard.charts.empty')}
								totalLabel={t('pages.dashboard.charts.total')}
							/>
						</div>
					{/if}
				</div>
			</section>

			<section class="flex h-full flex-col rounded-xl border border-border bg-card shadow-card" aria-labelledby="status-dist-heading">
				<div class="px-4 pt-4 md:px-5 md:pt-5">
					<h2 id="status-dist-heading" class="text-sm font-semibold text-gowind-primary">
						{t('pages.dashboard.loginStatusDistribution')}
					</h2>
				</div>
				<div class="min-h-[280px] flex-1 p-4 md:p-5">
					{#if loading}
						<div class="flex h-[280px] items-center justify-center gap-2 text-sm text-gowind-secondary" role="status">
							<AppIcon name="loader-circle" size={16} class="animate-spin motion-reduce:animate-none" />
							{t('crud.loadingTitle', undefined, { ns: 'common' })}
						</div>
					{:else if statusError}
						<div class="flex h-[280px] flex-col items-center justify-center gap-2 text-center" role="alert">
							<AppIcon name="triangle-alert" size={22} class="text-[color:var(--gowind-danger-text)]" />
							<p class="text-xs text-gowind-secondary">{getErrorMsg(statusError)}</p>
							<Button variant="outline" size="sm" onclick={load}>
								{t('crud.retry', undefined, { ns: 'common' })}
							</Button>
						</div>
					{:else}
						<div class="h-[280px]">
							<RingChart
								items={statusChartItems}
								innerRadius={48}
								outerRadius={78}
								ariaLabel={t('pages.dashboard.loginStatusDistribution')}
								emptyText={t('pages.dashboard.charts.empty')}
								totalLabel={t('pages.dashboard.charts.total')}
							/>
						</div>
					{/if}
				</div>
			</section>
		</div>
	{/if}
</div>
