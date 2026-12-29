<script lang="ts">
	import AppIcon from '#lib/components/AppIcon.svelte';

	export interface RingItem {
		label: string;
		value: number;
		color: string;
	}

	let {
		items,
		innerRadius = 56,
		outerRadius = 78,
		ariaLabel,
		emptyText,
		totalLabel,
	}: {
		items: RingItem[];
		innerRadius?: number;
		outerRadius?: number;
		ariaLabel: string;
		emptyText: string;
		totalLabel: string;
	} = $props();

	let activeIndex = $state(-1);

	const cleanItems = $derived(
		items
			.map((item, index) => ({
				...item,
				index,
				value: Math.max(0, Number(item.value) || 0),
			}))
			.filter((item) => item.value > 0),
	);
	const total = $derived(cleanItems.reduce((sum, item) => sum + item.value, 0));
	const radius = $derived((innerRadius + outerRadius) / 2);
	const thickness = $derived(Math.max(1, outerRadius - innerRadius));
	const circumference = $derived(2 * Math.PI * radius);

	const segments = $derived.by(() => {
		let offset = 0;
		return cleanItems.map((item) => {
			const fraction = total > 0 ? item.value / total : 0;
			const rawLength = fraction * circumference;
			const gap = cleanItems.length > 1 ? Math.min(4, rawLength * 0.18) : 0;
			const length = Math.max(0.5, rawLength - gap);
			const segment = { ...item, fraction, length, offset };
			offset += rawLength;
			return segment;
		});
	});

	const activeItem = $derived(
		activeIndex >= 0 ? cleanItems.find((item) => item.index === activeIndex) : undefined,
	);
	const centerLabel = $derived(activeItem ? activeItem.label : totalLabel);
	const centerValue = $derived(activeItem ? activeItem.value : total);
	const centerPercent = $derived(
		activeItem && total > 0 ? `${Math.round((activeItem.value / total) * 100)}%` : '',
	);

	function percentOf(value: number): number {
		return total > 0 ? Math.round((value / total) * 100) : 0;
	}
</script>

{#if total <= 0}
	<div class="flex h-full min-h-[220px] flex-col items-center justify-center gap-1.5 text-center text-xs text-gowind-secondary" role="status">
		<AppIcon name="area-chart" size={22} />
		<span>{emptyText}</span>
	</div>
{:else}
	<div class="flex h-full min-h-0 flex-col">
		<div class="min-h-0 flex-1">
			<svg
				viewBox="0 0 200 200"
				class="mx-auto h-full max-h-[220px] w-full overflow-visible"
				role="img"
				aria-label={ariaLabel}
			>
				<circle cx="100" cy="100" r={radius} fill="none" stroke="hsl(var(--muted))" stroke-width={thickness} opacity="0.55" />
				{#each segments as segment (segment.index)}
					<circle
						cx="100"
						cy="100"
						r={radius}
						fill="none"
						stroke={segment.color}
						stroke-width={activeIndex === segment.index ? thickness + 2 : thickness}
						stroke-dasharray={`${segment.length} ${Math.max(0.001, circumference - segment.length)}`}
						stroke-dashoffset={-segment.offset}
						transform="rotate(-90 100 100)"
						class="transition-[opacity,stroke-width] duration-150 ease-out {activeIndex >= 0 &&
						activeIndex !== segment.index
							? 'opacity-35'
							: ''}"
					>
						<title>{segment.label}: {segment.value} ({percentOf(segment.value)}%)</title>
					</circle>
				{/each}
				<text
					x="100"
					y="93"
					text-anchor="middle"
					class="fill-current text-[10px] text-gowind-secondary"
				>
					{centerLabel}
				</text>
				<text
					x="100"
					y="116"
					text-anchor="middle"
					class="fill-current text-[22px] font-semibold text-gowind-primary"
				>
					{centerValue.toLocaleString()}
				</text>
				{#if centerPercent}
					<text
						x="100"
						y="132"
						text-anchor="middle"
						class="fill-current text-[10px] text-gowind-secondary"
					>
						{centerPercent}
					</text>
				{/if}
			</svg>
		</div>
		<div class="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
			{#each segments as segment (segment.index)}
				<button
					type="button"
					class="inline-flex min-h-9 items-center gap-1.5 rounded-md px-1 text-xs transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {activeIndex ===
					segment.index
						? 'text-gowind-primary'
						: 'text-gowind-secondary hover:text-gowind-primary'}"
					aria-label={`${segment.label}: ${segment.value} (${percentOf(segment.value)}%)`}
					aria-pressed={activeIndex === segment.index}
					onmouseenter={() => (activeIndex = segment.index)}
					onmouseleave={() => {
						if (activeIndex === segment.index) activeIndex = -1;
					}}
					onfocus={() => (activeIndex = segment.index)}
					onblur={() => {
						if (activeIndex === segment.index) activeIndex = -1;
					}}
					onclick={() => (activeIndex = activeIndex === segment.index ? -1 : segment.index)}
				>
					<span class="size-2.5 shrink-0 rounded-sm" style="background-color: {segment.color};" aria-hidden="true"></span>
					<span>{segment.label}</span>
				</button>
			{/each}
		</div>
	</div>
{/if}
