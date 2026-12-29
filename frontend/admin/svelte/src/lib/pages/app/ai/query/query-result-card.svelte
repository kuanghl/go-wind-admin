<script lang="ts">
	import { t } from '#lib/core/i18n.svelte.js';

	interface ResultRow {
		cells: string[];
	}

	let { columns, rows }: { columns: string[]; rows: ResultRow[] } = $props();

	const tk = (key: string) => t(`pages.ai_query.${key}`);

	let viewMode = $state<'chart' | 'table'>('chart');

	const numericCols = $derived(
		columns
			.map((_, index) => index)
			.filter(
				(index) =>
					index > 0 &&
					rows.length > 0 &&
					rows.every((row) => {
						const value = row.cells?.[index];
						return value !== undefined && value !== null && value !== '' && !Number.isNaN(Number(value));
					}),
			),
	);
	const chartable = $derived(
		rows.length >= 2 && columns.length >= 2 && numericCols.length > 0,
	);
	const kind = $derived(rows.length > 12 ? 'line' : 'bar');

	const chart = $derived.by(() => {
		if (!chartable) return null;
		const width = 600;
		const height = 220;
		const padLeft = 36;
		const padRight = 12;
		const padTop = 16;
		const padBottom = 30;
		const plotW = width - padLeft - padRight;
		const plotH = height - padTop - padBottom;
		const seriesValues = numericCols.map((col) =>
			rows.map((row) => Number(row.cells[col] ?? 0)),
		);
		const max = Math.max(1, ...seriesValues.flat());
		const groupW = plotW / rows.length;
		const barW = Math.max(2, Math.min(32, (groupW * 0.72) / Math.max(1, numericCols.length)));
		const bars = numericCols.map((col, seriesIndex) =>
			seriesValues[seriesIndex].map((value, rowIndex) => {
				const groupX = padLeft + rowIndex * groupW;
				const offset = (groupX + (groupW - barW * numericCols.length) / 2) + seriesIndex * barW;
				const h = (value / max) * plotH;
				return {
					x: offset,
					y: padTop + plotH - h,
					width: barW,
					height: Math.max(0, h),
					color: `hsl(var(--primary) / ${0.95 - seriesIndex * 0.22})`,
				};
			}),
		);
		const lines = numericCols.map((_col, seriesIndex) => {
			const points = seriesValues[seriesIndex]
				.map((value, rowIndex) => {
					const x = padLeft + rowIndex * groupW + groupW / 2;
					const y = padTop + plotH - (value / max) * plotH;
					return `${x.toFixed(1)},${y.toFixed(1)}`;
				})
				.join(' ');
			return { points, color: `hsl(var(--primary) / ${0.95 - seriesIndex * 0.22})` };
		});
		const labels = rows.map((row, index) => ({
			text: String(row.cells?.[0] ?? ''),
			x: padLeft + index * groupW + groupW / 2,
		}));
		return { width, height, padLeft, padTop, plotH, max, bars, lines, labels };
	});

	const tableRows = $derived(rows.map((row, index) => ({ key: index, cells: row.cells ?? [] })));
</script>

<div>
	<div class="mb-2 flex items-center justify-between">
		{#if chartable}
			<div class="flex gap-1 rounded-md border p-0.5">
				<button
					type="button"
					class="rounded px-2 py-1 text-xs transition-colors {viewMode === 'chart'
						? 'bg-primary text-primary-foreground'
						: 'text-gowind-secondary hover:bg-muted'}"
					onclick={() => (viewMode = 'chart')}
				>
					{tk('viewChart')}
				</button>
				<button
					type="button"
					class="rounded px-2 py-1 text-xs transition-colors {viewMode === 'table'
						? 'bg-primary text-primary-foreground'
						: 'text-gowind-secondary hover:bg-muted'}"
					onclick={() => (viewMode = 'table')}
				>
					{tk('viewTable')}
				</button>
			</div>
		{:else}
			<span></span>
		{/if}
		<span class="text-xs text-gowind-secondary">
			{tk('rowCount').replace('{count}', String(rows.length)).replace('{{count}}', String(rows.length))}
		</span>
	</div>

	{#if chartable && chart && viewMode === 'chart'}
		<div class="overflow-x-auto">
			<svg viewBox={`0 0 ${chart.width} ${chart.height}`} class="h-[220px] w-full" preserveAspectRatio="xMidYMid meet">
				<line x1={chart.padLeft} y1={chart.padTop + chart.plotH} x2={chart.width - 12} y2={chart.padTop + chart.plotH} stroke="hsl(var(--border))" />
				<line x1={chart.padLeft} y1={chart.padTop} x2={chart.padLeft} y2={chart.padTop + chart.plotH} stroke="hsl(var(--border))" />
				{#if kind === 'bar'}
					{#each chart.bars as series (series)}
						{#each series as bar, index (index)}
							<rect x={bar.x} y={bar.y} width={bar.width} height={bar.height} rx="1.5" fill={bar.color} />
						{/each}
					{/each}
				{:else}
					{#each chart.lines as series, index (index)}
						<polyline points={series.points} fill="none" stroke={series.color} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
					{/each}
				{/if}
				{#each chart.labels as label, index (index)}
					{#if chart.labels.length <= 14 || index % Math.ceil(chart.labels.length / 10) === 0}
						<text x={label.x} y={chart.padTop + chart.plotH + 16} text-anchor="middle" font-size="9" fill="hsl(var(--muted-foreground))">
							{label.text.length > 8 ? `${label.text.slice(0, 7)}…` : label.text}
						</text>
					{/if}
				{/each}
			</svg>
			<div class="mt-1 flex flex-wrap gap-3 px-2 text-[11px] text-gowind-secondary">
				{#each numericCols as col, index (`${columns[col]}-${index}`)}
					<span class="inline-flex items-center gap-1">
						<span
							class="inline-block size-2 rounded-full"
							style="background: hsl(var(--primary) / {0.95 - index * 0.22})"
						></span>
						{columns[col]}
					</span>
				{/each}
			</div>
		</div>
	{:else}
		<div class="overflow-x-auto rounded-md border">
			<table class="w-full border-collapse text-xs">
				<thead>
					<tr class="border-b bg-muted/40">
						{#each columns as col (col)}
							<th class="whitespace-nowrap px-2 py-1.5 text-left font-medium text-gowind-secondary">{col}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each tableRows as row (row.key)}
						<tr class="border-b last:border-0">
							{#each columns as _col, ci (ci)}
								<td class="max-w-[260px] truncate px-2 py-1.5" title={row.cells[ci] ?? ''}>
									{row.cells[ci] ?? '—'}
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
